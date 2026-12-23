import type { Position } from '../world/types.ts';

export type Side = 'home' | 'away';

export type Formation = '4-4-2' | '4-3-3' | '4-5-1';

export interface LineupSlot {
  playerId: string;
  position: Position;
}

export interface Lineup {
  formation: Formation;
  starters: LineupSlot[];
  bench: string[];
}

/** L'occasion est née d'un arrêt de jeu. */
export type ArretMatch = 'penalty' | 'coupFranc' | 'corner';

export type MatchEvent =
  | { minute: number; type: 'goal'; side: Side; playerId: string; assistId: string | null; xg: number; arret?: ArretMatch }
  | { minute: number; type: 'yellow'; side: Side; playerId: string }
  | { minute: number; type: 'red'; side: Side; playerId: string; secondYellow: boolean }
  | { minute: number; type: 'injury'; side: Side; playerId: string; days: number }
  | { minute: number; type: 'sub'; side: Side; offId: string; onId: string; reason: 'tactical' | 'injury' }
  /** Tir non converti (phase 5, matchs du club du joueur seulement) : cadré (arrêt) ou non. */
  | { minute: number; type: 'shot'; side: Side; playerId: string; xg: number; onTarget: boolean; arret?: ArretMatch };

export interface TeamStats {
  goals: number;
  shots: number;
  shotsOnTarget: number;
  xg: number;
  possession: number;
  yellowCards: number;
  redCards: number;
}

export interface PlayerMatchLine {
  playerId: string;
  side: Side;
  position: Position;
  minutes: number;
  /** Reprise 0.67 · lot 2 : le joueur était dans le onze de départ. */
  started?: boolean;
  rating: number;
  goals: number;
  assists: number;
  shots: number;
}

/** Un tir au but de la séance, dans l'ordre. */
export interface PenaltyKick { side: Side; playerId: string; scored: boolean }

export interface MatchResult {
  seed: string;
  /** Buts après 90 minutes, ou après prolongation si elle a eu lieu. */
  homeGoals: number;
  awayGoals: number;
  extraTime: boolean;
  /** Tirs au but, s'il y en a eu. */
  penalties: { home: number; away: number; /** Tir par tir (matchs du club du joueur). */ kicks?: PenaltyKick[] } | null;
  events: MatchEvent[];
  stats: { home: TeamStats; away: TeamStats };
  players: PlayerMatchLine[];
  lineups: { home: Lineup; away: Lineup };
  /**
   * Phase 5 (matchs du club du joueur seulement) : part du danger créé par l'équipe à domicile dans chaque tranche
   * de 5 minutes (de 0 à 1), d'après les taux de tir du moteur. Sert à la courbe de pression du direct.
   */
  pressure?: number[];
  /** Phase 5 (matchs du club du joueur) : joueurs indisponibles au coup d'envoi, connus avant le match. */
  absent?: { home: Absence[]; away: Absence[] };
}
export interface Absence { playerId: string; reason: 'blessure' | 'suspension'; days?: number; matches?: number }
