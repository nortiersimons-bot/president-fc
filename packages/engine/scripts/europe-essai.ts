/** Contrôle des coupes d'Europe : niveaux, parcours belges, primes, sur plusieurs mondes. */
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { createSeason, advanceOneDay, isSeasonFinished } from '../src/competition/season.ts';
import { belgianLevel, COMP_NAME, createEurope, europeDaily, isEuropeFinished, leagueTable } from '../src/competition/europe.ts';
import { addDays } from '../src/world/dates.ts';

const N = Number(process.argv[2] ?? 5);
const sums = new Map<string, number[]>();
for (let s = 0; s < N; s++) {
  const world = generateWorld({ seed: `europe-${s}`, seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
  if (s === 0) for (const id of ['club-brugge', 'union-sg', 'anderlecht', 'gent', 'sint-truiden', 'genk', 'kortrijk']) console.log(id, belgianLevel(world, id, 'x').toFixed(2));
  const season = createSeason(world);
  const eu = createEurope(world, 2026);
  let g = 0;
  while (!(isSeasonFinished(season) && isEuropeFinished(eu))) {
    if (!isSeasonFinished(season)) advanceOneDay(world, season, null); else world.currentDate = addDays(world.currentDate, 1);
    europeDaily(world, eu);
    if (++g > 400) throw new Error('bloqué');
  }
  for (const r of eu.runs) {
    (sums.get(r.clubId) ?? sums.set(r.clubId, []).get(r.clubId)!).push(r.prizeEuros);
    if (s < 2) console.log(r.clubId, COMP_NAME[r.comp], r.stage, r.out ? 'out' : '', (r.prizeEuros / 1e6).toFixed(1) + ' M€', '|', r.history.join(' ; '));
  }
  if (s === 0) for (const c of ['UCL', 'UEL', 'UECL'] as const) console.log(c, 'vainqueur', eu.teams[eu.comps[c].winnerId!]!.name, 'top3', leagueTable(eu, c).slice(0, 3).map((r) => eu.teams[r.id]!.name).join(', '));
}
for (const [id, v] of sums) console.log(id, 'moyenne', (v.reduce((a, b) => a + b, 0) / v.length / 1e6).toFixed(1), 'M€');
