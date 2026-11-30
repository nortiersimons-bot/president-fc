/**
 * Phase 5 · Lieu Monde : la course au classement vue par le président.
 * Points cumulés journée après journée pour le club et ses repères (le leader, le club à la place de l'objectif,
 * les voisins immédiats, la place de relégation), écarts, points encore jouables et prochains matchs des rivaux.
 * Lecture seule des matchs joués : rien n'est simulé ici.
 */
import type { Career } from './career.ts';
import { myLeagueCompetitionId } from './career.ts';
import { boardOf } from './board.ts';
import { standingsFor } from './competition/season.ts';
import type { IsoDate } from './world/types.ts';

export type RaceRole = 'moi' | 'leader' | 'objectif' | 'devant' | 'derriere' | 'relegation';
export interface RaceSeries {
  clubId: string; name: string; short: string; role: RaceRole; position: number;
  /** Points après chaque match joué (index = nombre de matchs joués). */
  points: number[];
  /** Les mêmes points à la date réelle de chaque match : un match reporté reste à sa date. */
  dated: { date: IsoDate; points: number }[];
}
export interface RaceFixture { date: IsoDate; home: string; away: string; mine: boolean }
export interface Race {
  position: number;
  points: number;
  played: number;
  total: number;
  remaining: number;
  maxPoints: number;
  objective: { position: number; label: string; gap: number };
  /** Hors zone : avance sur la première place de relégation. En zone : écart avec le dernier sauvé (zéro ou moins). */
  safety: number | null;
  leaderGap: number;
  series: RaceSeries[];
  next: RaceFixture[];
  size: number;
  relegated: number;
}

export function raceOf(c: Career): Race {
  const compId = myLeagueCompetitionId(c);
  const comp = c.season.competitions.find((x) => x.id === compId)!;
  const rows = standingsFor(c.season, compId);
  const fixtures = c.season.fixtures.filter((f) => f.competitionId === compId);
  const size = rows.length;
  const me = rows.findIndex((r) => r.clubId === c.clubId);
  const mine = rows[me]!;
  const total = (size - 1) * (fixtures.length / Math.max(1, (size * (size - 1)) / 2));
  const remaining = Math.max(0, Math.round(total) - mine.played);
  const win = comp.rules.pointsForWin;
  const b = boardOf(c);
  const objPos = Math.min(size, Math.max(1, b.objective.position));
  const relegated = comp.kind === 'league' ? comp.rules.relegatedCount : 0;
  const relPos = relegated > 0 ? size - relegated + 1 : null;

  const pick = new Map<string, RaceRole>();
  const add = (i: number, role: RaceRole) => { const r = rows[i]; if (r && !pick.has(r.clubId)) pick.set(r.clubId, role); };
  add(me, 'moi');
  add(0, 'leader');
  if (objPos - 1 !== me) add(objPos - 1, 'objectif');
  add(me - 1, 'devant');
  add(me + 1, 'derriere');
  if (relPos && pick.size < 6) add(relPos - 1, 'relegation');

  const cumul = (id: string) => {
    let pts = 0;
    const out = [0];
    const dated: { date: IsoDate; points: number }[] = [];
    for (const f of fixtures.filter((x) => x.result && (x.homeId === id || x.awayId === id)).sort((a, b2) => a.date.localeCompare(b2.date))) {
      const r = f.result!;
      const us = f.homeId === id ? r.homeGoals : r.awayGoals, them = f.homeId === id ? r.awayGoals : r.homeGoals;
      pts += us > them ? win : us === them ? comp.rules.pointsForDraw : 0;
      out.push(pts);
      dated.push({ date: f.date, points: pts });
    }
    return { out, dated };
  };
  const series: RaceSeries[] = [...pick.entries()].map(([id, role]) => {
    const club = c.world.clubs[id]!;
    const position = rows.findIndex((r) => r.clubId === id) + 1;
    // La courbe finit sur les points du classement (pénalités comprises).
    const { out: pts, dated } = cumul(id);
    const pen = rows[position - 1]!.points - pts.at(-1)!;
    if (pen) { pts[pts.length - 1] = pts.at(-1)! + pen; if (dated.length) dated[dated.length - 1]!.points += pen; }
    return { clubId: id, name: club.name, short: club.shortName, role, position, points: pts, dated };
  }).sort((a, b2) => a.position - b2.position);

  const ids = new Set(series.map((s) => s.clubId));
  const upcoming = fixtures.filter((f) => !f.result && f.date >= c.world.currentDate).sort((a, b2) => a.date.localeCompare(b2.date));
  const firstDate = upcoming.find((f) => f.homeId === c.clubId || f.awayId === c.clubId)?.date ?? upcoming[0]?.date;
  const round = firstDate ? upcoming.filter((f) => Math.abs(Date.parse(f.date) - Date.parse(firstDate)) <= 3 * 86_400_000 && (ids.has(f.homeId) || ids.has(f.awayId))) : [];
  const next = round.map((f) => ({ date: f.date, home: c.world.clubs[f.homeId]!.name, away: c.world.clubs[f.awayId]!.name, mine: f.homeId === c.clubId || f.awayId === c.clubId }))
    .sort((a, b2) => Number(b2.mine) - Number(a.mine));

  return {
    position: me + 1, points: mine.points, played: mine.played, total: Math.round(total), remaining, maxPoints: mine.points + remaining * win,
    objective: { position: objPos, label: b.objective.label, gap: mine.points - rows[objPos - 1]!.points },
    safety: relPos ? (me + 1 < relPos ? mine.points - rows[relPos - 1]!.points : mine.points - rows[relPos - 2]!.points) : null,
    leaderGap: rows[0]!.points - mine.points,
    series, next, size, relegated,
  };
}
