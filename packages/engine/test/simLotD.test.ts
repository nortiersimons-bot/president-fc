/**
 * Reconstruction · Lot D : crise financière, calendrier de la licence, sortie de crise, comptes vérifiés.
 */
import { describe, expect, it } from 'vitest';
import { advance, closeSeason, createCareerWorld, newCareer, newOwnerCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { presidentDossiers, simOf } from '../src/sim/core.ts';
import { decideDossier } from '../src/sim/engine.ts';
import { balanceSheet, overdraftTolerance, overdueDebts, recordFlow } from '../src/finance/ledger.ts';
import { boardOf } from '../src/board.ts';
import { cents } from '../src/money.ts';

const owner = (club = 'westerlo') => newOwnerCareer({ world: createCareerWorld('mesure-1'), clubId: club, now: '2026-11-29T00:00:00Z', profile: 'financier', route: 'rachat', difficulty: 'aise', name: 'Test' });

/** Avance d'un jour ; tranche les dossiers selon `pick` (sinon la première option), les propositions par la première option. */
function day(c: Career, pick: (kind: string) => string | undefined = () => undefined): void {
  advance(c, { kind: 'day' });
  for (const d of presidentDossiers(c)) {
    const want = pick(d.kind);
    const o = d.options.find((x) => x.id === want) ?? d.options.find((x) => !x.actions.some((a) => a.kind === 'slot')) ?? d.options[0]!;
    decideDossier(c, d.id, o.id);
  }
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
}

function until(c: Career, date: string, pick?: (kind: string) => string | undefined, keepBoard = false): void {
  while (c.world.currentDate < date && c.phase === 'season') {
    day(c, pick);
    if (keepBoard && c.mode !== 'owner') boardOf(c).confidence = Math.max(boardOf(c).confidence, 40);
  }
}

/** Choc de trésorerie explicite (le test le provoque) : une facture qui fait passer le club au-delà du découvert toléré. */
function shock(c: Career, extraEuros: number): void {
  const f = c.world.finance[c.clubId]!;
  const amount = Math.max(0, f.cash + overdraftTolerance(f)) + extraEuros * 100;
  recordFlow(c.world, c.clubId, c.world.currentDate, 'operations', cents(-amount), 'Facture imprévue (choc de test)');
}

describe('Reconstruction · lot D', () => {
  it('S4 : dettes échues → dossier de crise → augmentation de capital du propriétaire → sortie de crise, licence accordée', () => {
    const c = owner();
    // Westerlo perd de l'argent chaque mois : la crise arrive d'elle-même. Le test laisse le dossier ouvert jusqu'à le voir.
    const f = c.world.finance[c.clubId]!;
    let d = presidentDossiers(c).find((x) => x.kind === 'crise-financiere');
    while (!d && c.world.currentDate < '2027-03-01') {
      advance(c, { kind: 'day' });
      d = presidentDossiers(c).find((x) => x.kind === 'crise-financiere');
      if (d) break;
      for (const x of presidentDossiers(c)) decideDossier(c, x.id, x.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
    }
    if (!d) throw new Error('aucune crise');
    expect(overdueDebts(f)).toBeGreaterThan(0);
    expect(d!.options.map((o) => o.id)).toEqual(expect.arrayContaining(['apport', 'pret', 'plan', 'rien']));
    expect(new Set(d!.actors.map((a) => a.optionId)).size).toBeGreaterThan(1);
    const ownerCash = c.owner!.cash + c.owner!.assets.reduce((s, a) => s + a.value, 0);
    const txBefore = c.owner!.tx.length;
    const equityBefore = balanceSheet(f).equity;
    expect(decideDossier(c, d!.id, 'apport')).toBeNull();
    expect(overdueDebts(f)).toBe(0);
    expect(balanceSheet(f).equity).toBeGreaterThan(equityBefore);
    expect(c.owner!.tx.slice(0, c.owner!.tx.length - txBefore).some((t) => t.label.includes('Augmentation de capital'))).toBe(true);
    expect(c.owner!.cash + c.owner!.assets.reduce((s, a) => s + a.value, 0)).toBeLessThan(ownerCash);
    expect((c.world.ledger[c.clubId] ?? []).some((t) => t.category === 'capital' && t.date === c.world.currentDate)).toBe(true);
    until(c, '2027-04-26', (k) => (k === 'crise-financiere' ? 'apport' : undefined));
    const exit = simOf(c).journal.find((e) => e.kind === 'sortie-crise');
    expect(exit).toBeDefined();
    expect(exit!.causes.length).toBeGreaterThan(0);
    expect(c.season.licences?.[c.clubId]?.outcome).not.toBe('refused');
  });

  it('sans réaction, la crise suit le calendrier réel : 3 points au contrôle du 2 mars, licence refusée le 24 avril', () => {
    const c = newCareer({ world: createCareerWorld('mesure-1'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
    until(c, '2027-02-01', undefined, true);
    // Le président a retiré au DAF les appels de fonds automatiques (réglage existant) : personne ne réagit.
    c.autoFunding = false;
    shock(c, 12_000_000);
    until(c, '2027-04-25', (k) => (k === 'crise-financiere' ? 'rien' : undefined), true);
    expect(simOf(c).dossiers.some((x) => x.kind === 'crise-financiere')).toBe(true);
    expect(c.season.penalties?.some((p) => p.clubId === c.clubId && p.points === 3)).toBe(true);
    expect(c.season.licences?.[c.clubId]?.outcome).toBe('refused');
    expect(simOf(c).journal.some((e) => e.kind === 'crise-continue')).toBe(true);
  });

  it('comptes vérifiables sur une saison de crise : trésorerie = somme des écritures, bilan équilibré, patrimoine du propriétaire = somme de ses mouvements', () => {
    const c = owner();
    const id = c.clubId;
    const bad: string[] = [];
    let cash0 = c.world.finance[id]!.cash, n0 = (c.world.ledger[id] ?? []).length, o0 = c.owner!.cash, t0 = c.owner!.tx.length;
    const check = (tag: string) => {
      const f = c.world.finance[id]!;
      const L = c.world.ledger[id] ?? [];
      if (L.length >= n0) {
        const sum = L.slice(n0).reduce((s, t) => s + t.cash, 0);
        if (Math.abs(cash0 + sum - f.cash) > 1) bad.push(`${tag} : trésorerie ${cash0}+${sum}≠${f.cash}`);
      }
      if (Math.abs(balanceSheet(f).check) > 1) bad.push(`${tag} : bilan ${balanceSheet(f).check}`);
      const ot = c.owner!.tx.slice(0, Math.max(0, c.owner!.tx.length - t0)).filter((x) => !x.holding).reduce((s, x) => s + x.amount, 0);
      if (c.owner!.tx.length < 300 && Math.abs(o0 + ot - c.owner!.cash) > 1) bad.push(`${tag} : patrimoine ${o0}+${ot}≠${c.owner!.cash}`);
      cash0 = f.cash; n0 = L.length; o0 = c.owner!.cash; t0 = c.owner!.tx.length;
    };
    for (let n = 0; n < 400 && c.phase === 'season'; n++) {
      if (c.world.currentDate === '2026-10-05') shock(c, 2_000_000);
      day(c, (k) => (k === 'crise-financiere' ? 'creances' : undefined));
      check(c.world.currentDate);
    }
    if (c.phase === 'season-end') { closeSeason(c); check('clôture'); }
    expect(bad).toEqual([]);
    expect(simOf(c).dossiers.some((x) => x.kind === 'crise-financiere')).toBe(true);
  }, 120_000);
});
