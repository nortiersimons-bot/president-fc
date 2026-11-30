/**
 * Fiscalité du propriétaire, personne physique résidente du pays de son club (choix de Simon, 30/11).
 * Règles 2026 relevées le 30/11/2026 ; sources détaillées dans docs/sources/fiscalite-proprietaire.md
 * (PwC Worldwide Tax Summaries, Deloitte Highlights 2026, KPMG, notaire.be, service-public, NTA…).
 *
 * Les seuils sont exprimés en euros du modèle, convertis au taux réel du 30/11/2026 pour les devises
 * locales (u() les ramène dans la devise des comptes, indexation argentine comprise).
 * Les valeurs marquées « estimation » n'ont pas de source 2026 vérifiée.
 */
import { u } from './world/context.ts';

/** Tranches [plafond en euros du modèle, taux] appliquées par paliers. */
export type Brackets = [number, number][];

export interface OwnerTaxRules {
  /** Libellé de l'impôt sur les dividendes. */
  dividendLabel: string;
  /** Taux effectif sur un dividende reçu par le propriétaire (taux marginal pour un grand patrimoine). */
  dividend: number;
  /** Exonération annuelle de dividendes (euros du modèle). */
  dividendExemption: number;
  /** Intérêts reçus (prêt d'actionnaire, placements). */
  interest: number;
  interestLabel: string;
  /** Plus-values sur placements cotés : taux et exonération annuelle. */
  portfolioGains: number;
  portfolioExemption: number;
  /** Plus-value de cession d'une participation importante (le club) : tranches sur 5 ans. */
  substantial: Brackets;
  substantialLabel: string;
  /** Plus-value immobilière d'un bien revendu dans les 5 ans. */
  realEstateShortTerm: number;
  /** Loyers nets. */
  rental: number;
  /** Rémunération de dirigeant (impôt et cotisations, estimation). */
  salary: number;
  /** Impôt annuel sur le patrimoine : base et tranches (au-delà du seuil d'entrée). */
  wealth?: { label: string; base: 'immobilier' | 'titres' | 'hors-club'; threshold: number; brackets: Brackets };
  /** Droits de succession en ligne directe, par enfant. */
  inheritance: {
    allowance: number;
    brackets: Brackets;
    /** Régime de transmission d'entreprise : part de la valeur exonérée, ou taux forfaitaire. */
    business?: { label: string; exempt?: number; flatRate?: number; condition: string };
  };
  /**
   * Donation en ligne directe (parent → enfant), si elle diffère de la succession : abattement, tranches,
   * régime d'entreprise et réduction liée à l'âge du donateur.
   */
  gift?: {
    allowance?: number;
    brackets?: Brackets;
    business?: { label: string; exempt?: number; flatRate?: number; condition: string; /** Années pendant lesquelles l'héritier doit garder les actions (sinon l'avantage est repris). */ keepYears: number };
    /** Réduction des droits si le donateur a moins de `age` ans. */
    youngDonor?: { age: number; reduction: number };
  };
  /** Années de conservation exigées par le régime d'entreprise de la succession. */
  businessKeepYears?: number;
  /** Holding : part des dividendes reçus de la filiale exonérée, et impôt des sociétés. */
  holding: { exempt: number; corporateRate: number; regime: string; /** Impôt effectif de la holding sur la plus-value de cession du club. */ gains: number };
}

const eurOf = (major: number, perEur: number) => major / perEur;
const ARS = 1750.56;
const JPY = 175.84;

export const OWNER_TAX: Record<string, OwnerTaxRules> = {
  BEL: {
    dividendLabel: 'Précompte mobilier (30 %)', dividend: 0.3, dividendExemption: 859,
    interest: 0.3, interestLabel: 'Précompte mobilier (30 %)',
    portfolioGains: 0.1, portfolioExemption: 10_000,
    // Taxe sur les plus-values (loi du 03/04/2026) : 1 M€ exonéré sur 5 ans, puis 0 à 10 % (paliers estimés).
    substantial: [[1_000_000, 0], [2_500_000, 0.0125], [5_000_000, 0.025], [10_000_000, 0.05], [Infinity, 0.1]],
    substantialLabel: 'Taxe sur la plus-value de participation importante',
    realEstateShortTerm: 0.165, rental: 0.25, salary: 0.45,
    wealth: { label: 'Taxe annuelle sur les comptes-titres (0,15 %)', base: 'titres', threshold: 1_000_000, brackets: [[Infinity, 0.0015]] },
    inheritance: {
      allowance: 15_000,
      brackets: [[50_000, 0.03], [100_000, 0.08], [175_000, 0.09], [250_000, 0.18], [500_000, 0.24], [Infinity, 0.3]],
      business: { label: 'Transmission d’entreprise familiale (Bruxelles)', flatRate: 0.03, condition: 'au moins 50 % des droits de vote dans la famille' },
    },
    // Donation mobilière en ligne directe à Bruxelles : 3 % ; entreprise familiale : 0 %, activité maintenue 3 ans.
    gift: { allowance: 0, brackets: [[Infinity, 0.03]], business: { label: 'Donation d’entreprise familiale (Bruxelles, 0 %)', flatRate: 0, condition: 'au moins 50 % des droits de vote dans la famille', keepYears: 3 } },
    businessKeepYears: 3,
    holding: { exempt: 1, corporateRate: 0.25, regime: 'Revenus définitivement taxés (100 %)' , gains: 0 },
  },
  FRA: {
    dividendLabel: 'Prélèvement forfaitaire unique (31,4 %)', dividend: 0.314, dividendExemption: 0,
    interest: 0.314, interestLabel: 'Prélèvement forfaitaire unique (31,4 %)',
    portfolioGains: 0.314, portfolioExemption: 0,
    substantial: [[Infinity, 0.314]], substantialLabel: 'Prélèvement forfaitaire unique sur la plus-value (31,4 %)',
    realEstateShortTerm: 0.376, rental: 0.45, salary: 0.49,
    wealth: { label: 'Impôt sur la fortune immobilière', base: 'immobilier', threshold: 1_300_000, brackets: [[800_000, 0], [1_300_000, 0.005], [2_570_000, 0.007], [5_000_000, 0.01], [10_000_000, 0.0125], [Infinity, 0.015]] },
    inheritance: {
      allowance: 100_000,
      brackets: [[8_072, 0.05], [12_109, 0.1], [15_932, 0.15], [552_324, 0.2], [902_838, 0.3], [1_805_677, 0.4], [Infinity, 0.45]],
      business: { label: 'Pacte Dutreil', exempt: 0.75, condition: 'engagement de conservation de 2 ans, puis 6 ans pour l’héritier' },
    },
    // Donation : même barème et abattement ; Dutreil (engagement individuel de 6 ans) ; réduction de 50 % si le donateur a moins de 70 ans (estimation).
    gift: { business: { label: 'Pacte Dutreil', exempt: 0.75, condition: 'actions détenues depuis au moins 2 ans', keepYears: 6 }, youngDonor: { age: 70, reduction: 0.5 } },
    businessKeepYears: 6,
    holding: { exempt: 0.95, corporateRate: 0.25, regime: 'Régime mère-fille (95 %)' , gains: 0.03 },
  },
  ARG: {
    dividendLabel: 'Impôt cédulaire sur les dividendes (7 %)', dividend: 0.07, dividendExemption: 0,
    interest: 0.35, interestLabel: 'Impôt sur le revenu (barème, 35 %)',
    portfolioGains: 0, portfolioExemption: 0,
    substantial: [[Infinity, 0.15]], substantialLabel: 'Impôt cédulaire sur la plus-value (15 %)',
    realEstateShortTerm: 0.15, rental: 0.35, salary: 0.35,
    // Bienes Personales (exercice 2025, valeurs 2026 non publiées) ; les actions de sociétés argentines en sont exclues.
    wealth: { label: 'Bienes Personales', base: 'hors-club', threshold: eurOf(384_728_045, ARS), brackets: [[eurOf(384_728_045, ARS), 0], [eurOf(384_728_045 + 52_664_283, ARS), 0.005], [eurOf(384_728_045 + 114_105_947, ARS), 0.0075], [Infinity, 0.01]] },
    // Province de Buenos Aires : minimum non imposable 2026 ; taux 2024 d'environ 1,6 à 7 % (barème 2026 non publié, estimation).
    inheritance: { allowance: eurOf(23_243_337, ARS), brackets: [[eurOf(100_000_000, ARS), 0.016], [eurOf(1_000_000_000, ARS), 0.04], [Infinity, 0.07]] },
    holding: { exempt: 1, corporateRate: 0.35, regime: 'Dividendes entre sociétés argentines non imposés' , gains: 0.35 },
  },
  MEX: {
    // Dividende majoré du crédit d'ISR (taux marginal 35 %, impôt société 30 %) plus 10 % additionnels : environ 17,1 %.
    dividendLabel: 'ISR sur le dividende et retenue de 10 %', dividend: 0.171, dividendExemption: 0,
    interest: 0.35, interestLabel: 'ISR (barème, 35 %)',
    portfolioGains: 0.1, portfolioExemption: 0,
    substantial: [[Infinity, 0.35]], substantialLabel: 'ISR sur la plus-value (barème, estimation)',
    realEstateShortTerm: 0.35, rental: 0.35, salary: 0.35,
    inheritance: { allowance: 0, brackets: [[Infinity, 0]] },
    holding: { exempt: 1, corporateRate: 0.3, regime: 'Dividendes portés au compte CUFIN, non imposés' , gains: 0.3 },
  },
  MAR: {
    // 11,25 % en 2026, 10 % à partir de 2027 (taux de l'année de mise en paiement).
    dividendLabel: 'Retenue à la source sur les dividendes', dividend: 0.1125, dividendExemption: 0,
    interest: 0.3, interestLabel: 'Retenue à la source (30 %)',
    portfolioGains: 0.15, portfolioExemption: 0,
    substantial: [[Infinity, 0.2]], substantialLabel: 'Impôt sur la plus-value (20 %)',
    realEstateShortTerm: 0.2, rental: 0.15, salary: 0.37,
    inheritance: { allowance: 0, brackets: [[Infinity, 0]] },
    // Droits d'enregistrement réduits sur les donations en ligne directe (environ 1,5 %, estimation).
    gift: { allowance: 0, brackets: [[Infinity, 0.015]] },
    holding: { exempt: 1, corporateRate: 0.2, regime: 'Dividendes reçus déductibles à 100 %' , gains: 0.2 },
  },
  JPN: {
    // Actionnaire de plus de 3 % d'une société non cotée : barème global (taux marginal estimé, crédit déduit).
    dividendLabel: 'Impôt sur le revenu (barème global)', dividend: 0.49, dividendExemption: 0,
    interest: 0.20315, interestLabel: 'Imposition séparée (20,315 %)',
    portfolioGains: 0.20315, portfolioExemption: 0,
    substantial: [[Infinity, 0.20315]], substantialLabel: 'Imposition séparée de la plus-value (20,315 %)',
    realEstateShortTerm: 0.3963, rental: 0.55, salary: 0.55,
    inheritance: {
      allowance: eurOf(36_000_000, JPY),
      brackets: [[eurOf(10_000_000, JPY), 0.1], [eurOf(30_000_000, JPY), 0.15], [eurOf(50_000_000, JPY), 0.2], [eurOf(100_000_000, JPY), 0.3], [eurOf(200_000_000, JPY), 0.4], [eurOf(300_000_000, JPY), 0.45], [eurOf(600_000_000, JPY), 0.5], [Infinity, 0.55]],
      business: { label: 'Régime spécial de transmission d’entreprise', exempt: 1, condition: 'sursis de paiement sur les actions non cotées, plan déposé avant le 30/09/2027' },
    },
    // Le sursis couvre aussi les donations d'actions non cotées (transmissions jusqu'au 31/12/2027) ; l'héritier garde les actions (5 ans, estimation).
    gift: { business: { label: 'Régime spécial de transmission d’entreprise (sursis)', exempt: 1, condition: 'transmission avant le 31/12/2027', keepYears: 5 } },
    businessKeepYears: 5,
    holding: { exempt: 1, corporateRate: 0.3543, regime: 'Exclusion des dividendes d’une filiale (100 %)' , gains: 0.3543 },
  },
  NZL: {
    // Barème 39 % avec crédit d'imputation de l'impôt société (28 %) : environ 15,3 % du dividende versé.
    dividendLabel: 'Impôt sur le revenu (après crédit d’imputation)', dividend: 0.153, dividendExemption: 0,
    interest: 0.39, interestLabel: 'Impôt sur le revenu (39 %)',
    portfolioGains: 0, portfolioExemption: 0,
    substantial: [[Infinity, 0]], substantialLabel: 'Pas d’impôt sur la plus-value',
    realEstateShortTerm: 0.39, rental: 0.39, salary: 0.39,
    inheritance: { allowance: 0, brackets: [[Infinity, 0]] },
    holding: { exempt: 1, corporateRate: 0.28, regime: 'Dividendes intra-groupe exonérés' , gains: 0 },
  },
};

/** Règles du pays de résidence ('BE' dans les sauvegardes 0.40-0.45 : Belgique). */
export function taxRules(residence: string | undefined): OwnerTaxRules {
  return OWNER_TAX[residence === 'BE' || !residence ? 'BEL' : residence] ?? OWNER_TAX.BEL!;
}

/** Taux de la retenue sur dividendes au Maroc selon l'année (10 % à partir de 2027). */
export function dividendRate(residence: string | undefined, year: number): number {
  const r = taxRules(residence);
  return (residence === 'MAR' && year >= 2027) ? 0.1 : r.dividend;
}

/** Impôt par tranches sur `amount` (montant dans la devise des comptes, centimes), sachant `before` déjà imposé. */
export function bracketTax(brackets: Brackets, amount: number, before = 0): number {
  if (amount <= 0) return 0;
  let tax = 0;
  let lo = 0;
  for (const [h, rate] of brackets) {
    const hi = h === Infinity ? Infinity : u(h) * 100;
    const from = Math.max(lo, before);
    const to = Math.min(hi, before + amount);
    if (to > from) tax += (to - from) * rate;
    lo = hi;
  }
  return Math.round(tax);
}

/** Taux affiché en pourcentage français (31,4 %). */
export function taxPct(x: number): string {
  return `${(Math.round(x * 1000) / 10).toLocaleString('fr-FR')} %`;
}
