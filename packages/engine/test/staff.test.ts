import { describe, expect, it } from 'vitest';
import { CAREER_SCHEMA_VERSION, advance, closeSeason, createCareerWorld, newCareer, selectableClubs, validateCareer, type Career } from '../src/career.ts';
import { decide, dismiss, makeOffer, pendingProposals, updateMandate } from '../src/staff/president.ts';
import { STAFF_ROLES, coachProfileFromStaff, staffRating } from '../src/staff/staff.ts';
import { totalBy } from '../src/finance/ledger.ts';
import { boardOf } from '../src/board.ts';
import { cents } from '../src/money.ts';

function start(seed: string, expected = 9): Career {
  const world = createCareerWorld(seed);
  const pick = selectableClubs(world).find((c) => c.divisionId === 'D1' && c.expectedPosition === expected)!;
  return newCareer({ world, clubId: pick.club.id, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
}

/** Politique de test : accepte les prolongations, garde les responsables sollicités, prend le premier candidat. */
function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) {
    if (p.kind === 'staff-renewal') decide(c, p.id, { action: 'accept' });
    else if (p.kind === 'staff-poach') decide(c, p.id, { action: 'option', optionId: 'refuse' });
    else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options[0]!.id });
    else decide(c, p.id, { action: 'accept' });
  }
}

function playSeason(c: Career): void {
  for (let guard = 0; guard < 800; guard++) {
    // Test du staff, pas de l'actionnaire : la confiance est remise à flot chaque mois pour éviter un renvoi.
    boardOf(c).confidence = Math.max(boardOf(c).confidence, 60);
    const next = new Date(`${c.world.currentDate}T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1, 1);
    const r = advance(c, { kind: 'date', date: next.toISOString().slice(0, 10) });
    if (r.stoppedBecause === 'season-end') return;
    expect(c.phase).not.toBe('ended');
    if (r.stoppedBecause === 'done') continue;
    expect(r.stoppedBecause).toBe('decision');
    expect(pendingProposals(c).length).toBeGreaterThan(0);
    resolveAll(c);
  }
  throw new Error('Saison bloquée');
}

describe('Staff', () => {
  it('donne cinq responsables à chaque club et garde le profil d’entraîneur du moteur', () => {
    const world = createCareerWorld('staff-monde');
    for (const club of Object.values(world.clubs)) {
      for (const role of STAFF_ROLES) {
        const id = club.staffIds[role]!;
        expect(world.staff[id]!.role).toBe(role);
        expect(world.staff[id]!.clubId).toBe(club.id);
      }
      expect(coachProfileFromStaff(world.staff[club.staffIds.COACH!]!).manManagement).toBe(club.coach.manManagement);
    }
    for (const role of STAFF_ROLES) expect(Object.values(world.staff).filter((s) => !s.clubId && s.role === role).length).toBeGreaterThanOrEqual(10);
  });

  it('exécute seul une prolongation dans le mandat, et soumet au président celle qui le dépasse', () => {
    const c = start('mandat');
    const coach = c.world.staff[c.world.clubs[c.clubId]!.staffIds.COACH!]!;
    coach.contractEnd = '2027-06-30';
    // Mandat très strict : aucune hausse permise.
    updateMandate(c, 'mandate-dg-staff-renewal', { limits: { maxWageRisePct: 0, maxContractYears: 1 } });
    advance(c, { kind: 'date', date: '2027-03-05' });
    const p = c.proposals.find((x) => x.kind === 'staff-renewal' && x.subjectStaffId === coach.id);
    if (p) {
      // Le DG n'a pas pu conclure seul : le dossier attend le président et bloque le temps.
      expect(p.status).toBe('pending');
      expect(p.withinMandate).toBe(false);
      expect(p.breaches.length).toBeGreaterThan(0);
      expect(advance(c, { kind: 'day' }).stoppedBecause).toBe('decision');
      decide(c, p.id, { action: 'accept' });
      expect(coach.contractEnd > '2027-06-30').toBe(true);
    }
    // Aucune exécution automatique ne dépasse un mandat.
    for (const x of c.proposals.filter((y) => y.status === 'auto-executed')) expect(x.breaches).toEqual([]);
    expect(c.audit.length).toBeGreaterThan(0);
  });

  it('licencie avec indemnité, fait assurer l’intérim et propose des candidats', () => {
    const c = start('licenciement');
    advance(c, { kind: 'date', date: '2026-09-01' });
    resolveAll(c);
    const club = c.world.clubs[c.clubId]!;
    dismiss(c, 'COACH');
    expect(club.staffIds.COACH).toBeNull();
    expect(club.coach.tactics).toBe(7);
    expect(totalBy(c.world, c.clubId, (t) => t.category === 'staff-compensation')).toBeLessThan(0);
    const r = advance(c, { kind: 'day' });
    expect(r.stoppedBecause).toBe('decision');
    const shortlist = pendingProposals(c).find((p) => p.kind === 'staff-shortlist')!;
    expect(shortlist.options.length).toBeGreaterThanOrEqual(2);
    expect(shortlist.reasoning.length).toBeGreaterThan(20);
    decide(c, shortlist.id, { action: 'option', optionId: 'market' });
    // Le président cherche lui-même : une offre très généreuse à un libre.
    const free = Object.values(c.world.staff).filter((s) => !s.clubId && s.role === 'COACH').sort((a, b) => staffRating(b) - staffRating(a));
    let hired = false;
    for (const s of free) {
      if (makeOffer(c, s.id, cents(s.wageMonthly * 3 + 2_000_000), 2).accepted) {
        hired = true;
        break;
      }
    }
    expect(hired).toBe(true);
    expect(club.staffIds.COACH).not.toBeNull();
    expect(club.coach).toEqual(coachProfileFromStaff(c.world.staff[club.staffIds.COACH!]!));
  });

  it('enchaîne deux saisons avec décisions, et reste identique après sauvegarde', () => {
    const a = start('deux-saisons', 4);
    // Test du staff et de la sauvegarde, pas de l'actionnaire : on évite un renvoi du président.
    boardOf(a).confidence = 100;
    playSeason(a);
    closeSeason(a);
    boardOf(a).confidence = 100;
    const b = validateCareer(JSON.parse(JSON.stringify(a)));
    playSeason(a);
    playSeason(b);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    const club = a.world.clubs[a.clubId]!;
    expect(totalBy(a.world, a.clubId, (t) => t.category === 'staff-wages')).toBeLessThan(0);
    for (const role of STAFF_ROLES) if (club.staffIds[role]) expect(a.world.staff[club.staffIds[role]!]!.clubId).toBe(club.id);
  });

  it('migre une sauvegarde du jalon 2', () => {
    const c = start('migration');
    advance(c, { kind: 'date', date: '2026-10-01' });
    const old = JSON.parse(JSON.stringify(c));
    old.schemaVersion = 1;
    delete old.world.staff;
    delete old.world.ledger;
    delete old.mandates;
    delete old.proposals;
    delete old.audit;
    delete old.cooldowns;
    delete old.lastWages;
    delete old.nextProposalId;
    delete old.season.news;
    for (const club of Object.values(old.world.clubs) as { staffIds?: unknown }[]) delete club.staffIds;
    const m = validateCareer(old);
    expect(m.schemaVersion).toBe(CAREER_SCHEMA_VERSION);
    expect(Object.keys(m.world.staff).length).toBeGreaterThan(100);
    advance(m, { kind: 'next-match' });
  });
});

describe('Prolongation', () => {
  it('ajoute les saisons à l’échéance actuelle', () => {
    const c = start('prolongation');
    const club = c.world.clubs[c.clubId]!;
    const ds = c.world.staff[club.staffIds.DS!]!;
    ds.contractEnd = '2027-06-30';
    const res = makeOffer(c, ds.id, cents(ds.wageMonthly * 2), 1);
    if (res.accepted) expect(ds.contractEnd).toBe('2028-06-30');
  });
});
