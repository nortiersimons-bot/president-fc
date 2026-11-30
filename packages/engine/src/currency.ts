/**
 * Montants multi-devises et taux de change (phase 3B, ADR 0004).
 *
 * Un montant est un entier en unités mineures avec son code ISO 4217. On n'additionne ni ne compare jamais
 * deux devises différentes : on convertit d'abord, à un taux daté qu'on garde avec l'opération.
 *
 * Taux de départ (réels) :
 * - devises cotées par la BCE : taux de référence de l'euro du 19/11/2026 ;
 * - dirham marocain : cours de référence de Bank Al-Maghrib du 11/11/2026 (10,892 MAD pour 1 €) ;
 *   le dirham suit un panier 60 % euro, 40 % dollar (régime de change de Bank Al-Maghrib) ;
 * - peso argentin : cotation EUR/ARS du 30/11/2026 (1 750,56 ARS pour 1 €) ;
 * - parités fixes légales (franc CFA, franc CFP, mark convertible, escudo, dobra, franc comorien)
 *   et ancrages officiels au dollar (dirham des Émirats, riyal saoudien, dollar des Caraïbes orientales…).
 * Variation ensuite (choix de Simon, 30/11 : « taux réels puis variation ») : pas mensuel log-normal
 * déterministe. Les volatilités annuelles et les dérives sont des ESTIMATIONS du jeu (ordres de grandeur
 * historiques face à l'euro), pas des prévisions.
 * Une devise sans taux réel connu n'a pas de taux : la convertir lève une erreur (pas de taux inventé).
 */
import { Rng, deriveSeed } from './rng.ts';
import { bindWorld } from './world/context.ts';
import type { IsoDate, World } from './world/types.ts';

export type CurrencyCode = string;

export interface Money { minor: number; currency: CurrencyCode }

/** Décimales ISO 4217 qui diffèrent de 2. */
const MINOR_DIGITS: Record<string, number> = {
  JPY: 0, KRW: 0, CLP: 0, PYG: 0, VND: 0, ISK: 0, XOF: 0, XAF: 0, XPF: 0, KMF: 0, GNF: 0, RWF: 0, UGX: 0, VUV: 0, DJF: 0, BIF: 0,
  BHD: 3, JOD: 3, KWD: 3, OMR: 3, IQD: 3, LYD: 3, TND: 3,
};
export const minorDigits = (c: CurrencyCode): number => MINOR_DIGITS[c] ?? 2;

export function money(minor: number, currency: CurrencyCode): Money {
  if (!Number.isSafeInteger(minor)) throw new RangeError(`Montant non entier ou hors limites : ${minor} ${currency}`);
  if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError(`Code devise invalide : ${currency}`);
  return { minor, currency };
}

/** Montant à partir d'unités majeures (euros, yens…), arrondi à l'unité mineure. */
export function fromMajor(major: number, currency: CurrencyCode): Money {
  return money(roundHalfAway(major * 10 ** minorDigits(currency)), currency);
}
export const toMajor = (m: Money): number => m.minor / 10 ** minorDigits(m.currency);

/** Arrondi au plus proche, les demis s'éloignant de zéro (−2,5 → −3), identique pour gains et pertes. */
export function roundHalfAway(x: number): number {
  const r = Math.round(Math.abs(x) + 1e-9);
  return x < 0 ? -r : r;
}

function same(a: Money, b: Money): void {
  if (a.currency !== b.currency) throw new Error(`Devises différentes (${a.currency} et ${b.currency}) : convertir d’abord`);
}
export function addMoney(a: Money, b: Money): Money { same(a, b); return money(a.minor + b.minor, a.currency); }
export function subMoney(a: Money, b: Money): Money { same(a, b); return money(a.minor - b.minor, a.currency); }
export function compareMoney(a: Money, b: Money): number { same(a, b); return Math.sign(a.minor - b.minor); }

export function formatMoney(m: Money, opts: { decimals?: boolean } = {}): string {
  const d = opts.decimals ? minorDigits(m.currency) : 0;
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: m.currency, minimumFractionDigits: d, maximumFractionDigits: d }).format(toMajor(m));
  } catch {
    return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d }).format(toMajor(m))} ${m.currency}`;
  }
}

/* ---------- Taux ---------- */

/** Taux réels de départ : unités de devise pour 1 €. */
export const FX_BASE: { date: IsoDate; perEur: Record<string, number> } = {
  date: '2026-11-19',
  perEur: {
    USD: 1.0992, JPY: 175.84, GBP: 0.83581, CHF: 0.9262, MXN: 20.7946, NZD: 1.989, BRL: 6.4765, KRW: 1460.23, CNY: 7.328, AUD: 1.6378,
    ZAR: 18.9948, CAD: 1.5719, SGD: 1.4176, INR: 102.55, IDR: 20073.1, ILS: 3.6149, MYR: 4.5205, PHP: 70.014, THB: 37.268,
    TRY: 55.4737, CZK: 24.427, DKK: 7.4742, HUF: 369.43, ISK: 137.2, NOK: 10.6475, PLN: 4.417, RON: 5.3473, SEK: 11.147,
    HKD: 8.6239, ARS: 1750.56, MAD: 10.892,
  },
};

/** Parités fixes et ancrages officiels : devise → [devise d'ancrage, unités pour 1 unité d'ancrage]. */
export const FX_PEGS: Record<string, [CurrencyCode, number]> = {
  XOF: ['EUR', 655.957], XAF: ['EUR', 655.957], XPF: ['EUR', 119.331742], KMF: ['EUR', 491.96775], CVE: ['EUR', 110.265], BAM: ['EUR', 1.95583], STN: ['EUR', 24.5],
  AED: ['USD', 3.6725], SAR: ['USD', 3.75], QAR: ['USD', 3.64], BHD: ['USD', 0.376], OMR: ['USD', 0.3845], JOD: ['USD', 0.709],
  PAB: ['USD', 1], BSD: ['USD', 1], BMD: ['USD', 1], BBD: ['USD', 2], BZD: ['USD', 2], KYD: ['USD', 0.833333], XCD: ['USD', 2.7],
  AWG: ['USD', 1.79], XCG: ['USD', 1.79], DJF: ['USD', 177.721], ERN: ['USD', 15],
  LSL: ['ZAR', 1], NAD: ['ZAR', 1], SZL: ['ZAR', 1], BTN: ['INR', 1], GIP: ['GBP', 1], BND: ['SGD', 1],
};

/** Dirham marocain : panier 60 % euro, 40 % dollar. */
const MAD_BASKET = { eur: 0.6, usd: 0.4 } as const;

/** Volatilité annuelle face à l'euro et dérive annuelle (dépréciation) : estimations du jeu. */
export const FX_DYNAMICS: Record<string, { vol: number; drift?: number }> = {
  USD: { vol: 0.08 }, JPY: { vol: 0.1 }, GBP: { vol: 0.06 }, CHF: { vol: 0.06 }, MXN: { vol: 0.13 }, NZD: { vol: 0.1 }, BRL: { vol: 0.15, drift: 0.03 },
  KRW: { vol: 0.09 }, CNY: { vol: 0.06 }, AUD: { vol: 0.1 }, ZAR: { vol: 0.14, drift: 0.03 }, CAD: { vol: 0.08 }, SGD: { vol: 0.05 }, INR: { vol: 0.07, drift: 0.02 },
  IDR: { vol: 0.08, drift: 0.02 }, ILS: { vol: 0.08 }, MYR: { vol: 0.07 }, PHP: { vol: 0.07 }, THB: { vol: 0.07 }, TRY: { vol: 0.12, drift: 0.25 },
  CZK: { vol: 0.04 }, DKK: { vol: 0.005 }, HUF: { vol: 0.07 }, ISK: { vol: 0.07 }, NOK: { vol: 0.08 }, PLN: { vol: 0.05 }, RON: { vol: 0.03 }, SEK: { vol: 0.06 },
  ARS: { vol: 0.15, drift: 0.25 },
};

export interface FxState {
  /** Date du dernier pas de variation. */
  asOf: IsoDate;
  /** Taux des devises flottantes (et du rapport de change de HKD et MAD), unités pour 1 €. */
  perEur: Record<string, number>;
  /** Taux en début de chaque mois (36 derniers mois), pour les opérations datées et les graphiques. */
  history: { date: IsoDate; perEur: Record<string, number> }[];
}

export function initFx(date: IsoDate): FxState {
  return { asOf: date, perEur: { ...FX_BASE.perEur }, history: [{ date, perEur: { ...FX_BASE.perEur } }] };
}

export function fxOf(world: World): FxState {
  return (world.fx ??= initFx(world.currentDate));
}

function ratesAt(world: World, date?: IsoDate): Record<string, number> {
  const fx = fxOf(world);
  if (!date || date >= fx.asOf) return fx.perEur;
  // Le dernier taux connu à la date demandée (taux du début de mois).
  for (let i = fx.history.length - 1; i >= 0; i--) if (fx.history[i]!.date <= date) return fx.history[i]!.perEur;
  return fx.history[0]?.perEur ?? fx.perEur;
}

function perEurFrom(rates: Record<string, number>, c: CurrencyCode, depth = 0): number | null {
  if (c === 'EUR') return 1;
  if (depth > 3) return null;
  if (c === 'MAD') {
    const usd = rates.USD;
    const base = FX_BASE.perEur.MAD! * (MAD_BASKET.eur + MAD_BASKET.usd / FX_BASE.perEur.USD!);
    return usd ? base / (MAD_BASKET.eur + MAD_BASKET.usd / usd) : null;
  }
  if (rates[c] !== undefined) return rates[c]!;
  const peg = FX_PEGS[c];
  if (peg) {
    const anchor = perEurFrom(rates, peg[0], depth + 1);
    return anchor === null ? null : anchor * peg[1];
  }
  return null;
}

/** Unités de `c` pour 1 € à la date donnée (par défaut : aujourd'hui), ou null sans taux réel connu. */
export function perEur(world: World, c: CurrencyCode, date?: IsoDate): number | null {
  return perEurFrom(ratesAt(world, date), c);
}

export const hasRate = (world: World, c: CurrencyCode) => perEur(world, c) !== null;

export interface Conversion { money: Money; rate: number; date: IsoDate }

/** Convertit un montant à un taux daté. `rate` : unités de la devise cible pour 1 unité de la devise source. */
export function convert(world: World, m: Money, to: CurrencyCode, date: IsoDate = world.currentDate): Conversion {
  if (m.currency === to) return { money: m, rate: 1, date };
  const from = perEur(world, m.currency, date);
  const target = perEur(world, to, date);
  if (from === null || target === null) throw new Error(`Pas de taux réel connu pour ${from === null ? m.currency : to}`);
  const rate = target / from;
  return { money: fromMajor(toMajor(m) * rate, to), rate, date };
}

/** Un pas mensuel de variation des taux, le 1er du mois. Déterministe : graine du monde et mois. */
export function fxMonthly(world: World): void {
  const fx = fxOf(world);
  const d = world.currentDate;
  if (d.slice(8) !== '01' || fx.asOf.slice(0, 7) >= d.slice(0, 7)) return;
  const dt = 1 / 12;
  for (const [c, dyn] of Object.entries(FX_DYNAMICS)) {
    const r = fx.perEur[c];
    if (r === undefined) continue;
    const z = Rng.fromSeed(deriveSeed(world.seed, 'change', c, d)).normal();
    const drift = dyn.drift ?? 0;
    fx.perEur[c] = r * Math.exp((drift - (dyn.vol * dyn.vol) / 2) * dt + dyn.vol * Math.sqrt(dt) * z);
  }
  // HKD reste dans sa bande face au dollar (7,75 à 7,85 HKD pour 1 USD).
  if (fx.perEur.HKD && fx.perEur.USD) fx.perEur.HKD = fx.perEur.USD * Math.min(7.85, Math.max(7.75, fx.perEur.HKD / fx.perEur.USD));
  fx.asOf = d;
  fx.history.push({ date: d, perEur: { ...fx.perEur } });
  if (fx.history.length > 36) fx.history.splice(0, fx.history.length - 36);
}

/** Devise fonctionnelle des comptes d'un club (EUR pour les clubs belges et les sauvegardes antérieures). */
export function clubCurrency(world: World, clubId: string): CurrencyCode {
  return world.clubs[clubId]?.currency ?? 'EUR';
}

/**
 * Indexation annuelle (1er juillet) des barèmes d'une ligue tenue dans une devise à forte dérive
 * (inflation : peso argentin) : l'unité de compte suit la dérive estimée de la devise, pour que les
 * nouveaux salaires, droits TV et prix suivent les prix locaux. Les contrats en cours et la trésorerie
 * restent nominaux : l'inflation les érode, comme dans la réalité. Sans dérive (yen, peso mexicain,
 * dirham, dollar néo-zélandais), rien ne change.
 */
export function indexMoneyUnit(world: World): void {
  const c = world.currency;
  const drift = c ? FX_DYNAMICS[c]?.drift ?? 0 : 0;
  if (!drift || !world.economy?.unit) return;
  world.economy.unit = Math.round(world.economy.unit * Math.exp(drift) * 1e6) / 1e6;
  bindWorld(world);
}
