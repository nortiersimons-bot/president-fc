import type { ClubImage } from './image.ts';
import type { StadiumState } from './stadium.ts';
import type { EndedContract, PartnerContract } from './partners.ts';
/**
 * Comptabilité d'un club, vérifiable : chaque écriture a un effet sur la trésorerie (cash)
 * et un effet sur le résultat (pnl), qui peuvent différer. Un achat de joueur sort de la caisse
 * (échéancier) mais n'est porté en charge que par l'amortissement sur la durée du contrat.
 *
 * Identité vérifiée par les tests :
 *   trésorerie + valeur nette des contrats + créances − dettes − emprunts + autres actifs nets
 *     = capitaux propres
 *   capitaux propres = capitaux d'ouverture + apports + résultats cumulés
 */
import { cents, type Cents } from '../money.ts';
import type { IsoDate, World } from '../world/types.ts';

export type TransactionCategory =
  | 'tv' | 'sponsorship' | 'season-tickets' | 'ticketing' | 'matchday-extras' | 'cup-prize' | 'uefa-prize' | 'continental-prize'
  | 'player-wages' | 'staff-wages' | 'other-staff-wages' | 'operations' | 'depreciation' | 'interest'
  | 'staff-compensation' | 'staff-compensation-received' | 'player-compensation'
  | 'transfer-purchase' | 'transfer-sale' | 'transfer-installment-paid' | 'transfer-installment-received'
  | 'amortization' | 'agent-fees' | 'investment' | 'capital' | 'loan' | 'loan-repayment' | 'dividend';

export const CATEGORY_LABEL: Record<TransactionCategory, string> = {
  tv: 'Droits TV',
  sponsorship: 'Sponsoring',
  'season-tickets': 'Abonnements',
  ticketing: 'Billetterie',
  'matchday-extras': 'Buvettes et boutique',
  'cup-prize': 'Primes de coupe',
  'uefa-prize': 'Primes UEFA',
  'continental-prize': 'Primes continentales',
  'player-wages': 'Salaires des joueurs',
  'staff-wages': 'Salaires du staff',
  'other-staff-wages': 'Salaires des autres employés',
  operations: 'Fonctionnement',
  depreciation: 'Amortissement des installations',
  interest: 'Intérêts',
  'staff-compensation': 'Indemnités versées (staff)',
  'staff-compensation-received': 'Indemnités reçues (staff)',
  'player-compensation': 'Indemnités versées (joueurs)',
  'transfer-purchase': 'Achats de joueurs',
  'transfer-sale': 'Ventes de joueurs',
  'transfer-installment-paid': 'Échéances de transferts payées',
  'transfer-installment-received': 'Échéances de transferts reçues',
  amortization: 'Amortissement des transferts',
  'agent-fees': 'Commissions d’agents',
  investment: 'Investissements (infrastructures)',
  capital: 'Apports en capital',
  loan: 'Emprunts reçus',
  'loan-repayment': 'Remboursements d’emprunts',
  dividend: 'Dividendes versés',
};

export interface Transaction {
  date: IsoDate;
  category: TransactionCategory;
  /** Mouvement de trésorerie (positif : entrée). */
  cash: Cents;
  /** Effet sur le résultat (positif : produit). */
  pnl: Cents;
  label: string;
}

export interface Installment {
  date: IsoDate;
  amount: Cents;
  label: string;
}

/** Droits d'un joueur acheté, amortis linéairement sur la durée de son contrat. */
export interface Registration {
  playerId: string;
  cost: Cents;
  startDate: IsoDate;
  months: number;
  amortized: Cents;
}

/** Emprunt bancaire remboursé par mensualités constantes (capital + intérêts). */
export interface Loan {
  id: string;
  label: string;
  /** Capital restant dû. */
  outstanding: Cents;
  /** Taux annuel (0.06 = 6 %). */
  rate: number;
  monthlyPayment: Cents;
  startDate: IsoDate;
  /** Prêt d'actionnaire : le propriétaire (joueur) est le créancier. */
  lender?: 'owner';
  /** Prêt d'actionnaire consenti par la holding du propriétaire. */
  viaHolding?: boolean;
  /** Prêt bancaire garanti personnellement par le propriétaire. */
  guaranteedBy?: 'owner';
}

/** Mensualité constante d'un prêt de `principal` sur `months` mois au taux annuel `rate`. */
export function annuity(principal: number, rate: number, months: number): number {
  const r = rate / 12;
  return r === 0 ? principal / months : (principal * r) / (1 - (1 + r) ** -months);
}

export interface SeasonAccounts {
  year: number;
  pnlByCategory: Partial<Record<TransactionCategory, number>>;
  cashByCategory: Partial<Record<TransactionCategory, number>>;
  result: Cents;
  closingCash: Cents;
  /** Capitaux propres à la clôture (30 juin). */
  closingEquity?: Cents;
}

export interface ClubFinance {
  /** Effets des projets locaux livrés (multiplicateurs, 1 par défaut). */
  territoryAttendance?: number;
  /** Effet des organisations de supporters sur la demande (lot 3, ±4 %). */
  communityAttendance?: number;
  /** Lot 4 : état du stade (affluence), boutique (ventes), collection de maillots (ventes). */
  campusAttendance?: number;
  campusExtras?: number;
  kitExtras?: number;
  territoryExtras?: number;
  /** Public réel d'un club sans comptes publiés (sinon dans calibration). */
  attendanceMultiplier?: number;
  /** Demandes d'abonnement non servies faute de places (liste d'attente). */
  seasonTicketWaitlist?: number;
  cash: Cents;
  openingEquity: Cents;
  capital: Cents;
  retained: Cents;
  receivables: Installment[];
  /** Lot 5 : bonus conditionnels des ventes à l'étranger (payés à l'échéance si la condition est remplie). */
  addOns?: { date: IsoDate; amount: Cents; chance: number; label: string }[];
  payables: Installment[];
  registrations: Record<string, Registration>;
  prices: { matchday: Cents; seasonTicket: Cents };
  seasonTicketHolders: number;
  /** Droits TV de la saison, versés en dix mensualités. */
  tvAnnual: Cents;
  sponsorAnnual: Cents;
  /** Budget de la saison fixé avec le directeur financier. */
  budget: { transfers: Cents; wagesMonthly: Cents };
  /** Dépenses de transferts engagées depuis le début de la saison. */
  transferSpent: Cents;
  capitalThisSeason: Cents;
  /** Classement de la saison passée ramené entre 0 (dernier) et 1 (premier), pour les droits TV. */
  lastRankShare: number;
  history: SeasonAccounts[];
  /** Emprunts en cours (absent dans les sauvegardes antérieures : aucun emprunt). */
  loans?: Loan[];
  /**
   * Autres actifs nets du bilan publié : installations, créances et dettes courantes (actifs moins
   * dettes à un an au plus). Ils ne bougent qu'avec l'amortissement des installations.
   */
  otherNetAssets?: Cents;
  /** Calage de l'économie du club sur ses comptes publiés (absent : économie estimée du jeu). */
  calibration?: Calibration;
  /** Club géré par l'IA sans comptes publiés : barème salarial ajusté chaque été à ses moyens (1 par défaut). */
  aiWageScale?: number;
  /** Contrats de partenariat en cours (absent dans les sauvegardes antérieures : créés à l'ouverture de saison). */
  partners?: PartnerContract[];
  partnersEnded?: EndedContract[];
  /** Part des recettes commerciales qui revient aux partenaires locaux et autres ventes. */
  localShare?: number;
  /** Projets de stade et installations construites (absent : aucun projet). */
  stadium?: StadiumState;
  /** Effectif des autres employés par rapport à celui des comptes publiés (club du président). */
  otherStaffScale?: number;
  /** Image du club (club du président seulement). */
  image?: ClubImage;
}

/** Paramètres qui ajustent le modèle du jeu aux comptes réels d'un club. */
export interface Calibration {
  /** Mention de la source (comptes annuels déposés). */
  source: string;
  periodEnd: string;
  /** Recettes commerciales (sponsoring, partenariats, autres ventes) par rapport au modèle. */
  sponsorMultiplier: number;
  /** Affluence par rapport au modèle (un public moins nombreux que ne le suggère la réputation). */
  attendanceMultiplier?: number;
  /** Achats et services par rapport au modèle. */
  operationsMultiplier: number;
  /** Salaires des joueurs par rapport au barème du jeu. */
  wageScale: number;
  /** Masse salariale mensuelle des joueurs au niveau publié : le budget de l'IA s'y tient. */
  playerWagesMonthly: Cents;
  /** Salaires mensuels des autres employés (administration, formation, commercial). */
  otherStaffMonthly: Cents;
  /** Amortissement mensuel des installations (stade, centre d'entraînement). */
  depreciationMonthly: Cents;
}

export function totalDebt(f: ClubFinance): Cents {
  return cents((f.loans ?? []).reduce((s, l) => s + l.outstanding, 0));
}

export function financeOf(world: World, clubId: string): ClubFinance {
  const f = world.finance[clubId];
  if (!f) throw new Error(`Pas de comptabilité pour ${clubId}`);
  return f;
}

/** Inscrit une écriture et met à jour trésorerie, résultat et capital. */
export function record(world: World, clubId: string, t: Transaction): void {
  const f = world.finance[clubId];
  if (!f) return;
  (world.ledger[clubId] ??= []).push(t);
  f.cash = cents(f.cash + t.cash);
  if (t.category === 'capital') f.capital = cents(f.capital + t.cash);
  // Un dividende réduit les réserves sans passer par le résultat.
  else if (t.category === 'dividend') f.retained = cents(f.retained + t.cash);
  else f.retained = cents(f.retained + t.pnl);
}

/** Écriture où trésorerie et résultat bougent du même montant (salaires, recettes…). */
export function recordFlow(world: World, clubId: string, date: IsoDate, category: TransactionCategory, amount: Cents, label: string): void {
  if (amount === 0) return;
  record(world, clubId, { date, category, cash: amount, pnl: amount, label });
}

export function totalBy(world: World, clubId: string, filter: (t: Transaction) => boolean = () => true, field: 'cash' | 'pnl' = 'cash'): Cents {
  let s = 0;
  for (const t of world.ledger[clubId] ?? []) if (filter(t)) s += t[field];
  return cents(s);
}

export function netBookValue(f: ClubFinance): Cents {
  let s = 0;
  for (const r of Object.values(f.registrations)) s += r.cost - r.amortized;
  return cents(s);
}

export function sumInstallments(list: Installment[]): Cents {
  return cents(list.reduce((s, i) => s + i.amount, 0));
}

export interface BalanceSheet {
  cash: Cents;
  playerRegistrations: Cents;
  receivables: Cents;
  payables: Cents;
  loans: Cents;
  /** Autres actifs nets (installations, créances et dettes courantes des comptes publiés). */
  other: Cents;
  equity: Cents;
  /** Écart de l'identité comptable : doit toujours valoir 0. */
  check: Cents;
}

export function balanceSheet(f: ClubFinance): BalanceSheet {
  const nbv = netBookValue(f);
  const rec = sumInstallments(f.receivables);
  const pay = sumInstallments(f.payables);
  const debt = totalDebt(f);
  const other = f.otherNetAssets ?? 0;
  const equity = cents(f.openingEquity + f.capital + f.retained);
  return { cash: f.cash, playerRegistrations: nbv, receivables: rec, payables: pay, loans: debt, other: cents(other), equity, check: cents(f.cash + nbv + rec - pay - debt + other - equity) };
}

/** Récapitulatif d'une saison par catégorie, avant remise à zéro du journal. */
export function closeAccounts(world: World, clubId: string, year: number): SeasonAccounts {
  const f = financeOf(world, clubId);
  const pnl: Partial<Record<TransactionCategory, number>> = {};
  const cash: Partial<Record<TransactionCategory, number>> = {};
  let result = 0;
  for (const t of world.ledger[clubId] ?? []) {
    pnl[t.category] = (pnl[t.category] ?? 0) + t.pnl;
    cash[t.category] = (cash[t.category] ?? 0) + t.cash;
    if (t.category !== 'capital' && t.category !== 'dividend') result += t.pnl;
  }
  const acc: SeasonAccounts = { year, pnlByCategory: pnl, cashByCategory: cash, result: cents(result), closingCash: f.cash, closingEquity: balanceSheet(f).equity };
  f.history.push(acc);
  if (f.history.length > 30) f.history.shift();
  world.ledger[clubId] = [];
  return acc;
}

/** Découvert bancaire toléré : 15 % des droits TV et du sponsoring de la saison (règle du jeu). */
export function overdraftTolerance(f: ClubFinance): Cents {
  return cents(Math.round((f.tvAnnual + f.sponsorAnnual) * 0.15));
}

/** Dettes échues : la part du découvert qui dépasse ce que la banque tolère (factures impayées). */
export function overdueDebts(f: ClubFinance): Cents {
  return cents(Math.max(0, -f.cash - overdraftTolerance(f)));
}

/** Multiplicateur de public : comptes publiés et affluence réelle (calibration), sinon modèle. */
export function attendanceMultiplierOf(f: ClubFinance): number {
  return f.calibration?.attendanceMultiplier ?? f.attendanceMultiplier ?? 1;
}
