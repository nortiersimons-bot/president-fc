/**
 * Contrôle des niveaux des clubs face à leurs résultats réels.
 * Compare l'ordre des clubs (corrélation de Spearman) d'après la note « Skill » seule, d'après le niveau
 * retenu (results.ts) et d'après la simulation, avec le classement réel en cours et les saisons passées.
 * Usage : node --experimental-strip-types --no-warnings scripts/niveaux-resultats.ts [graines]
 */
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { createSeason, simulateWholeSeason, standingsFor } from '../src/competition/season.ts';
import { BELGIAN_D1, BELGIAN_D2 } from '../src/world/belgium.ts';
import { LEAGUE_TABLES, levelDetails } from '../src/world/results.ts';

const SEEDS = Number(process.argv[2] ?? 8);
const details = levelDetails();
const sim = new Map<string, number[]>();
for (let s = 0; s < SEEDS; s++) {
  const w = generateWorld({ seed: `nr-${s}`, seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
  const season = createSeason(w);
  simulateWholeSeason(w, season);
  for (const comp of season.competitions.filter((c) => c.kind === 'league')) {
    for (const r of standingsFor(season, comp.id)) (sim.get(r.clubId) ?? sim.set(r.clubId, []).get(r.clubId)!).push(r.points / r.played);
  }
}
const ranks = (v: number[]) => { const o = v.map((x, i) => [x, i] as const).sort((a, b) => b[0] - a[0]); const r: number[] = []; o.forEach(([, i], k) => (r[i] = k + 1)); return r; };
function spearman(a: number[], b: number[]): number {
  const ra = ranks(a), rb = ranks(b), n = a.length;
  return 1 - (6 * ra.reduce((s, x, i) => s + (x - rb[i]!) ** 2, 0)) / (n * (n * n - 1));
}
for (const [div, list] of [['D1', BELGIAN_D1], ['D2', BELGIAN_D2]] as const) {
  const table = LEAGUE_TABLES.find((t) => t.season === '2026-27' && t.division === div)!;
  const real = new Map(table.rows.map(([id, p, pts]) => [id, pts / p]));
  const clubs = list.filter((c) => real.has(c.id));
  const realPpg = clubs.map((c) => real.get(c.id)!);
  const skill = clubs.map((c) => details.get(c.id)!.skillLevel);
  const level = clubs.map((c) => details.get(c.id)!.level);
  const simPpg = clubs.map((c) => { const a = sim.get(c.id)!; return a.reduce((x, y) => x + y, 0) / a.length; });
  // Saisons passées : moyenne des niveaux équivalents des saisons complètes.
  const past = clubs.map((c) => { const s = details.get(c.id)!.seasons.filter((x) => x.season !== '2026-27'); return s.length ? s.reduce((a, x) => a + x.level, 0) / s.length : details.get(c.id)!.skillLevel; });
  console.log(`${div} (${clubs.length} clubs, ${SEEDS} saisons simulées)`);
  console.log(`  Spearman avec le classement réel en cours : Skill seule ${spearman(skill, realPpg).toFixed(2)}, niveau retenu ${spearman(level, realPpg).toFixed(2)}, simulation ${spearman(simPpg, realPpg).toFixed(2)}`);
  console.log(`  Spearman avec les saisons passées         : Skill seule ${spearman(skill, past).toFixed(2)}, niveau retenu ${spearman(level, past).toFixed(2)}`);
  const rs = ranks(skill), rl = ranks(level), rr = ranks(realPpg), rsim = ranks(simPpg);
  clubs.map((c, i) => ({ c, i })).sort((a, b) => level[b.i]! - level[a.i]!).forEach(({ c, i }) =>
    console.log(`  ${c.id.padEnd(17)} Skill ${skill[i]!.toFixed(2)} (${rs[i]}e)  niveau ${level[i]!.toFixed(2)} (${rl[i]}e)  réel ${realPpg[i]!.toFixed(2)} pt/m (${rr[i]}e)  simulé ${simPpg[i]!.toFixed(2)} pt/m (${rsim[i]}e)`));
}
