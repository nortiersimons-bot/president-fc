import type { IsoDate } from '../world/types.ts';
import type { MatchResult } from '../match/types.ts';

export interface Fixture {
  id: string;
  competitionId: string;
  /** Numéro de journée (championnat) ou de tour (coupe), à partir de 1. */
  round: number;
  date: IsoDate;
  homeId: string;
  awayId: string;
  result?: MatchResult;
  /** Spectateurs présents. */
  attendance?: number;
  /** Demandes de places non servies faute de place (stade plein). */
  turnedAway?: number;
  /** Phase finale : match sur terrain neutre. */
  neutral?: boolean;
  /** Égalité sur la confrontation : ce club (le mieux classé) se qualifie, sans prolongation ni tirs au but. */
  seedFavorite?: string;
  /** Égalité : tirs au but directement, sans prolongation. */
  noExtraTime?: boolean;
  /** Égalité au cumul : les buts marqués à l'extérieur départagent. */
  awayGoalsRule?: boolean;
}

export type TieBreaker = 'wins' | 'goalDifference' | 'goalsFor' | 'awayGoals' | 'awayWins' | 'headToHead';

/**
 * Règles d'un championnat, stockées en données (exigence 5.6 du cahier).
 * Les valeurs par défaut sont à vérifier sur le règlement belge en vigueur.
 */
export interface LeagueRules {
  pointsForWin: number;
  pointsForDraw: number;
  tieBreakers: TieBreaker[];
  /**
   * Seuils de cartons jaunes cumulés et suspension correspondante.
   * Source : walfoot.be, 17/03/2026 (5e jaune : suspension ; 9e jaune : deux matchs).
   * Le seuil du 13e jaune est une extrapolation non vérifiée.
   */
  yellowThresholds: { count: number; matches: number }[];
  /**
   * Rouge direct : en Belgique, le parquet de l'Union belge propose une sanction
   * au cas par cas (souvent 1 à 4 matchs, parfois en partie avec sursis).
   * Le jeu tire une suspension effective selon ces poids (1, 2, 3 matchs).
   */
  directRedWeights: [number, number, number];
  /** Matchs de suspension après deux jaunes dans le même match. */
  secondYellowSuspension: number;
  maxSubstitutions: number;
  relegatedCount: number;
  promotedCount: number;
}

export const DEFAULT_LEAGUE_RULES: LeagueRules = {
  pointsForWin: 3,
  pointsForDraw: 1,
  tieBreakers: ['wins', 'goalDifference', 'goalsFor', 'awayGoals', 'awayWins'],
  yellowThresholds: [
    { count: 5, matches: 1 },
    { count: 9, matches: 2 },
    { count: 13, matches: 3 },
  ],
  directRedWeights: [45, 40, 15],
  secondYellowSuspension: 1,
  maxSubstitutions: 5,
  relegatedCount: 2,
  promotedCount: 2,
};

export interface StandingRow {
  clubId: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  awayGoals: number;
  awayWins: number;
}
