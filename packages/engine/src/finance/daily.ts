/**
 * Mouvements financiers quotidiens de tous les clubs simulés.
 */
import { u } from '../world/context.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { cents } from '../money.ts';
import { roundTies, tieWinner, type CupState } from '../competition/cup.ts';
import type { Fixture } from '../competition/types.ts';
import { addDays } from '../world/dates.ts';
import type { IsoDate, World } from '../world/types.ts';
import { CUP_PRIZE_EUROS, OVERDRAFT_RATE, operatingCostsEuros, demandRate, referenceMatchPrice, roundEuros, spendPerFan } from './economy.ts';
import { annuity, attendanceMultiplierOf, balanceSheet, overdraftTolerance, record, recordFlow, type ClubFinance } from './ledger.ts';
import { divisionLevel, isSimulatedClub, playerWageBill } from './setup.ts';
import { aiOwnerFunds } from './ownerFunding.ts';
import { partnersDaily } from './partners.ts';
import { loanRate, stadiumMonthly } from './stadium.ts';
import { attendanceFactor } from './image.ts';

/** Recette d'un match à domicile. Renvoie l'affluence. */
export function matchdayRevenue(world: World, fixture: Fixture, cup: boolean, neutral: boolean): number {
  const home = world.clubs[fixture.homeId]!;
  const away = world.clubs[fixture.awayId]!;
  const f = world.finance[home.id];
  if (!f || !isSimulatedClub(world, home)) return 0;
  const level = divisionLevel(world, home);
  const capacity = neutral ? 50_000 : home.stadiumCapacity;
  const priceRatio = f.prices.matchday / 100 / referenceMatchPrice(level, home.reputation);
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'gate', fixture.id));
  const form = recentForm(world, home.id);
  let demand = capacity * demandRate(home.reputation, priceRatio, away.reputation, form) * attendanceMultiplierOf(f) * (f.territoryAttendance ?? 1) * (f.communityAttendance ?? 1) * (f.campusAttendance ?? 1) * attendanceFactor(f.image) * (0.93 + rng.next() * 0.14);
  if (neutral) demand = 20_000 + (home.reputation + away.reputation) * 180;
  // Les abonnés viennent pour le championnat ; en coupe, tout le monde paie sa place.
  const holders = cup ? 0 : Math.min(f.seasonTicketHolders, capacity);
  const walkUp = Math.max(0, Math.min(capacity - holders, Math.round(demand - holders * 0.85)));
  const attendance = Math.min(capacity, Math.round(holders * 0.85) + walkUp);
  const gate = cents(walkUp * f.prices.matchday);
  if (!neutral) fixture.turnedAway = Math.max(0, Math.round(demand) - attendance);
  if (neutral) {
    // Finale : la recette est partagée entre les deux finalistes.
    const half = cents(Math.round(gate / 2));
    recordFlow(world, home.id, world.currentDate, 'ticketing', half, `Finale : part de la recette`);
    recordFlow(world, away.id, world.currentDate, 'ticketing', half, `Finale : part de la recette`);
    return attendance;
  }
  recordFlow(world, home.id, world.currentDate, 'ticketing', gate, `Billetterie contre ${away.name} (${attendance} spectateurs)`);
  recordFlow(world, home.id, world.currentDate, 'matchday-extras', roundEuros(attendance * spendPerFan(level) * (f.territoryExtras ?? 1) * (f.campusExtras ?? 1) * (f.kitExtras ?? 1), 10), `Buvettes et boutique contre ${away.name}`);
  return attendance;
}

/** Forme récente approximative (-5 à +5) d'après le moral moyen. */
function recentForm(world: World, clubId: string): number {
  const club = world.clubs[clubId]!;
  if (club.playerIds.length === 0) return 0;
  const m = club.playerIds.reduce((s, id) => s + world.players[id]!.morale, 0) / club.playerIds.length;
  return Math.max(-5, Math.min(5, (m - 60) / 6));
}

/** Primes de coupe : chaque qualification rapporte la prime du tour franchi. */
export function cupPrizes(world: World, cup: CupState, fixtures: Fixture[], playedToday: Fixture[]): void {
  for (const f of playedToday) {
    if (f.competitionId !== cup.id || f.id.endsWith('-L1')) continue;
    const legs = roundTies(fixtures, cup, f.round - 1).find((t) => t.some((x) => x.id === f.id));
    const w = legs ? tieWinner(legs) : null;
    if (!w) continue;
    // Hors Belgique, les primes se comptent depuis la finale (le tableau commence plus ou moins tôt).
    const last = CUP_PRIZE_EUROS.length - 1;
    const idx = (world.country ?? 'BEL') === 'BEL' ? Math.min(last, f.round) : Math.max(0, last - (cup.rounds.length - f.round));
    const prize = CUP_PRIZE_EUROS[idx] ?? 0;
    const label = f.round === cup.rounds.length ? `${cup.name} : prime du vainqueur` : `${cup.name} : prime de qualification (${cup.rounds[f.round - 1]!.name})`;
    recordFlow(world, w, world.currentDate, 'cup-prize', roundEuros(u(prize)), label);
  }
}

function settleInstallments(world: World, clubId: string, f: ClubFinance, today: IsoDate): void {
  const dueIn = f.receivables.filter((i) => i.date <= today);
  if (dueIn.length) {
    f.receivables = f.receivables.filter((i) => i.date > today);
    for (const i of dueIn) record(world, clubId, { date: today, category: 'transfer-installment-received', cash: i.amount, pnl: cents(0), label: i.label });
  }
  const bonus = (f.addOns ?? []).filter((i) => i.date <= today);
  if (bonus.length) {
    f.addOns = f.addOns!.filter((i) => i.date > today);
    for (const i of bonus) {
      if (Rng.fromSeed(deriveSeed(world.seed, 'bonus', clubId, i.label, today)).next() < i.chance) record(world, clubId, { date: today, category: 'transfer-sale', cash: i.amount, pnl: i.amount, label: `Bonus atteint : ${i.label}` });
    }
  }
  const dueOut = f.payables.filter((i) => i.date <= today);
  if (dueOut.length) {
    f.payables = f.payables.filter((i) => i.date > today);
    for (const i of dueOut) record(world, clubId, { date: today, category: 'transfer-installment-paid', cash: cents(-i.amount), pnl: cents(0), label: i.label });
  }
}

/** Amortissement mensuel des contrats achetés. */
function amortize(world: World, clubId: string, f: ClubFinance, today: IsoDate): void {
  let total = 0;
  for (const r of Object.values(f.registrations)) {
    const remaining = r.cost - r.amortized;
    if (remaining <= 0) continue;
    const monthly = Math.ceil(r.cost / r.months);
    const a = Math.min(remaining, monthly);
    r.amortized = cents(r.amortized + a);
    total += a;
  }
  if (total > 0) record(world, clubId, { date: today, category: 'amortization', cash: cents(0), pnl: cents(-total), label: 'Amortissement mensuel des indemnités de transfert' });
}

/**
 * Journée financière : recettes périodiques, échéances, et en fin de mois salaires, frais,
 * amortissements, intérêts. Les clubs gérés par l'IA comblent un découvert par un apport de
 * leurs actionnaires, comme cela se fait couramment en Belgique.
 */
export function financeDaily(world: World, humanClubId: string | null): void {
  const today = world.currentDate;
  const day = Number(today.slice(8));
  const month = Number(today.slice(5, 7));
  const monthEnd = addDays(today, 1).slice(8) === '01';
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    if (!isSimulatedClub(world, club)) continue;
    const f = world.finance[club.id]!;
    if (day === 1 && f.partners) partnersDaily(world, club, f, today);
    if (day === 1 && f.stadium) stadiumMonthly(world, club, f, today);
    if (day === 15 && (month >= 8 || month <= 5)) recordFlow(world, club.id, today, 'tv', cents(Math.round(f.tvAnnual / 10)), 'Droits TV (mensualité)');
    if (day === 15 && [7, 10, 1, 4].includes(month)) recordFlow(world, club.id, today, 'sponsorship', cents(Math.round(f.sponsorAnnual / 4)), 'Sponsoring (trimestre)');
    settleInstallments(world, club.id, f, today);
    if (day === 1) payLoans(world, club.id, f, today);
    if (!monthEnd) continue;
    recordFlow(world, club.id, today, 'player-wages', cents(-playerWageBill(world, club)), 'Salaires des joueurs');
    const cal = f.calibration;
    const ops = operatingCostsEuros(divisionLevel(world, club), club.reputation, club.stadiumCapacity) * (cal?.operationsMultiplier ?? 1);
    recordFlow(world, club.id, today, 'operations', cents(-roundEuros(ops, 100)), 'Frais de fonctionnement (stade, formation, déplacements, administration)');
    if (cal?.otherStaffMonthly) recordFlow(world, club.id, today, 'other-staff-wages', cents(-Math.round(cal.otherStaffMonthly * (f.otherStaffScale ?? 1))), 'Salaires des autres employés (administration, formation, commercial)');
    if (cal?.depreciationMonthly) {
      // Charge sans sortie de caisse : la valeur des installations diminue d'autant.
      f.otherNetAssets = cents((f.otherNetAssets ?? 0) - cal.depreciationMonthly);
      record(world, club.id, { date: today, category: 'depreciation', cash: cents(0), pnl: cents(-cal.depreciationMonthly), label: 'Amortissement des installations (stade, centre d’entraînement)' });
    }
    amortize(world, club.id, f, today);
    if (f.cash < 0) recordFlow(world, club.id, today, 'interest', cents(-Math.round((-f.cash * OVERDRAFT_RATE) / 12)), 'Intérêts sur découvert');
    // L'actionnaire d'un club de l'ordinateur comble le découvert, dans la limite de son enveloppe de la saison.
    if (club.id !== humanClubId && f.cash < 0) aiOwnerFunds(world, club.id, -f.cash / 100 + u(500_000), 'Apport des actionnaires');
    if (club.id !== humanClubId) aiBankCredit(world, club.id, f, today);
  }
}

/** Mensualités des emprunts, le 1er du mois : les intérêts sont une charge, le capital remboursé non. */
export function payLoans(world: World, clubId: string, f: ClubFinance, today: IsoDate): void {
  if (!f.loans?.length) return;
  for (const loan of f.loans) {
    const interest = Math.round((loan.outstanding * loan.rate) / 12);
    const principal = Math.min(loan.outstanding, Math.max(0, loan.monthlyPayment - interest));
    if (interest > 0) recordFlow(world, clubId, today, 'interest', cents(-interest), `Intérêts : ${loan.label}`);
    if (principal > 0) {
      loan.outstanding = cents(loan.outstanding - principal);
      record(world, clubId, { date: today, category: 'loan-repayment', cash: cents(-principal), pnl: cents(0), label: `Remboursement : ${loan.label}` });
    }
    // Prêt d'actionnaire : le propriétaire reçoit le jour même ce que le club paie (lu par ownerDaily).
    if (loan.lender === 'owner' && interest + principal > 0) (world.ownerReceipts ??= []).push({ date: today, loanId: loan.id, interest, principal, ...(loan.viaHolding ? { holding: true } : {}) });
  }
  f.loans = f.loans.filter((l) => l.outstanding > 0);
}

/**
 * Transformation v2 · lot G : un club de l'ordinateur a droit à la même ligne de crédit de trésorerie que le club du
 * joueur (24 mois), au plus une fois par trimestre, quand l'actionnaire ne comble plus le découvert et que celui-ci dépasse la moitié
 * de ce que la banque tolère. La banque ne prête qu'à un club aux fonds propres positifs, et au plus la moitié de ceux-ci. Sans cette parité, le banc
 * 20 × 5 voyait un club sain sur le papier (Cercle : fonds propres positifs, enveloppe épuisée) perdre sa licence une
 * saison sur deux, soit une licence refusée par saison dans la division.
 */
function aiBankCredit(world: World, clubId: string, f: ClubFinance, today: IsoDate): void {
  const tol = overdraftTolerance(f);
  if (f.cash >= -tol * 0.5) return;
  if (balanceSheet(f).equity <= 0) return;
  const lines = (f.loans ?? []).filter((l) => l.id.startsWith('ai-credit-'));
  const last = lines.map((l) => l.startDate).sort().at(-1);
  if (last && addDays(last, 90) > today) return;
  const club = world.clubs[clubId]!;
  // La banque prête au plus la moitié des fonds propres, tous crédits de trésorerie confondus.
  const room = balanceSheet(f).equity * 0.5 - lines.reduce((a, l) => a + l.outstanding, 0);
  const amount = Math.min(Math.floor(room / 10_000_000) * 10_000_000, Math.ceil((-f.cash + playerWageBill(world, club) * 2) / 10_000_000) * 10_000_000);
  if (amount < 10_000_000) return;
  const rate = loanRate(f);
  (f.loans ??= []).push({ id: `ai-credit-${today}`, label: 'Ligne de crédit de trésorerie', outstanding: cents(amount), rate, monthlyPayment: cents(Math.round(annuity(amount, rate, 24))), startDate: today });
  record(world, clubId, { date: today, category: 'loan', cash: cents(amount), pnl: cents(0), label: 'Ligne de crédit de trésorerie' });
}
