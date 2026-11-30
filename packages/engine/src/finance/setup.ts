/**
 * Mise en place des contrats et des comptes, et ouverture de chaque saison financière.
 */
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
  const scale = world.finance[club.id]?.calibration?.wageScale ?? 1;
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

/** Budget raisonnable : salaires selon les recettes attendues, transferts selon la trésorerie disponible. */
export function defaultBudget(world: World, club: Club): { transfers: Cents; wagesMonthly: Cents } {
  const f = world.finance[club.id]!;
  const revenue = f.tvAnnual + f.sponsorAnnual + f.seasonTicketHolders * f.prices.seasonTicket * 2;
  // Un club riche réinvestit sa trésorerie : en Belgique, la masse salariale dépasse souvent les recettes hors transferts.
  const surplus = Math.max(0, f.cash - revenue * 0.4);
  // Les mensualités d'emprunt passent avant les salaires.
  const debtService = 12 * (f.loans ?? []).reduce((x, l) => x + l.monthlyPayment, 0);
  let wages = Math.max(0, Math.round((revenue * 0.68 + surplus * 0.25 - debtService) / 12));
  // Club calé sur ses comptes : la masse salariale publiée est maintenue, les actionnaires comblant
  // les pertes comme ils le font dans la réalité (voir les apports en capital des comptes).
  if (f.calibration) wages = Math.max(wages, f.calibration.playerWagesMonthly * (divisionLevel(world, club) === 1 ? 1 : 0.6));
  const transfers = Math.max(0, Math.round(surplus * 0.5));
  return { transfers: cents(roundTo(transfers, 100_000)), wagesMonthly: cents(roundTo(wages, 10_000)) };
}

export function playerWageBill(world: World, club: Club): Cents {
  let s = 0;
  for (const id of club.playerIds) s += world.players[id]!.contract?.wageMonthly ?? 0;
  return cents(s);
}
