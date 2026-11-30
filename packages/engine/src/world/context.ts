/**
 * Contexte du monde actif (phase 3C, ADR 0008) : pays de la ligue, échelle économique et décalage
 * d'affichage du calendrier. Les barèmes économiques (economy.ts) et les dates affichées en dépendent.
 *
 * Le contexte est lié au monde à sa création, au chargement d'une sauvegarde et à chaque avance du
 * temps (`bindWorld`). Une seule partie est active à la fois dans l'application.
 */
import type { World } from './types.ts';
import { addDays } from './dates.ts';

export interface WorldEconomy {
  /** Échelle des recettes et frais (droits TV, sponsoring, fonctionnement, trésorerie de départ). */
  revenue: number;
  /** Échelle des prix des places par rapport à la Belgique. */
  ticket: number;
  /** Échelle des salaires (joueurs et responsables). */
  wage: number;
}

const BELGIUM: WorldEconomy = { revenue: 1, ticket: 1, wage: 1 };

let economy: WorldEconomy = BELGIUM;
let shift = 0;
let country = 'BEL';

/** Pays de la ligue du monde (code FIFA). */
export function worldCountry(world?: World): string {
  return world ? world.country ?? 'BEL' : country;
}

export function isBelgianWorld(world: World): boolean {
  return (world.country ?? 'BEL') === 'BEL';
}

export function bindWorld(world: World): void {
  economy = world.economy ?? BELGIUM;
  shift = world.calendarShift ?? 0;
  country = world.country ?? 'BEL';
}

export function econ(): WorldEconomy {
  return economy;
}

/** Décalage (jours) entre la date interne et la date réelle affichée. */
export function displayShift(): number {
  return shift;
}

/** Date réelle affichée pour une date interne. */
export function displayIso(d: string): string {
  return shift ? addDays(d, shift) : d;
}

/** Date affichée en jj/mm/aaaa. */
export function frDate(d: string | null | undefined): string {
  if (!d) return '–';
  const x = displayIso(d);
  return `${x.slice(8, 10)}/${x.slice(5, 7)}/${x.slice(0, 4)}`;
}

/** Libellé de saison : « 2026-27 », ou l'année civile réelle pour un championnat sur l'année. */
export function seasonName(year: number): string {
  return shift ? String(Number(displayIso(`${year}-12-31`).slice(0, 4))) : `${year}-${String(year + 1).slice(2)}`;
}
