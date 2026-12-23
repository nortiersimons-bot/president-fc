/**
 * La pyramide française : neuf niveaux, de la première division de district à la Ligue 1. Le bas de la pyramide est
 * relevé dans toutes les ligues, mais une partie ne garde que celui de la sienne (`garderLigues`) : les clubs de Régional 1
 * des autres ligues attendent dans leur réservoir, d'où le meilleur monte chaque été.
 */
import { Rng } from '../rng.ts';
import { LEVEL_STRENGTH } from './build.ts';
import { CLUB_COLORS } from '../world/names.ts';
import { SERIES_FRANCE } from './france2026.ts';
import type { LigueFrance, Pyramid, PyramidClub } from './types.ts';

/** Club français tel que relevé. */
export interface ClubFrance {
  id: string; n: string; s: string;
  /** Équipe réserve, et l'équipe au-dessus d'elle. */
  b?: number; parent?: string;
  /** Ligue régionale. */
  p?: string;
  /** Force et couleurs des clubs professionnels. */
  f?: number; c?: string[];
  /** Position de sa commune (latitude, longitude). */
  o?: number[];
  /** Places du stade. */
  cap?: number;
}

/** Les ligues où l'on peut reprendre un club sous le National 2. */
export const LIGUES_JOUEES = [...new Set(SERIES_FRANCE.flatMap((s) => s.province ?? []))];
export const enFrance = (x: { pyramid: Pyramid } | Pyramid): boolean => ('pyramid' in x ? x.pyramid : x).pays === 'FR';

const PLACES_STADE = new Map(SERIES_FRANCE.flatMap((s) => s.clubs).filter((c) => c.cap).map((c) => [c.id, c.cap!]));
/** Places du stade d'un club français, quand on les connaît. */
export const placesFrance = (id: string): number | undefined => PLACES_STADE.get(id);

export function creerPyramideFrance(seed: string, year = 2026): Pyramid {
  const rng = Rng.fromSeed(`pyramide:FR:${seed}:${year}`), pyr: Pyramid = { year, pays: 'FR', series: {}, clubs: {}, rounds: {}, reservoir: {} };
  for (const s of SERIES_FRANCE) {
    pyr.series[s.id] = { id: s.id, level: s.level, name: s.name, wing: s.level <= 2 ? 'PRO' : 'FFA', ...(s.province ? { province: s.province } : {}), clubIds: s.clubs.map((c) => c.id) };
    for (const c of s.clubs) pyr.clubs[c.id] = clubFrancais(c, s.level, rng);
  }
  return pyr;
}

function clubFrancais(c: ClubFrance, level: number, rng: Rng): PyramidClub {
  const tire = LEVEL_STRENGTH[level]! + rng.normal(0, 0.55) - (c.b ? 0.35 : 0);
  return {
    id: c.id, name: c.n, short: c.s, strength: Math.round((c.f ?? tire) * 100) / 100, wing: 'FFA',
    colors: (c.c as [string, string] | undefined) ?? Rng.fromSeed(`couleurs:${c.parent ?? c.id}`).pick(CLUB_COLORS),
    ...(c.p ? { province: c.p as LigueFrance } : {}), ...(c.o ? { lat: c.o[0]!, lon: c.o[1]! } : {}), ...(c.parent ? { reserveOf: c.parent } : {}),
  };
}

/**
 * Au départ d'une partie : seul le bas de la pyramide des ligues demandées est joué. Treize ligues entières pèseraient
 * plus de deux mille clubs dans la sauvegarde et dans chaque été.
 */
export function garderLigues(pyr: Pyramid, clubs: (string | null | undefined)[]): Pyramid {
  const ligues = new Set(clubs.map((id) => (id ? pyr.clubs[id]?.province : undefined))), out: Pyramid = { ...pyr, series: {}, clubs: {}, reservoir: { ...pyr.reservoir } };
  for (const s of Object.values(pyr.series)) {
    const joue = !s.province || ligues.has(s.province);
    if (joue) out.series[s.id] = s;
    else if (s.level === 6) out.reservoir[s.province!] = [...(out.reservoir[s.province!] ?? []), ...s.clubIds];
    if (joue || s.level === 6) for (const id of s.clubIds) out.clubs[id] = pyr.clubs[id]!;
  }
  return out;
}
