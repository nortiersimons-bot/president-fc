/**
 * Calibrage du moteur : simule de nombreuses saisons complètes et affiche
 * les distributions à comparer aux repères réels.
 * Usage : node --experimental-strip-types scripts/calibrate.ts [nombreDeSaisons]
 */
import { generateWorld, BELGIAN_SPEC_DIVISIONS } from '../src/world/generate.ts';
import { createSeason, simulateWholeSeason, standingsFor } from '../src/competition/season.ts';
import { targetLevelForReputation } from '../src/world/generate.ts';

const seasons = Number(process.argv[2] ?? 30);
let homeGoals = 0, awayGoals = 0, over25 = 0;
const g25 = (r: { homeGoals: number; awayGoals: number }) => r.homeGoals + r.awayGoals > 2;
let matches = 0, goals = 0, homeW = 0, draws = 0, awayW = 0, nilNil = 0, sixPlus = 0;
let shots = 0, xg = 0, yellows = 0, reds = 0, injuries = 0;
const scoreCounts = new Map<string, number>();
const goalHist = new Array(11).fill(0) as number[];
let titleByTopRep = 0, topRepRankSum = 0, bottomRepRankSum = 0;
const corrPairs: [number, number][] = [];
const championPoints: number[] = [];
const lastPoints: number[] = [];
let maxGoalsPlayer = 0;
const t0 = Date.now();

for (let s = 0; s < seasons; s++) {
  const world = generateWorld({ seed: `calibrage-${s}`, seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
  const season = createSeason(world);
  simulateWholeSeason(world, season);
  const scorers = new Map<string, number>();
  for (const f of season.fixtures) {
    if (!f.competitionId.startsWith('D1')) continue;
    const r = f.result!;
    homeGoals += r.homeGoals; awayGoals += r.awayGoals;
    if (g25(r)) over25++;
    matches++;
    const g = r.homeGoals + r.awayGoals;
    goals += g;
    goalHist[Math.min(10, g)]!++;
    if (r.homeGoals > r.awayGoals) homeW++; else if (r.homeGoals < r.awayGoals) awayW++; else draws++;
    if (g === 0) nilNil++;
    if (g >= 6) sixPlus++;
    const key = `${Math.min(r.homeGoals, 5)}-${Math.min(r.awayGoals, 5)}`;
    scoreCounts.set(key, (scoreCounts.get(key) ?? 0) + 1);
    shots += r.stats.home.shots + r.stats.away.shots;
    xg += r.stats.home.xg + r.stats.away.xg;
    yellows += r.stats.home.yellowCards + r.stats.away.yellowCards;
    reds += r.stats.home.redCards + r.stats.away.redCards;
    for (const e of r.events) {
      if (e.type === 'injury') injuries++;
      if (e.type === 'goal') scorers.set(e.playerId, (scorers.get(e.playerId) ?? 0) + 1);
    }
  }
  maxGoalsPlayer = Math.max(maxGoalsPlayer, ...scorers.values());
  const d1 = season.competitions[0]!;
  const table = standingsFor(season, d1.id);
  const reps = d1.clubIds.map((id) => world.clubs[id]!.reputation);
  const topRep = d1.clubIds[reps.indexOf(Math.max(...reps))]!;
  const bottomRep = d1.clubIds[reps.indexOf(Math.min(...reps))]!;
  if (table[0]!.clubId === topRep) titleByTopRep++;
  topRepRankSum += table.findIndex((r) => r.clubId === topRep) + 1;
  bottomRepRankSum += table.findIndex((r) => r.clubId === bottomRep) + 1;
  championPoints.push(table[0]!.points);
  lastPoints.push(table[table.length - 1]!.points);
  table.forEach((row, i) => corrPairs.push([world.clubs[row.clubId]!.reputation, i + 1]));
}

function pearson(pairs: [number, number][]): number {
  const n = pairs.length;
  const mx = pairs.reduce((s, p) => s + p[0], 0) / n;
  const my = pairs.reduce((s, p) => s + p[1], 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (const [x, y] of pairs) { num += (x - mx) * (y - my); dx += (x - mx) ** 2; dy += (y - my) ** 2; }
  return num / Math.sqrt(dx * dy);
}
const pct = (x: number) => `${((x / matches) * 100).toFixed(1)} %`;
const avg = (a: number[]) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
console.log(JSON.stringify({
  saisons: seasons,
  matchs: matches,
  dureeSecondes: ((Date.now() - t0) / 1000).toFixed(1),
  butsParMatch: (goals / matches).toFixed(2),
  butsDomicile: (homeGoals / matches).toFixed(2),
  butsExterieur: (awayGoals / matches).toFixed(2),
  plusDe2Buts5: pct(over25),
  victoiresDomicile: pct(homeW),
  nuls: pct(draws),
  victoiresExterieur: pct(awayW),
  zeroZero: pct(nilNil),
  sixButsOuPlus: pct(sixPlus),
  tirsParMatch: (shots / matches).toFixed(1),
  xgParMatch: (xg / matches).toFixed(2),
  jaunesParMatch: (yellows / matches).toFixed(2),
  rougesParMatch: (reds / matches).toFixed(3),
  blessuresParMatch: (injuries / matches).toFixed(3),
  distributionButs: goalHist.map((c) => pct(c)),
  scoresFrequents: [...scoreCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}: ${pct(v)}`),
  titrePourMeilleureReputation: `${titleByTopRep}/${seasons}`,
  rangMoyenMeilleureReputation: (topRepRankSum / seasons).toFixed(1),
  rangMoyenPireReputation: (bottomRepRankSum / seasons).toFixed(1),
  correlationReputationRang: pearson(corrPairs).toFixed(2),
  pointsChampionMoyen: avg(championPoints),
  pointsDernierMoyen: avg(lastPoints),
  meilleurButeurMax: maxGoalsPlayer,
  niveauVise: { rep20: targetLevelForReputation(20).toFixed(1), rep90: targetLevelForReputation(90).toFixed(1) },
}, null, 2));
