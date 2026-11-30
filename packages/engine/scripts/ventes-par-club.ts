/**
 * Reprise 0.67 · lot 5 : ventes de joueurs simulées, club par club, face aux comptes publiés.
 * Usage : [CLUB=standard] node --experimental-strip-types --no-warnings scripts/ventes-par-club.ts [graines]
 * Pour chaque club de D1 aux comptes publiés : produits de transferts réels (codes 74 et non récurrents),
 * ventes simulées sur une saison (montant, nombre, plus grosse vente), joueurs « vendables » au 1er juillet
 * (au-dessus du seuil d'intérêt des acheteurs étrangers), valeur de l'effectif. Sert à chercher la cause d'un écart.
 */
import { advance, closeSeason, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { valueOf } from '../src/transfer/market.ts';
import { MARKET_VALUE_SCALE } from '../src/finance/economy.ts';
import { clubModelOf } from '../src/clubModels.ts';

const SEEDS = Number(process.argv[2] ?? 3);
const M = (cents: number) => Math.round(cents / 1_000_000) / 100;

function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
}

type Row = { sales: number; count: number; top: number; eligible: number; squad: number; abroad: number };
const rows = new Map<string, Row[]>();
for (let s = 0; s < SEEDS; s++) {
  const c = newCareer({ world: createCareerWorld(`ventes-${s}`), clubId: process.env.CLUB ?? 'standard', presidentName: 'Auto', now: '2026-11-29T00:00:00Z' });
  const d1 = c.world.divisions.find((d) => d.id === 'D1')!.clubIds;
  const start = new Map(d1.map((id) => {
    const club = c.world.clubs[id]!;
    const vals = club.playerIds.map((p) => valueOf(c.world, c.world.players[p]!));
    return [id, { eligible: vals.filter((v) => v / MARKET_VALUE_SCALE >= 150_000_000).length, squad: vals.reduce((a, b) => a + b, 0) }];
  }));
  for (let g = 0; g < 2000 && c.phase === 'season'; g++) {
    const r = advance(c, { kind: 'date', date: '2099-01-01' }, 30);
    resolveAll(c);
    if (r.stoppedBecause === 'season-end') break;
  }
  const before = new Map(d1.map((id) => [id, (c.world.ledger[id] ?? []).filter((t) => t.category === 'transfer-sale').map((t) => t.pnl)]));
  closeSeason(c);
  for (const id of d1) {
    const fees = before.get(id)!;
    const total = c.world.finance[id]!.history.at(-1)?.pnlByCategory['transfer-sale'] ?? 0;
    (rows.get(id) ?? rows.set(id, []).get(id)!).push({ sales: total, count: fees.length, top: Math.max(0, ...fees), eligible: start.get(id)!.eligible, squad: start.get(id)!.squad, abroad: 0 });
  }
  process.stderr.write(`graine ${s + 1}/${SEEDS}\n`);
}
const w0 = createCareerWorld('ventes-0');
const out = [...rows].map(([id, r]) => {
  const a = w0.clubs[id]!.accounts;
  const avg = (k: keyof Row) => r.reduce((x, y) => x + y[k], 0) / r.length;
  const real = a ? (a.otherOperatingIncome ?? 0) + (a.nonRecurringIncome ?? 0) : null;
  return { club: id, modele: clubModelOf(w0, id).model, reelM: real !== null ? Math.round(real / 100_000) / 10 : null, simM: M(avg('sales')), ventes: +avg('count').toFixed(1), plusGrosseM: M(avg('top')), vendables: +avg('eligible').toFixed(1), effectifM: M(avg('squad')) };
}).sort((a, b) => (b.reelM ?? 0) - (a.reelM ?? 0));
const tot = out.reduce((s, x) => ({ reel: s.reel + (x.reelM ?? 0), sim: s.sim + x.simM }), { reel: 0, sim: 0 });
console.log(JSON.stringify({ totalReelM: +tot.reel.toFixed(1), totalSimM: +tot.sim.toFixed(1), detail: out }, null, 1));
