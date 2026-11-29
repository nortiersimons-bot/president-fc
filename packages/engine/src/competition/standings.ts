import type { Fixture, LeagueRules, StandingRow, TieBreaker } from './types.ts';

function emptyRow(clubId: string): StandingRow {
  return { clubId, played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0, awayGoals: 0, awayWins: 0 };
}

/** Classement calculé uniquement à partir des matchs joués : aucune donnée stockée à part. */
export function computeStandings(clubIds: readonly string[], fixtures: readonly Fixture[], rules: LeagueRules, penalties?: ReadonlyMap<string, number>): StandingRow[] {
  const rows = new Map(clubIds.map((id) => [id, emptyRow(id)]));
  // Points retirés par la Commission des licences (dettes échues, fonds propres).
  if (penalties) for (const [id, pts] of penalties) { const r = rows.get(id); if (r) r.points -= pts; }
  for (const f of fixtures) {
    if (!f.result) continue;
    const h = rows.get(f.homeId);
    const a = rows.get(f.awayId);
    if (!h || !a) continue;
    const { homeGoals: hg, awayGoals: ag } = f.result;
    h.played++; a.played++;
    h.goalsFor += hg; h.goalsAgainst += ag;
    a.goalsFor += ag; a.goalsAgainst += hg;
    a.awayGoals += ag;
    if (hg > ag) { h.wins++; a.losses++; h.points += rules.pointsForWin; }
    else if (hg < ag) { a.wins++; h.losses++; a.points += rules.pointsForWin; a.awayWins++; }
    else { h.draws++; a.draws++; h.points += rules.pointsForDraw; a.points += rules.pointsForDraw; }
  }
  for (const r of rows.values()) r.goalDifference = r.goalsFor - r.goalsAgainst;

  const headToHead = (x: string, y: string): number => {
    let px = 0;
    let py = 0;
    for (const f of fixtures) {
      if (!f.result) continue;
      const { homeGoals: hg, awayGoals: ag } = f.result;
      if (f.homeId === x && f.awayId === y) { px += hg > ag ? 3 : hg === ag ? 1 : 0; py += ag > hg ? 3 : hg === ag ? 1 : 0; }
      if (f.homeId === y && f.awayId === x) { py += hg > ag ? 3 : hg === ag ? 1 : 0; px += ag > hg ? 3 : hg === ag ? 1 : 0; }
    }
    return py - px;
  };

  const compareBy = (key: TieBreaker, x: StandingRow, y: StandingRow): number => {
    if (key === 'headToHead') return headToHead(x.clubId, y.clubId);
    return y[key] - x[key];
  };

  return [...rows.values()].sort((x, y) => {
    if (y.points !== x.points) return y.points - x.points;
    for (const key of rules.tieBreakers) {
      const c = compareBy(key, x, y);
      if (c !== 0) return c;
    }
    return x.clubId.localeCompare(y.clubId);
  });
}
