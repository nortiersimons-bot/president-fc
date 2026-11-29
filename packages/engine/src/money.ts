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

const formatter = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

/** Affichage lisible, arrondi à l'euro : « 1 234 567 € ». */
export function formatEuros(value: Cents): string {
  return formatter.format(Math.round(value / 100));
}
