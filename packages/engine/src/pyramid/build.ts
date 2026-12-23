/**
 * Construction de la pyramide 2026-27 : clubs professionnels (D1, D2) et séries amateurs réelles.
 */
import { Rng } from '../rng.ts';
import { BELGIAN_D1, BELGIAN_D2, levelFromSkill, type RealClub } from '../world/belgium.ts';
import { CLUB_COLORS } from '../world/names.ts';
import { SERIES_2026 } from './data2026.ts';
import { SERIES_PROVINCES } from './provinces2026.ts';
import { placerClubsPro } from './positionsPro.ts';
import type { ClubSeed, Province, ProvinceBelge, Pyramid, PyramidClub, PyramidSeries, Wing } from './types.ts';
import { PROVINCE_WING } from './types.ts';

/** Force moyenne d'une équipe selon le niveau (échelle des attributs, 1 à 20). Réglage du jeu. */
export const LEVEL_STRENGTH: Record<number, number> = { 1: 12.2, 2: 9.9, 3: 9.3, 4: 8.6, 5: 8.0, 6: 7.4, 7: 6.9, 8: 6.4, 9: 5.9 };

/** Nom des niveaux, pour l'affichage. */
export const LEVEL_LABELS: Record<number, string> = {
  1: 'Pro League', 2: 'Challenger Pro League', 3: 'Division 1', 4: 'Division 2', 5: 'Division 3',
  6: 'Provinciale 1', 7: 'Provinciale 2', 8: 'Provinciale 3', 9: 'Provinciale 4',
};

/** Centres approximatifs des provinces, pour rattacher les clubs nationaux à une province. */
const PROVINCE_CENTERS: Record<ProvinceBelge, [number, number]> = {
  ANT: [51.22, 4.6], LIM: [50.98, 5.45], OVL: [51.03, 3.82], WVL: [51.04, 3.08], VBR: [50.88, 4.5],
  LG: [50.5, 5.72], HT: [50.47, 3.95], NA: [50.33, 4.85], LX: [49.95, 5.45], BW: [50.7, 4.5],
};

export function nearestProvince(lat: number, lon: number, wing: 'VV' | 'FFA'): Province {
  let best: Province = wing === 'VV' ? 'VBR' : 'BW';
  let bestD = Infinity;
  for (const [p, [la, lo]] of Object.entries(PROVINCE_CENTERS) as [Province, [number, number]][]) {
    if (PROVINCE_WING[p] !== wing) continue;
    const d = (la - lat) ** 2 + ((lo - lon) * 0.63) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function proWing(c: RealClub): 'VV' | 'FFA' {
  return c.region === 'flandre' ? 'VV' : 'FFA';
}

/** Couleurs inconnues pour la plupart des clubs amateurs : tirées de façon stable (jamais présentées comme réelles). */
function seededColors(id: string): [string, string] {
  const rng = Rng.fromSeed(`couleurs:${id}`);
  return rng.pick(CLUB_COLORS);
}

export function createPyramid(seed: string, year = 2026): Pyramid {
  const rng = Rng.fromSeed(`pyramide:${seed}:${year}`);
  const clubs: Record<string, PyramidClub> = {};
  const series: Record<string, PyramidSeries> = {};

  const addPro = (id: string, level: number, name: string, list: RealClub[]) => {
    series[id] = { id, level, name, wing: 'PRO', clubIds: list.map((c) => c.id) };
    for (const c of list) {
      clubs[c.id] = {
        id: c.id, name: c.name, short: c.shortName, colors: c.colors, wing: proWing(c),
        strength: c.level ?? levelFromSkill(c.skill),
        ...(c.reserveOf ? { reserveOf: c.reserveOf, u23: true } : {}),
      };
    }
  };
  addPro('PRO1', 1, 'Jupiler Pro League', BELGIAN_D1);
  addPro('PRO2', 2, 'Challenger Pro League', BELGIAN_D2);

  for (const s of [...SERIES_2026, ...SERIES_PROVINCES]) {
    series[s.id] = { id: s.id, level: s.level, name: s.name, wing: s.wing, ...(s.province ? { province: s.province } : {}), clubIds: s.clubs.map((c) => c.id) };
    for (const c of s.clubs) clubs[c.id] = amateurClub(c, s.level, s.wing as 'VV' | 'FFA', s.province, rng);
  }
  const pyr: Pyramid = { year, series, clubs, rounds: {}, reservoir: {} };
  placerClubsPro(pyr);
  return pyr;
}

export function amateurClub(c: ClubSeed, level: number, wing: 'VV' | 'FFA', province: Province | undefined, rng: Rng): PyramidClub {
  const reserve = c.b || c.u23;
  const prov = province ?? (c.lat !== undefined && c.lon !== undefined ? nearestProvince(c.lat, c.lon, wing) : undefined);
  const strength = LEVEL_STRENGTH[level]! + rng.normal(0, 0.55) - (c.b ? 0.35 : 0);
  return {
    id: c.id,
    name: c.n,
    short: c.s,
    strength: Math.round(strength * 100) / 100,
    colors: seededColors(c.id),
    wing,
    ...(prov ? { province: prov } : {}),
    ...(c.lat !== undefined && c.lon !== undefined ? { lat: c.lat, lon: c.lon } : {}),
    ...(reserve && c.parent ? { reserveOf: c.parent } : {}),
    ...(c.u23 ? { u23: true } : {}),
  };
}

export function seriesOf(pyr: Pyramid, clubId: string): PyramidSeries | undefined {
  return Object.values(pyr.series).find((s) => s.clubIds.includes(clubId));
}

export function levelOf(pyr: Pyramid, clubId: string): number | undefined {
  return seriesOf(pyr, clubId)?.level;
}

/** Provinces dont les séries provinciales sont relevées. */
export function surveyedProvinces(pyr: Pyramid): Province[] {
  return [...new Set(Object.values(pyr.series).map((s) => s.province).filter((p): p is Province => !!p))];
}

/** Clubs qu'un président peut reprendre : pas d'équipe B ni U23. */
export function takeoverCandidates(pyr: Pyramid, seriesId: string): PyramidClub[] {
  return pyr.series[seriesId]!.clubIds.map((id) => pyr.clubs[id]!).filter((c) => !c.reserveOf && !c.u23);
}

export type { Wing };
