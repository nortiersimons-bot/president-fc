/**
 * Ordres de grandeur économiques, calibrés sur le football belge (estimations du jeu).
 *
 * Sources principales (consultées le 29/11/2026) :
 * - Droits TV 2023-24 : environ 96 M€ versés à la D1 et à la D2. Club Brugge en a reçu 11,9 M€,
 *   la plupart des clubs de D1 entre 3 et 5 M€ et les clubs de D2 entre 0,25 et 0,77 M€
 *   (DH, 04/10/2024).
 * - Comptes 2024-25 : chiffre d'affaires de Genk de 102,9 M€, dont 57 M€ de transferts
 *   (Sporza, 17/11/2025). Les pertes cumulées de la D1 sont de 70 M€, et les actionnaires
 *   comblent régulièrement les pertes (L'Avenir, 12/02/2026 ; Inside World Football, 14/02/2025).
 * - Mercato belge : du 15 juin au 6 septembre en été, du 7 janvier au 3 février en hiver
 *   (DH, 26/12/2024).
 * Les salaires, les affluences et les prix des places sont des estimations du jeu, sans source
 * officielle par club. Les valeurs exactes de chaque club restent fictives.
 */
import { cents, type Cents } from '../money.ts';
import { econ, step as moneyStep, u, unit } from '../world/context.ts';

// Hors Belgique (phase 3C), chaque barème est multiplié par l'échelle de la ligue (world/context.ts).

/** Arrondit un montant en euros au multiple de `step` euros, en centimes. */
export function roundEuros(eurosValue: number, step = 100): Cents {
  // Le pas est un pas du modèle en euros : il devient un pas rond dans la devise des comptes (3D).
  const s = moneyStep(step);
  return cents(Math.max(0, Math.round(eurosValue / s)) * s * 100);
}

/** Facteur de « richesse » d'un club selon sa réputation (0,35 à 1,25 environ). */
export function wealthFactor(reputation: number): number {
  return 0.35 + (reputation / 100) * 0.9;
}

/**
 * Salaire mensuel brut d'un joueur. Visé, pour toute la masse salariale des joueurs :
 * environ 25 M€ par an pour un grand club, 6 à 10 M€ en D1, 1,5 à 3 M€ en D2.
 */
export function playerWageEuros(ability: number, age: number, clubReputation: number, level: number): number {
  const x = ability - 12;
  const base = 41_000 * Math.exp(0.17 * x + 0.025 * Math.max(0, x) ** 2);
  const youth = age <= 19 ? 0.35 : age <= 21 ? 0.6 : 1;
  // Hors D1, sans les droits TV de la première division, les salaires sont bien plus bas.
  const division = level === 1 ? 1.55 : level === 2 ? 0.5 : 0.22;
  const w = econ().wage;
  return Math.max(u(1_800) * Math.min(1, w / unit()), base * youth * wealthFactor(clubReputation) * division * w);
}

export function playerWage(ability: number, age: number, clubReputation: number, level: number): Cents {
  return roundEuros(playerWageEuros(ability, age, clubReputation, level), 100);
}

/**
 * Échelle des valeurs marchandes, calée sur les valeurs Transfermarkt des effectifs belges citées par
 * Voetbalkrant le 18/08/2026 : Club Brugge 193,1 M€, Union 118,2 M€, Genk 109,5 M€, Anderlecht 83,4 M€.
 * Le facteur est l'ajustement des moindres carrés entre ces totaux et ceux des effectifs générés.
 */
export const MARKET_VALUE_SCALE = 2.7;

/**
 * Valeur marchande d'un joueur. Ordres de grandeur : un titulaire d'un grand club belge vaut
 * 8 à 30 M€, un titulaire moyen de D1 de 1,5 à 5 M€, un joueur de D2 de 150 000 € à 1 M€.
 */
export function marketValueEuros(ability: number, potential: number, age: number, monthsLeft: number): number {
  let v = MARKET_VALUE_SCALE * 1_000_000 * Math.exp(0.45 * (ability - 12));
  // Les jeunes valent pour leur potentiel ; après 29 ans, la valeur fond.
  if (age <= 23) v *= 1 + Math.min(4, Math.max(0, potential - ability)) * (0.22 - (age - 17) * 0.025);
  if (age >= 30) v *= Math.max(0.15, 1 - (age - 29) * 0.17);
  // Un contrat qui s'achève fait chuter le prix (le joueur peut partir libre).
  if (monthsLeft <= 6) v *= 0.35;
  else if (monthsLeft <= 12) v *= 0.65;
  return u(Math.max(25_000, v));
}

export function marketValue(ability: number, potential: number, age: number, monthsLeft: number): Cents {
  const v = marketValueEuros(ability, potential, age, monthsLeft);
  const e = v / unit();
  const step = e >= 1_000_000 ? 50_000 : e >= 100_000 ? 5_000 : 1_000;
  return roundEuros(v, step);
}

/**
 * Droits TV annuels. La D1 se partage environ 90 M€ et la D2 environ 6 M€. La répartition suit
 * surtout le classement sur cinq ans (ici la réputation) et le dernier classement.
 */
export function tvRightsEuros(level: number, reputation: number, lastRankShare: number): number {
  const k = econ().revenue;
  if (level === 1) return k * (1_800_000 + Math.pow(reputation / 100, 2.2) * 11_000_000 + lastRankShare * 1_000_000);
  if (level === 2) return k * (200_000 + (reputation / 50) * 300_000 + lastRankShare * 250_000);
  return k * 30_000;
}

/** Sponsoring annuel (maillot, stade, partenaires). */
export function sponsorshipEuros(level: number, reputation: number): number {
  const base = level === 1 ? 900_000 : level === 2 ? 250_000 : 60_000;
  return econ().revenue * base * Math.exp(reputation * 0.032);
}

/** Prix par défaut d'une place au match et d'un abonnement (17 matchs à domicile en D1). */
export function defaultTicketPrices(level: number, reputation: number): { matchday: Cents; seasonTicket: Cents } {
  const match = referenceMatchPrice(level, reputation);
  const homeGames = level === 1 ? 17 : 15;
  return { matchday: roundEuros(match, 1), seasonTicket: roundEuros(match * homeGames * 0.72, 5) };
}

/** Prix de référence que le public juge « normal » pour ce club. */
export function referenceMatchPrice(level: number, reputation: number): number {
  return econ().ticket * (level === 1 ? 14 + reputation * 0.17 : level === 2 ? 9 + reputation * 0.08 : 7);
}

/**
 * Demande de places : base selon la réputation, ajustée par le prix (élasticité modérée),
 * l'affiche et la forme. Renvoie un taux de remplissage entre 0,1 et 1.
 */
export function demandRate(reputation: number, priceRatio: number, opponentReputation: number, form: number): number {
  const base = 0.22 + reputation * 0.0065;
  const price = Math.pow(Math.max(0.3, priceRatio), -0.65);
  const poster = 1 + (opponentReputation - 50) * 0.003;
  const mood = 1 + form * 0.03;
  return Math.min(1, Math.max(0.1, base * price * poster * mood));
}

/** Dépense moyenne par spectateur (buvette, boutique) en euros. */
export function spendPerFan(level: number): number {
  return econ().ticket * (level === 1 ? 6 : 3.5);
}

/** Frais de fonctionnement mensuels : stade, centre de formation, déplacements, administration. */
export function operatingCostsEuros(level: number, reputation: number, capacity: number): number {
  const base = level === 1 ? 180_000 : level === 2 ? 30_000 : 10_000;
  return econ().revenue * (base * Math.exp(reputation * 0.015) + capacity * 2.5);
}

/** Trésorerie de départ. */
export function initialCashEuros(level: number, reputation: number): number {
  return econ().revenue * (level === 1 ? 1_500_000 : level === 2 ? 300_000 : 100_000) * Math.exp(reputation * 0.025);
}

/** Primes de coupe par tour atteint (estimations, en euros du modèle : multiplier par `unit()`). */
export const CUP_PRIZE_EUROS = [20_000, 40_000, 75_000, 150_000, 300_000, 600_000, 1_000_000];

/** Taux annuel des intérêts sur un découvert de trésorerie. */
export const OVERDRAFT_RATE = 0.06;
