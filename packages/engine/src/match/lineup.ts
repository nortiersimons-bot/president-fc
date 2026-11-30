/**
 * Choix de la composition par l'entraîneur IA.
 * Le président n'intervient jamais ici (règle absolue du cahier).
 * Un entraîneur peu compétent évalue moins bien ses joueurs et ménage moins bien la fatigue.
 */
import type { Rng } from '../rng.ts';
import { playerAbility } from '../world/positions.ts';
import type { Club, CoachProfile, Player, Position } from '../world/types.ts';
import type { Formation, Lineup, LineupSlot } from './types.ts';

export const FORMATIONS: Record<Formation, Position[]> = {
  '4-4-2': ['GK', 'FB', 'CB', 'CB', 'FB', 'W', 'CM', 'CM', 'W', 'ST', 'ST'],
  '4-3-3': ['GK', 'FB', 'CB', 'CB', 'FB', 'DM', 'CM', 'CM', 'W', 'ST', 'W'],
  '4-5-1': ['GK', 'FB', 'CB', 'CB', 'FB', 'W', 'DM', 'CM', 'AM', 'W', 'ST'],
};

/** Ordre de remplissage : les postes les plus spécifiques d'abord. */
const FILL_ORDER: readonly Position[] = ['GK', 'ST', 'CB', 'FB', 'DM', 'W', 'AM', 'CM'];

export const BENCH_SIZE = 9;

export type CompetitionKind = 'league' | 'cup';

export function isAvailable(p: Player, kind: CompetitionKind = 'league'): boolean {
  const suspended = kind === 'cup' ? p.cupSuspensionMatches : p.suspensionMatches;
  return p.injuryDays <= 0 && suspended <= 0;
}

/** Niveau du joueur tel qu'il jouera ce jour-là : forme, fatigue et moral comptent. */
export function matchReadiness(p: Player, position: Position): number {
  const fatigueFactor = 1 - Math.max(0, p.fatigue - 10) / 220;
  const formFactor = 1 + p.form * 0.012;
  const moraleFactor = 0.95 + (p.morale / 100) * 0.1;
  return playerAbility(p, position) * fatigueFactor * formFactor * moraleFactor;
}

export function chooseFormation(coach: CoachProfile): Formation {
  if (coach.attackingBias > 0.3) return '4-3-3';
  if (coach.attackingBias < -0.3) return '4-5-1';
  return '4-4-2';
}

export function selectLineup(club: Club, players: Record<string, Player>, rng: Rng, kind: CompetitionKind = 'league'): Lineup {
  const coach = club.coach;
  const formation = chooseFormation(coach);
  const squad = club.playerIds.map((id) => players[id]).filter((p): p is Player => !!p && isAvailable(p, kind));
  // Erreur d'appréciation de l'entraîneur : plus il est compétent, plus elle est faible.
  const judgementNoise = Math.max(0.1, (20 - coach.tactics) / 12);
  const noise = new Map(squad.map((p) => [p.id, rng.normal(0, judgementNoise)]));
  // Un bon gestionnaire ménage les joueurs fatigués.
  const restPenalty = coach.manManagement / 200;

  // Temps de jeu que l'entraîneur a lui-même accepté de donner (après une demande du président) : c'est son choix.
  const favour = (p: Player) => club.favours?.[p.id] ?? 0;
  const perceived = (p: Player, pos: Position) =>
    matchReadiness(p, pos) + (noise.get(p.id) ?? 0) - Math.max(0, p.fatigue - 35) * restPenalty + favour(p);

  const slots = FORMATIONS[formation].map((position, index) => ({ position, index }));
  const ordered = [...slots].sort((a, b) => FILL_ORDER.indexOf(a.position) - FILL_ORDER.indexOf(b.position));
  const used = new Set<string>();
  const chosen: (LineupSlot | undefined)[] = new Array(slots.length);
  for (const slot of ordered) {
    let best: Player | undefined;
    let bestScore = -Infinity;
    for (const p of squad) {
      if (used.has(p.id)) continue;
      // Un joueur de champ n'est mis au but qu'en tout dernier recours, et inversement.
      if ((slot.position === 'GK') !== (p.position === 'GK') && squad.some((q) => !used.has(q.id) && (q.position === 'GK') === (slot.position === 'GK'))) continue;
      const score = perceived(p, slot.position);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (best) {
      used.add(best.id);
      chosen[slot.index] = { playerId: best.id, position: slot.position };
    }
  }
  const starters = chosen.filter((s): s is LineupSlot => !!s);
  const bench = squad
    .filter((p) => !used.has(p.id))
    .sort((a, b) => perceived(b, b.position) - perceived(a, a.position))
    .slice(0, BENCH_SIZE)
    .map((p) => p.id);
  return { formation, starters, bench };
}
