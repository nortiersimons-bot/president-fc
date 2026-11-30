/**
 * Mode propriétaire : le joueur possède tout ou partie du club et dispose d'une fortune personnelle,
 * séparée des comptes du club (ADR 0001 à 0003).
 *
 * Ce qui vient du réel (Belgique, pays de résidence fiscale = pays du club, choix de Simon) :
 * - précompte mobilier de 30 % sur dividendes et intérêts, 833 € de dividendes exonérés par an
 *   (Wikifin, mise à jour du 27/01/2026) ;
 * - taxe de 10 % sur les plus-values d'actifs financiers depuis le 01/01/2026, exonération de 10 000 €
 *   par an (KPMG, loi votée le 03/04/2026) ;
 * - participation substantielle (≥ 20 %) : 0 % jusqu'à 1 M€ par période de 5 ans, puis 1,25 % jusqu'à
 *   2,5 M€, 2,5 % jusqu'à 5 M€, 5 % jusqu'à 10 M€, 10 % au-delà (RSM, 29/05/2026 ; le jeu applique les
 *   tranches par paliers, interprétation) ;
 * - pas de droit d'enregistrement sur une cession d'actions non cotées ;
 * - majorité des trois quarts pour modifier les statuts, donc pour augmenter le capital (CSA).
 * Ce qui est une estimation du jeu, faute de chiffre simple vérifiable : rendements et volatilités des
 * classes d'actifs, délais de vente, décotes de vente forcée, train de vie, taux des crédits
 * personnels, impôt sur les loyers (25 %), sur la rémunération (45 %) et sur la plus-value d'un
 * immeuble revendu dans les 5 ans (16,5 %), frais d'acquisition (3 %), prime de contrôle (10 %).
 */
import { cents, formatEuros } from './money.ts';
import { roundTo, step, u } from './world/context.ts';
import { clubCurrency, convert, fromMajor, toMajor, type CurrencyCode } from './currency.ts';
import { Rng, deriveSeed } from './rng.ts';
import { postMessage } from './inbox.ts';
import { annuity, balanceSheet, overdueDebts, record } from './finance/ledger.ts';
import { requiredEquity } from './licence.ts';
import { clubValuation, shareholdingOf, INVESTOR_PROFILES, type InvestorOffer } from './shareholding.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';

export type WealthProfile = 'entrepreneur' | 'heritier' | 'financier' | 'famille';
export type AcquisitionRoute = 'rachat' | 'heritage' | 'consortium';
export type Difficulty = 'serre' | 'confortable' | 'aise';
export type AssetKind = 'monetaire' | 'actions' | 'obligations' | 'immobilier' | 'entreprise';

export interface AssetClass {
  label: string;
  /** Croissance annuelle attendue de la valeur (hors revenus). */
  growth: number;
  /** Revenu annuel (dividendes, coupons, loyers nets de charges), en part de la valeur. */
  income: number;
  /** Volatilité annuelle de la valeur. */
  vol: number;
  /** Délai de vente normal, en jours. */
  saleDays: number;
  /** Décote d'une vente immédiate (vente forcée). */
  haircut: number;
  /** Impôt sur le revenu de cette classe. */
  incomeTax: number;
  /** Part de la valeur qu'une banque prête en garantie (0 : pas de crédit adossé). */
  ltv: number;
}

/** Estimations du jeu (ordres de grandeur de long terme), voir l'en-tête. */
export const ASSET_CLASSES: Record<AssetKind, AssetClass> = {
  monetaire: { label: 'Placements monétaires', growth: 0, income: 0.02, vol: 0, saleDays: 0, haircut: 0, incomeTax: 0.3, ltv: 0 },
  obligations: { label: 'Obligations', growth: 0, income: 0.03, vol: 0.05, saleDays: 3, haircut: 0, incomeTax: 0.3, ltv: 0.7 },
  actions: { label: 'Actions cotées', growth: 0.05, income: 0.02, vol: 0.16, saleDays: 3, haircut: 0, incomeTax: 0.3, ltv: 0.5 },
  immobilier: { label: 'Immobilier', growth: 0.025, income: 0.035, vol: 0.06, saleDays: 120, haircut: 0.15, incomeTax: 0.25, ltv: 0.6 },
  entreprise: { label: 'Entreprise', growth: 0.04, income: 0.04, vol: 0.2, saleDays: 180, haircut: 0.3, incomeTax: 0.3, ltv: 0 },
};

export const OWNER_PROFILES: Record<WealthProfile, { label: string; text: string; mix: Partial<Record<AssetKind, number>>; salary: number }> = {
  entrepreneur: { label: 'Entrepreneur', text: 'Votre fortune est surtout votre entreprise : riche, mais peu liquide. Elle vous verse une rémunération.', mix: { entreprise: 0.65, immobilier: 0.12, actions: 0.08, monetaire: 0.15 }, salary: 0.015 },
  heritier: { label: 'Héritier', text: 'Un patrimoine familial diversifié : immobilier et portefeuille, pas de revenu professionnel.', mix: { immobilier: 0.4, actions: 0.3, obligations: 0.18, monetaire: 0.12 }, salary: 0 },
  financier: { label: 'Investisseur financier', text: 'Un portefeuille liquide et volatil : vous pouvez vite mobiliser de l’argent, ou en perdre.', mix: { actions: 0.55, obligations: 0.22, monetaire: 0.23 }, salary: 0 },
  famille: { label: 'Famille industrielle', text: 'Une part dans l’entreprise familiale qui verse des dividendes, et de l’immobilier.', mix: { entreprise: 0.5, immobilier: 0.25, actions: 0.1, monetaire: 0.15 }, salary: 0.008 },
};

export const ROUTES: Record<AcquisitionRoute, { label: string; text: string; stake: number }> = {
  rachat: { label: 'Rachat', text: 'Vous rachetez 100 % des actions au prix du marché, en partie à crédit.', stake: 1 },
  consortium: { label: 'Consortium', text: 'Vous prenez 51 % avec deux associés qui détiennent le reste et suivront, ou non, les augmentations de capital.', stake: 0.51 },
  heritage: { label: 'Héritage', text: 'Vous héritez de 80 % du club ; des supporters et anciens actionnaires gardent 20 %. Pas de prix à payer, mais moins de liquidités.', stake: 0.8 },
};

export const DIFFICULTIES: Record<Difficulty, { label: string; wealth: number; acquisitionLoan: number }> = {
  serre: { label: 'Serré', wealth: 0.6, acquisitionLoan: 0.5 },
  confortable: { label: 'Confortable', wealth: 1.5, acquisitionLoan: 0.3 },
  aise: { label: 'Très aisé', wealth: 4, acquisitionLoan: 0 },
};

export const BE_TAX = {
  withholding: 0.3,
  dividendExemption: 833_00,
  capitalGainsRate: 0.1,
  capitalGainsExemption: 10_000_00,
  substantial: [[1_000_000_00, 0], [2_500_000_00, 0.0125], [5_000_000_00, 0.025], [10_000_000_00, 0.05], [Infinity, 0.1]] as [number, number][],
  realEstateShortTerm: 0.165,
  salary: 0.45,
} as const;

export const OWNER_RULES = {
  totalShares: 1_000_000,
  acquisitionFees: 0.03,
  controlPremium: 0.1,
  lombardRate: 0.045,
  mortgageRate: 0.035,
  acquisitionRate: 0.05,
  guaranteedLoanRate: 0.05,
  shareholderLoanRate: 0.04,
  /** La banque prête au club au plus la moitié des actifs personnels hors club. */
  guaranteeCover: 0.5,
  /** Plancher de valeur des actions (part des produits) : un club pro sous licence garde une valeur. */
  valueFloor: 0.3,
} as const;

export interface PersonalAsset { id: string; kind: AssetKind; label: string; value: number; costBasis: number; acquired: IsoDate; saleOn?: IsoDate }
export interface PersonalLoan { id: string; label: string; kind: 'lombard' | 'hypotheque' | 'acquisition'; outstanding: number; rate: number; monthlyPayment: number; startDate: IsoDate }
export interface Guarantee { id: string; loanId: string; amount: number; date: IsoDate; strikes: number; called?: IsoDate }
export interface OwnerTx { date: IsoDate; amount: number; currency: CurrencyCode; label: string; counterparty: 'club' | 'banque' | 'fisc' | 'marché' | 'acheteur' | 'vie privée' | 'associés' }
export interface Holder { id: string; label: string; kind: 'proprietaire' | 'associe' | 'minoritaires'; shares: number; costBasis: number; capacity?: number }

export interface OwnerState {
  name: string;
  profile: WealthProfile;
  route: AcquisitionRoute;
  difficulty: Difficulty;
  currency: CurrencyCode;
  /** Résidence fiscale : toujours le pays du club (choix de Simon, 30/11). Code FIFA ; 'BE' dans les sauvegardes 0.40-0.45. */
  residence: string;
  cash: number;
  assets: PersonalAsset[];
  loans: PersonalLoan[];
  guarantees: Guarantee[];
  tx: OwnerTx[];
  holders: Holder[];
  acquiredOn: IsoDate;
  livingMonthly: number;
  salaryMonthly: number;
  taxYear: number;
  dividendExemptLeft: number;
  gainsExemptLeft: number;
  /** Plus-values de participation substantielle réalisées (fenêtre de 5 ans). */
  substantialGains: { date: IsoDate; amount: number }[];
  distressSince?: IsoDate;
  nextId: number;
  /** Dernière alerte du directeur financier (mois), pour ne pas la répéter. */
  dafAlert?: string;
}

export const isOwnerMode = (c: Career) => c.mode === 'owner' && !!c.owner;

export function ownerState(c: Career): OwnerState {
  if (!c.owner || c.mode !== 'owner') throw new Error('Cette partie n’est pas en mode propriétaire');
  return c.owner;
}

const eur = (minor: number) => formatEuros(cents(Math.round(minor)));
const round = (x: number) => Math.round(x);
function plusDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
function yearsBetween(a: IsoDate, b: IsoDate): number {
  return (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / (365.25 * 86_400_000);
}

function log(o: OwnerState, date: IsoDate, amount: number, label: string, counterparty: OwnerTx['counterparty']): void {
  o.tx.unshift({ date, amount: round(amount), currency: o.currency, label, counterparty });
  if (o.tx.length > 300) o.tx.length = 300;
}

function move(c: Career, amount: number, label: string, counterparty: OwnerTx['counterparty']): void {
  const o = ownerState(c);
  o.cash = round(o.cash + amount);
  log(o, c.world.currentDate, amount, label, counterparty);
}

/* ---------- Table de capitalisation et valeur ---------- */

export const me = (o: OwnerState) => o.holders.find((h) => h.kind === 'proprietaire')!;
export const totalShares = (o: OwnerState) => o.holders.reduce((a, h) => a + h.shares, 0);
export function stakePct(o: OwnerState): number {
  return me(o).shares / Math.max(1, totalShares(o));
}

/** Valeur des actions du club (100 %), en centimes : multiples des transactions belges, avec un plancher. */
export function clubEquityValue(c: Career): number {
  const v = clubValuation(c);
  return Math.max(v.equity.mid, v.revenueEuros * OWNER_RULES.valueFloor) * 100;
}
export function sharePrice(c: Career): number {
  return clubEquityValue(c) / Math.max(1, totalShares(ownerState(c)));
}

export type ControlLevel = 'statuts' | 'majorite' | 'minorite';
export function controlLevel(o: OwnerState): ControlLevel {
  const p = stakePct(o);
  return p >= 0.75 ? 'statuts' : p > 0.5 ? 'majorite' : 'minorite';
}
export const CONTROL_TEXT: Record<ControlLevel, string> = {
  statuts: 'Vous décidez seul, y compris les modifications de statuts (augmentation de capital) : trois quarts des voix au moins.',
  majorite: 'Vous contrôlez l’assemblée (comptes, dividendes, nominations), mais une augmentation de capital exige l’accord des autres actionnaires (trois quarts des voix).',
  minorite: 'Vous ne contrôlez plus l’assemblée : les autres actionnaires peuvent bloquer vos décisions.',
};

export interface WealthView {
  cash: number;
  liquid: number;
  illiquid: number;
  clubStake: number;
  clubLoans: number;
  debts: number;
  guarantees: number;
  net: number;
  /** Mois de train de vie et d'échéances couverts par les liquidités. */
  runwayMonths: number;
}

export function ownerLoansToClub(c: Career): number {
  return (c.world.finance[c.clubId]!.loans ?? []).filter((l) => l.lender === 'owner').reduce((a, l) => a + l.outstanding, 0);
}

/** Montant des comptes du club (sa devise) exprimé dans la devise de référence du propriétaire, au taux du jour. */
export function clubToOwner(c: Career, minor: number): number {
  const o = ownerState(c);
  const from = clubCurrency(c.world, c.clubId);
  if (from === o.currency) return round(minor);
  // Les comptes du jeu comptent en centièmes de l'unité (même le yen) : conversion par unités majeures.
  return round(toMajor(convert(c.world, fromMajor(minor / 100, from), o.currency).money) * 100);
}

export function wealth(c: Career): WealthView {
  const o = ownerState(c);
  const liquid = o.assets.filter((a) => ASSET_CLASSES[a.kind].saleDays <= 3).reduce((s, a) => s + a.value, 0);
  const illiquid = o.assets.filter((a) => ASSET_CLASSES[a.kind].saleDays > 3).reduce((s, a) => s + a.value, 0);
  const clubStake = clubToOwner(c, clubEquityValue(c) * stakePct(o));
  const clubLoans = clubToOwner(c, ownerLoansToClub(c));
  const debts = o.loans.reduce((s, l) => s + l.outstanding, 0);
  const guarantees = o.guarantees.filter((g) => !g.called).reduce((s, g) => {
    const l = c.world.finance[c.clubId]!.loans?.find((x) => x.id === g.loanId);
    return s + clubToOwner(c, l?.outstanding ?? 0);
  }, 0);
  const monthlyOut = o.livingMonthly + o.loans.reduce((s, l) => s + l.monthlyPayment, 0) - o.salaryMonthly * (1 - BE_TAX.salary);
  return {
    cash: o.cash, liquid, illiquid, clubStake, clubLoans, debts, guarantees,
    net: o.cash + liquid + illiquid + clubStake + clubLoans - debts,
    runwayMonths: monthlyOut > 0 ? (o.cash + liquid) / monthlyOut : Infinity,
  };
}

/* ---------- Création d'une partie propriétaire ---------- */

export interface OwnerStart { profile: WealthProfile; route: AcquisitionRoute; difficulty: Difficulty; name: string }

export interface AcquisitionPlan {
  equityValue: number;
  stake: number;
  price: number;
  fees: number;
  netDebt: number;
  loan: number;
  ownFunds: number;
  /** Patrimoine hors club après l'opération. */
  otherWealth: number;
  /** Besoin de trésorerie du club à couvrir dans les prochains mois (dettes échues, fonds propres). */
  clubNeeds: number;
}

/** Ce que coûte l'entrée au capital, et comment elle se finance (affiché avant de commencer). */
export function acquisitionPlan(c: Career, s: Pick<OwnerStart, 'route' | 'difficulty'>): AcquisitionPlan {
  const v = clubValuation(c);
  const equityValue = round(Math.max(v.equity.mid, v.revenueEuros * OWNER_RULES.valueFloor) * 100);
  const stake = ROUTES[s.route].stake;
  const price = s.route === 'heritage' ? 0 : round(equityValue * stake);
  const fees = round(price * OWNER_RULES.acquisitionFees);
  const loan = roundTo(price * DIFFICULTIES[s.difficulty].acquisitionLoan, 100_000_00);
  const ownFunds = price + fees - loan;
  const f = c.world.finance[c.clubId]!;
  const bs = balanceSheet(f);
  const needEq = Math.max(0, requiredEquity(c.world.clubs[c.clubId]!, c.season.year + 1) * 100 - bs.equity);
  const clubNeeds = round(overdueDebts(f) + needEq);
  // La fortune hors club suit la taille du club et ses besoins : on ne reprend pas un club endetté sans
  // pouvoir le recapitaliser. Base : la part achetée, 60 % des produits, ou les besoins de licence plus
  // une saison de pertes courantes (un quart des produits, ordre de grandeur des clubs belges).
  const scale = Math.max(equityValue * stake, v.revenueEuros * 100 * 0.6, clubNeeds * 1.2 + v.revenueEuros * 100 * 0.25);
  const otherWealth = roundTo(scale * DIFFICULTIES[s.difficulty].wealth, 100_000_00);
  return { equityValue, stake, price, fees, netDebt: round(v.netDebtEuros * 100), loan, ownFunds, otherWealth, clubNeeds };
}

/** Fait de la carrière une partie propriétaire : patrimoine, actions du club, opération d'acquisition. */
export function becomeOwner(c: Career, s: OwnerStart): OwnerState {
  const plan = acquisitionPlan(c, s);
  const d = c.world.currentDate;
  const p = OWNER_PROFILES[s.profile];
  const total = OWNER_RULES.totalShares;
  const mine = round(total * plan.stake);
  const holders: Holder[] = [{ id: 'moi', label: s.name || 'Vous', kind: 'proprietaire', shares: mine, costBasis: plan.price + plan.fees }];
  if (s.route === 'consortium') {
    const rest = total - mine;
    const rev = clubValuation(c).revenueEuros * 100;
    holders.push(
      { id: 'associe-1', label: 'Associé 1 (entrepreneur local)', kind: 'associe', shares: Math.floor(rest * 0.55), costBasis: round(plan.equityValue * 0.27), capacity: round(rev * 0.05) },
      { id: 'associe-2', label: 'Associé 2 (fonds régional)', kind: 'associe', shares: rest - Math.floor(rest * 0.55), costBasis: round(plan.equityValue * 0.22), capacity: round(rev * 0.03) },
    );
  } else if (mine < total) holders.push({ id: 'minoritaires', label: 'Supporters et anciens actionnaires', kind: 'minoritaires', shares: total - mine, costBasis: 0 });
  const o: OwnerState = {
    name: s.name || 'Propriétaire', profile: s.profile, route: s.route, difficulty: s.difficulty, currency: clubCurrency(c.world, c.clubId), residence: c.world.country ?? 'BEL',
    cash: 0, assets: [], loans: [], guarantees: [], tx: [], holders, acquiredOn: d,
    livingMonthly: 0, salaryMonthly: 0, taxYear: Number(d.slice(0, 4)), dividendExemptLeft: round(u(BE_TAX.dividendExemption)), gainsExemptLeft: round(u(BE_TAX.capitalGainsExemption)),
    substantialGains: [], nextId: 1,
  };
  // Patrimoine hors club : 3 % en compte courant, le reste réparti selon le profil.
  o.cash = round(plan.otherWealth * 0.03);
  for (const [k, w] of Object.entries(p.mix) as [AssetKind, number][]) {
    const value = round(plan.otherWealth * 0.97 * w);
    if (value > 0) o.assets.push({ id: `a${o.nextId++}`, kind: k, label: k === 'entreprise' ? (s.profile === 'famille' ? 'Part de l’entreprise familiale' : 'Votre entreprise') : ASSET_CLASSES[k].label, value, costBasis: value, acquired: d });
  }
  const business = o.assets.find((a) => a.kind === 'entreprise')?.value ?? 0;
  o.salaryMonthly = round((business * p.salary) / 12);
  // Train de vie (estimation) : 0,4 % du patrimoine par an, au moins 8 000 € par mois.
  o.livingMonthly = Math.max(roundTo(u(8_000_00), 100_00), round((plan.otherWealth * 0.004) / 12));
  c.mode = 'owner';
  c.owner = o;
  if (plan.loan > 0) o.loans.push({ id: `l${o.nextId++}`, label: 'Crédit d’acquisition du club', kind: 'acquisition', outstanding: plan.loan, rate: OWNER_RULES.acquisitionRate, monthlyPayment: round(annuity(plan.loan, OWNER_RULES.acquisitionRate, 84)), startDate: d });
  if (s.route === 'heritage') log(o, d, 0, `Héritage de ${Math.round(plan.stake * 100)} % des actions du club (transmission d’entreprise familiale exonérée)`, 'vie privée');
  else log(o, d, 0, `Achat de ${Math.round(plan.stake * 100)} % des actions : ${eur(plan.price)} payés aux vendeurs, ${eur(plan.fees)} de frais, dont ${eur(plan.loan)} empruntés. La dette du club reste dans le club.`, 'acheteur');
  return o;
}

/* ---------- Opérations avec le club ---------- */

function needCash(c: Career, amount: number): void {
  if (!(amount > 0)) throw new Error('Montant invalide');
  if (c.phase === 'ended') throw new Error('La partie est terminée');
  const o = ownerState(c);
  if (o.cash < amount) throw new Error(`Liquidités insuffisantes : ${eur(o.cash)} disponibles. Vendez un actif ou empruntez d’abord.`);
}

/** Augmentation de capital : l'argent va au club, contre de nouvelles actions. */
export function capitalIncrease(c: Career, euros: number): string {
  const amount = round(euros * 100);
  needCash(c, amount);
  const o = ownerState(c);
  const price = sharePrice(c);
  const myPct = stakePct(o);
  const f = c.world.finance[c.clubId]!;
  const needs = overdueDebts(f) > 0 || balanceSheet(f).equity < 0;
  const followers: { h: Holder; part: number }[] = [];
  for (const h of o.holders.filter((x) => x.kind === 'associe')) {
    const part = round((amount * (h.shares / totalShares(o))) / myPct);
    if ((h.capacity ?? 0) >= part) followers.push({ h, part });
  }
  if (controlLevel(o) !== 'statuts' && !needs && followers.length < o.holders.filter((x) => x.kind === 'associe').length) {
    throw new Error('Vos associés refusent de voter l’augmentation de capital (trois quarts des voix requis) : le club n’en a pas besoin et ils ne peuvent pas suivre.');
  }
  move(c, -amount, 'Augmentation de capital du club', 'club');
  const mineNew = Math.floor(amount / price);
  me(o).shares += mineNew;
  me(o).costBasis += amount;
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'capital', cash: cents(amount), pnl: cents(0), label: 'Augmentation de capital souscrite par le propriétaire' });
  let extra = 0;
  for (const { h, part } of followers) {
    h.shares += Math.floor(part / price);
    h.costBasis += part;
    h.capacity = (h.capacity ?? 0) - part;
    extra += part;
    record(c.world, c.clubId, { date: c.world.currentDate, category: 'capital', cash: cents(part), pnl: cents(0), label: `Augmentation de capital souscrite par ${h.label}` });
  }
  const pct = (stakePct(o) * 100).toFixed(1).replace('.', ',');
  return `${eur(amount)} apportés au capital${extra ? `, ${eur(extra)} de vos associés` : ''}. Vous détenez ${pct} % des actions.`;
}

/** Prêt d'actionnaire : le club reçoit l'argent et vous doit capital et intérêts. */
export function lendToClub(c: Career, euros: number, years = 5, rate: number = OWNER_RULES.shareholderLoanRate): string {
  const amount = round(euros * 100);
  needCash(c, amount);
  const o = ownerState(c);
  const f = c.world.finance[c.clubId]!;
  const id = `own-${o.nextId++}`;
  move(c, -amount, `Prêt d’actionnaire au club (${(rate * 100).toFixed(1).replace('.', ',')} %, ${years} ans)`, 'club');
  (f.loans ??= []).push({ id, label: 'Prêt d’actionnaire', outstanding: cents(amount), rate, monthlyPayment: cents(round(annuity(amount, rate, years * 12))), startDate: c.world.currentDate, lender: 'owner' });
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'loan', cash: cents(amount), pnl: cents(0), label: 'Prêt d’actionnaire reçu du propriétaire' });
  return `${eur(amount)} prêtés au club sur ${years} ans. Il vous remboursera chaque mois, intérêts compris (précompte de 30 % sur les intérêts).`;
}

/** Remboursement anticipé d'un prêt d'actionnaire, si la trésorerie du club le permet. */
export function requestRepayment(c: Career, euros: number): string {
  const f = c.world.finance[c.clubId]!;
  const loans = (f.loans ?? []).filter((l) => l.lender === 'owner');
  let amount = Math.min(round(euros * 100), loans.reduce((s, l) => s + l.outstanding, 0));
  if (!(amount > 0)) throw new Error('Aucun prêt d’actionnaire à rembourser');
  if (f.cash - amount < 0) throw new Error(`Le club n’a pas la trésorerie : ${eur(f.cash)} disponibles.`);
  const total = amount;
  for (const l of loans) {
    if (amount <= 0) break;
    const part = Math.min(amount, l.outstanding);
    l.outstanding = cents(l.outstanding - part);
    amount -= part;
  }
  f.loans = (f.loans ?? []).filter((l) => l.outstanding > 0);
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'loan-repayment', cash: cents(-total), pnl: cents(0), label: 'Remboursement anticipé du prêt d’actionnaire' });
  move(c, total, 'Remboursement anticipé du prêt d’actionnaire', 'club');
  return `Le club vous rembourse ${eur(total)}.`;
}

/** Ce que la banque accepte de prêter au club contre votre garantie personnelle. */
export function guaranteeCapacity(c: Career): number {
  const w = wealth(c);
  return Math.max(0, round((w.cash + w.liquid + w.illiquid) * OWNER_RULES.guaranteeCover - w.guarantees - w.debts));
}

/** Prêt bancaire au club, garanti par le propriétaire : aucun cash pour vous, un risque sur vos biens. */
export function guaranteeBankLoan(c: Career, euros: number, years = 5): string {
  const amount = round(euros * 100);
  if (!(amount > 0)) throw new Error('Montant invalide');
  if (amount > guaranteeCapacity(c)) throw new Error(`La banque ne prête pas autant contre votre garantie : au plus ${eur(guaranteeCapacity(c))}.`);
  const o = ownerState(c);
  const f = c.world.finance[c.clubId]!;
  const id = `bank-g${o.nextId++}`;
  (f.loans ??= []).push({ id, label: 'Prêt bancaire garanti par le propriétaire', outstanding: cents(amount), rate: OWNER_RULES.guaranteedLoanRate, monthlyPayment: cents(round(annuity(amount, OWNER_RULES.guaranteedLoanRate, years * 12))), startDate: c.world.currentDate, guaranteedBy: 'owner' });
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'loan', cash: cents(amount), pnl: cents(0), label: 'Prêt bancaire garanti par le propriétaire' });
  o.guarantees.push({ id: `g${o.nextId++}`, loanId: id, amount, date: c.world.currentDate, strikes: 0 });
  log(o, c.world.currentDate, 0, `Garantie personnelle d’un prêt bancaire au club (${eur(amount)}) : aucun argent ne vous est versé`, 'banque');
  return `La banque prête ${eur(amount)} au club. Si le club ne paie plus ses dettes, elle se tournera vers vous.`;
}

/** Montant maximal distribuable : fonds propres au-delà du capital et du minimum de licence, trésorerie suffisante. */
export function distributable(c: Career): { amount: number; reason: string } {
  const f = c.world.finance[c.clubId]!;
  const bs = balanceSheet(f);
  const reqEq = requiredEquity(c.world.clubs[c.clubId]!, c.season.year + 1) * 100;
  if (overdueDebts(f) > 0) return { amount: 0, reason: 'Le club a des dettes échues : aucune distribution possible.' };
  const byEquity = Math.min(bs.equity - Math.max(0, f.capital), bs.equity - Math.max(0, reqEq));
  const amount = Math.max(0, Math.min(byEquity, f.cash));
  if (amount <= 0) return { amount: 0, reason: bs.equity <= 0 ? 'Fonds propres négatifs : pas de bénéfice distribuable.' : byEquity <= 0 ? 'Les réserves ne dépassent pas le capital et le minimum de la licence.' : 'La trésorerie du club ne permet pas de payer.' };
  return { amount: Math.floor(amount / step(100_00)) * step(100_00), reason: 'Bénéfice distribuable et trésorerie suffisante.' };
}

/** Dividende voté par l'assemblée : tous les actionnaires reçoivent leur part, le club perd la trésorerie. */
export function payDividend(c: Career, euros: number): string {
  const amount = round(euros * 100);
  const o = ownerState(c);
  if (controlLevel(o) === 'minorite') throw new Error('Vous ne contrôlez pas l’assemblée générale.');
  const max = distributable(c);
  if (!(amount > 0) || amount > max.amount) throw new Error(`Distribution refusée : ${max.amount > 0 ? `au plus ${eur(max.amount)}` : max.reason}`);
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'dividend', cash: cents(-amount), pnl: cents(0), label: 'Dividende versé aux actionnaires' });
  resetTaxYear(c);
  const gross = round(amount * stakePct(o));
  const taxed = Math.max(0, gross - o.dividendExemptLeft);
  o.dividendExemptLeft = Math.max(0, o.dividendExemptLeft - gross);
  const tax = round(taxed * BE_TAX.withholding);
  move(c, gross, 'Dividende du club (brut)', 'club');
  move(c, -tax, 'Précompte mobilier sur le dividende (30 %)', 'fisc');
  return `Dividende de ${eur(amount)} : votre part brute ${eur(gross)}, ${eur(tax)} de précompte, ${eur(gross - tax)} nets pour vous. Les autres actionnaires reçoivent le reste.`;
}

/** Rachat d'actions aux minoritaires ou associés, avec une prime de contrôle. Le prix va au vendeur. */
export function buyShares(c: Career, holderId: string, shares: number): string {
  const o = ownerState(c);
  const h = o.holders.find((x) => x.id === holderId && x.kind !== 'proprietaire');
  if (!h) throw new Error('Actionnaire introuvable');
  const n = Math.min(h.shares, Math.floor(shares));
  if (!(n > 0)) throw new Error('Nombre d’actions invalide');
  const cost = round(n * sharePrice(c) * (1 + OWNER_RULES.controlPremium));
  needCash(c, cost);
  move(c, -cost, `Rachat de ${n.toLocaleString('fr-BE')} actions à ${h.label}`, 'associés');
  h.costBasis = round(h.costBasis * (1 - n / h.shares));
  h.shares -= n;
  me(o).shares += n;
  me(o).costBasis += cost;
  o.holders = o.holders.filter((x) => x.shares > 0);
  return `${n.toLocaleString('fr-BE')} actions rachetées pour ${eur(cost)} (prime de contrôle incluse). Le club ne reçoit rien : l’argent va au vendeur.`;
}

/* ---------- Patrimoine privé ---------- */

function resetTaxYear(c: Career): void {
  const o = ownerState(c);
  const y = Number(c.world.currentDate.slice(0, 4));
  if (o.taxYear !== y) { o.taxYear = y; o.dividendExemptLeft = round(u(BE_TAX.dividendExemption)); o.gainsExemptLeft = round(u(BE_TAX.capitalGainsExemption)); }
}

/** Impôt belge sur une plus-value de participation substantielle, tranches appliquées par paliers sur 5 ans. */
export function substantialTax(o: OwnerState, date: IsoDate, gain: number): number {
  if (gain <= 0) return 0;
  const before = o.substantialGains.filter((g) => yearsBetween(g.date, date) < 5).reduce((s, g) => s + g.amount, 0);
  let tax = 0, lo = 0;
  for (const [h, rate] of BE_TAX.substantial) {
    const hi = u(h);
    const from = Math.max(lo, before), to = Math.min(hi, before + gain);
    if (to > from) tax += (to - from) * rate;
    lo = hi;
  }
  return round(tax);
}

function gainTax(c: Career, a: PersonalAsset, proceeds: number): number {
  const o = ownerState(c);
  const gain = proceeds - a.costBasis;
  if (gain <= 0) return 0;
  if (a.kind === 'actions' || a.kind === 'obligations') {
    resetTaxYear(c);
    const taxed = Math.max(0, gain - o.gainsExemptLeft);
    o.gainsExemptLeft = Math.max(0, o.gainsExemptLeft - gain);
    return round(taxed * BE_TAX.capitalGainsRate);
  }
  if (a.kind === 'immobilier') return yearsBetween(a.acquired, c.world.currentDate) < 5 ? round(gain * BE_TAX.realEstateShortTerm) : 0;
  if (a.kind === 'entreprise') {
    const t = substantialTax(o, c.world.currentDate, gain);
    o.substantialGains.push({ date: c.world.currentDate, amount: gain });
    return t;
  }
  return 0;
}

export function buyAsset(c: Career, kind: AssetKind, euros: number): string {
  const amount = round(euros * 100);
  needCash(c, amount);
  if (kind === 'entreprise') throw new Error('Une prise de participation dans une entreprise se négocie : pas encore disponible.');
  const o = ownerState(c);
  move(c, -amount, `Achat : ${ASSET_CLASSES[kind].label.toLowerCase()}`, 'marché');
  const same = o.assets.find((a) => a.kind === kind && !a.saleOn && kind !== 'immobilier');
  if (same) { same.value += amount; same.costBasis += amount; } else o.assets.push({ id: `a${o.nextId++}`, kind, label: kind === 'immobilier' ? 'Immeuble de rapport' : ASSET_CLASSES[kind].label, value: amount, costBasis: amount, acquired: c.world.currentDate });
  return `${eur(amount)} investis en ${ASSET_CLASSES[kind].label.toLowerCase()}.`;
}

function completeSale(c: Career, a: PersonalAsset, proceeds: number, label: string): string {
  const o = ownerState(c);
  const tax = gainTax(c, a, proceeds);
  o.assets = o.assets.filter((x) => x.id !== a.id);
  move(c, proceeds, label, 'marché');
  if (tax > 0) move(c, -tax, `Impôt sur la plus-value : ${a.label.toLowerCase()}`, 'fisc');
  return `${a.label} vendu${a.kind === 'immobilier' ? '' : 's'} : ${eur(proceeds)}${tax > 0 ? `, ${eur(tax)} d’impôt sur la plus-value` : ''}.`;
}

/** Vente d'un actif : immédiate s'il est liquide ; sinon mise en vente (délai) ou vente forcée avec décote. */
export function sellAsset(c: Career, assetId: string, opts: { urgent?: boolean; euros?: number } = {}): string {
  const o = ownerState(c);
  const a = o.assets.find((x) => x.id === assetId);
  if (!a) throw new Error('Actif introuvable');
  const k = ASSET_CLASSES[a.kind];
  if (opts.euros !== undefined && opts.euros * 100 < a.value && k.saleDays <= 3) {
    // Vente partielle d'un actif liquide.
    const part = round(opts.euros * 100);
    if (!(part > 0)) throw new Error('Montant invalide');
    const share = part / a.value;
    const piece: PersonalAsset = { ...a, id: `${a.id}-p`, value: part, costBasis: round(a.costBasis * share) };
    a.value -= part; a.costBasis -= piece.costBasis;
    o.assets.push(piece);
    return completeSale(c, piece, part, `Vente partielle : ${a.label.toLowerCase()}`);
  }
  if (k.saleDays <= 3) return completeSale(c, a, a.value, `Vente : ${a.label.toLowerCase()}`);
  if (opts.urgent) return completeSale(c, a, round(a.value * (1 - k.haircut)), `Vente forcée (décote ${Math.round(k.haircut * 100)} %) : ${a.label.toLowerCase()}`);
  if (a.saleOn) throw new Error('Déjà en vente');
  a.saleOn = plusDays(c.world.currentDate, k.saleDays);
  log(o, c.world.currentDate, 0, `Mise en vente : ${a.label.toLowerCase()} (acte prévu le ${a.saleOn.split('-').reverse().join('/')})`, 'marché');
  return `${a.label} mis en vente : l’argent arrivera vers le ${a.saleOn.split('-').reverse().join('/')}.`;
}

/** Capacité d'emprunt personnel : crédit lombard sur le portefeuille, hypothécaire sur l'immobilier. */
export function borrowCapacity(c: Career, kind: 'lombard' | 'hypotheque'): number {
  const o = ownerState(c);
  const base = o.assets.filter((a) => (kind === 'lombard' ? a.kind === 'actions' || a.kind === 'obligations' : a.kind === 'immobilier')).reduce((s, a) => s + a.value * ASSET_CLASSES[a.kind].ltv, 0);
  const used = o.loans.filter((l) => l.kind === kind).reduce((s, l) => s + l.outstanding, 0);
  return Math.max(0, Math.floor((base - used) / step(10_000_00)) * step(10_000_00));
}

export function borrow(c: Career, kind: 'lombard' | 'hypotheque', euros: number, years = kind === 'lombard' ? 3 : 15): string {
  const amount = round(euros * 100);
  if (!(amount > 0)) throw new Error('Montant invalide');
  if (amount > borrowCapacity(c, kind)) throw new Error(`La banque prête au plus ${eur(borrowCapacity(c, kind))} contre ces garanties.`);
  const o = ownerState(c);
  const rate = kind === 'lombard' ? OWNER_RULES.lombardRate : OWNER_RULES.mortgageRate;
  o.loans.push({ id: `l${o.nextId++}`, label: kind === 'lombard' ? 'Crédit lombard (portefeuille en gage)' : 'Crédit hypothécaire', kind, outstanding: amount, rate, monthlyPayment: round(annuity(amount, rate, years * 12)), startDate: c.world.currentDate });
  move(c, amount, kind === 'lombard' ? 'Crédit lombard' : 'Crédit hypothécaire', 'banque');
  return `${eur(amount)} empruntés à ${(rate * 100).toFixed(1).replace('.', ',')} % sur ${years} ans.`;
}

export function repayPersonalLoan(c: Career, loanId: string): string {
  const o = ownerState(c);
  const l = o.loans.find((x) => x.id === loanId);
  if (!l) throw new Error('Crédit introuvable');
  needCash(c, l.outstanding);
  move(c, -l.outstanding, `Remboursement anticipé : ${l.label.toLowerCase()}`, 'banque');
  o.loans = o.loans.filter((x) => x.id !== loanId);
  return `${l.label} remboursé.`;
}

/* ---------- Offres d'investisseurs adressées au propriétaire ---------- */

/** Le propriétaire accepte une offre : rachat (il vend ses actions) ou entrée minoritaire (augmentation de capital). */
export function acceptInvestorOffer(c: Career, offerId: string): string {
  const o = ownerState(c);
  const off = shareholdingOf(c).offers.find((x) => x.id === offerId && x.status === 'pending');
  if (!off) throw new Error('Offre introuvable ou expirée');
  const p = INVESTOR_PROFILES[off.profile];
  off.status = 'accepted';
  if (off.kind === 'minoritaire') {
    const newShares = Math.floor(totalShares(o) * (off.stake / 100) / (1 - off.stake / 100));
    o.holders.push({ id: `inv-${off.id}`, label: p.label, kind: 'minoritaires', shares: newShares, costBasis: off.euros * 100 });
    record(c.world, c.clubId, { date: c.world.currentDate, category: 'capital', cash: cents(off.euros * 100), pnl: cents(0), label: `Augmentation de capital souscrite par ${p.label} (${off.stake} %)` });
    log(o, c.world.currentDate, 0, `Entrée au capital de ${p.label} : ${eur(off.euros * 100)} versés au club, vous êtes dilué`, 'associés');
    off.outcome = `${p.label} entre au capital : ${eur(off.euros * 100)} pour le club. Vous détenez désormais ${(stakePct(o) * 100).toFixed(1).replace('.', ',')} %.`;
    return off.outcome;
  }
  // Rachat : l'acheteur reprend 100 % ; chacun reçoit sa part du prix, rien ne va au club.
  const proceeds = round(off.euros * 100 * stakePct(o));
  const gain = proceeds - me(o).costBasis;
  const tax = stakePct(o) >= 0.2 ? substantialTax(o, c.world.currentDate, gain) : Math.max(0, round((gain - o.gainsExemptLeft) * BE_TAX.capitalGainsRate));
  if (gain > 0) o.substantialGains.push({ date: c.world.currentDate, amount: gain });
  move(c, proceeds, `Vente de vos actions du club à ${p.label}`, 'acheteur');
  if (tax > 0) move(c, -tax, 'Impôt sur la plus-value de participation substantielle', 'fisc');
  me(o).shares = 0;
  off.outcome = `Vous vendez le club à ${p.label} : ${eur(proceeds)} pour vos actions${tax > 0 ? `, ${eur(tax)} d’impôt` : ''}, plus-value ${eur(gain)}.`;
  c.phase = 'ended';
  c.ended = { date: c.world.currentDate, reason: `${off.outcome} Votre aventure de propriétaire s’achève avec un patrimoine de ${eur(wealth(c).net)}.` };
  postMessage(c, { kind: 'info', title: 'Vous avez vendu le club', body: c.ended.reason });
  return off.outcome;
}

export function rejectInvestorOffer(c: Career, offerId: string): string {
  const off = shareholdingOf(c).offers.find((x) => x.id === offerId && x.status === 'pending');
  if (!off) throw new Error('Offre introuvable ou expirée');
  off.status = 'rejected';
  off.outcome = 'Vous refusez l’offre.';
  return off.outcome;
}

/** Sans réponse du propriétaire à l'échéance, l'investisseur retire son offre. */
export function expireOffer(c: Career, off: InvestorOffer): void {
  off.status = 'rejected';
  off.outcome = 'Faute de réponse, l’investisseur retire son offre.';
  postMessage(c, { kind: 'info', title: 'Offre retirée', body: off.outcome });
}

/* ---------- Tour quotidien ---------- */

function revalue(c: Career, a: PersonalAsset): void {
  const k = ASSET_CLASSES[a.kind];
  if (k.vol === 0 && k.growth === 0) return;
  const z = Rng.fromSeed(deriveSeed(c.world.seed, 'patrimoine', a.kind, c.world.currentDate)).normal();
  const dt = 1 / 12;
  a.value = Math.max(0, round(a.value * Math.exp((k.growth - (k.vol * k.vol) / 2) * dt + k.vol * Math.sqrt(dt) * z)));
}

function monthly(c: Career): void {
  const o = ownerState(c);
  const d = c.world.currentDate;
  resetTaxYear(c);
  move(c, -o.livingMonthly, 'Train de vie et charges privées', 'vie privée');
  if (o.salaryMonthly > 0) {
    move(c, o.salaryMonthly, 'Rémunération de dirigeant (brut)', 'vie privée');
    move(c, -round(o.salaryMonthly * BE_TAX.salary), 'Impôt et cotisations sur la rémunération (estimation)', 'fisc');
  }
  for (const a of o.assets) {
    const k = ASSET_CLASSES[a.kind];
    const inc = round((a.value * k.income) / 12);
    if (inc > 0) {
      let taxable = inc;
      if (a.kind === 'actions' || a.kind === 'entreprise') { taxable = Math.max(0, inc - o.dividendExemptLeft); o.dividendExemptLeft = Math.max(0, o.dividendExemptLeft - inc); }
      move(c, inc - round(taxable * k.incomeTax), `${a.kind === 'immobilier' ? 'Loyers nets' : a.kind === 'obligations' ? 'Coupons' : a.kind === 'monetaire' ? 'Intérêts' : 'Dividendes'} : ${a.label.toLowerCase()} (après impôt)`, 'marché');
    }
    revalue(c, a);
  }
  for (const l of o.loans) {
    const interest = round((l.outstanding * l.rate) / 12);
    const principal = Math.min(l.outstanding, Math.max(0, l.monthlyPayment - interest));
    l.outstanding -= principal;
    move(c, -(interest + principal), `Mensualité : ${l.label.toLowerCase()}`, 'banque');
  }
  o.loans = o.loans.filter((l) => l.outstanding > 0);
  // Garanties : la banque appelle la garantie après deux mois de dettes échues du club.
  const f = c.world.finance[c.clubId]!;
  for (const g of o.guarantees.filter((x) => !x.called)) {
    const loan = f.loans?.find((x) => x.id === g.loanId);
    if (!loan) { g.called = d; continue; }
    g.strikes = overdueDebts(f) > 0 ? g.strikes + 1 : 0;
    if (g.strikes >= 2) {
      g.called = d;
      move(c, -loan.outstanding, 'Garantie appelée par la banque : vous payez le solde du prêt du club', 'banque');
      loan.lender = 'owner';
      delete loan.guaranteedBy;
      loan.label = 'Prêt repris par le propriétaire (garantie appelée)';
      postMessage(c, { kind: 'info', title: 'La banque appelle votre garantie', body: `Le club ne paie plus ses dettes depuis deux mois. Vous réglez ${eur(loan.outstanding)} à la banque et devenez créancier du club pour ce montant.` });
    }
  }
}

function distress(c: Career): void {
  const o = ownerState(c);
  const d = c.world.currentDate;
  if (o.cash >= 0) { if (o.distressSince) { delete o.distressSince; postMessage(c, { kind: 'info', title: 'Vos comptes personnels sont rétablis', body: 'Vos liquidités sont redevenues positives.' }); } return; }
  // D'abord les placements liquides, vendus d'office par la banque.
  for (const kind of ['monetaire', 'obligations', 'actions'] as AssetKind[]) {
    for (const a of o.assets.filter((x) => x.kind === kind)) {
      if (o.cash >= 0) break;
      const need = -o.cash;
      sellAsset(c, a.id, a.value > need * 1.02 ? { euros: Math.ceil((need * 1.02) / 100) } : {});
    }
  }
  if (o.cash >= 0) return;
  if (!o.distressSince) {
    o.distressSince = d;
    postMessage(c, { kind: 'info', title: 'Découvert personnel : vos créanciers s’inquiètent', body: `Vos comptes personnels sont à découvert (${eur(o.cash)}) et vos placements liquides sont épuisés. Sous 60 jours, vos biens seront vendus d’office avec décote ; à 90 jours, vos actions du club.` });
    return;
  }
  const days = yearsBetween(o.distressSince, d) * 365.25;
  if (days >= 60) for (const a of [...o.assets]) { if (o.cash >= 0) break; completeSale(c, a, round(a.value * (1 - ASSET_CLASSES[a.kind].haircut)), `Vente d’office (décote) : ${a.label.toLowerCase()}`); }
  if (o.cash < 0 && days >= 90) {
    const proceeds = round(clubEquityValue(c) * stakePct(o) * 0.7);
    move(c, proceeds, 'Vente forcée de vos actions du club (décote de 30 %)', 'acheteur');
    me(o).shares = 0;
    c.phase = 'ended';
    c.ended = { date: d, reason: `Insolvable, vous devez céder vos actions du club pour ${eur(proceeds)} sous la pression de vos créanciers. ${o.cash < 0 ? 'Même ainsi, vos dettes dépassent vos biens : faillite personnelle.' : ''}`.trim() };
    postMessage(c, { kind: 'info', title: 'Vous perdez le club', body: c.ended.reason });
  }
}

/** Tour quotidien du propriétaire : paiements du club, ventes en cours, puis le 1er du mois revenus, charges et risques. */
export function ownerDaily(c: Career): void {
  if (!isOwnerMode(c) || c.phase === 'ended') return;
  const o = ownerState(c);
  const d = c.world.currentDate;
  const receipts = c.world.ownerReceipts ?? [];
  if (receipts.length) {
    for (const r of receipts.splice(0)) {
      if (r.interest > 0) {
        move(c, r.interest, 'Intérêts du prêt d’actionnaire (brut)', 'club');
        move(c, -round(r.interest * BE_TAX.withholding), 'Précompte mobilier sur les intérêts (30 %)', 'fisc');
      }
      if (r.principal > 0) move(c, r.principal, 'Remboursement du prêt d’actionnaire par le club', 'club');
    }
  }
  for (const a of o.assets.filter((x) => x.saleOn && x.saleOn <= d)) {
    const msg = completeSale(c, a, a.value, `Vente conclue : ${a.label.toLowerCase()}`);
    postMessage(c, { kind: 'info', title: 'Vente conclue', body: msg });
  }
  if (d.slice(8) === '01') { monthly(c); distress(c); }
}

/** Alerte du directeur financier au propriétaire : il ne puise jamais lui-même dans votre fortune. */
export function ownerFinanceAlert(c: Career, debts: number, equity: number): void {
  const o = ownerState(c);
  const month = c.world.currentDate.slice(0, 7);
  if (o.dafAlert === month || debts + equity <= 0) return;
  o.dafAlert = month;
  postMessage(c, {
    kind: 'info',
    title: 'Le directeur financier vous demande de l’aide',
    body: `${debts > 0 ? `Le club a ${eur(debts * 100)} de dettes échues ou prévues d’ici un mois. ` : ''}${equity > 0 ? `Il manque ${eur(equity * 100)} de fonds propres pour la licence. ` : ''}Vous seul décidez : augmentation de capital, prêt d’actionnaire ou garantie d’un prêt bancaire, dans Club > Propriété.`,
  });
}
