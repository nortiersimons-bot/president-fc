/**
 * Parties commencées quand seules deux provinces étaient connues : à l'intersaison, les autres provinces arrivent.
 * Les clubs déjà descendus dans une province absente retrouvent une vraie série, en P1.
 */
import { Rng } from '../rng.ts';
import { amateurClub } from './build.ts';
import { fixReserveConflicts } from './moves.ts';
import { SERIES_PROVINCES } from './provinces2026.ts';
import type { Province, Pyramid } from './types.ts';

/** À appeler entre deux saisons, quand le calendrier est vide. Rend les provinces ajoutées. */
export function ajouterProvinces(pyr: Pyramid, seed: string): Province[] {
  if (pyr.pays === 'FR') return [];
  const la = new Set(Object.values(pyr.series).map((s) => s.province)), neuves = new Set<Province>();
  const rng = Rng.fromSeed(`provinces:${seed}`);
  for (const s of SERIES_PROVINCES) {
    if (la.has(s.province)) continue;
    const clubs = s.clubs.filter((c) => !pyr.clubs[c.id]);
    pyr.series[s.id] = { id: s.id, level: s.level, name: s.name, wing: s.wing, province: s.province!, clubIds: clubs.map((c) => c.id) };
    for (const c of clubs) pyr.clubs[c.id] = amateurClub(c, s.level, s.wing as 'VV' | 'FFA', s.province, rng);
    neuves.add(s.province!);
  }
  for (const q of neuves) {
    const series = Object.values(pyr.series).filter((s) => s.province === q);
    for (const id of pyr.reservoir[q] ?? []) {
      // Le descendu prend une place en P1, et le plus faible de chaque étage glisse d'un cran.
      let entre = id;
      for (const niveau of [6, 7, 8, 9]) {
        const etage = series.filter((s) => s.level === niveau); if (!etage.length) break;
        const dernier = !series.some((s) => s.level === niveau + 1);
        const cible = etage.reduce((a, b) => (b.clubIds.length < a.clubIds.length ? b : a));
        const sort = dernier ? null : cible.clubIds.reduce((a, b) => (pyr.clubs[b]!.strength < pyr.clubs[a]!.strength ? b : a));
        cible.clubIds = [...cible.clubIds.filter((x) => x !== sort), entre];
        if (!sort) break;
        entre = sort;
      }
    }
    delete pyr.reservoir[q];
  }
  if (neuves.size) fixReserveConflicts(pyr, []);
  return [...neuves];
}
