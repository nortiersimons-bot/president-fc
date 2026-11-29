/**
 * Relation niveau → points par match dans la simulation, par division (régression linéaire).
 * Usage : node --experimental-strip-types --no-warnings scripts/niveau-points.ts [graines]
 */
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { createSeason, simulateWholeSeason, standingsFor } from '../src/competition/season.ts';
import { BELGIAN_D1, BELGIAN_D2 } from '../src/world/belgium.ts';
import { levelDetails } from '../src/world/results.ts';

const SEEDS = Number(process.argv[2] ?? 6);
const lv = new Map([...BELGIAN_D1, ...BELGIAN_D2].map((c) => [c.id, levelDetails().get(c.id)!.level]));
const acc = new Map<string, number[]>();
for (let s = 0; s < SEEDS; s++) {
  const w = generateWorld({ seed: `np-${s}`, seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
  const season = createSeason(w);
  simulateWholeSeason(w, season);
  for (const comp of season.competitions.filter((c) => c.kind === 'league')) {
    for (const r of standingsFor(season, comp.id)) (acc.get(r.clubId) ?? acc.set(r.clubId, []).get(r.clubId)!).push(r.points / r.played);
  }
}
for (const [div, list] of [['D1', BELGIAN_D1], ['D2', BELGIAN_D2]] as const) {
  const xs: number[] = [], ys: number[] = [];
  for (const c of list) { const a = acc.get(c.id)!; xs.push(lv.get(c.id)!); ys.push(a.reduce((x, y) => x + y, 0) / a.length); }
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (ys[i]! - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  console.log(JSON.stringify({ div, slope: +slope.toFixed(3), intercept: +(my - slope * mx).toFixed(3), meanLevel: +mx.toFixed(2), clubs: list.map((c, i) => [c.id, +xs[i]!.toFixed(2), +ys[i]!.toFixed(2)]) }));
}
