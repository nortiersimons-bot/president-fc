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
  /**
   * Unités de la devise des comptes pour 1 € du modèle (phase 3D, ADR 0004) : le taux de change réel au
   * début de la partie, puis indexé chaque saison sur la dérive de la devise (inflation). Absent : 1 (euro).
   */
  unit?: number;
}

const BELGIUM: WorldEconomy = { revenue: 1, ticket: 1, wage: 1 };

let economy: WorldEconomy = BELGIUM;
let shift = 0;
let country = 'BEL';
let currency = 'EUR';
let unitNow = 1;

/** Pays de la ligue du monde (code FIFA). */
export function worldCountry(world?: World): string {
  return world ? world.country ?? 'BEL' : country;
}

export function isBelgianWorld(world: World): boolean {
  return (world.country ?? 'BEL') === 'BEL';
}

export function bindWorld(world: World): void {
  const e = world.economy ?? BELGIUM;
  unitNow = e.unit ?? 1;
  // Les barèmes du modèle sont en euros : l'échelle de la ligue s'y applique avec l'unité de la devise.
  economy = unitNow === 1 ? e : { revenue: e.revenue * unitNow, ticket: e.ticket * unitNow, wage: e.wage * unitNow, unit: unitNow };
  shift = world.calendarShift ?? 0;
  country = world.country ?? 'BEL';
  currency = world.currency ?? 'EUR';
}

/** Échelles du monde actif, unité de la devise comprise (multiplient des barèmes en euros). */
export function econ(): WorldEconomy {
  return economy;
}

/** Devise des comptes du monde actif (EUR en Belgique et dans les sauvegardes antérieures). */
export function worldCurrency(): string {
  return currency;
}

/** Unités de la devise des comptes pour 1 € du modèle (1 en euros). */
export function unit(): number {
  return unitNow;
}

/** Un barème du modèle en euros (ou en centimes), exprimé dans la devise des comptes. Pas d'arrondi. */
export function u(x: number): number {
  return x * unitNow;
}

/**
 * Pas d'arrondi « rond » dans la devise des comptes : un pas du modèle en euros (10 000 €) devient
 * 1, 2 ou 5 fois une puissance de dix (17 584 000 ¥ → 20 000 000 ¥). Inchangé en euros.
 */
export function step(x: number): number {
  if (unitNow === 1 || x <= 0) return x;
  const v = x * unitNow;
  const p = 10 ** Math.floor(Math.log10(v));
  const m = v / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

/** Arrondi d'un montant au pas donné (pas du modèle en euros, adapté à la devise). */
export function roundTo(x: number, euroStep: number): number {
  const s = step(euroStep);
  return Math.round(x / s) * s;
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
