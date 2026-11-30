/**
 * Mise en place des contrats et des comptes, et ouverture de chaque saison financière.
 */
import { FX_DYNAMICS } from '../currency.ts';
import { FOREIGN_DEMAND_BY_COUNTRY } from '../transfer/foreignDemand.ts';
import { roundTo, u } from '../world/context.ts';
import { applyRealDebt } from '../scenario.ts';
import { staffWageBill } from '../staff/staff.ts';
import { calibrateFromAccounts, realAttendanceMultiplier } from './calibrate.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { cents, type Cents } from '../money.ts';
import { ageAt } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Club, Player, World } from '../world/types.ts';
import {
  defaultTicketPrices,
  demandRate,
  initialCashEuros,
  playerWage,
  referenceMatchPrice,
  roundEuros,
  sponsorshipEuros,
  tvRightsEuros,
} from './economy.ts';
import { attendanceMultiplierOf, recordFlow, type ClubFinance } from './ledger.ts';
import { seasonPartners } from './partners.ts';
import { initRealStadiumProjects, stadiumMonthly } from './stadium.ts';
import { attendanceFactor } from './image.ts';

export function divisionLevel(world: World, club: Club): number {
  return world.divisions.find((d) => d.id === club.divisionId)?.level ?? 3;
}

export function isSimulatedClub(world: World, club: Club): boolean {
  return !!world.divisions.find((d) => d.id === club.divisionId)?.simulated;
}

/** Salaire qu'un club proposerait à ce joueur aujourd'hui. */
export function wageFor(world: World, p: Player, club: Club): Cents {
  const base = playerWage(playerAbility(p), ageAt(p.birthDate, world.currentDate), club.reputation, divisionLevel(world, club));
  // Barème remis à l'échelle des rémunérations publiées du club, s'il y a lieu.
  const fin = world.finance[club.id];
  const scale = fin?.calibration?.wageScale ?? fin?.aiWageScale ?? 1;
  return scale === 1 ? base : cents(Math.max(u(100_000), roundTo(base * scale, 10_000)));
}

export function newFinance(world: World, club: Club): ClubFinance {
  const level = divisionLevel(world, club);
  const cash = roundEuros(initialCashEuros(level, club.reputation), 10_000);
  return {
    cash,
    openingEquity: cash,
    capital: cents(0),
    retained: cents(0),
    receivables: [],
    payables: [],
    registrations: {},
    prices: defaultTicketPrices(level, club.reputation),
    seasonTicketHolders: 0,
    tvAnnual: cents(0),
    sponsorAnnual: cents(0),
    budget: { transfers: cents(0), wagesMonthly: cents(0) },
    transferSpent: cents(0),
    capitalThisSeason: cents(0),
    lastRankShare: 0.5,
    history: [],
  };
}

/** Contrats initiaux de tous les joueurs et comptes de tous les clubs. */
export function initFinances(world: World): void {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'contracts'));
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    for (const id of club.playerIds) {
      const p = world.players[id]!;
      const age = ageAt(p.birthDate, world.currentDate);
      const years = age >= 32 ? rng.weighted([1, 2], [3, 1]) : rng.weighted([1, 2, 3, 4], [3, 4, 3, 2]);
      const wage = wageFor(world, p, club);
      p.contract = { wageMonthly: roundEuros((wage / 100) * (0.85 + rng.next() * 0.3), 100), end: `${world.seasonYear + years}-06-30` };
    }
    const f = (world.finance[club.id] = newFinance(world, club));
    if (club.accounts && isSimulatedClub(world, club)) calibrateFromAccounts(world, club, f, club.accounts, divisionLevel(world, club), staffWageBill(world, club));
    else applyRealDebt(world, club, f);
    if (!f.calibration) { const real = realAttendanceMultiplier(club); if (real !== null) f.attendanceMultiplier = real; }
  }
  initRealStadiumProjects(world);
  openFinancialSeason(world);
}

/**
 * Ouverture de la saison (1er juillet) : droits TV et sponsoring de l'année, campagne d'abonnements,
 * budget par défaut. Les recettes d'abonnements sont encaissées en une fois.
 */
/** Part maximale des places vendue en abonnement (règle du jeu). */
export const SEASON_TICKET_SHARE_MAX = 0.85;

export function openFinancialSeason(world: World, humanClubId: string | null = null): void {
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    const f = (world.finance[club.id] ??= newFinance(world, club));
    if (!isSimulatedClub(world, club)) continue;
    const level = divisionLevel(world, club);
    // Ouverture d'un stade ou étape de chantier au 1er juillet, avant la campagne d'abonnements.
    if (f.stadium) stadiumMonthly(world, club, f, world.currentDate);
    f.tvAnnual = roundEuros(tvRightsEuros(level, club.reputation, f.lastRankShare), 1_000);
    const commercial = roundEuros(sponsorshipEuros(level, club.reputation) * (f.calibration?.sponsorMultiplier ?? 1), 1_000);
    f.sponsorAnnual = seasonPartners(world, club, f, commercial, club.id === humanClubId);
    if (club.id !== humanClubId) f.prices = defaultTicketPrices(level, club.reputation);
    const ratio = f.prices.seasonTicket / 100 / (referenceMatchPrice(level, club.reputation) * (level === 1 ? 17 : 15) * 0.72);
    // Une partie du public s'abonne ; le reste achète au match.
    const wanted = Math.round(club.stadiumCapacity * demandRate(club.reputation, ratio, 50, 0) * attendanceMultiplierOf(f) * attendanceFactor(f.image) * 0.55);
    // Les abonnements s'arrêtent à 85 % des places (parcage visiteurs et vente au match) : le surplus
    // forme la liste d'attente, comme dans les clubs belges qui affichent complet (règle du jeu).
    const ceiling = Math.round(club.stadiumCapacity * SEASON_TICKET_SHARE_MAX);
    f.seasonTicketHolders = Math.min(wanted, ceiling);
    f.seasonTicketWaitlist = Math.max(0, wanted - ceiling);
    recordFlow(world, club.id, world.currentDate, 'season-tickets', cents(f.seasonTicketHolders * f.prices.seasonTicket), `Campagne d’abonnements (${f.seasonTicketHolders} abonnés)`);
    f.transferSpent = cents(0);
    f.capitalThisSeason = cents(0);
    if (club.id !== humanClubId) {
      refreshWageScale(world, club, f);
      // Pas la première saison : la trésorerie de départ est celle des comptes publiés.
      if (f.history.length > 0) investSurplus(world, club, f);
      f.budget = defaultBudget(world, club);
      adjustAiWageScale(world, club, f);
    }
  }
}

/**
 * Barème salarial d'un club géré par l'IA et calé sur ses comptes : chaque saison, il est recalculé
 * pour que l'effectif actuel, payé au barème, coûte la masse salariale publiée (60 % hors D1).
 * Les contrats en cours ne changent pas ; les prolongations et les recrues suivent ce barème.
 * Sans cela, un club qui vend ses cadres et les remplace par des jeunes verrait sa masse salariale
 * fondre, alors que les clubs belges maintiennent la leur (comptes publiés, saison après saison).
 */
export function refreshWageScale(world: World, club: Club, f: ClubFinance): void {
  if (!f.calibration || f.calibration.playerWagesMonthly <= 0) return;
  const level = divisionLevel(world, club);
  const model = club.playerIds.reduce((s, id) => {
    const p = world.players[id]!;
    return s + playerWage(playerAbility(p), ageAt(p.birthDate, world.currentDate), club.reputation, level);
  }, 0);
  if (model <= 0) return;
  const target = f.calibration.playerWagesMonthly * (level === 1 ? 1 : 0.6);
  f.calibration = { ...f.calibration, wageScale: Math.round(Math.min(3, Math.max(0.3, target / model)) * 1000) / 1000 };
}

/**
 * Un club géré par l'IA qui accumule de la trésorerie investit chaque été la moitié de l'excédent dans ses
 * infrastructures (stade, centre d'entraînement). Simplification : la dépense est passée en charge
 * de l'exercice ; elle agrandit le stade à raison d'environ 6 000 € par place, jusqu'à 45 000 places.
 */
function investSurplus(world: World, club: Club, f: ClubFinance): void {
  const revenue = f.tvAnnual + f.sponsorAnnual + f.seasonTicketHolders * f.prices.seasonTicket * 2;
  // Réserve gardée : les clubs de D1 détiennent environ 15 % de leur chiffre d'affaires en trésorerie
  // (74 M€ pour 491 M€ dans les derniers comptes publiés de 17 clubs) ; le jeu garde 25 %, au moins 1 M€.
  const excess = f.cash - Math.max(revenue * 0.25, u(100_000_000));
  if (excess <= 0) return;
  const spend = roundEuros((excess * 0.5) / 100, 100_000);
  if (spend <= 0) return;
  const seats = Math.min(Math.max(0, 45_000 - club.stadiumCapacity), Math.floor(spend / 100 / u(6_000) / 500) * 500);
  club.stadiumCapacity += seats;
  const label = seats > 0 ? `Investissements : agrandissement du stade (+${seats} places) et infrastructures` : 'Investissements : centre d’entraînement et infrastructures';
  recordFlow(world, club.id, world.currentDate, 'investment', cents(-spend), label);
}

/**
 * Club géré par l'IA sans comptes publiés : ses offres de salaire suivent ses moyens. Chaque été, le
 * barème est rapproché (de moitié) de ce que le budget salarial permet pour l'effectif actuel, entre 0,6
 * et 2,5 fois le barème de base, et les contrats en cours sont revalorisés si le budget le permet. Sans cela, un club qui encaisse des ventes à l'étranger accumule de la
 * trésorerie sans jamais mieux payer ses joueurs, ce que ne font pas les clubs réels (règle du jeu).
 */
export function adjustAiWageScale(world: World, club: Club, f: ClubFinance): void {
  if (f.calibration) return;
  const level = divisionLevel(world, club);
  const model = club.playerIds.reduce((s, id) => {
    const p = world.players[id]!;
    return s + playerWage(playerAbility(p), ageAt(p.birthDate, world.currentDate), club.reputation, level);
  }, 0);
  if (model <= 0 || f.budget.wagesMonthly <= 0) return;
  const target = Math.min(2.5, Math.max(0.6, f.budget.wagesMonthly / model));
  const prev = f.aiWageScale ?? 1;
  f.aiWageScale = Math.round((prev + (target - prev) * 0.5) * 1000) / 1000;
  // Contrats en cours : un club qui en a les moyens revalorise ses joueurs (prolongations, primes), de 20 % au plus par été.
  const bill = playerWageBill(world, club);
  if (bill > 0 && f.budget.wagesMonthly > bill * 1.05) {
    // Devise à forte inflation (peso argentin) : les clubs renégocient aussi l'inflation de l'année.
    const drift = world.currency ? FX_DYNAMICS[world.currency]?.drift ?? 0 : 0;
    // Première saison : les contrats de départ sont mis au niveau des moyens du club (jusqu'à +60 %).
    const cap = f.history.length === 0 && (world.country ?? 'BEL') !== 'BEL' ? 1.6 : 1.2 * Math.exp(drift);
    const k = Math.min(cap, f.budget.wagesMonthly / bill);
    for (const id of club.playerIds) {
      const p = world.players[id]!;
      if (p.contract) p.contract = { ...p.contract, wageMonthly: cents(roundTo(p.contract.wageMonthly * k, 10_000)) };
    }
  }
}

/** Produits courants d'une saison (hors ventes de joueurs). */
const RECURRING = ['tv', 'sponsorship', 'season-tickets', 'ticketing', 'matchday-extras', 'cup-prize', 'uefa-prize', 'continental-prize'] as const;

/** Charges qui ne réduisent pas la masse salariale possible : salaires des joueurs, investissements, transferts. */
const NON_OPERATING = new Set(['player-wages', 'investment', 'transfer-purchase', 'transfer-installment-paid', 'loan-repayment', 'dividend', 'capital', 'loan']);

/** Ventes moins achats de joueurs encaissés la saison passée (comptes de trésorerie). */
function lastTransferNet(f: ClubFinance): number {
  const h = f.history.at(-1)?.cashByCategory;
  if (!h) return 0;
  return (h['transfer-sale'] ?? 0) + (h['transfer-installment-received'] ?? 0) + (h['transfer-purchase'] ?? 0) + (h['transfer-installment-paid'] ?? 0);
}

/**
 * Part des ventes annuelles à l'étranger qu'un club peut attendre (centimes) : volume du pays réparti
 * selon le carré de la réputation, les divisions inférieures pesant quatre fois moins (estimation du jeu).
 */
export function expectedForeignSales(world: World, club: Club): number {
  const d = FOREIGN_DEMAND_BY_COUNTRY[world.country ?? 'BEL'];
  if (!d) return 0;
  const weight = (c: Club) => c.reputation ** 2 * (divisionLevel(world, c) === 1 ? 1 : 0.25);
  let total = 0;
  for (const c of Object.values(world.clubs)) if (isSimulatedClub(world, c)) total += weight(c);
  return total > 0 ? (u(d.year) * 100 * weight(club)) / total : 0;
}

/** Budget raisonnable : salaires selon les recettes attendues, transferts selon la trésorerie disponible. */
export function defaultBudget(world: World, club: Club): { transfers: Cents; wagesMonthly: Cents } {
  const f = world.finance[club.id]!;
  const revenue = f.tvAnnual + f.sponsorAnnual + f.seasonTicketHolders * f.prices.seasonTicket * 2;
  // Un club riche réinvestit sa trésorerie : en Belgique, la masse salariale dépasse souvent les recettes hors transferts.
  const surplus = Math.max(0, f.cash - revenue * 0.4);
  // Les mensualités d'emprunt passent avant les salaires.
  const debtService = 12 * (f.loans ?? []).reduce((x, l) => x + l.monthlyPayment, 0);
  // Un club vendeur compte sur ses ventes : la moitié du solde des transferts de la saison passée finance les salaires.
  const trading = Math.max(0, lastTransferNet(f)) * 0.5;
  let wages = Math.max(0, Math.round((revenue * 0.68 + trading * 0.68 + surplus * 0.25 - debtService) / 12));
  // Hors Belgique (clubs sans comptes calés) : le club dépense ce qu'il a réellement encaissé la saison passée,
  // billetterie, primes et ventes de joueurs comprises, moins ses autres charges, en gardant 3 % de marge (0.55).
  // Sans cela, les ventes à l'étranger s'accumulaient en trésorerie (Argentine : un tiers des produits mis de
  // côté chaque saison) et les clubs sans ventes creusaient leurs pertes (Mexique).
  const last = f.history.at(-1)?.pnlByCategory;
  if (!f.calibration && last && (world.country ?? 'BEL') !== 'BEL') {
    const earned = RECURRING.reduce((x, k) => x + Math.max(0, last[k] ?? 0), 0);
    const sales = Math.max(0, lastTransferNet(f));
    const other = Object.entries(last).filter(([k, v]) => (v ?? 0) < 0 && !NON_OPERATING.has(k)).reduce((x, [, v]) => x - (v ?? 0), 0);
    wages = Math.max(0, Math.round(((earned + sales) * 0.97 - other + surplus * 0.1 - debtService) / 12));
  }
  // Première saison hors Belgique (ni comptes calés ni historique) : le club compte aussi sur sa part des
  // ventes attendues à l'étranger (volume réel du pays, réparti selon la réputation) (0.56). Sans cela,
  // la première saison laissait un tiers des produits en trésorerie en France et en Argentine.
  const firstAbroad = !f.calibration && !last && (world.country ?? 'BEL') !== 'BEL';
  const expectedSales = firstAbroad ? expectedForeignSales(world, club) : 0;
  if (firstAbroad) wages = Math.max(0, Math.round(((revenue + expectedSales) * 0.75 + surplus * 0.1 - debtService) / 12));
  // Club calé sur ses comptes : la masse salariale publiée est maintenue, les actionnaires comblant
  // les pertes comme ils le font dans la réalité (voir les apports en capital des comptes).
  if (f.calibration) wages = Math.max(wages, f.calibration.playerWagesMonthly * (divisionLevel(world, club) === 1 ? 1 : 0.6));
  // Un club vendeur réinvestit aussi une partie de ses ventes attendues en recrues (première saison hors Belgique).
  const transfers = Math.max(0, Math.round(surplus * 0.5 + expectedSales * 0.5));
  return { transfers: cents(roundTo(transfers, 100_000)), wagesMonthly: cents(roundTo(wages, 10_000)) };
}

export function playerWageBill(world: World, club: Club): Cents {
  let s = 0;
  for (const id of club.playerIds) s += world.players[id]!.contract?.wageMonthly ?? 0;
  return cents(s);
}
