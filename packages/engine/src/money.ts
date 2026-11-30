import { worldCurrency } from './world/context.ts';
/**
 * Montants en centimes d'euro, toujours entiers.
 * Aucun nombre à virgule n'entre dans la comptabilité : pas d'erreur d'arrondi.
 */

declare const centsBrand: unique symbol;
export type Cents = number & { readonly [centsBrand]: true };

export function cents(value: number): Cents {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Montant non entier ou hors limites : ${value}`);
  }
  return value as Cents;
}

/** Convertit des euros (éventuellement décimaux) en centimes, arrondi au centime. */
export function euros(value: number): Cents {
  return cents(Math.round(value * 100));
}

export function addCents(...values: readonly Cents[]): Cents {
  let total = 0;
  for (const v of values) total += v;
  return cents(total);
}

export function subCents(a: Cents, b: Cents): Cents {
  return cents(a - b);
}

/**
 * Répartit un montant en n parts entières dont la somme est exactement le total
 * (utile pour un échéancier : 10 € en 3 = 3,34 + 3,33 + 3,33).
 */
export function splitCents(total: Cents, parts: number): Cents[] {
  if (!Number.isInteger(parts) || parts <= 0) throw new RangeError(`Nombre de parts invalide : ${parts}`);
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const base = Math.floor(abs / parts);
  const remainder = abs - base * parts;
  const out: Cents[] = [];
  for (let i = 0; i < parts; i++) out.push(cents(sign * (base + (i < remainder ? 1 : 0))));
  return out;
}

const formatters = new Map<string, Intl.NumberFormat>();

/** Symbole court de chaque devise des comptes (affichage compact : « 12,4 M ARS »). */
export const CURRENCY_SYMBOL: Record<string, string> = { EUR: '€', ARS: 'ARS', MXN: 'MXN', MAD: 'MAD', JPY: '¥', NZD: 'NZ$', USD: 'USD' };
export const currencySymbol = (c = worldCurrency()) => CURRENCY_SYMBOL[c] ?? c;

/**
 * Affichage lisible, arrondi à l'unité : « 1 234 567 € ». Les montants des comptes sont des centièmes
 * de la devise des comptes du monde actif (euros en Belgique, pesos en Argentine…).
 */
export function formatEuros(value: Cents | number, currency = worldCurrency()): string {
  let f = formatters.get(currency);
  if (!f) {
    f = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
    formatters.set(currency, f);
  }
  return `${f.format(Math.round(value / 100))}\u00a0${currencySymbol(currency)}`;
}

/**
 * Montant compact en unités de la devise des comptes : « 12,4 M€ », « 850 k€ », « 1,3 Md ARS », « 420 € ».
 * Le symbole collé (« M€ ») reste pour l'euro ; les autres devises sont séparées (« 12,4 M MXN »).
 */
export function formatCompact(major: number, currency = worldCurrency()): string {
  const sym = currencySymbol(currency);
  const glue = sym === '€' ? '' : ' ';
  const s = major < 0 ? '−' : '';
  const a = Math.abs(major);
  if (a >= 1e9) return `${s}${(a / 1e9).toLocaleString('fr-BE', { maximumFractionDigits: a >= 1e11 ? 0 : 1 })} Md${glue}${sym}`;
  if (a >= 1e6) return `${s}${(a / 1e6).toLocaleString('fr-BE', { maximumFractionDigits: a >= 1e8 ? 0 : 1 })} M${glue}${sym}`;
  if (a >= 1e3) return `${s}${Math.round(a / 1e3).toLocaleString('fr-BE')} k${glue}${sym}`;
  return `${s}${Math.round(a).toLocaleString('fr-BE')} ${sym}`;
}
