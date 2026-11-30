import type { FxState } from '../currency.ts';
import type { PublishedAccounts } from './accounts.ts';
import type { StaffMember, StaffRole } from '../staff/staff.ts';
import type { ClubFinance, Transaction } from '../finance/ledger.ts';
import type { Cents } from '../money.ts';
import type { UefaCoefState } from '../competition/uefaCoef.ts';
import type { IntercontinentalState } from '../competition/intercontinental.ts';
/**
 * Modèle de données du monde de jeu.
 * Tout est sérialisable en JSON (pas de classes, pas de Date) pour la sauvegarde.
 * Les dates de jeu sont des chaînes ISO « AAAA-MM-JJ ».
 */

export type IsoDate = string;

export type Position = 'GK' | 'CB' | 'FB' | 'DM' | 'CM' | 'AM' | 'W' | 'ST';

/** Attributs sur une échelle de 1 à 20. */
export interface Attributes {
  finishing: number;
  passing: number;
  dribbling: number;
  tackling: number;
  marking: number;
  heading: number;
  pace: number;
  stamina: number;
  strength: number;
  positioning: number;
  vision: number;
  composure: number;
  goalkeeping: number;
}

export type AttributeKey = keyof Attributes;

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  nationality: string;
  birthDate: IsoDate;
  position: Position;
  secondaryPositions: Position[];
  attributes: Attributes;
  /** Plafond de niveau atteignable (1 à 20), inconnu du président. */
  potential: number;
  /** Forme récente, de -5 (méforme) à +5 (excellente). */
  form: number;
  /** Fatigue de 0 (frais) à 100 (épuisé). */
  fatigue: number;
  /** Moral de 0 à 100. */
  morale: number;
  /** Jours d'indisponibilité restants pour blessure. */
  injuryDays: number;
  /** Matchs de championnat de suspension restants. */
  suspensionMatches: number;
  /** Matchs de coupe de suspension restants (les sanctions sont propres à chaque compétition). */
  cupSuspensionMatches: number;
  /** Cartons jaunes de championnat accumulés dans la saison. */
  yellowCards: number;
  clubId: string | null;
  /** Contrat en cours (null : joueur libre). */
  contract: PlayerContract | null;
  /** Club étranger (non simulé) qui détient le joueur, s'il joue à l'étranger. */
  abroadClub?: string;
  /**
   * Le joueur a quitté le monde simulé (vente à l'étranger, fin de carrière en libre). Il reste
   * consultable dans les feuilles de match de la saison, puis disparaît à l'intersaison.
   */
  left?: string;
  /** Le club l'a placé sur la liste des transferts : les acheteurs savent qu'il est à vendre. */
  transferListed?: boolean;
  /** Pourcentage à la revente dû à l'ancien club (négocié à l'achat). */
  sellOn?: { clubId: string; pct: number };
  /**
   * Lot C : prêt en cours. Le joueur évolue chez l'emprunteur (`clubId`), son contrat et son enregistrement restent au
   * club prêteur, qui rembourse chaque mois sa part du salaire. Retour au 30 juin, sauf option d'achat levée.
   */
  loan?: { fromClubId: string; start: string; until: string; wageShare: number; option?: number };
}

export interface PlayerContract {
  /** Salaire mensuel brut, en centimes. */
  wageMonthly: Cents;
  /** Fin du contrat, un 30 juin. */
  end: IsoDate;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  city: string;
  /** Région linguistique de la ville, pour la cohérence des noms. */
  region: string;
  colors: [string, string];
  /** Année de fondation (null : non renseignée). */
  founded: number | null;
  /** Réputation de 1 à 100. */
  reputation: number;
  stadiumCapacity: number;
  /** Nom du stade. */
  stadiumName?: string;
  /** Pays (code FIFA) et devise fonctionnelle des comptes (ISO 4217). Écrits par la génération et la migration 4 → 5. */
  country?: string;
  currency?: string;
  /** Équipe U23 : club parent. Une équipe U23 ne peut pas monter en première division. */
  reserveOf?: string;
  /** Passé glorieux d'un club aujourd'hui loin de son rang. */
  heritage?: string;
  /** Dette financière réelle publiée (euros), avec sa source. */
  realDebt?: { euros: number; asOf: string; source: string };
  /** Derniers comptes annuels publiés (Centrale des bilans de la BNB). */
  accounts?: PublishedAccounts;
  /** Données estimées faute de source publique (affichées comme telles). */
  estimated?: string[];
  divisionId: string;
  playerIds: string[];
  /** Profil utilisé par le moteur de match, dérivé de l'entraîneur en poste. */
  coach: CoachProfile;
  /** Temps de jeu que l'entraîneur a accepté de donner à certains joueurs (bonus dans son choix, reconstruction lot A). */
  favours?: Record<string, number>;
  /** Les cinq responsables du club (null : poste vacant). */
  staffIds: Record<StaffRole, string | null>;
}

export interface CoachProfile {
  /** Qualité tactique et de sélection, 1 à 20. */
  tactics: number;
  /** Tendance offensive de -1 (très prudent) à +1 (très offensif). */
  attackingBias: number;
  /** Gestion de la rotation et de la fatigue, 1 à 20. */
  manManagement: number;
}

export interface Division {
  id: string;
  name: string;
  level: number;
  /** Faux pour la Nationale 1, réservoir de clubs non simulé. */
  simulated: boolean;
  clubIds: string[];
}


export interface World {
  /** Version du schéma de données, pour les migrations de sauvegarde. */
  schemaVersion: number;
  /** Gain de qualité des centres de formation obtenu par le budget des présidents (club → points). */
  academyBonus?: Record<string, number>;
  /** Effet de l'encadrement de la formation (personnel du club du président) sur la qualité du centre. */
  academyStaffBonus?: Record<string, number>;
  /** Bonus de qualité de formation venu des projets locaux (terrain partagé, écoles), selon leur état. */
  academyTerritoryBonus?: Record<string, number>;
  /** Lot 4 : travaux (ou usure) de l'académie du campus. */
  academyCampusBonus?: Record<string, number>;
  /** Paiements du club au propriétaire (prêts d'actionnaire) en attente d'écriture dans son patrimoine. */
  ownerReceipts?: { date: IsoDate; loanId: string; interest: number; principal: number; holding?: boolean }[];
  /** Taux de change (phase 3B). */
  fx?: FxState;
  /** Pays de la ligue (code FIFA ; absent : Belgique). Phase 3C. */
  country?: string;
  /** Échelle économique de la ligue par rapport au modèle belge (absent : Belgique). */
  economy?: { revenue: number; ticket: number; wage: number; unit?: number };
  /** Devise des comptes des clubs de la ligue (code ISO ; absent : EUR). Phase 3D. */
  currency?: string;
  /** Décalage du calendrier interne pour un championnat sur l'année civile (jours, absent : 0). */
  calendarShift?: number;
  seed: string;
  currentDate: IsoDate;
  seasonYear: number;
  divisions: Division[];
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  /** Tous les responsables, en poste ou libres. */
  staff: Record<string, StaffMember>;
  /** Prochain numéro d'identifiant de joueur (jamais réutilisé). */
  nextPlayerNumber: number;
  /** Écritures comptables de la saison en cours, par club. */
  ledger: Record<string, Transaction[]>;
  /** Comptes de chaque club. */
  finance: Record<string, ClubFinance>;
  /** Ventes à l'étranger conclues pendant la fenêtre de transferts en cours (plafond FOREIGN_DEMAND_EUROS). */
  foreignSales?: { window: string; total: Cents };
  /** Apports des actionnaires des clubs de l'ordinateur pendant la saison en cours (en euros). */
  ownerFunding?: Record<string, { season: number; euros: number }>;
  /**
   * Reconstruction · lot E : rachats de clubs de l'ordinateur pendant la partie. Le repreneur est décrit par son
   * type (jamais nommé). Ses moyens remplacent l'enveloppe publiée de l'ancien actionnaire pendant `until`.
   */
  /** Reprise 0.67 · lot 5 : modèle économique de chaque club, quand il a changé depuis le départ. */
  clubModels?: Record<string, import('../clubModels.ts').ClubModelInfo>;
  /** Lot 5 : intérêt des acheteurs étrangers par club (taux de rotation réel de l'effectif), calculé au premier mercato. */
  foreignWeights?: Record<string, number>;
  takeovers?: { clubId: string; date: IsoDate; buyer: string; profile: 'ambitieux' | 'multiclub' | 'prudent'; injectionEuros: number; budgetFactor: number; envelopeEuros: number; until: IsoDate; appliedSeason?: number }[];
  /** Points et matchs en première division par saison (moyennes argentines, phase 3D). */
  leagueRecords?: Record<string, { year: number; points: number; played: number }[]>;
  /** Coupe intercontinentale en cours ou dernière jouée par un club du pack (phase 3F ; chevauche deux saisons). */
  intercontinental?: IntercontinentalState;
  /** Coefficients UEFA du championnat simulé (0.57), après la première saison. */
  uefa?: UefaCoefState;
}
