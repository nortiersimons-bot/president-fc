/**
 * Mandats, propositions et historique des décisions.
 * Règle centrale : aucune opération qui dépasse un mandat n'est exécutée sans le président.
 */
import type { Cents } from '../money.ts';
import type { IsoDate } from '../world/types.ts';
import type { StaffRole } from './staff.ts';

/** Domaines délégables. Les autres domaines arriveront avec le mercato et les finances. */
export type MandateDomain = 'staff-renewal';

export interface MandateLimits {
  /** Hausse de salaire maximale accordée lors d'une prolongation, en pourcentage. */
  maxWageRisePct: number;
  /** Durée maximale d'un contrat, en saisons. */
  maxContractYears: number;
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
};

export type ProposalKind = 'staff-renewal' | 'staff-poach' | 'staff-shortlist';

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
