import type { AttributeKey, Attributes, Player, Position } from './types.ts';

/**
 * Poids des attributs dans le niveau d'un joueur à chaque poste.
 * Le niveau à un poste est la moyenne pondérée de ces attributs (échelle 1 à 20).
 */
export const POSITION_WEIGHTS: Record<Position, Partial<Record<AttributeKey, number>>> = {
  GK: { goalkeeping: 6, positioning: 2, composure: 1.5, passing: 0.5 },
  CB: { marking: 3, tackling: 3, heading: 2, positioning: 2, strength: 1.5, pace: 1, composure: 1, passing: 0.5 },
  FB: { tackling: 2.5, marking: 2, pace: 2.5, stamina: 1.5, passing: 1.5, positioning: 1, dribbling: 0.5 },
  DM: { tackling: 2.5, positioning: 2.5, passing: 2, marking: 1.5, stamina: 1.5, strength: 1, composure: 1 },
  CM: { passing: 3, vision: 2, stamina: 1.5, tackling: 1.5, positioning: 1, composure: 1.5, dribbling: 1 },
  AM: { passing: 2.5, vision: 3, dribbling: 2.5, finishing: 1.5, composure: 1.5, pace: 0.5 },
  W: { pace: 3, dribbling: 3, passing: 1.5, finishing: 1.5, stamina: 1, vision: 1 },
  ST: { finishing: 4, composure: 2, heading: 1.5, positioning: 1.5, pace: 1.5, strength: 1, dribbling: 1 },
};

export const ALL_POSITIONS: readonly Position[] = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];

export function abilityAt(attributes: Attributes, position: Position): number {
  const weights = POSITION_WEIGHTS[position];
  let sum = 0;
  let total = 0;
  for (const key of Object.keys(weights) as AttributeKey[]) {
    const w = weights[key] ?? 0;
    sum += attributes[key] * w;
    total += w;
  }
  return sum / total;
}

/** Niveau au poste principal, ou réduit de 10 % à un poste secondaire, 35 % ailleurs. */
export function playerAbility(player: Player, position: Position = player.position): number {
  const base = abilityAt(player.attributes, position);
  if (position === player.position) return base;
  if (player.secondaryPositions.includes(position)) return base * 0.9;
  return base * 0.65;
}

/** Postes compatibles, utilisés quand le titulaire naturel manque. */
export const NEIGHBOUR_POSITIONS: Record<Position, Position[]> = {
  GK: [],
  CB: ['DM', 'FB'],
  FB: ['CB', 'W', 'DM'],
  DM: ['CM', 'CB'],
  CM: ['DM', 'AM'],
  AM: ['CM', 'W', 'ST'],
  W: ['AM', 'FB', 'ST'],
  ST: ['AM', 'W'],
};
