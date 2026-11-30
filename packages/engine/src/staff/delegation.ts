/**
 * Mandats, propositions et historique des décisions.
 * Règle centrale : aucune opération qui dépasse un mandat n'est exécutée sans le président.
 */
import { cents, formatEuros } from '../money.ts';
import { roundTo, u } from '../world/context.ts';
import type { Cents } from '../money.ts';
import type { IsoDate } from '../world/types.ts';
import type { StaffRole } from './staff.ts';

/** Domaines délégables. */
export type MandateDomain = 'staff-renewal' | 'player-renewal' | 'player-purchase' | 'player-sale' | 'sponsorship';

export interface MandateLimits {
  /** Hausse de salaire maximale accordée lors d'une prolongation, en pourcentage. */
  maxWageRisePct: number;
  /** Durée maximale d'un contrat, en saisons. */
  maxContractYears: number;
  /** Achat : indemnité maximale par joueur (centimes). */
  maxFee?: Cents;
  /** Achat : salaire mensuel maximal par joueur (centimes). */
  maxWageMonthly?: Cents;
  /** Vente : prix minimal accepté, en pourcentage de la valeur estimée. */
  minFeePctOfValue?: number;
  /** Vente : les titulaires restent réservés au président. */
  protectStarters?: boolean;
}

export interface Mandate {
  id: string;
  role: StaffRole;
  domain: MandateDomain;
  active: boolean;
  /** « execute » : le responsable conclut seul dans les limites ; « propose » : il prépare, le président valide. */
  autonomy: 'execute' | 'propose';
  limits: MandateLimits;
  /** Date de fin du mandat (délégation temporaire) ; null : sans limite. */
  expires: IsoDate | null;
  updatedOn: IsoDate;
}

export const DOMAIN_LABEL: Record<MandateDomain, string> = {
  'staff-renewal': 'Prolongation des contrats du staff (hors DG)',
  'player-renewal': 'Prolongation des contrats des joueurs',
  'player-purchase': 'Achats de joueurs',
  'player-sale': 'Ventes de joueurs',
  sponsorship: 'Contrats de partenariat (maillot, équipementier)',
};

export type ProposalKind =
  | 'staff-renewal' | 'staff-poach' | 'staff-shortlist'
  | 'player-offer' | 'player-renewal' | 'player-shortlist' | 'budget' | 'sponsor-offer';

export type ProposalStatus = 'pending' | 'accepted' | 'refused' | 'modification-requested' | 'auto-executed' | 'withdrawn';

export interface ProposalOption {
  id: string;
  label: string;
  detail: string;
}

export interface Proposal {
  id: string;
  kind: ProposalKind;
  createdOn: IsoDate;
  /** Rôle et responsable qui portent le dossier (null : le conseil d'administration, poste de DG vacant). */
  fromRole: StaffRole | null;
  fromStaffId: string | null;
  /** Responsable concerné par la décision. */
  subjectStaffId: string | null;
  subjectRole: StaffRole;
  title: string;
  reasoning: string;
  alternatives: string[];
  costs: string;
  risks: string;
  /** Choix offerts au président ; vide pour une simple validation (accepter / refuser / modifier). */
  options: ProposalOption[];
  /** Conditions proposées (prolongation, recrutement). */
  terms: { wageMonthly: Cents; years: number } | null;
  withinMandate: boolean;
  breaches: string[];
  /** Domaine réservé au président quel que soit le mandat. */
  reserved: boolean;
  status: ProposalStatus;
  decidedOn: IsoDate | null;
  decision: string | null;
  /** Données propres au dossier (club qui sollicite, candidats…). */
  data: Record<string, string | number>;
}

export interface AuditEntry {
  date: IsoDate;
  actor: string;
  action: string;
  detail: string;
  /** Mandat utilisé par le responsable (domaine, autonomie, plafonds), s'il a agi seul. */
  mandate?: string;
  /** Reprise 0.67 (lot 6) : mandat et fonction du responsable, pour la fenêtre de désaveu. */
  mandateId?: string;
  role?: StaffRole;
  disavowed?: boolean;
}

/** Résumé lisible d'un mandat : domaine, autonomie et plafonds. */
export function mandateSummary(m: Mandate): string {
  const l = m.limits;
  const caps = [
    l.maxFee !== undefined ? `indemnité ≤ ${eur(l.maxFee)}` : '',
    l.maxWageMonthly !== undefined ? `salaire ≤ ${eur(l.maxWageMonthly)}/mois` : '',
    l.minFeePctOfValue !== undefined ? `prix ≥ ${l.minFeePctOfValue} % de la valeur` : '',
    l.protectStarters ? 'titulaires réservés' : '',
    `hausse de salaire ≤ ${l.maxWageRisePct} %`,
    `${l.maxContractYears} saison(s) au plus`,
  ].filter(Boolean);
  return `${DOMAIN_LABEL[m.domain]} · ${m.autonomy === 'execute' ? 'conclut seul' : 'propose'} · ${caps.join(', ')}`;
}

/** Mandats par défaut d'une délégation « avec seuils ». */
export function defaultMandates(today: IsoDate): Mandate[] {
  return [
    {
      id: 'mandate-dg-staff-renewal',
      role: 'DG',
      domain: 'staff-renewal',
      active: true,
      autonomy: 'execute',
      limits: { maxWageRisePct: 10, maxContractYears: 2 },
      expires: null,
      updatedOn: today,
    },
    ...playerMandates(today),
    sponsorshipMandate(today),
  ];
}

/**
 * Mandat du directeur commercial : il signe seul une offre au moins égale à 95 % du contrat actuel
 * (ou de la valeur de marché pour un emplacement vide). Le nom du stade reste réservé au président.
 */
export function sponsorshipMandate(today: IsoDate, autonomy: Mandate['autonomy'] = 'execute', minPct = 95): Mandate {
  return {
    id: 'mandate-com-sponsorship',
    role: 'COM',
    domain: 'sponsorship',
    active: true,
    autonomy,
    limits: { maxWageRisePct: 0, maxContractYears: 3, minFeePctOfValue: minPct },
    expires: null,
    updatedOn: today,
  };
}

/** Mandats du directeur sportif (ajoutés au jalon 4). */
export function playerMandates(today: IsoDate): Mandate[] {
  return [
    {
      id: 'mandate-ds-player-renewal',
      role: 'DS',
      domain: 'player-renewal',
      active: true,
      autonomy: 'execute',
      limits: { maxWageRisePct: 15, maxContractYears: 3 },
      expires: null,
      updatedOn: today,
    },
    {
      id: 'mandate-ds-player-purchase',
      role: 'DS',
      domain: 'player-purchase',
      active: true,
      autonomy: 'execute',
      limits: { maxWageRisePct: 0, maxContractYears: 3, maxFee: roundTo(u(50_000_000), 100_000) as Cents, maxWageMonthly: roundTo(u(2_500_000), 1_000) as Cents },
      expires: null,
      updatedOn: today,
    },
    {
      id: 'mandate-ds-player-sale',
      role: 'DS',
      domain: 'player-sale',
      active: true,
      autonomy: 'propose',
      limits: { maxWageRisePct: 0, maxContractYears: 0, minFeePctOfValue: 110, protectStarters: true },
      expires: null,
      updatedOn: today,
    },
  ];
}

export function isMandateInForce(m: Mandate, today: IsoDate): boolean {
  return m.active && (m.expires === null || today <= m.expires);
}

/** Contrôle d'une prolongation par rapport au mandat : liste des dépassements. */
export function checkRenewal(m: Mandate | undefined, today: IsoDate, currentWage: Cents, terms: { wageMonthly: Cents; years: number }): string[] {
  if (!m) return ['Aucun mandat pour ce domaine'];
  if (!isMandateInForce(m, today)) return [m.active ? 'Mandat expiré' : 'Mandat suspendu'];
  const breaches: string[] = [];
  const risePct = currentWage > 0 ? ((terms.wageMonthly - currentWage) / currentWage) * 100 : Infinity;
  if (risePct > m.limits.maxWageRisePct + 1e-9) {
    breaches.push(`Hausse de salaire de ${Math.round(risePct)} % (plafond : ${m.limits.maxWageRisePct} %)`);
  }
  if (terms.years > m.limits.maxContractYears) {
    breaches.push(`Contrat de ${terms.years} saisons (plafond : ${m.limits.maxContractYears})`);
  }
  return breaches;
}

const eur = (c: number) => formatEuros(cents(Math.round(c)));

/** Contrôle d'un achat : indemnité, salaire, durée, budget restant. */
export function checkPurchase(m: Mandate | undefined, today: IsoDate, deal: { fee: Cents; wageMonthly: Cents; years: number }, budgetLeft: Cents): string[] {
  if (!m) return ['Aucun mandat pour ce domaine'];
  if (!isMandateInForce(m, today)) return [m.active ? 'Mandat expiré' : 'Mandat suspendu'];
  const b: string[] = [];
  if (m.limits.maxFee !== undefined && deal.fee > m.limits.maxFee) b.push(`Indemnité de ${eur(deal.fee)} (plafond : ${eur(m.limits.maxFee)})`);
  if (m.limits.maxWageMonthly !== undefined && deal.wageMonthly > m.limits.maxWageMonthly) b.push(`Salaire de ${eur(deal.wageMonthly)} par mois (plafond : ${eur(m.limits.maxWageMonthly)})`);
  if (deal.years > m.limits.maxContractYears) b.push(`Contrat de ${deal.years} saisons (plafond : ${m.limits.maxContractYears})`);
  if (deal.fee > budgetLeft) b.push(`Budget transferts restant insuffisant (${eur(Math.max(0, budgetLeft))})`);
  return b;
}

/** Contrôle d'une vente : prix par rapport à la valeur, protection des titulaires. */
export function checkSale(m: Mandate | undefined, today: IsoDate, fee: Cents, value: Cents, starter: boolean): string[] {
  if (!m) return ['Aucun mandat pour ce domaine'];
  if (!isMandateInForce(m, today)) return [m.active ? 'Mandat expiré' : 'Mandat suspendu'];
  const b: string[] = [];
  const min = m.limits.minFeePctOfValue ?? 100;
  const pct = value > 0 ? (fee / value) * 100 : Infinity;
  if (pct < min - 1e-9) b.push(`Offre à ${Math.round(pct)} % de la valeur estimée (minimum : ${min} %)`);
  if (starter && m.limits.protectStarters) b.push('Titulaire : vente réservée au président');
  return b;
}
