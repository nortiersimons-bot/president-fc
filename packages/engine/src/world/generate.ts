/**
 * Génération de l'univers fictif : divisions, clubs et effectifs.
 * Entièrement déterministe à partir de la graine de la carrière.
 */
import { generateWorldStaff } from '../staff/staff.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { CLUB_COLORS, CLUB_PATTERNS, NAME_POOLS, TOWNS } from './names.ts';
import { abilityAt, POSITION_WEIGHTS } from './positions.ts';
import { addDays } from './dates.ts';
import type { AttributeKey, Attributes, Club, Division, Player, Position, World } from './types.ts';

export const WORLD_SCHEMA_VERSION = 2;

export interface DivisionSpec {
  id: string;
  name: string;
  level: number;
  clubCount: number;
  /** Fourchette de réputation des clubs de la division. */
  reputation: [number, number];
  simulated: boolean;
}

export interface WorldSpec {
  seed: string;
  /** Année de début de la première saison (ex. 2026 pour 2026-27). */
  seasonYear: number;
  divisions: DivisionSpec[];
}

/** Format belge à partir de 2026-27 : D1 de 18 clubs, D2 de 16. */
export const BELGIAN_SPEC_DIVISIONS: DivisionSpec[] = [
  { id: 'D1', name: 'Première division', level: 1, clubCount: 18, reputation: [42, 88], simulated: true },
  { id: 'D2', name: 'Deuxième division', level: 2, clubCount: 16, reputation: [20, 48], simulated: true },
  // Réservoir non simulé : les relégués de D2 y descendent, ses meilleurs clubs montent.
  { id: 'N1', name: 'Nationale 1', level: 3, clubCount: 6, reputation: [12, 24], simulated: false },
];

/** Composition type d'un effectif (22 joueurs). */
const SQUAD_TEMPLATE: readonly Position[] = [
  'GK', 'GK', 'GK',
  'CB', 'CB', 'CB', 'CB',
  'FB', 'FB', 'FB', 'FB',
  'DM', 'DM',
  'CM', 'CM', 'CM',
  'AM',
  'W', 'W', 'W',
  'ST', 'ST',
];

const SECONDARY: Record<Position, Position[]> = {
  GK: [],
  CB: ['DM', 'FB'],
  FB: ['CB', 'W'],
  DM: ['CM', 'CB'],
  CM: ['DM', 'AM'],
  AM: ['CM', 'W'],
  W: ['AM', 'ST', 'FB'],
  ST: ['W', 'AM'],
};

const ATTRIBUTE_KEYS: readonly AttributeKey[] = [
  'finishing', 'passing', 'dribbling', 'tackling', 'marking', 'heading', 'pace',
  'stamina', 'strength', 'positioning', 'vision', 'composure', 'goalkeeping',
];

function clampAttr(v: number): number {
  return Math.min(20, Math.max(1, Math.round(v)));
}

/**
 * Niveau moyen visé pour un club, sur l'échelle 1 à 20, selon sa réputation.
 * Réputation 20 → environ 8, réputation 90 → environ 14,5.
 */
export function targetLevelForReputation(reputation: number): number {
  return 6.2 + reputation * 0.092;
}

/** Crée des attributs dont le niveau au poste vaut à peu près `target`. */
export function generateAttributes(rng: Rng, position: Position, target: number): Attributes {
  const weights = POSITION_WEIGHTS[position];
  const attrs = {} as Attributes;
  for (const key of ATTRIBUTE_KEYS) {
    const isKey = (weights[key] ?? 0) > 0;
    const base = isKey ? target : target - 3;
    let value = base + rng.normal(0, isKey ? 1.6 : 2.2);
    if (key === 'goalkeeping' && position !== 'GK') value = rng.int(1, 4);
    if (position === 'GK' && (key === 'finishing' || key === 'dribbling')) value = rng.int(1, 6);
    attrs[key] = clampAttr(value);
  }
  // Ajustement : on décale les attributs clés pour coller au niveau visé.
  for (let i = 0; i < 4; i++) {
    const diff = target - abilityAt(attrs, position);
    if (Math.abs(diff) < 0.25) break;
    for (const key of Object.keys(weights) as AttributeKey[]) attrs[key] = clampAttr(attrs[key] + diff);
  }
  return attrs;
}

function generateAge(rng: Rng): number {
  // Distribution centrée sur 24-29 ans, de 17 à 35 ans.
  const ages = [17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35];
  const weights = [2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 9, 8, 7, 6, 5, 4, 3, 2, 1];
  return rng.weighted(ages, weights);
}

export function generatePlayer(
  rng: Rng,
  id: string,
  position: Position,
  level: number,
  seasonStart: string,
  clubId: string | null,
): Player {
  const { pool } = rng.weighted(NAME_POOLS, NAME_POOLS.map((p) => p.weight));
  const age = generateAge(rng);
  // Les jeunes sont un peu en dessous de leur futur niveau, les plus âgés déclinent.
  const ageEffect = age < 21 ? -(21 - age) * 0.6 : age > 31 ? -(age - 31) * 0.35 : 0;
  const ability = Math.min(19.5, Math.max(3, level + rng.normal(0, 1.4) + ageEffect));
  const attributes = generateAttributes(rng, position, ability);
  const headroom = age <= 20 ? rng.normal(4, 1.5) : age <= 23 ? rng.normal(2.2, 1.2) : age <= 26 ? rng.normal(0.8, 0.6) : 0;
  const potential = Math.min(20, Math.max(abilityAt(attributes, position), abilityAt(attributes, position) + headroom));
  const secondaryCount = rng.weighted([0, 1, 2], [3, 5, 2]);
  const secondaryPositions = rng.shuffle(SECONDARY[position]).slice(0, secondaryCount);
  const birthOffset = -(age * 365 + rng.int(0, 364));
  return {
    id,
    firstName: rng.pick(pool.first),
    lastName: rng.pick(pool.last),
    nationality: pool.nationality,
    birthDate: addDays(seasonStart, birthOffset),
    position,
    secondaryPositions,
    attributes,
    potential: Math.round(potential * 10) / 10,
    form: 0,
    fatigue: 0,
    morale: 60 + rng.int(0, 20),
    injuryDays: 0,
    suspensionMatches: 0,
    cupSuspensionMatches: 0,
    yellowCards: 0,
    clubId,
  };
}

export function generateWorld(spec: WorldSpec): World {
  const rng = Rng.fromSeed(deriveSeed(spec.seed, 'world'));
  const seasonStart = `${spec.seasonYear}-07-01`;
  const totalClubs = spec.divisions.reduce((s, d) => s + d.clubCount, 0);
  if (totalClubs > TOWNS.length) throw new RangeError(`Pas assez de villes pour ${totalClubs} clubs`);

  const towns = rng.shuffle(TOWNS);
  const clubs: Record<string, Club> = {};
  const players: Record<string, Player> = {};
  const divisions: Division[] = [];
  let townIndex = 0;
  let playerCounter = 0;
  const usedNames = new Set<string>();

  for (const div of spec.divisions) {
    const division: Division = { id: div.id, name: div.name, level: div.level, simulated: div.simulated, clubIds: [] };
    const [repMin, repMax] = div.reputation;
    for (let i = 0; i < div.clubCount; i++) {
      const town = towns[townIndex++]!;
      const clubId = `club-${townIndex}`;
      // Réputations étalées sur la fourchette, avec un léger bruit.
      const spread = div.clubCount === 1 ? 0.5 : i / (div.clubCount - 1);
      const reputation = Math.round(
        Math.min(100, Math.max(1, repMax - spread * (repMax - repMin) + rng.normal(0, 2.5))),
      );
      let name = '';
      for (let attempt = 0; attempt < 10; attempt++) {
        name = rng.pick(CLUB_PATTERNS[town.region]).replace('{t}', town.name);
        if (!usedNames.has(name)) break;
      }
      usedNames.add(name);
      const level = targetLevelForReputation(reputation);
      const capacityBase = div.level === 1 ? 9_000 + reputation * 280 : div.level === 2 ? 2_500 + reputation * 110 : 1_200 + reputation * 60;
      const club: Club = {
        id: clubId,
        name,
        shortName: town.name,
        city: town.name,
        region: town.region,
        colors: rng.pick(CLUB_COLORS),
        founded: rng.int(1895, 1965),
        reputation,
        stadiumCapacity: Math.round((capacityBase * (0.85 + rng.next() * 0.3)) / 100) * 100,
        divisionId: div.id,
        playerIds: [],
        staffIds: { COACH: null, DS: null, DAF: null, SCOUT: null, DG: null },
        coach: {
          tactics: clampAttr(8 + reputation * 0.08 + rng.normal(0, 2.5)),
          attackingBias: Math.round((rng.next() * 1.4 - 0.7) * 100) / 100,
          manManagement: clampAttr(8 + reputation * 0.07 + rng.normal(0, 2.5)),
        },
      };
      const prng = Rng.fromSeed(deriveSeed(spec.seed, 'squad', clubId));
      const squadSize = prng.weighted([20, 21, 22], [1, 2, 4]);
      // Effectif réduit : on retire des postes doublés (ailier, défenseur central, latéral).
      const positions = [...SQUAD_TEMPLATE];
      for (const drop of prng.shuffle(['W', 'CB', 'FB'] as Position[]).slice(0, 22 - squadSize)) {
        positions.splice(positions.lastIndexOf(drop), 1);
      }
      for (const position of positions) {
        playerCounter++;
        const id = `p-${playerCounter}`;
        players[id] = generatePlayer(prng, id, position, level, seasonStart, clubId);
        club.playerIds.push(id);
      }
      clubs[clubId] = club;
      division.clubIds.push(clubId);
    }
    divisions.push(division);
  }

  const world: World = {
    schemaVersion: WORLD_SCHEMA_VERSION,
    seed: spec.seed,
    currentDate: seasonStart,
    seasonYear: spec.seasonYear,
    divisions,
    clubs,
    players,
    staff: {},
    ledger: {},
  };
  generateWorldStaff(world);
  return world;
}
