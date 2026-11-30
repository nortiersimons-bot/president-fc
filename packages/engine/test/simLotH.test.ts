/**
 * Reconstruction · Lot H : garde-fous d'équilibrage. Le volume de décisions difficiles suit le niveau d'implication
 * (choix de Simon : environ 10, 5 et 2 par mois), avec un seul budget d'attention pour les dossiers, les dilemmes et
 * les imprévus. Le banc complet (plusieurs graines, plusieurs saisons) est scripts/banc-reconstruction.ts.
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { ATTENTION_BUDGET, CRITICAL_PRESSURE, simOf } from '../src/sim/core.ts';
import { decideDossier, staffPick } from '../src/sim/engine.ts';
import { chooseDilemma, pendingDilemmas } from '../src/dilemmas.ts';
import { answerSurprise, pendingSurprise } from '../src/surprises.ts';
import { boardOf } from '../src/board.ts';
import type { Involvement } from '../src/involvement.ts';

const DAYS = 90;

function play(involvement: Involvement) {
  const c: Career = newCareer({ world: createCareerWorld('banc-h'), clubId: 'genk', presidentName: 'Test', now: '2026-11-29T00:00:00Z', involvement });
  const seen = new Set<string>();
  const perMonth = new Map<string, number>();
  const bump = (key: string) => {
    if (seen.has(key)) return;
    seen.add(key);
    const m = c.world.currentDate.slice(0, 7);
    perMonth.set(m, (perMonth.get(m) ?? 0) + 1);
  };
  for (let n = 0; n < DAYS && c.phase === 'season'; n++) {
    advance(c, { kind: 'day' });
    for (const d of simOf(c).dossiers.filter((x) => x.status === 'ouvert' && !x.routedToStaff)) {
      bump(`d${d.id}`);
      if (decideDossier(c, d.id, staffPick(c, d))) decideDossier(c, d.id, d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
    }
    for (const x of pendingDilemmas(c)) { bump(x.id); chooseDilemma(c, x.id, x.options.at(-1)!.id); }
    const s = pendingSurprise(c);
    if (s) { bump(`s${s.id}`); answerSurprise(c, s.options.at(-1)!.id); }
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
    boardOf(c).confidence = Math.max(boardOf(c).confidence, 40);
  }
  return { c, total: seen.size, perMonth };
}

describe('Reconstruction · lot H', () => {
  const runs = { quotidien: play('quotidien'), seuils: play('seuils'), stratege: play('stratege') };

  it('le nombre de décisions difficiles suit le niveau d’implication', () => {
    expect(runs.quotidien.total).toBeGreaterThan(runs.seuils.total);
    expect(runs.seuils.total).toBeGreaterThan(runs.stratege.total);
    // Trois mois de jeu : un stratège ne voit pas plus de 3 décisions difficiles par mois en moyenne.
    expect(runs.stratege.total / 3).toBeLessThanOrEqual(3);
  });

  it('aucun mois ne dépasse le budget d’attention, sauf dossier critique', () => {
    for (const [inv, r] of Object.entries(runs) as [Involvement, ReturnType<typeof play>][]) {
      const critical = new Map<string, number>();
      for (const d of simOf(r.c).dossiers) if (!d.routedToStaff && d.pressure >= CRITICAL_PRESSURE) critical.set(d.opened.slice(0, 7), (critical.get(d.opened.slice(0, 7)) ?? 0) + 1);
      for (const [m, n] of r.perMonth) expect(n, `${inv} ${m}`).toBeLessThanOrEqual(ATTENTION_BUDGET[inv] + (critical.get(m) ?? 0));
    }
  });

  it('au-delà du budget, le staff tranche à la place du président (et le journal le garde)', () => {
    const s = simOf(runs.stratege.c);
    const routed = s.dossiers.filter((d) => d.routedToStaff);
    expect(routed.length).toBeGreaterThan(0);
    expect(routed.every((d) => d.status !== 'ouvert')).toBe(true);
  });
});
