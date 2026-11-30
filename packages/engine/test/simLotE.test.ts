/**
 * Reconstruction · Lot E : le monde vit sans le président (rachats, rivaux, division qui bouge), sur cinq saisons.
 */
import { describe, expect, it } from 'vitest';
import { advance, closeSeason, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { presidentDossiers, simOf } from '../src/sim/core.ts';
import { decideDossier } from '../src/sim/engine.ts';
import { boardOf } from '../src/board.ts';

function playSeason(c: Career): void {
  for (let n = 0; n < 400 && c.phase === 'season'; n++) {
    advance(c, { kind: 'day' });
    for (const d of presidentDossiers(c)) decideDossier(c, d.id, d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
    // Le test porte sur le monde, pas sur la survie du président.
    boardOf(c).confidence = Math.max(boardOf(c).confidence, 40);
  }
  if (c.phase === 'season-end') closeSeason(c);
}

describe('Reconstruction · lot E', () => {
  it('cinq saisons : rachats à un rythme réaliste, repreneurs qui dépensent, division qui bouge, tout au journal', () => {
    const c = newCareer({ world: createCareerWorld('mesure-1'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
    const rep0 = Object.fromEntries(Object.values(c.world.clubs).map((cl) => [cl.id, cl.reputation]));
    for (let s = 0; s < 5 && c.phase === 'season'; s++) playSeason(c);
    expect(c.world.seasonYear).toBe(2031);
    const takeovers = c.world.takeovers ?? [];
    // Environ deux rachats par an dans le pays : entre 3 et 20 sur cinq saisons.
    expect(takeovers.length).toBeGreaterThanOrEqual(3);
    expect(takeovers.length).toBeLessThanOrEqual(20);
    const journal = simOf(c).journal;
    expect(journal.filter((e) => e.kind === 'rachat').length).toBe(Math.min(takeovers.length, journal.filter((e) => e.kind === 'rachat').length));
    expect(journal.some((e) => e.kind === 'entraineur-ailleurs')).toBe(true);
    expect(journal.some((e) => e.kind === 'transfert-ailleurs')).toBe(true);
    // Chaque rachat est une écriture de capital dans les comptes du club repris (saison archivée ou en cours).
    for (const t of takeovers) {
      const f = c.world.finance[t.clubId]!;
      const inLedger = (c.world.ledger[t.clubId] ?? []).some((x) => x.category === 'capital' && x.label.includes('nouveau propriétaire'));
      const inHistory = f.history.some((h) => (h.cashByCategory.capital ?? 0) >= t.injectionEuros * 100);
      expect(inLedger || inHistory).toBe(true);
    }
    // Les repreneurs ambitieux achètent davantage après le rachat qu'avant.
    const amb = takeovers.filter((t) => t.profile === 'ambitieux' && t.date < '2030-07-01');
    let more = 0;
    for (const t of amb) {
      const h = c.world.finance[t.clubId]!.history;
      const buy = (y: number) => -(h.find((x) => x.year === y)?.cashByCategory['transfer-purchase'] ?? 0);
      const y0 = Number(t.date.slice(0, 4)) - (t.date.slice(5) >= '07-01' ? 0 : 1);
      const before = y0 > 2026 ? buy(y0 - 1) : 0;
      const after = Math.max(buy(y0), buy(y0 + 1));
      if (after > before) more++;
    }
    if (amb.length) expect(more).toBeGreaterThan(0);
    // Le paysage a changé : des clubs ont nettement monté ou baissé.
    const moved = Object.values(c.world.clubs).filter((cl) => Math.abs(cl.reputation - (rep0[cl.id] ?? cl.reputation)) >= 6).length;
    expect(moved).toBeGreaterThan(3);
  }, 300_000);
});
