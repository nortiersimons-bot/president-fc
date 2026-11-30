/**
 * Moral des joueurs : les gestes du président (rendez-vous, réactions, dilemmes) ont un rendement
 * décroissant. Un vestiaire déjà euphorique ne gagne presque plus rien ; un vestiaire abattu résiste
 * aux mauvaises nouvelles de plus en plus faibles. Niveau normal : 65.
 */
export const MORALE_NORMAL = 65;

export function bumpMorale(current: number, delta: number): number {
  let d = delta;
  if (d > 0 && current > MORALE_NORMAL) d *= Math.max(0.1, (100 - current) / (100 - MORALE_NORMAL));
  if (d < 0 && current < MORALE_NORMAL) d *= Math.max(0.1, current / MORALE_NORMAL);
  return Math.max(0, Math.min(100, current + d));
}
