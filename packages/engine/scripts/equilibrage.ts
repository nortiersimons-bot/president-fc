/**
 * Mesures d'équilibrage du cahier (§ 15.3) sur des carrières complètes (économie, mercato, staff),
 * avec un président automatique qui suit les recommandations de son staff.
 * Usage : node --experimental-strip-types --no-warnings scripts/equilibrage.ts [graines] [saisons]
 * Sortie : tableau JSON par saison + synthèse, à comparer aux repères réels documentés.
 */
import { advance, closeSeason, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { standingsFor } from '../src/competition/season.ts';
import { balanceSheet } from '../src/finance/ledger.ts';
import { valueOf } from '../src/transfer/market.ts';
import { playerAbility } from '../src/world/positions.ts';

const SEEDS = Number(process.argv[2] ?? 3);
const SEASONS = Number(process.argv[3] ?? 10);

function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
}

function spearman(xs: number[], ys: number[]): number {
  const rank = (v: number[]) => {
    const idx = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
    const r = new Array<number>(v.length);
    idx.forEach(([, i], k) => (r[i] = k + 1));
    return r;
  };
  const rx = rank(xs), ry = rank(ys);
  const n = xs.length;
  const d2 = rx.reduce((s, r, i) => s + (r - ry[i]!) ** 2, 0);
  return 1 - (6 * d2) / (n * (n * n - 1));
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? (s[Math.floor((s.length - 1) / 2)]! + s[Math.ceil((s.length - 1) / 2)]!) / 2 : 0;
};
const M = (cents: number) => Math.round(cents / 1_000_000) / 100; // centimes → M€ (2 décimales)

interface SeasonRow {
  seed: number; year: number;
  goalsPerMatch: number; homeWin: number; draw: number; awayWin: number; nilNil: number;
  championPts: number; lastPts: number; ptsStd: number;
  qualityVsRank: number;
  champion: string;
  d1WagesM: number; d1MedianCashM: number; clubsNegativeEquity: number; shareholderRescues: number;
  transfersSpentM: number; top50ValueM: number; humanCashM: number; humanDebtM: number;
}

const rows: SeasonRow[] = [];
for (let s = 0; s < SEEDS; s++) {
  const c = newCareer({ world: createCareerWorld(`equilibrage-${s}`), clubId: 'standard', presidentName: 'Auto', now: '2026-11-29T00:00:00Z' });
  for (let y = 0; y < SEASONS; y++) {
    // Force des effectifs au début de saison (moyenne des 14 meilleurs joueurs).
    const d1 = c.world.divisions.find((d) => d.id === 'D1')!;
    const strength = new Map(d1.clubIds.map((id) => {
      const lv = c.world.clubs[id]!.playerIds.map((p) => playerAbility(c.world.players[p]!)).sort((a, b) => b - a).slice(0, 14);
      return [id, lv.reduce((a, b) => a + b, 0) / lv.length];
    }));
    for (let g = 0; g < 2000 && c.phase === 'season'; g++) {
      const r = advance(c, { kind: 'date', date: '2099-01-01' }, 30);
      resolveAll(c);
      if (r.stoppedBecause === 'season-end') break;
    }
    if (c.phase === 'ended') {
      // Le président a été démis ou le club a perdu sa place : la carrière s'arrête là.
      process.stderr.write(`graine ${s + 1} : ${c.ended?.reason ?? 'carrière terminée'} (${c.world.currentDate})\n`);
      break;
    }
    const leagueId = `D1-${c.season.year}`;
    const fx = c.season.fixtures.filter((f) => f.competitionId === leagueId && f.result);
    const table = standingsFor(c.season, leagueId);
    const pts = table.map((r) => r.points);
    const mean = pts.reduce((a, b) => a + b, 0) / pts.length;
    const clubs = d1.clubIds;
    const fin = clubs.map((id) => c.world.finance[id]!);
    let rescues = 0, spent = 0;
    for (const id of Object.keys(c.world.ledger)) {
      for (const t of c.world.ledger[id] ?? []) {
        if (t.category === 'capital' && t.label === 'Apport des actionnaires') rescues++;
        if (t.category === 'transfer-purchase' || t.category === 'transfer-installment-paid') spent -= t.cash;
      }
    }
    const values = Object.values(c.world.players).filter((p) => p.clubId && !p.left).map((p) => valueOf(c.world, p)).sort((a, b) => b - a).slice(0, 50);
    const hf = c.world.finance[c.clubId]!;
    rows.push({
      seed: s, year: c.season.year,
      goalsPerMatch: +(fx.reduce((a, f) => a + f.result!.homeGoals + f.result!.awayGoals, 0) / fx.length).toFixed(2),
      homeWin: +(fx.filter((f) => f.result!.homeGoals > f.result!.awayGoals).length / fx.length).toFixed(3),
      draw: +(fx.filter((f) => f.result!.homeGoals === f.result!.awayGoals).length / fx.length).toFixed(3),
      awayWin: +(fx.filter((f) => f.result!.homeGoals < f.result!.awayGoals).length / fx.length).toFixed(3),
      nilNil: +(fx.filter((f) => f.result!.homeGoals + f.result!.awayGoals === 0).length / fx.length).toFixed(3),
      championPts: pts[0]!, lastPts: pts.at(-1)!,
      ptsStd: +Math.sqrt(pts.reduce((a, p) => a + (p - mean) ** 2, 0) / pts.length).toFixed(1),
      qualityVsRank: +spearman(table.map((r) => strength.get(r.clubId) ?? 0), table.map((_, i) => -i)).toFixed(2),
      champion: table[0]!.clubId,
      d1WagesM: M(clubs.reduce((a, id) => a + c.world.clubs[id]!.playerIds.reduce((b, p) => b + (c.world.players[p]!.contract?.wageMonthly ?? 0), 0) * 12, 0)),
      d1MedianCashM: M(median(fin.map((f) => f.cash))),
      clubsNegativeEquity: fin.filter((f) => balanceSheet(f).equity < 0).length,
      shareholderRescues: rescues,
      transfersSpentM: M(spent),
      top50ValueM: M(values.reduce((a, b) => a + b, 0) / values.length),
      humanCashM: M(hf.cash), humanDebtM: M(balanceSheet(hf).loans),
    });
    for (const id of Object.keys(c.world.finance)) {
      if (balanceSheet(c.world.finance[id]!).check !== 0) throw new Error(`Identité comptable rompue : ${id}`);
    }
    closeSeason(c);
    if (c.phase === 'ended') {
      process.stderr.write(`graine ${s + 1} : ${c.ended?.reason ?? 'carrière terminée'} (fin de saison)\n`);
      break;
    }
  }
  process.stderr.write(`graine ${s + 1}/${SEEDS} terminée\n`);
}

const avg = (k: keyof SeasonRow) => +(rows.reduce((a, r) => a + (r[k] as number), 0) / rows.length).toFixed(3);
const champions = new Map<string, number>();
for (const r of rows) champions.set(r.champion, (champions.get(r.champion) ?? 0) + 1);
const byYear = (k: keyof SeasonRow) => Array.from({ length: SEASONS }, (_, y) => +(rows.filter((r) => r.year === 2026 + y).reduce((a, r) => a + (r[k] as number), 0) / SEEDS).toFixed(2));
console.log(JSON.stringify({
  seasons: rows.length,
  averages: Object.fromEntries((['goalsPerMatch', 'homeWin', 'draw', 'awayWin', 'nilNil', 'championPts', 'lastPts', 'ptsStd', 'qualityVsRank', 'shareholderRescues', 'clubsNegativeEquity'] as const).map((k) => [k, avg(k)])),
  championPtsRange: [Math.min(...rows.map((r) => r.championPts)), Math.max(...rows.map((r) => r.championPts))],
  champions: Object.fromEntries([...champions].sort((a, b) => b[1] - a[1])),
  trends: { d1WagesM: byYear('d1WagesM'), d1MedianCashM: byYear('d1MedianCashM'), top50ValueM: byYear('top50ValueM'), transfersSpentM: byYear('transfersSpentM'), humanCashM: byYear('humanCashM'), humanDebtM: byYear('humanDebtM') },
}, null, 1));
