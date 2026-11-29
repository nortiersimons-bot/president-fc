import type { IsoDate } from './types.ts';

/** Calculs de dates en UTC, sans dépendre du fuseau de l'appareil. */

export function parseDate(d: IsoDate): number {
  const t = Date.parse(`${d}T00:00:00Z`);
  if (Number.isNaN(t)) throw new RangeError(`Date invalide : ${d}`);
  return t;
}

export function formatDate(t: number): IsoDate {
  return new Date(t).toISOString().slice(0, 10);
}

export function addDays(d: IsoDate, days: number): IsoDate {
  return formatDate(parseDate(d) + days * 86_400_000);
}

export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((parseDate(b) - parseDate(a)) / 86_400_000);
}

/** 0 = dimanche … 6 = samedi. */
export function weekday(d: IsoDate): number {
  return new Date(parseDate(d)).getUTCDay();
}

/** Âge en années entières à une date donnée. */
export function ageAt(birthDate: IsoDate, on: IsoDate): number {
  const [by, bm, bd] = birthDate.split('-').map(Number) as [number, number, number];
  const [y, m, d] = on.split('-').map(Number) as [number, number, number];
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age--;
  return age;
}
