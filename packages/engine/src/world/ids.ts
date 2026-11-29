/** Identifiants de joueurs jamais réutilisés, même après un départ ou une retraite. */
import type { World } from './types.ts';

export function newPlayerId(world: World): string {
  let id = '';
  do id = `p-${world.nextPlayerNumber++}`; while (world.players[id]);
  return id;
}

/** Prochain numéro libre d'après les joueurs existants (migration des anciennes sauvegardes). */
export function inferNextPlayerNumber(world: World): number {
  let max = 0;
  for (const id of Object.keys(world.players)) max = Math.max(max, Number(id.slice(2)) || 0);
  return max + 1;
}
