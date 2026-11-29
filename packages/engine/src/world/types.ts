import type { StaffMember, StaffRole } from '../staff/staff.ts';
import type { Transaction } from '../finance/ledger.ts';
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
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  city: string;
  /** Région linguistique de la ville, pour la cohérence des noms. */
  region: 'flandre' | 'wallonie' | 'bruxelles' | 'germanophone';
  colors: [string, string];
  founded: number;
  /** Réputation de 1 à 100. */
  reputation: number;
  stadiumCapacity: number;
  divisionId: string;
  playerIds: string[];
  /** Profil utilisé par le moteur de match, dérivé de l'entraîneur en poste. */
  coach: CoachProfile;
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
  seed: string;
  currentDate: IsoDate;
  seasonYear: number;
  divisions: Division[];
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  /** Tous les responsables, en poste ou libres. */
  staff: Record<string, StaffMember>;
  /** Écritures comptables par club. */
  ledger: Record<string, Transaction[]>;
}
