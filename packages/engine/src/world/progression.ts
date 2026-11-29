/**
 * Évolution annuelle des joueurs : progression des jeunes, plateau, déclin,
 * retraites et arrivée de jeunes issus de la formation.
 */
import { newPlayerId } from './ids.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { ageAt } from './dates.ts';
import { generatePlayer, targetLevelForReputation } from './generate.ts';
import { youthBonus } from '../staff/staff.ts';
import { abilityAt, POSITION_WEIGHTS } from './positions.ts';
import type { AttributeKey, Player, Position, World } from './types.ts';

const PHYSICAL: ReadonlySet<AttributeKey> = new Set(['pace', 'stamina', 'strength']);

function stochasticRound(rng: Rng, x: number): number {
  const f = Math.floor(x);
  return f + (rng.chance(x - f) ? 1 : 0);
}

/** Variation de niveau attendue sur une saison (échelle 1 à 20). */
export function yearlyAbilityChange(rng: Rng, age: number, ability: number, potential: number, minutesShare: number): number {
  const gap = Math.max(0, potential - ability);
  if (age <= 21) return gap * (0.22 + 0.3 * minutesShare) + rng.normal(0, 0.45);
  if (age <= 24) return gap * (0.2 + 0.25 * minutesShare) + rng.normal(0, 0.4);
  if (age <= 28) return gap * 0.3 + rng.normal(0.05, 0.3);
  if (age <= 30) return rng.normal(-0.15, 0.3);
  return -(0.35 + (age - 31) * 0.22) + rng.normal(0, 0.3);
}

export function developPlayer(rng: Rng, p: Player, age: number, minutesShare: number): void {
  const before = abilityAt(p.attributes, p.position);
  let delta = yearlyAbilityChange(rng, age, before, p.potential, minutesShare);
  if (age <= 26 && before + delta > p.potential + 0.3) delta = p.potential + 0.3 - before;
  const weights = POSITION_WEIGHTS[p.position];
  for (const key of Object.keys(p.attributes) as AttributeKey[]) {
    const isKey = (weights[key] ?? 0) > 0;
    let change = isKey ? delta : delta * 0.5;
    // Après 30 ans, les qualités physiques baissent plus vite que le reste.
    if (age > 30 && PHYSICAL.has(key)) change -= 0.35;
    if (key === 'goalkeeping' && p.position !== 'GK') change = 0;
    p.attributes[key] = Math.min(20, Math.max(1, p.attributes[key] + stochasticRound(rng, change + rng.normal(0, 0.25))));
  }
  const after = abilityAt(p.attributes, p.position);
  if (after > p.potential) p.potential = Math.round(after * 10) / 10;
}

/** Probabilité de fin de carrière en fin de saison. */
export function retirementChance(age: number, ability: number, levelNeeded: number): number {
  if (age < 31) return 0;
  let p = age >= 33 ? 0.12 + (age - 33) * 0.22 : 0.03;
  if (ability < levelNeeded - 2.5) p += 0.2;
  return Math.min(0.97, p);
}

const SQUAD_SHAPE: Record<Position, number> = { GK: 3, CB: 4, FB: 4, DM: 2, CM: 3, AM: 1, W: 3, ST: 2 };

/**
 * Passage à la saison suivante pour tous les joueurs.
 * `minutesById` : minutes jouées sur la saison écoulée.
 */
export function rollPlayersOver(world: World, minutesById: Map<string, number>, newSeasonStart: string, maxMinutes: number): { retired: string[]; youth: string[] } {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'progression', world.seasonYear));
  const retired: string[] = [];
  const youth: string[] = [];
  for (const club of Object.values(world.clubs)) {
    const level = targetLevelForReputation(club.reputation);
    for (const id of [...club.playerIds]) {
      const p = world.players[id]!;
      const age = ageAt(p.birthDate, newSeasonStart);
      const share = Math.min(1, (minutesById.get(id) ?? 0) / maxMinutes);
      developPlayer(rng, p, age, share);
      if (rng.chance(retirementChance(age, abilityAt(p.attributes, p.position), level))) {
        club.playerIds = club.playerIds.filter((x) => x !== id);
        delete world.players[id];
        retired.push(id);
        continue;
      }
      p.form = 0;
      p.fatigue = 0;
      p.yellowCards = 0;
      p.morale = Math.round(p.morale * 0.5 + 32);
    }
  }
  return { retired, youth: [] };
}

/**
 * Les jeunes du centre de formation comblent les postes manquants, après les fins de contrat
 * (1er juillet). Renvoie les identifiants des jeunes promus, encore sans contrat.
 */
/**
 * Marge de progression moyenne d'un jeune qui sort du centre (écart entre potentiel et niveau).
 * Un jeune sort environ 2,2 points sous le niveau visé du club : avec une marge moyenne de 2,4, il
 * plafonne en moyenne au niveau du club, et seule la queue de la distribution (écart type 1,6)
 * donne des joueurs au-dessus. Estimation du jeu, choisie pour que le niveau moyen de la D1 reste
 * stable d'une saison à l'autre, comme le classement UEFA de la Belgique.
 */
export const YOUTH_POTENTIAL_GAP = 2.4;

/** Taille maximale d'un effectif. */
const MAX_SQUAD = 26;

export function promoteYouth(world: World, newSeasonStart: string): string[] {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'youth', world.seasonYear));
  const youth: string[] = [];
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    const level = targetLevelForReputation(club.reputation);
    const counts = new Map<Position, number>();
    for (const id of club.playerIds) {
      const pos = world.players[id]!.position;
      counts.set(pos, (counts.get(pos) ?? 0) + 1);
    }
    // La qualité du responsable formation se voit dans les jeunes qui sortent du centre.
    const bonus = youthBonus(world, club);
    for (const [pos, wanted] of Object.entries(SQUAD_SHAPE) as [Position, number][]) {
      while ((counts.get(pos) ?? 0) < wanted) {
        // Effectif plein (26) : seul un deuxième gardien manquant justifie de libérer une place.
        if (club.playerIds.length >= MAX_SQUAD) {
          if (pos !== 'GK' || (counts.get('GK') ?? 0) >= 2) break;
          const surplus = club.playerIds.map((x) => world.players[x]!).filter((x) => x.position !== 'GK' && (counts.get(x.position) ?? 0) > (SQUAD_SHAPE[x.position] ?? 0))
            .sort((x, y) => abilityAt(x.attributes, x.position) - abilityAt(y.attributes, y.position) || x.id.localeCompare(y.id))[0];
          if (!surplus) break;
          club.playerIds = club.playerIds.filter((x) => x !== surplus.id);
          counts.set(surplus.position, (counts.get(surplus.position) ?? 1) - 1);
          surplus.clubId = null;
          surplus.contract = null;
        }
        const id = newPlayerId(world);
        const p = generatePlayer(rng, id, pos, level - 2.2 + bonus.level + rng.normal(0, 0.8), newSeasonStart, club.id);
        // Un jeune de 17 à 19 ans, avec une marge de progression.
        const age = rng.int(17, 19);
        p.birthDate = `${Number(newSeasonStart.slice(0, 4)) - age}-${String(rng.int(1, 12)).padStart(2, '0')}-${String(rng.int(1, 28)).padStart(2, '0')}`;
        p.potential = Math.min(20, Math.round((abilityAt(p.attributes, pos) + Math.max(0.5, rng.normal(YOUTH_POTENTIAL_GAP + bonus.potential, 1.6))) * 10) / 10);
        world.players[id] = p;
        club.playerIds.push(id);
        counts.set(pos, (counts.get(pos) ?? 0) + 1);
        youth.push(id);
      }
    }
  }
  return youth;
}
