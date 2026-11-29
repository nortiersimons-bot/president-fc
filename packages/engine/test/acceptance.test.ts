/**
 * Recette de la V1 : un test par critère d'acceptation du cahier (§ 15.2).
 * Les critères 12 (survie à la fermeture) et 13 (écrans Android) sont vérifiés dans le navigateur
 * par apps/web/e2e/recette.cjs ; on vérifie ici la partie moteur (aller-retour de sauvegarde).
 */
import { describe, expect, it } from 'vitest';
import {
  advance, closeSeason, createCareerWorld, newCareer, pendingDecisions, selectableClubs, validateCareer, type Career,
} from '../src/career.ts';
import { decide, dismiss, evaluateCandidates, makeOffer, pendingProposals, staffOf, updateMandate } from '../src/staff/president.ts';
import { checkPurchase } from '../src/staff/delegation.ts';
import { balanceSheet } from '../src/finance/ledger.ts';
import { perceivedAbility } from '../src/transfer/president.ts';
import { playerAbility } from '../src/world/positions.ts';
import { cents } from '../src/money.ts';
import { STAFF_ROLES } from '../src/staff/staff.ts';

const NOW = '2026-11-29T00:00:00Z';
const start = (seed: string, clubId = 'standard'): Career =>
  newCareer({ world: createCareerWorld(seed), clubId, presidentName: 'Recette', now: NOW });

function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
}

function playSeason(c: Career, each?: (c: Career) => void): void {
  for (let guard = 0; guard < 2000 && c.phase === 'season'; guard++) {
    const r = advance(c, { kind: 'date', date: '2099-01-01' }, 30);
    resolveAll(c);
    each?.(c);
    if (r.stoppedBecause === 'season-end') return;
  }
}

describe('Recette V1 (cahier § 15.2)', () => {
  it('1. crée une carrière et choisit un scénario de club, fondé sur sa situation réelle', () => {
    const world = createCareerWorld('recette-1');
    const clubs = selectableClubs(world);
    expect(new Set(clubs.map((c) => c.scenario.id))).toEqual(new Set(['top', 'first-division', 'historic', 'developing', 'indebted']));
    expect(clubs.find((c) => c.club.id === 'club-brugge')!.scenario.id).toBe('top');
    expect(clubs.find((c) => c.club.id === 'lierse')!.scenario.id).toBe('historic');
    // Clubs aux capitaux propres négatifs dans leurs derniers comptes publiés (BNB).
    const negative = clubs.filter((c) => (c.club.accounts?.equity ?? 0) < 0).map((c) => c.club.id).sort();
    expect(negative).toContain('standard');
    expect(clubs.filter((c) => c.scenario.id === 'indebted').map((c) => c.club.id).sort()).toEqual(negative);
    for (const c of clubs.filter((x) => x.scenario.id === 'indebted' || x.scenario.id === 'historic')) expect(c.scenario.source).toBeTruthy();
    const career = start('recette-1', 'standard');
    const f = career.world.finance.standard!;
    expect(career.scenario?.id).toBe('indebted');
    // Bilan d'ouverture : comptes de la SA Standard de Liège au 30/06/2026.
    expect(balanceSheet(f).loans).toBe(1_623_326_300);
    expect(f.history.length === 0 && f.openingEquity).toBe(-839_938_100);
    expect(balanceSheet(f).check).toBe(0);
    expect(start('recette-1', 'beveren').scenario?.id).toBe('first-division');
  });

  it('2. fait vivre des clubs concurrents autonomes dans un championnat jouable', () => {
    const c = start('recette-2');
    const before = Object.fromEntries(Object.values(c.world.clubs).map((cl) => [cl.id, [...cl.playerIds].sort().join()]));
    playSeason(c);
    expect(c.phase).toBe('season-end');
    const league = c.season.fixtures.filter((f) => f.competitionId === 'D1-2026');
    expect(league).toHaveLength(18 * 17);
    expect(league.every((f) => f.result)).toBe(true);
    const changed = Object.values(c.world.clubs).filter((cl) => cl.id !== c.clubId && before[cl.id] !== [...cl.playerIds].sort().join());
    expect(changed.length).toBeGreaterThanOrEqual(10); // les clubs IA recrutent et vendent seuls
  });

  it('3. permet de recruter ou remplacer chacune des six fonctions dirigeantes (directeur commercial compris)', () => {
    const c = start('recette-3');
    expect(STAFF_ROLES).toHaveLength(6);
    for (const role of STAFF_ROLES) {
      const old = staffOf(c, role)!;
      expect(old).toBeTruthy();
      dismiss(c, role);
      resolveAll(c);
      const pool = evaluateCandidates(c, role).sort((a, b) => b.probability - a.probability);
      let hired = false;
      for (const cand of pool.slice(0, 8)) {
        if (makeOffer(c, cand.staff.id, cents(Math.round(cand.ask * 1.3)), cand.years).accepted) {
          hired = true;
          break;
        }
      }
      expect(hired, `recrutement ${role}`).toBe(true);
      expect(staffOf(c, role)!.id).not.toBe(old.id);
    }
  });

  it('4. fait peser les compétences du staff sur ses recommandations', () => {
    const errorWith = (analysis: number) => {
      const c = start('recette-4');
      const scout = staffOf(c, 'SCOUT')!;
      scout.skills.analysis = analysis;
      const others = Object.values(c.world.players).filter((p) => p.clubId && p.clubId !== c.clubId).slice(0, 300);
      return others.reduce((s, p) => s + Math.abs(perceivedAbility(c, p) - playerAbility(p)), 0) / others.length;
    };
    const expert = errorWith(20);
    const novice = errorWith(3);
    expect(expert).toBeLessThan(novice / 3);
  });

  it('5 et 6. crée un mandat avec plafonds ; au-delà, l’opération est bloquée et soumise au président', () => {
    const c = start('recette-5');
    const m = c.mandates.find((x) => x.domain === 'player-purchase')!;
    updateMandate(c, m.id, { active: true, autonomy: 'execute', limits: { maxFee: cents(20_000_000), maxWageMonthly: cents(1_000_000) } });
    expect(m.limits.maxFee).toBe(20_000_000);
    expect(checkPurchase(m, c.world.currentDate, { fee: cents(15_000_000), wageMonthly: cents(800_000), years: 2 }, cents(100_000_000))).toEqual([]);
    expect(checkPurchase(m, c.world.currentDate, { fee: cents(25_000_000), wageMonthly: cents(800_000), years: 2 }, cents(100_000_000)).length).toBeGreaterThan(0);
    playSeason(c);
    for (const p of c.proposals) {
      if (p.status === 'auto-executed') expect(p.breaches).toEqual([]);
      if (!p.withinMandate) expect(p.status).not.toBe('auto-executed');
    }
  });

  it('7. garde des finances cohérentes : recettes, salaires, transferts et dette bancaire', () => {
    const c = start('recette-7', 'standard');
    const f = () => c.world.finance.standard!;
    const debt0 = balanceSheet(f()).loans;
    let interest = 0;
    playSeason(c, (x) => {
      for (const id of Object.keys(x.world.finance)) expect(balanceSheet(x.world.finance[id]!).check).toBe(0);
    });
    for (const t of c.world.ledger.standard ?? []) if (t.category === 'interest') interest += t.pnl;
    const repaid = (c.world.ledger.standard ?? []).filter((t) => t.category === 'loan-repayment').reduce((s, t) => s + t.cash, 0);
    expect(interest).toBeLessThan(0);
    expect(debt0 - balanceSheet(f()).loans).toBe(-repaid);
    expect(balanceSheet(f()).loans).toBeLessThan(debt0);
  });

  it('8. simule les matchs sans le joueur et produit des rapports détaillés', () => {
    const c = start('recette-8');
    advance(c, { kind: 'next-match' });
    resolveAll(c);
    for (let i = 0; i < 5; i++) {
      advance(c, { kind: 'next-match' });
      resolveAll(c);
    }
    const played = c.season.fixtures.filter((f) => f.result && (f.homeId === c.clubId || f.awayId === c.clubId));
    expect(played.length).toBeGreaterThan(2);
    for (const f of played) {
      expect(f.result!.events.length).toBeGreaterThan(0);
      expect(f.result!.lineups.home.starters).toHaveLength(11);
      expect(f.result!.stats.home.shots + f.result!.stats.away.shots).toBeGreaterThan(0);
    }
  });

  it('9. donne les mêmes résultats après sauvegarde et rechargement', () => {
    const a = start('recette-9', 'standard');
    advance(a, { kind: 'date', date: '2026-10-15' });
    resolveAll(a);
    const b = validateCareer(JSON.parse(JSON.stringify(a)));
    for (const x of [a, b]) {
      for (let i = 0; i < 40; i++) {
        advance(x, { kind: 'date', date: '2027-02-01' });
        resolveAll(x);
      }
    }
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('10. n’avance jamais le calendrier au-delà d’une validation obligatoire', () => {
    const c = start('recette-10');
    let r = advance(c, { kind: 'date', date: '2027-06-30' });
    expect(r.stoppedBecause).toBe('decision');
    const day = c.world.currentDate;
    for (const mode of [{ kind: 'day' } as const, { kind: 'next-match' } as const, { kind: 'date', date: '2027-06-30' } as const]) {
      r = advance(c, mode);
      expect(r.days).toBe(0);
      expect(r.stoppedBecause).toBe('decision');
    }
    expect(c.world.currentDate).toBe(day);
  });

  it('11 et 12. termine une saison, en commence une deuxième, et survit à un aller-retour de sauvegarde', () => {
    const c = start('recette-11');
    playSeason(c);
    expect(c.phase).toBe('season-end');
    closeSeason(c);
    expect(c.world.seasonYear).toBe(2027);
    const reloaded = validateCareer(JSON.parse(JSON.stringify(c)));
    const r = advance(reloaded, { kind: 'next-match' });
    resolveAll(reloaded);
    expect(['match', 'decision', 'done']).toContain(r.stoppedBecause);
    expect(reloaded.world.currentDate.startsWith('2027-')).toBe(true);
    expect(reloaded.history).toHaveLength(1);
  });
});
