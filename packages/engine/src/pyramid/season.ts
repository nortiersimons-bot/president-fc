/**
 * Calendrier et résultats des séries de la pyramide.
 *
 * Toutes les séries ont un calendrier aller-retour. Les matchs des séries « légères » sont tirés selon la force
 * des clubs ; ceux de la série du joueur sont écrits par le moteur de match complet (voir partie/).
 */
import { Rng } from '../rng.ts';
import { roundRobinPairs, type CalendarBreaks, matchdayDates } from '../competition/schedule.ts';
import { addDays } from '../world/dates.ts';
import type { IsoDate } from '../world/types.ts';
import { lancerSecondePhase, PREMIERE_PHASE, SECONDE_PHASE, TAILLE_REFORME } from './reforme.ts';
import type { LightMatch, LightRound, Pyramid, PyramidSeries } from './types.ts';

const AMATEUR_BREAKS: CalendarBreaks = { internationalSaturdays: [], winterBreak: { from: [12, 20], to: [1, 9] } };
const PRO_BREAKS: CalendarBreaks = {
  internationalSaturdays: [[9, 1], [10, 2], [11, 3], [3, 4]],
  winterBreak: { from: [12, 26], to: [1, 8] },
};

/** Premier week-end de championnat selon le niveau (saison 2026-27 et suivantes, même gabarit). */
export function seasonStart(level: number, year: number): { first: IsoDate; sunday: boolean } {
  if (level === 1) return { first: `${year}-07-25`, sunday: false };
  if (level === 2) return { first: `${year}-08-08`, sunday: false };
  if (level === 3) return { first: `${year}-08-22`, sunday: false };
  if (level <= 5) return { first: `${year}-08-29`, sunday: false };
  return { first: `${year}-09-05`, sunday: true };
}

function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function buildSeriesRounds(series: PyramidSeries, year: number, seed: string): LightRound[] {
  const rng = Rng.fromSeed(`calendrier:${seed}:${year}:${series.id}`);
  const BYE = '__repos__';
  const ids = series.clubIds.length % 2 === 1 ? [...shuffled(rng, series.clubIds), BYE] : shuffled(rng, series.clubIds);
  const pairs = roundRobinPairs(ids).map((r) => r.filter(([h, a]) => h !== BYE && a !== BYE));
  const { first, sunday } = seasonStart(series.level, year);
  const deux = series.phases && series.clubIds.length === TAILLE_REFORME && pairs.length === PREMIERE_PHASE, dates = matchdayDates(first, pairs.length + (deux ? SECONDE_PHASE : 0), series.level <= 2 ? PRO_BREAKS : AMATEUR_BREAKS).map((d) => (sunday ? addDays(d, 1) : d));
  // La seconde phase a déjà ses dates ; ses affiches attendent le classement.
  return dates.map((date, k) => ({ date, matches: (pairs[k] ?? []).map(([h, a]) => [h, a, -1, -1] as LightMatch) }));
}

export function scheduleSeason(pyr: Pyramid, seed: string): void {
  pyr.rounds = {};
  for (const s of Object.values(pyr.series)) pyr.rounds[s.id] = buildSeriesRounds(s, pyr.year, seed);
}

/** Tirage d'un match entre deux équipes de force connue (buts selon une loi de Poisson). */
export function lightScore(rng: Rng, home: number, away: number): [number, number] {
  const diff = home - away;
  const lh = Math.min(4.5, 1.42 * Math.exp(0.32 * diff + 0.06));
  const la = Math.min(4.5, 1.12 * Math.exp(-0.32 * diff));
  return [rng.poisson(lh), rng.poisson(la)];
}

/**
 * Joue les matchs des séries légères jusqu'à `date` incluse.
 * `skip` : séries jouées par le moteur complet (série du joueur).
 */
export function playLightUntil(pyr: Pyramid, date: IsoDate, seed: string, skip: ReadonlySet<string> = new Set()): void {
  for (const [sid, rounds] of Object.entries(pyr.rounds)) {
    if (skip.has(sid)) { lancerSecondePhase(pyr, sid, date); continue; }
    rounds.forEach((round, k) => {
      if (round.date > date) return;
      if (k === PREMIERE_PHASE) lancerSecondePhase(pyr, sid);
      const rng = Rng.fromSeed(`resultat:${seed}:${pyr.year}:${sid}:${k}`);
      for (const m of round.matches) {
        if (m[2] >= 0) continue;
        const [h, a] = lightScore(rng, pyr.clubs[m[0]]!.strength, pyr.clubs[m[1]]!.strength);
        m[2] = h;
        m[3] = a;
      }
    });
  }
}

export interface TableRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  /** Cinq derniers résultats, le plus récent en dernier. */
  form: ('V' | 'N' | 'D')[];
}

export function seriesTable(pyr: Pyramid, seriesId: string): TableRow[] {
  const s = pyr.series[seriesId]!;
  const rows = new Map<string, TableRow>(s.clubIds.map((id) => [id, { clubId: id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0, form: [] }]));
  for (const round of pyr.rounds[seriesId] ?? []) {
    for (const [h, a, hg, ag] of round.matches) {
      if (hg < 0) continue;
      const rh = rows.get(h);
      const ra = rows.get(a);
      if (!rh || !ra) continue;
      rh.played++;
      ra.played++;
      rh.gf += hg;
      rh.ga += ag;
      ra.gf += ag;
      ra.ga += hg;
      if (hg > ag) {
        rh.won++; ra.lost++; rh.points += 3; rh.form.push('V'); ra.form.push('D');
      } else if (hg < ag) {
        ra.won++; rh.lost++; ra.points += 3; rh.form.push('D'); ra.form.push('V');
      } else {
        rh.drawn++; ra.drawn++; rh.points++; ra.points++; rh.form.push('N'); ra.form.push('N');
      }
    }
  }
  const list = [...rows.values()];
  for (const r of list) { r.form = r.form.slice(-5); r.points -= pyr.penalites?.[r.clubId] ?? 0; }
  const refus = new Set(pyr.licenceRefusee ?? []);
  const haut = new Set(pyr.coupure?.[seriesId] ?? []);
  return list.sort((x, y) => Number(refus.has(x.clubId)) - Number(refus.has(y.clubId)) || Number(haut.has(y.clubId)) - Number(haut.has(x.clubId)) || y.points - x.points || y.won - x.won || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.clubId.localeCompare(y.clubId));
}

export function seasonOver(pyr: Pyramid): boolean {
  return Object.values(pyr.rounds).every((rounds) => rounds.every((r) => r.matches.every((m) => m[2] >= 0)));
}

export function lastRoundDate(pyr: Pyramid): IsoDate {
  let last = `${pyr.year}-01-01`;
  for (const rounds of Object.values(pyr.rounds)) for (const r of rounds) if (r.date > last) last = r.date;
  return last;
}
