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
  /** Nombre de cartons jaunes entraînant un match de suspension. */
  yellowCardsForSuspension: number;
  /** Matchs de suspension après un carton rouge direct. */
  directRedSuspension: number;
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
  yellowCardsForSuspension: 5,
  directRedSuspension: 2,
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
