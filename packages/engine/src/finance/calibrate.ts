/**
 * Calage de l'économie d'un club sur ses comptes annuels publiés (Centrale des bilans de la BNB).
 *
 * Ce qui vient des comptes : bilan d'ouverture (trésorerie, droits des joueurs, dettes à plus d'un an,
 * autres actifs et dettes courantes, capitaux propres), chiffre d'affaires (ou marge brute pour les
 * modèles abrégés), achats et services, rémunérations, amortissements et charges financières.
 *
 * Ce qui reste estimé, faute de détail public :
 * - la répartition du chiffre d'affaires entre droits TV, billetterie et recettes commerciales :
 *   le modèle du jeu fixe les droits TV et la billetterie, les recettes commerciales comblent l'écart ;
 * - la part des joueurs dans les rémunérations (PLAYER_WAGE_SHARE) ;
 * - l'échéancier des dettes à plus d'un an (DEBT_TERM_MONTHS) et leur taux, déduit des charges
 *   financières publiées et borné entre 2 et 8 %.
 */
import { REAL_ATTENDANCE } from '../world/attendance.ts';
import { cents, type Cents } from '../money.ts';
import { ageAt, daysBetween } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import { accountsSource, type PublishedAccounts } from '../world/accounts.ts';
import type { Club, World } from '../world/types.ts';
import { defaultTicketPrices, demandRate, marketValueEuros, operatingCostsEuros, spendPerFan, sponsorshipEuros, tvRightsEuros } from './economy.ts';
import { annuity, type ClubFinance, type Registration } from './ledger.ts';
import { BELGIAN_UEFA_EARNINGS } from '../world/europeData.ts';

/** Primes UEFA publiées pour l'exercice clos à cette date (saison sportive 1er juillet - 30 juin). */
export function uefaEurosInPeriod(clubId: string, periodEnd: string): number {
  const y = Number(periodEnd.slice(0, 4));
  const season = `${y - 1}-${String(y).slice(2)}`;
  return BELGIAN_UEFA_EARNINGS[clubId]?.find((e) => e.season === season)?.euros ?? 0;
}

/** Part estimée des joueurs dans les rémunérations d'un club professionnel (estimation du jeu). */
export const PLAYER_WAGE_SHARE = 0.8;
/** Échéancier estimé des dettes à plus d'un an : remboursement sur 10 ans. */
export const DEBT_TERM_MONTHS = 120;

const MIN_RATE = 0.02;
const MAX_RATE = 0.08;

/** Recettes courantes annuelles du modèle du jeu, en euros, ventilées. */
/**
 * Public réel : multiplicateur qui ramène la demande moyenne du modèle (prix de référence, adversaire
 * moyen) à l'affluence réelle publiée. Un club qui remplit son stade (93 % ou plus) garde une demande
 * supérieure à sa capacité : une partie des fans reste dehors.
 */
export function realAttendanceMultiplier(club: Club): number | null {
  const real = REAL_ATTENDANCE[club.id];
  if (!real) return null;
  const model = club.stadiumCapacity * demandRate(club.reputation, 1, 50, 0);
  const target = real >= club.stadiumCapacity * 0.93 ? club.stadiumCapacity * 1.05 : real;
  // Le modèle (affiches, forme, image, prix réels) donne en moyenne 8 % de public en plus que la
  // demande de référence : correction mesurée en simulant la saison 2026-27 (29/11/2026).
  return Math.round(Math.min(2.5, Math.max(0.15, target / model / 1.08)) * 1000) / 1000;
}

export function modelledRevenueEuros(level: number, reputation: number, capacity: number): { tv: number; sponsor: number; tickets: number; extras: number } {
  const homeGames = level === 1 ? 17 : 15;
  const prices = defaultTicketPrices(level, reputation);
  const rate = demandRate(reputation, 1, 50, 0);
  const crowd = capacity * rate;
  const holders = crowd * 0.55;
  const walkUp = Math.max(0, crowd - holders * 0.85);
  return {
    tv: tvRightsEuros(level, reputation, 0.5),
    sponsor: sponsorshipEuros(level, reputation),
    tickets: (holders * prices.seasonTicket + walkUp * prices.matchday * homeGames) / 100,
    extras: crowd * spendPerFan(level) * homeGames,
  };
}

function monthsLeft(end: string | undefined, today: string): number {
  if (!end) return 12;
  return Math.max(6, Math.round(daysBetween(today, end) / 30.4));
}

/**
 * Applique les comptes publiés au club : bilan d'ouverture, contrats des joueurs remis à l'échelle,
 * paramètres de calage des recettes et des charges. À appeler une fois, à la création du monde,
 * après la génération des contrats et du staff.
 */
export function calibrateFromAccounts(world: World, club: Club, f: ClubFinance, a: PublishedAccounts, level: number, staffMonthly: number): void {
  const today = world.currentDate;
  const players = club.playerIds.map((id) => world.players[id]!);

  // Rémunérations : joueurs (part estimée) et autres employés ; le staff de direction est déjà payé à part.
  const personnel = a.personnel * 100;
  const available = Math.max(0, personnel - staffMonthly * 12);
  const modelPlayers = players.reduce((s, p) => s + (p.contract?.wageMonthly ?? 0), 0) * 12;
  const targetPlayers = available * PLAYER_WAGE_SHARE;
  const wageScale = modelPlayers > 0 && targetPlayers > 0 ? targetPlayers / modelPlayers : 1;
  for (const p of players) {
    if (p.contract) p.contract = { ...p.contract, wageMonthly: cents(Math.max(100_000, Math.round((p.contract.wageMonthly * wageScale) / 10_000) * 10_000)) };
  }
  const paidPlayers = players.reduce((s, p) => s + (p.contract?.wageMonthly ?? 0), 0) * 12;
  const otherStaffMonthly = cents(Math.max(0, Math.round((personnel - staffMonthly * 12 - paidPlayers) / 12 / 10_000) * 10_000));

  // Droits des joueurs (code 21) répartis selon la valeur marchande, amortis sur la durée du contrat.
  f.registrations = {};
  const weights = players.map((p) => marketValueEuros(playerAbility(p), p.potential, ageAt(p.birthDate, today), monthsLeft(p.contract?.end, today)));
  const totalWeight = weights.reduce((s, w) => s + w, 0);
  const rights = a.playerRegistrations * 100;
  let assigned = 0;
  let yearlyAmortization = 0;
  const ranked = players.map((p, i) => ({ p, w: weights[i]! })).sort((x, y) => y.w - x.w).slice(0, 18);
  const rankedWeight = ranked.reduce((s, r) => s + r.w, 0) || totalWeight;
  ranked.forEach((r, i) => {
    if (rights <= 0) return;
    const cost = i === ranked.length - 1 ? rights - assigned : Math.round((rights * r.w) / rankedWeight);
    if (cost <= 0) return;
    assigned += cost;
    const months = monthsLeft(r.p.contract?.end, today);
    const reg: Registration = { playerId: r.p.id, cost: cents(cost), startDate: today, months, amortized: cents(0) };
    f.registrations[r.p.id] = reg;
    yearlyAmortization += (cost / months) * 12;
  });
  const depreciationMonthly = cents(Math.max(0, Math.round((a.depreciation * 100 - yearlyAmortization) / 12 / 100) * 100));

  // Dettes à plus d'un an : emprunt remboursé par mensualités (échéancier estimé).
  const longDebt = a.longTermDebt * 100;
  const rate = Math.min(MAX_RATE, Math.max(MIN_RATE, a.financialCosts / Math.max(1, a.longTermDebt + a.shortTermDebt)));
  f.loans = longDebt > 0
    ? [{
        id: 'dettes-long-terme',
        label: 'Dettes à plus d’un an (comptes publiés)',
        outstanding: cents(longDebt),
        rate: Math.round(rate * 1000) / 1000,
        monthlyPayment: cents(Math.round(annuity(longDebt, rate, DEBT_TERM_MONTHS) / 100) * 100),
        startDate: today,
      }]
    : [];

  // Bilan d'ouverture : les capitaux propres publiés, le reste en autres actifs nets.
  const cash = a.cash * 100;
  const equity = a.equity * 100;
  f.cash = cents(cash);
  f.openingEquity = cents(equity);
  f.capital = cents(0);
  f.retained = cents(0);
  f.otherNetAssets = cents(equity - cash - rights + longDebt);

  // Recettes et frais courants.
  const m = modelledRevenueEuros(level, club.reputation, club.stadiumCapacity);
  const opsModel = operatingCostsEuros(level, club.reputation, club.stadiumCapacity) * 12;
  const operationsMultiplier = a.goodsAndServices !== undefined && a.turnover !== undefined ? a.goodsAndServices / opsModel : 1;
  // Modèle abrégé sans chiffre d'affaires : la marge brute publiée vaut recettes moins achats et services.
  const published = a.turnover ?? (a.grossMargin !== undefined ? a.grossMargin + opsModel * operationsMultiplier : undefined);
  // Les primes UEFA de l'exercice sont simulées à part (coupes d'Europe) : on les retire du chiffre
  // d'affaires publié quand il les contient manifestement (au plus 60 % du chiffre d'affaires ; au-delà,
  // le club les a comptées ailleurs, en autres produits d'exploitation, comme Union en 2025-26).
  const uefa = uefaEurosInPeriod(club.id, a.periodEnd);
  const turnover = published !== undefined && uefa > 0 && uefa <= published * 0.6 ? published - uefa : published;
  // Les recettes commerciales comblent l'écart ; si les droits TV et la billetterie du modèle dépassent
  // déjà le chiffre d'affaires publié, c'est que le public réel est moins nombreux.
  const MIN_COMMERCIAL = 0.15;
  let attendanceMultiplier = 1;
  const real = realAttendanceMultiplier(club);
  if (real !== null) attendanceMultiplier = real;
  else if (turnover !== undefined && turnover - m.tv - m.tickets - m.extras < m.sponsor * MIN_COMMERCIAL) {
    attendanceMultiplier = Math.min(1, Math.max(0.25, (turnover - m.tv - m.sponsor * MIN_COMMERCIAL) / (m.tickets + m.extras)));
  }
  const matchday = (m.tickets + m.extras) * attendanceMultiplier;
  const sponsorMultiplier = turnover !== undefined ? Math.max(MIN_COMMERCIAL, (turnover - m.tv - matchday) / m.sponsor) : 1;

  f.calibration = {
    source: accountsSource(a),
    periodEnd: a.periodEnd,
    sponsorMultiplier: Math.round(sponsorMultiplier * 1000) / 1000,
    operationsMultiplier: Math.round(operationsMultiplier * 1000) / 1000,
    attendanceMultiplier: Math.round(attendanceMultiplier * 1000) / 1000,
    wageScale: Math.round(wageScale * 1000) / 1000,
    playerWagesMonthly: cents(Math.round(paidPlayers / 12 / 10_000) * 10_000),
    otherStaffMonthly,
    depreciationMonthly,
  };
}
