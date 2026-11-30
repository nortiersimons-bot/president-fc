/**
 * Formats réels des championnats des packs (phase 3D, version 0.47).
 *
 * - Argentine, saison 2027 (format décidé le 29/10/2026) : 30 clubs dans un tableau unique, Apertura
 *   (15 journées) puis Clausura (15 journées, dont une journée des clásicos). Après chaque phase, les
 *   16 premiers jouent une phase finale à match unique : le mieux classé reçoit en huitièmes et en
 *   quarts, demi-finales et finale sur terrain neutre. Le tableau annuel additionne les deux phases ;
 *   son premier est champion de la Liga. Deux relégués : le dernier du tableau annuel et le dernier
 *   des moyennes (promedios) sur trois saisons ; si c'est le même club, l'avant-dernier annuel descend.
 * - Liga MX : Apertura et Clausura de 17 journées, Liguilla des 8 premiers (aller-retour ; à égalité,
 *   le mieux classé passe en quarts et en demi-finales ; la finale va en prolongation puis aux tirs au
 *   but), appariements refaits après les quarts. Pas de relégation.
 * - Ligue 1 : deux relégués directs, le 16e joue un barrage aller-retour contre un club de Ligue 2.
 * - Botola Pro : deux relégués directs ; le 13e affronte le 4e de Botola 2, le 14e le 3e, en
 *   aller-retour (buts à l'extérieur, puis tirs au but sans prolongation).
 * - J1 League : trois relégués, trois promus. Northern League : deux et deux.
 *
 * Simplifications du jeu : la division inférieure n'est pas simulée ; son classement (qui monte, qui
 * joue les barrages) suit la réputation des clubs avec une part de hasard. Les dates de reprise de la
 * seconde phase sont projetées (estimations). Les moyennes argentines commencent avec la première
 * saison jouée dans le jeu.
 */
import { Rng, deriveSeed } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { PackCountry } from '../world/packs.ts';
import type { IsoDate, World } from '../world/types.ts';
import { roundQualifiers, roundTies, tieWinner, type CupState } from './cup.ts';
import type { Fixture, StandingRow } from './types.ts';

export interface HalfDef {
  name: string;
  fromRound: number;
  toRound: number;
}

export interface SplitRoundDef {
  name: string;
  legs: 1 | 2;
  neutral: boolean;
  /** Égalité : le mieux classé passe, tirs au but directs, ou prolongation puis tirs au but. */
  tie: 'seed' | 'penalties' | 'extra-time';
}

export interface SplitFormat {
  halves: [HalfDef, HalfDef];
  /** Date réelle de la première journée de la seconde phase, pour la saison `year` du jeu (estimation). */
  secondHalfStart: (year: number) => IsoDate;
  qualifiers: 8 | 16;
  rounds: SplitRoundDef[];
  /** Appariements refaits après chaque tour (1er contre dernier qualifié) ; sinon tableau fixe. */
  reseed: boolean;
  /** Titre de champion de la saison : premier du tableau annuel ou vainqueur de la dernière phase. */
  championBy: 'annual' | 'last-half';
}

export interface BarrageDef {
  /** Place du club de la division supérieure. */
  position: number;
  /** Rang (dans la division inférieure) de son adversaire. */
  lowerRank: number;
  awayGoals: boolean;
  extraTime: boolean;
}

export interface PackFormat {
  split?: SplitFormat;
  /** Journée des clásicos (identifiants courts des clubs du pack). */
  clasicos?: { round: number; pairs: [string, string][] };
  directDown: number;
  directUp: number;
  barrages?: BarrageDef[];
  /** Moyennes de points sur N saisons pour une relégation (Argentine). */
  promedios?: number;
}

export const PACK_FORMATS: Record<PackCountry, PackFormat> = {
  ARG: {
    split: {
      halves: [{ name: 'Apertura', fromRound: 1, toRound: 15 }, { name: 'Clausura', fromRound: 16, toRound: 30 }],
      secondHalfStart: (y) => `${y + 1}-07-16`,
      qualifiers: 16,
      rounds: [
        { name: 'Huitièmes de finale', legs: 1, neutral: false, tie: 'penalties' },
        { name: 'Quarts de finale', legs: 1, neutral: false, tie: 'penalties' },
        { name: 'Demi-finales', legs: 1, neutral: true, tie: 'penalties' },
        { name: 'Finale', legs: 1, neutral: true, tie: 'extra-time' },
      ],
      reseed: false,
      championBy: 'annual',
    },
    clasicos: {
      round: 23,
      pairs: [
        ['boca', 'river'], ['independiente', 'racing'], ['huracan', 'san-lorenzo'], ['newells', 'rosario-central'],
        ['estudiantes-lp', 'gimnasia-lp'], ['independiente-rivadavia', 'gimnasia-m'], ['banfield', 'lanus'],
        ['belgrano', 'talleres'], ['argentinos', 'platense'], ['tigre', 'velez'], ['estudiantes-rc', 'instituto'],
        ['atletico-tucuman', 'central-cordoba'], ['barracas', 'riestra'], ['union', 'sarmiento'], ['aldosivi', 'defensa'],
      ],
    },
    directDown: 1,
    directUp: 2,
    promedios: 3,
  },
  MEX: {
    split: {
      halves: [{ name: 'Apertura', fromRound: 1, toRound: 17 }, { name: 'Clausura', fromRound: 18, toRound: 34 }],
      secondHalfStart: (y) => `${y + 1}-01-08`,
      qualifiers: 8,
      rounds: [
        { name: 'Quarts de finale', legs: 2, neutral: false, tie: 'seed' },
        { name: 'Demi-finales', legs: 2, neutral: false, tie: 'seed' },
        { name: 'Finale', legs: 2, neutral: false, tie: 'extra-time' },
      ],
      reseed: true,
      championBy: 'last-half',
    },
    directDown: 0,
    directUp: 0,
  },
  FRA: { directDown: 2, directUp: 2, barrages: [{ position: 16, lowerRank: 3, awayGoals: false, extraTime: true }] },
  MAR: {
    directDown: 2,
    directUp: 2,
    barrages: [
      { position: 13, lowerRank: 4, awayGoals: true, extraTime: false },
      { position: 14, lowerRank: 3, awayGoals: true, extraTime: false },
    ],
  },
  JPN: { directDown: 3, directUp: 3 },
  NZL: { directDown: 2, directUp: 2 },
};

export function packFormat(world: World): PackFormat | null {
  const c = world.country;
  return c && c in PACK_FORMATS ? PACK_FORMATS[c as PackCountry] : null;
}

/** Phase finale d'une phase du championnat (Apertura ou Clausura). */
export interface SplitKnockout extends CupState {
  half: number;
  /** Qualifiés dans l'ordre du classement de la phase. */
  seeds: string[];
}

/** Barrages entre la division et la division inférieure (non simulée). */
export interface BarrageState extends CupState {
  /** Ordre de la division inférieure (montées directes, puis adversaires des barrages). */
  lowerOrder: string[];
  pairs: { upper: string; lower: string; position: number }[];
  outcomes: { upper: string; lower: string; winner: string }[];
  done: boolean;
}

export function createSplitKnockout(year: number, half: number, fmt: SplitFormat): SplitKnockout {
  const h = fmt.halves[half]!;
  return {
    id: `KO-${h.name.toUpperCase()}-${year}`,
    name: `${h.name} : phase finale`,
    rounds: fmt.rounds.map((r) => ({ name: r.name, dates: [], neutral: r.neutral })),
    entrants: [],
    byes: [],
    drawnRound: -1,
    winnerId: null,
    half,
    seeds: [],
  };
}

export function createBarrages(year: number, lowerName: string): BarrageState {
  return {
    id: `BAR-${year}`,
    name: `Barrages contre la ${lowerName}`,
    rounds: [{ name: 'Barrages', dates: [], neutral: false }],
    entrants: [],
    byes: [],
    drawnRound: -1,
    winnerId: null,
    lowerOrder: [],
    pairs: [],
    outcomes: [],
    done: false,
  };
}

/** Premier mercredi au moins trois jours après `today`. */
function nextWednesday(today: IsoDate): IsoDate {
  let d = addDays(today, 3);
  while (weekday(d) !== 3) d = addDays(d, 1);
  return d;
}

/** Tableau fixe : 1-16, 8-9, 5-12, 4-13, 3-14, 6-11, 7-10, 2-15 (les vainqueurs voisins se retrouvent). */
const BRACKET: Record<8 | 16, number[]> = {
  16: [1, 16, 8, 9, 5, 12, 4, 13, 3, 14, 6, 11, 7, 10, 2, 15],
  8: [1, 8, 4, 5, 3, 6, 2, 7],
};

function tieFixtures(id: string, round: number, def: SplitRoundDef, pairs: [string, string][], today: IsoDate): { fixtures: Fixture[]; dates: IsoDate[] } {
  const wed = nextWednesday(today);
  const dates = def.legs === 2 ? [wed, addDays(wed, 4)] : [addDays(wed, 3)];
  const out: Fixture[] = [];
  pairs.forEach(([better, worse], i) => {
    const base = `${id}-R${round + 1}-${i + 1}`;
    const extra: Partial<Fixture> = {
      ...(def.neutral ? { neutral: true } : {}),
      ...(def.tie === 'seed' ? { seedFavorite: better } : {}),
      ...(def.tie === 'penalties' ? { noExtraTime: true } : {}),
    };
    if (def.legs === 2) {
      out.push({ id: `${base}-L1`, competitionId: id, round: round + 1, date: dates[0]!, homeId: worse, awayId: better });
      out.push({ id: `${base}-L2`, competitionId: id, round: round + 1, date: dates[1]!, homeId: better, awayId: worse, ...extra });
    } else {
      out.push({ id: base, competitionId: id, round: round + 1, date: dates[0]!, homeId: better, awayId: worse, ...extra });
    }
  });
  return { fixtures: out, dates };
}

/**
 * Tire le tour suivant de la phase finale quand c'est possible : premier tour dès la fin de la phase,
 * tours suivants dès le tour précédent joué. Renvoie les matchs créés.
 */
export function drawSplitKnockout(ko: SplitKnockout, fmt: SplitFormat, fixtures: Fixture[], halfRows: StandingRow[] | null, today: IsoDate): Fixture[] {
  if (ko.winnerId) return [];
  let pairs: [string, string][];
  const next = ko.drawnRound + 1;
  if (next === 0) {
    if (!halfRows) return [];
    ko.seeds = halfRows.slice(0, fmt.qualifiers).map((r) => r.clubId);
    if (ko.seeds.length < 2) {
      ko.winnerId = ko.seeds[0] ?? null;
      return [];
    }
    const order = BRACKET[fmt.qualifiers].map((s) => ko.seeds[s - 1]!);
    pairs = [];
    for (let i = 0; i + 1 < order.length; i += 2) pairs.push([order[i]!, order[i + 1]!]);
  } else {
    const q = roundQualifiers(fixtures, ko, ko.drawnRound);
    if (!q) return [];
    if (q.length === 1) {
      ko.winnerId = q[0]!;
      return [];
    }
    const rank = (id: string) => ko.seeds.indexOf(id);
    if (fmt.reseed) {
      const s = [...q].sort((a, b) => rank(a) - rank(b));
      pairs = [];
      for (let i = 0; i < s.length / 2; i++) pairs.push([s[i]!, s[s.length - 1 - i]!]);
    } else {
      pairs = [];
      for (let i = 0; i + 1 < q.length; i += 2) {
        const [a, b] = [q[i]!, q[i + 1]!];
        pairs.push(rank(a) <= rank(b) ? [a, b] : [b, a]);
      }
    }
  }
  const def = fmt.rounds[next]!;
  const { fixtures: created, dates } = tieFixtures(ko.id, next, def, pairs, today);
  ko.rounds[next]!.dates = dates;
  ko.entrants[next] = pairs.flat();
  ko.drawnRound = next;
  return created;
}

/**
 * Classement de la division inférieure non simulée : réputation avec une part de hasard, propre à la
 * saison. Il décide des montées directes et des adversaires des barrages.
 */
export function lowerDivisionOrder(world: World, year: number, clubIds: readonly string[]): string[] {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'division-inferieure', year));
  const noise = new Map([...clubIds].sort().map((id) => [id, rng.normal(0, 4)]));
  return [...clubIds].sort((a, b) => world.clubs[b]!.reputation + noise.get(b)! - (world.clubs[a]!.reputation + noise.get(a)!) || a.localeCompare(b));
}

/** Barrages : appariements dès la fin du championnat, puis bilan quand les matchs sont joués. */
export function drawBarrages(world: World, bar: BarrageState, defs: BarrageDef[], directUp: number, fixtures: Fixture[], rows: StandingRow[] | null, lowerIds: readonly string[], year: number, today: IsoDate): Fixture[] {
  if (bar.done) return [];
  if (bar.drawnRound === -1) {
    if (!rows) return [];
    bar.lowerOrder = lowerDivisionOrder(world, year, lowerIds);
    bar.pairs = defs
      .map((d) => ({ upper: rows[d.position - 1]?.clubId ?? '', lower: bar.lowerOrder[directUp + d.lowerRank - 3] ?? '', position: d.position, def: d }))
      .filter((p) => p.upper && p.lower)
      .map(({ upper, lower, position }) => ({ upper, lower, position }));
    if (!bar.pairs.length) {
      bar.done = true;
      return [];
    }
    const wed = nextWednesday(today);
    const dates = [wed, addDays(wed, 4)];
    const out: Fixture[] = [];
    bar.pairs.forEach((p, i) => {
      const d = defs.find((x) => x.position === p.position)!;
      const base = `${bar.id}-R1-${i + 1}`;
      // Le club de la division supérieure reçoit au retour.
      out.push({ id: `${base}-L1`, competitionId: bar.id, round: 1, date: dates[0]!, homeId: p.lower, awayId: p.upper });
      out.push({
        id: `${base}-L2`, competitionId: bar.id, round: 1, date: dates[1]!, homeId: p.upper, awayId: p.lower,
        ...(d.awayGoals ? { awayGoalsRule: true } : {}), ...(d.extraTime ? {} : { noExtraTime: true }),
      });
    });
    bar.rounds[0]!.dates = dates;
    bar.entrants[0] = bar.pairs.flatMap((p) => [p.upper, p.lower]);
    bar.drawnRound = 0;
    return out;
  }
  const ties = roundTies(fixtures, bar, 0);
  if (ties.some((legs) => !tieWinner(legs))) return [];
  bar.outcomes = bar.pairs.map((p) => {
    const legs = ties.find((l) => l.some((f) => f.homeId === p.upper || f.awayId === p.upper))!;
    return { upper: p.upper, lower: p.lower, winner: tieWinner(legs)! };
  });
  bar.done = true;
  return [];
}

/** Clásicos présents dans la division ; les clubs sans rival sont appariés par réputation. */
export function clasicoPairs(world: World, country: string, clubIds: readonly string[]): [string, string][] {
  const fmt = PACK_FORMATS[country as PackCountry]?.clasicos;
  if (!fmt) return [];
  const prefix = `${country.toLowerCase()}-`;
  const present = new Set(clubIds);
  const used = new Set<string>();
  const out: [string, string][] = [];
  for (const [a, b] of fmt.pairs) {
    const [x, y] = [prefix + a, prefix + b];
    if (present.has(x) && present.has(y)) {
      out.push([x, y]);
      used.add(x);
      used.add(y);
    }
  }
  const rest = clubIds.filter((id) => !used.has(id)).sort((a, b) => world.clubs[b]!.reputation - world.clubs[a]!.reputation || a.localeCompare(b));
  for (let i = 0; i + 1 < rest.length; i += 2) out.push([rest[i]!, rest[i + 1]!]);
  return out;
}

/** Bilan des points en première division, pour les moyennes (promedios). */
export function recordTopFlight(world: World, year: number, rows: StandingRow[]): void {
  const rec = (world.leagueRecords ??= {});
  for (const r of rows) {
    const list = (rec[r.clubId] ??= []).filter((x) => x.year !== year);
    list.push({ year, points: r.points, played: r.played });
    rec[r.clubId] = list.slice(-5);
  }
}

/** Moyenne de points par match sur les `seasons` dernières saisons en première division. */
export function promedio(world: World, clubId: string, year: number, seasons: number): number {
  const list = (world.leagueRecords?.[clubId] ?? []).filter((x) => x.year > year - seasons && x.year <= year);
  const played = list.reduce((s, x) => s + x.played, 0);
  return played ? list.reduce((s, x) => s + x.points, 0) / played : 0;
}

/**
 * Montées et descentes d'un pack (division inférieure non simulée). `rows` : tableau annuel final.
 */
export function packMoves(world: World, fmt: PackFormat, rows: StandingRow[], bar: BarrageState | null, lowerIds: readonly string[], year: number): { up: string[]; down: string[] } {
  const ids = rows.map((r) => r.clubId);
  const lowerOrder = bar?.lowerOrder.length ? bar.lowerOrder : lowerDivisionOrder(world, year, lowerIds);
  const down = fmt.directDown > 0 ? ids.slice(-fmt.directDown) : [];
  if (fmt.promedios) {
    // Dernier des moyennes ; s'il est déjà relégué par le tableau annuel, l'avant-dernier annuel descend.
    const worst = [...ids].sort((a, b) => promedio(world, a, year, fmt.promedios!) - promedio(world, b, year, fmt.promedios!) || ids.indexOf(b) - ids.indexOf(a))[0];
    const extra = worst && !down.includes(worst) ? worst : ids.filter((id) => !down.includes(id)).at(-1);
    if (extra) down.push(extra);
  }
  const up = lowerOrder.slice(0, down.length > fmt.directUp ? down.length : fmt.directUp);
  for (const o of bar?.outcomes ?? []) {
    if (o.winner === o.lower) {
      down.push(o.upper);
      up.push(o.lower);
    }
  }
  return { up: up.slice(0, down.length), down };
}
