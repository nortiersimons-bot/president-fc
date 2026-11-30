/**
 * Compétitions continentales des packs hors Europe (phase 3F) : Copa Libertadores, Coupe des champions de
 * la Concacaf, Ligue des champions de l'AFC Élite, de la CAF et de l'OFC.
 *
 * Même principe que les coupes d'Europe (europe.ts) : les clubs du pack jouent avec leur effectif réel
 * (niveau de l'onze du jour, fatigue et moral après le match) ; les clubs étrangers ont un niveau fixe sur
 * l'échelle 1-20, tiré de la force réelle de leur championnat et de leur rang (méthode du jeu ci-dessous).
 *
 * Simplifications assumées :
 * - les tours préliminaires ne sont joués que par les clubs du pack, contre un club de la réserve ;
 * - chaque tour est complété par des clubs réels de la réserve (formats et nombres réels de participants) ;
 * - ACL Élite : seule la zone Est est jouée en entier ; les quatre clubs de l'Ouest arrivent en quarts ;
 * - les places hors championnat (Leagues Cup au Mexique) reviennent au classement (ESTIMATION).
 */
import { Rng, deriveSeed } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { recordFlow } from '../finance/ledger.ts';
import { cents } from '../money.ts';
import { u } from '../world/context.ts';
import { FX_BASE } from '../currency.ts';
import { PACKS, isPackCountry } from '../world/packs.ts';
import type { IsoDate, World } from '../world/types.ts';
import { GOAL_MODEL, belgianLevel, belgianAfterMatch } from './europe.ts';
import { createIntercontinental } from './intercontinental.ts';
import {
  CONT2_OF, CONT_FORMATS, CONT_NAME, CONT_OF, CONT_PRIZES_USD, FIRST_ENTRANTS, FOREIGN_POOL, LEAGUE_RATING,
  type ContComp, type ForeignClub, type RelDate, type StageSpec,
} from '../world/continentalData.ts';

export { CONT_NAME };
export type { ContComp };

export interface ContTeam {
  id: string;
  name: string;
  country: string;
  /** Niveau fixe (clubs étrangers). */
  level?: number;
  /** Club du pack, joué avec son effectif. */
  pack?: boolean;
}

export interface ContMatch {
  id: string;
  stage: string;
  /** Journée (groupes, ligue) ou manche (1, 2) d'une confrontation. */
  round: number;
  group?: number;
  /** Rang de la confrontation dans le tableau (élimination directe). */
  tie?: number;
  date: IsoDate;
  homeId: string;
  awayId: string;
  neutral?: boolean;
  result?: { home: number; away: number; extraTime?: boolean; penalties?: { home: number; away: number } };
  attendance?: number;
}

export interface ContRun {
  clubId: string;
  /** Tour d'entrée, puis tour en cours. */
  entry: string;
  stage: string;
  out?: boolean;
  /** Primes touchées (euros du modèle). */
  prizeEuros: number;
  history: string[];
}

export interface ContinentalState {
  comp: ContComp;
  year: number;
  teams: Record<string, ContTeam>;
  matches: ContMatch[];
  /** Participants de chaque tour tiré, dans l'ordre du tableau (groupes : groupe par groupe). */
  drawn: Record<string, string[]>;
  /** Engagés du pack par tour d'entrée. */
  entries: { clubId: string; stage: string }[];
  runs: ContRun[];
  winnerId?: string;
  runnerUpId?: string;
}

// ——— Niveau des clubs étrangers ———

/**
 * Niveau du meilleur club d'un championnat d'après sa note (méthode du jeu) : régression linéaire, sur les
 * packs, de la borne haute de niveau sur la note du championnat. Les autres clubs perdent 4 points de niveau
 * du 1er au 18e rang (écart moyen entre le plus fort et le plus faible club des packs).
 */
const topLevel = (() => {
  const pts = Object.values(PACKS).filter((p) => LEAGUE_RATING[p.country] !== undefined).map((p) => [LEAGUE_RATING[p.country]!, p.level[1]] as const);
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let num = 0, den = 0;
  for (const [x, y] of pts) { num += (x - mx) * (y - my); den += (x - mx) ** 2; }
  const slope = den ? num / den : 0;
  return (rating: number) => my + slope * (rating - mx);
})();

export function foreignLevel(c: ForeignClub): number {
  if (c.level !== undefined) return c.level;
  const top = topLevel(LEAGUE_RATING[c.league] ?? 70);
  return Math.round((top - 4 * (Math.min(18, c.rank) - 1) / 17) * 100) / 100;
}

function slug(name: string): string {
  return 'CT-' + name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
}

// ——— Calendrier ———

function shiftOf(world: World): number {
  return world.calendarShift ?? 0;
}

/** Date interne d'une date réelle relative à la saison `year`. */
function internal(world: World, year: number, d: RelDate): IsoDate {
  const [off, md] = d.split(':') as [string, string];
  return addDays(`${year + Number(off)}-${md}`, -shiftOf(world));
}

// ——— Création ———

export function continentalCompOf(world: World): ContComp | null {
  const c = world.country ?? 'BEL';
  return isPackCountry(c) ? CONT_OF[c] ?? null : null;
}

/**
 * Engagés de la première édition : réels quand ils sont connus ; en Argentine, les six clubs de plus grande
 * réputation (cinq en groupes, un en phase 2), faute de liste complète au 30/11/2026.
 */
function firstEntrants(world: World, comp: ContComp): { clubId: string; stage: string }[] {
  const known = FIRST_ENTRANTS[comp];
  const prefix = `${(world.country ?? 'BEL').toLowerCase()}-`;
  if (known) return known.map((e) => ({ clubId: prefix + e.clubId, stage: e.stage })).filter((e) => world.clubs[e.clubId]);
  if (comp !== 'LIB' && comp !== 'SUD') return [];
  const d1 = world.divisions.find((d) => d.simulated && d.level === 1);
  const byRep = [...(d1?.clubIds ?? [])].sort((a, b) => world.clubs[b]!.reputation - world.clubs[a]!.reputation || a.localeCompare(b));
  // Sudamericana : les six suivants (ESTIMATION, liste 2027 inconnue au 30/11/2026).
  if (comp === 'SUD') return byRep.slice(6, 12).map((clubId) => ({ clubId, stage: 'groups' }));
  return byRep.slice(0, 6).map((clubId, i) => ({ clubId, stage: i < 5 ? 'groups' : 'P2' }));
}

export function continental2CompOf(world: World): ContComp | null {
  const c = world.country ?? 'BEL';
  return isPackCountry(c) ? CONT2_OF[c] ?? null : null;
}

/**
 * Places de la coupe secondaire d'après la saison qui s'achève, hors clubs déjà engagés dans la grande
 * compétition. Argentine (Sudamericana) : les six suivants du classement. Japon (ACL Two) : vainqueur de la
 * coupe, sinon le premier non qualifié du classement. Maroc (Confédération) : les deux suivants (3e et 4e
 * en 2026-27), au 1er tour préliminaire (ESTIMATION : exemptions selon le classement CAF non simulées).
 */
export function continental2Entries(world: World, table: string[], cupWinnerId: string | null, primary: { clubId: string }[]): { clubId: string; stage: string }[] {
  const comp = continental2CompOf(world);
  if (!comp) return [];
  const taken = new Set(primary.map((e) => e.clubId));
  const free = table.filter((id) => !taken.has(id));
  if (comp === 'SUD') return free.slice(0, 6).map((clubId) => ({ clubId, stage: 'groups' }));
  if (comp === 'ACL2') {
    const id = cupWinnerId && free.includes(cupWinnerId) ? cupWinnerId : free[0];
    return id ? [{ clubId: id, stage: 'groups' }] : [];
  }
  return free.slice(0, 2).map((clubId) => ({ clubId, stage: 'P1' }));
}

/**
 * Places de l'édition suivante d'après la saison qui s'achève. Argentine : champions des deux phases, vainqueur
 * de la coupe puis meilleurs au classement (5 en groupes, 1 en phase 2). Mexique : champions des deux phases
 * exemptés du 1er tour, puis meilleurs au classement jusqu'à 9 clubs (les places de la Leagues Cup, non jouée,
 * reviennent au classement : ESTIMATION). Japon : champion, vainqueur de la coupe et meilleurs jusqu'à 4 clubs,
 * le suivant au tour préliminaire. Maroc : champion et 2e. Nouvelle-Zélande : champion.
 */
export function continentalEntries(world: World, table: string[], cupWinnerId: string | null, titles: string[]): { clubId: string; stage: string }[] {
  const comp = continentalCompOf(world);
  if (!comp) return [];
  const uniq = (ids: (string | null | undefined)[]) => [...new Set(ids.filter((x): x is string => !!x && table.includes(x)))];
  if (comp === 'LIB') {
    const order = uniq([...titles, cupWinnerId, ...table]);
    return order.slice(0, 6).map((clubId, i) => ({ clubId, stage: i < 5 ? 'groups' : 'P2' }));
  }
  if (comp === 'CCC') {
    const byes = uniq(titles).slice(0, 2);
    const rest = uniq(table).filter((id) => !byes.includes(id)).slice(0, 9 - byes.length);
    return [...byes.map((clubId) => ({ clubId, stage: 'R16' })), ...rest.map((clubId) => ({ clubId, stage: 'R1' }))];
  }
  if (comp === 'ACL') {
    const order = uniq([table[0], cupWinnerId, ...table]);
    return order.slice(0, 5).map((clubId, i) => ({ clubId, stage: i < 4 ? 'league' : 'P' }));
  }
  if (comp === 'CAF') return table.slice(0, 2).map((clubId) => ({ clubId, stage: 'P1' }));
  return table.slice(0, 1).map((clubId) => ({ clubId, stage: 'groups' }));
}

export function createContinental(world: World, entries?: { clubId: string; stage: string }[], comp: ContComp | null = continentalCompOf(world)): ContinentalState | undefined {
  if (!comp) return undefined;
  const list = (entries ?? (world.seasonYear === 2026 ? firstEntrants(world, comp) : [])).filter((e) => world.clubs[e.clubId]);
  if (!list.length) return undefined;
  const country = world.country ?? 'BEL';
  const teams: Record<string, ContTeam> = {};
  for (const e of list) teams[e.clubId] = { id: e.clubId, name: world.clubs[e.clubId]!.name, country: countryName(country), pack: true };
  for (const c of FOREIGN_POOL[comp]) teams[slug(c.name)] = { id: slug(c.name), name: c.name, country: c.country, level: foreignLevel(c) };
  const state: ContinentalState = {
    comp, year: world.seasonYear, teams, matches: [], drawn: {}, entries: list.map((e) => ({ ...e })),
    runs: list.map((e) => ({ clubId: e.clubId, entry: e.stage, stage: e.stage, prizeEuros: 0, history: [] })),
  };
  drawReady(world, state);
  return state;
}

function countryName(code: string): string {
  return ({ ARG: 'Argentine', MEX: 'Mexique', JPN: 'Japon', MAR: 'Maroc', NZL: 'Nouvelle-Zélande', FRA: 'France' } as Record<string, string>)[code] ?? code;
}

// ——— Tirages ———

function stagesOf(state: ContinentalState): StageSpec[] {
  return CONT_FORMATS[state.comp].stages;
}

function stageDone(state: ContinentalState, id: string): boolean {
  return !!state.drawn[id] && state.matches.every((m) => m.stage !== id || !!m.result);
}

/** Clubs de la réserve encore libres (jamais tirés), dans la zone voulue. */
function freePool(state: ContinentalState, zone?: 'est' | 'ouest', tier = 1): string[] {
  const used = new Set(Object.values(state.drawn).flat());
  return FOREIGN_POOL[state.comp].filter((c) => (!zone || c.zone === zone) && (c.tier ?? 1) === tier).map((c) => slug(c.name)).filter((id) => !used.has(id));
}

/** Tire chaque tour dont le précédent est terminé. */
function drawReady(world: World, state: ContinentalState): void {
  const before = new Set(Object.keys(state.drawn));
  drawStages(world, state);
  // Prime d'entrée dans chaque nouveau tour.
  const prizes = CONT_PRIZES_USD[state.comp];
  for (const s of stagesOf(state).filter((x) => state.drawn[x.id] && !before.has(x.id))) {
    for (const id of state.drawn[s.id]!) pay(world, state, id, prizes.reach[s.id] ?? 0, `${CONT_NAME[state.comp]} : prime de participation (${s.name.toLowerCase()})`);
  }
}

function drawStages(world: World, state: ContinentalState): void {
  const stages = stagesOf(state);
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i]!;
    if (state.drawn[s.id]) continue;
    const prev = stages[i - 1];
    if (prev && !stageDone(state, prev.id)) return;
    const rng = Rng.fromSeed(deriveSeed(world.seed, 'continental', state.comp, state.year, s.id));
    const advancing = prev ? qualifiers(state, prev) : [];
    const entering = state.entries.filter((e) => e.stage === s.id).map((e) => e.clubId);
    if (s.packOnly) {
      // Préliminaires : les clubs du pack (engagés ou qualifiés du tour précédent) contre un club de la réserve.
      const mine = [...advancing.filter((id) => state.teams[id]?.pack), ...entering];
      // Adversaires de préliminaires : la moitié la moins forte de la réserve (les meilleurs entrent plus tard).
      const free = freePool(state, s.fillZone).sort((a, b) => (state.teams[a]!.level ?? 0) - (state.teams[b]!.level ?? 0) || a.localeCompare(b));
      const pool = rng.shuffle(free.slice(0, Math.max(mine.length, Math.ceil(free.length / 2))));
      const ids: string[] = [];
      mine.forEach((id, k) => { const opp = pool[k]; if (opp) ids.push(...(rng.chance(0.5) ? [id, opp] : [opp, id])); });
      state.drawn[s.id] = ids;
      scheduleKo(world, state, s, pairsOf(ids));
      continue;
    }
    // Les vainqueurs de préliminaires étrangers ne vont pas plus loin : seuls les clubs du pack sont suivis.
    let carried = prev?.packOnly ? advancing.filter((id) => state.teams[id]?.pack) : advancing;
    // Sudamericana : les 2es de groupe jouent le barrage, les 1ers attendent les huitièmes.
    if (s.groupRank && prev?.kind === 'groups') carried = carried.filter((_, k) => k % (prev.qualify ?? 2) === s.groupRank! - 1);
    if (s.groupWinnersOf) {
      const gs = stages.find((x) => x.id === s.groupWinnersOf)!;
      const winners = qualifiers(state, gs).filter((_, k) => k % (gs.qualify ?? 2) === 0);
      entering.push(...winners);
    }
    const need = Math.max(0, (s.size ?? 0) - carried.length - entering.length);
    const fill = freePool(state, s.fillZone, s.fillTier).sort((a, b) => (state.teams[b]!.level ?? 0) - (state.teams[a]!.level ?? 0) || a.localeCompare(b)).slice(0, need);
    const ids = [...carried, ...entering, ...fill];
    if (s.kind === 'groups') drawGroups(world, state, s, ids, rng);
    else if (s.kind === 'league') drawLeague(world, state, s, ids);
    else {
      const ordered = prev && !prev.packOnly && prev.kind === 'ko' && !entering.length && !fill.length ? carried : pairForKo(state, s, prev, carried, [...entering, ...fill], rng);
      state.drawn[s.id] = ordered;
      scheduleKo(world, state, s, pairsOf(ordered));
    }
  }
}

function pairsOf(ids: string[]): [string, string][] {
  const out: [string, string][] = [];
  for (let i = 0; i + 1 < ids.length; i += 2) out.push([ids[i]!, ids[i + 1]!]);
  return out;
}

/**
 * Ordre du tableau d'un tour à élimination directe :
 * - après des groupes : 1er d'un groupe contre 2e du groupe voisin (le 1er reçoit au retour) ;
 * - après une phase de ligue : 1er contre 8e, 2e contre 7e… ;
 * - exemptés (Concacaf) contre qualifiés du tour précédent ;
 * - sinon tirage libre, en évitant deux clubs du même pays quand c'est possible.
 */
function pairForKo(state: ContinentalState, s: StageSpec, prev: StageSpec | undefined, carried: string[], fresh: string[], rng: Rng): string[] {
  if (prev?.kind === 'groups' && !s.groupRank) {
    const g = prev.groups ?? 1;
    const firsts = carried.filter((_, i) => i % 2 === 0), seconds = carried.filter((_, i) => i % 2 === 1);
    const out: string[] = [];
    for (let k = 0; k < g; k++) {
      const partner = k % 2 === 0 ? k + 1 : k - 1;
      if (seconds[partner] && firsts[k]) out.push(seconds[partner]!, firsts[k]!);
    }
    return out;
  }
  if (prev?.kind === 'league') {
    const out: string[] = [];
    for (let k = 0; k < carried.length / 2; k++) out.push(carried[carried.length - 1 - k]!, carried[k]!);
    return out;
  }
  if (carried.length && fresh.length === carried.length) {
    // Exemptés (ou clubs ajoutés) contre qualifiés : l'exempté reçoit au retour.
    const a = rng.shuffle(carried), b = rng.shuffle(fresh);
    return a.flatMap((id, k) => [id, b[k]!]);
  }
  const all = rng.shuffle([...carried, ...fresh]);
  const out: string[] = [];
  while (all.length > 1) {
    const a = all.shift()!;
    const k = all.findIndex((x) => state.teams[x]!.country !== state.teams[a]!.country);
    const b = all.splice(k < 0 ? 0 : k, 1)[0]!;
    out.push(a, b);
  }
  return out;
}

function scheduleKo(world: World, state: ContinentalState, s: StageSpec, ties: [string, string][]): void {
  ties.forEach(([a, b], t) => {
    if (s.legs === 2) {
      for (const leg of [1, 2] as const) {
        state.matches.push({ id: `${state.comp}-${state.year}-${s.id}-${t}-L${leg}`, stage: s.id, round: leg, tie: t, date: internal(world, state.year, s.dates[leg - 1]!), homeId: leg === 1 ? a : b, awayId: leg === 1 ? b : a });
      }
    } else {
      let home = a, away = b;
      if (s.homeOfBetter && record(state, b) > record(state, a)) { home = b; away = a; }
      state.matches.push({ id: `${state.comp}-${state.year}-${s.id}-${t}`, stage: s.id, round: 1, tie: t, date: internal(world, state.year, s.dates[0]!), homeId: home, awayId: away, ...(s.neutral ? { neutral: true } : {}) });
    }
  });
}

/** Parcours d'un club dans l'édition : points par match (3 par victoire, 1 par nul) et différence de buts. */
function record(state: ContinentalState, id: string): number {
  let pts = 0, diff = 0;
  for (const m of state.matches) {
    if (!m.result || (m.homeId !== id && m.awayId !== id)) continue;
    const gf = m.homeId === id ? m.result.home : m.result.away, ga = m.homeId === id ? m.result.away : m.result.home;
    pts += gf > ga ? 3 : gf === ga ? 1 : 0;
    diff += gf - ga;
  }
  return pts * 100 + diff;
}

/** Groupes de 4 : un club de chaque chapeau (par niveau), en évitant deux clubs du même pays. */
function drawGroups(world: World, state: ContinentalState, s: StageSpec, ids: string[], rng: Rng): void {
  const g = s.groups ?? 1, size = ids.length / g;
  const lvl = (id: string) => state.teams[id]!.pack ? belgianLevel(world, id, deriveSeed(world.seed, 'cont-pot', id)) : state.teams[id]!.level ?? 0;
  const sorted = [...ids].sort((a, b) => lvl(b) - lvl(a) || a.localeCompare(b));
  const groups: string[][] = Array.from({ length: g }, () => []);
  for (let p = 0; p < size; p++) {
    const pot = rng.shuffle(sorted.slice(p * g, (p + 1) * g));
    for (const grp of groups) {
      const k = pot.findIndex((x) => !grp.some((y) => state.teams[y]!.country === state.teams[x]!.country));
      grp.push(pot.splice(k < 0 ? 0 : k, 1)[0]!);
    }
  }
  state.drawn[s.id] = groups.flat();
  // Groupe de 4 : chacun reçoit chaque adversaire une fois sur l'aller-retour.
  const half: [number, number][][] = [[[0, 1], [2, 3]], [[3, 0], [1, 2]], [[0, 2], [3, 1]]];
  const rounds = s.legs === 2 ? [...half, ...half.map((r) => r.map(([a, b]) => [b, a] as [number, number]))] : half;
  groups.forEach((grp, gi) => rounds.forEach((r, ri) => r.forEach(([a, b], k) => {
    state.matches.push({ id: `${state.comp}-${state.year}-${s.id}-G${gi}-J${ri + 1}-${k}`, stage: s.id, round: ri + 1, group: gi, date: internal(world, state.year, s.dates[ri]!), homeId: grp[a]!, awayId: grp[b]!, ...(s.neutral ? { neutral: true } : {}) });
  })));
}

/** Phase de ligue (ACL) : méthode du cercle sur 16 clubs, 8 premières journées (8 adversaires différents). */
function drawLeague(world: World, state: ContinentalState, s: StageSpec, ids: string[]): void {
  const n = ids.length - (ids.length % 2);
  const order = [...ids].slice(0, n);
  state.drawn[s.id] = order;
  const rot = order.slice(1);
  for (let r = 0; r < s.dates.length && r < n - 1; r++) {
    const circle = [order[0]!, ...rot];
    for (let k = 0; k < n / 2; k++) {
      const a = circle[k]!, b = circle[n - 1 - k]!;
      const [home, away] = (r + k) % 2 === 0 ? [a, b] : [b, a];
      state.matches.push({ id: `${state.comp}-${state.year}-${s.id}-J${r + 1}-${k}`, stage: s.id, round: r + 1, date: internal(world, state.year, s.dates[r]!), homeId: home, awayId: away });
    }
    rot.unshift(rot.pop()!);
  }
}

// ——— Classements et qualifiés ———

export interface ContRow { id: string; played: number; w: number; d: number; l: number; gf: number; ga: number; pts: number }

export function contTable(state: ContinentalState, stage: string, group?: number): ContRow[] {
  const ids = group === undefined ? state.drawn[stage] ?? [] : groupIds(state, stage, group);
  const rows = new Map(ids.map((id) => [id, { id, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  for (const m of state.matches) {
    if (m.stage !== stage || !m.result || (group !== undefined && m.group !== group)) continue;
    const h = rows.get(m.homeId), a = rows.get(m.awayId);
    if (!h || !a) continue;
    h.played++; a.played++;
    h.gf += m.result.home; h.ga += m.result.away; a.gf += m.result.away; a.ga += m.result.home;
    if (m.result.home > m.result.away) { h.w++; a.l++; h.pts += 3; } else if (m.result.home < m.result.away) { a.w++; h.l++; a.pts += 3; } else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  return [...rows.values()].sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || x.id.localeCompare(y.id));
}

export function groupIds(state: ContinentalState, stage: string, group: number): string[] {
  const all = state.drawn[stage] ?? [];
  const spec = stagesOf(state).find((s) => s.id === stage);
  const size = all.length / (spec?.groups ?? 1);
  return all.slice(group * size, (group + 1) * size);
}

/** Vainqueur d'une confrontation (aller-retour ou match unique). */
export function contTieWinner(legs: ContMatch[], awayGoals = false): string | null {
  if (!legs.length || legs.some((m) => !m.result)) return null;
  const last = legs[legs.length - 1]!;
  const a = legs[0]!.homeId, b = legs[0]!.awayId;
  const goals = (id: string) => legs.reduce((s, m) => s + (m.homeId === id ? m.result!.home : m.result!.away), 0);
  const ga = goals(a), gb = goals(b);
  if (ga !== gb) return ga > gb ? a : b;
  if (awayGoals && legs.length === 2) {
    const away = (id: string) => legs.reduce((s, m) => s + (m.awayId === id ? m.result!.away : 0), 0);
    if (away(a) !== away(b)) return away(a) > away(b) ? a : b;
  }
  const p = last.result!.penalties;
  if (!p) return null;
  return p.home > p.away ? last.homeId : last.awayId;
}

function tiesOf(state: ContinentalState, stage: string): ContMatch[][] {
  const by = new Map<number, ContMatch[]>();
  for (const m of state.matches.filter((x) => x.stage === stage)) by.set(m.tie ?? 0, [...(by.get(m.tie ?? 0) ?? []), m]);
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([, legs]) => legs.sort((x, y) => x.round - y.round));
}

/** Qualifiés d'un tour terminé, dans l'ordre du tableau (groupes : 1er puis 2e de chaque groupe). */
function qualifiers(state: ContinentalState, s: StageSpec): string[] {
  if (s.kind === 'groups') {
    const out: string[] = [];
    for (let g = 0; g < (s.groups ?? 1); g++) out.push(...contTable(state, s.id, g).slice(0, s.qualify ?? 2).map((r) => r.id));
    return out;
  }
  if (s.kind === 'league') return contTable(state, s.id).slice(0, s.qualify ?? 8).map((r) => r.id);
  return tiesOf(state, s.id).map((legs) => contTieWinner(legs, s.awayGoals)).filter((x): x is string => !!x);
}

// ——— Matchs ———

function levelOf(world: World, state: ContinentalState, id: string, seed: string): number {
  const t = state.teams[id]!;
  return t.pack ? belgianLevel(world, id, seed) : t.level!;
}

function playMatch(world: World, state: ContinentalState, m: ContMatch, s: StageSpec, legs: ContMatch[]): void {
  const seed = deriveSeed(world.seed, 'cont-match', m.id);
  const rng = Rng.fromSeed(seed);
  const d = levelOf(world, state, m.homeId, deriveSeed(seed, 'h')) - levelOf(world, state, m.awayId, deriveSeed(seed, 'a'));
  const adv = m.neutral ? 0 : GOAL_MODEL.home;
  const lamH = GOAL_MODEL.base * Math.exp(GOAL_MODEL.perLevel * d + adv);
  const lamA = GOAL_MODEL.base * Math.exp(-GOAL_MODEL.perLevel * d - adv);
  let home = rng.poisson(lamH), away = rng.poisson(lamA);
  const result: ContMatch['result'] = { home, away };
  const decisive = s.kind === 'ko' && m.round === s.legs;
  if (decisive) {
    const first = s.legs === 2 ? legs.find((x) => x.round === 1) : undefined;
    const tie = () => {
      const all = [...(first ? [first] : []), { ...m, result: { home, away } }];
      return contTieWinner(all, s.awayGoals) === null;
    };
    if (tie()) {
      if (s.extraTime) {
        const eh = rng.poisson(lamH / 3), ea = rng.poisson(lamA / 3);
        home += eh; away += ea;
        result.home = home; result.away = away; result.extraTime = true;
      }
      if (tie()) {
        let ph = 0, pa = 0;
        for (let i = 0; i < 5; i++) { if (rng.chance(0.76)) ph++; if (rng.chance(0.76)) pa++; }
        while (ph === pa) { if (rng.chance(0.76)) ph++; if (rng.chance(0.76)) pa++; }
        result.penalties = { home: ph, away: pa };
      }
    }
  }
  m.result = result;
  for (const [id, gf, ga, side] of [[m.homeId, home, away, 'h'], [m.awayId, away, home, 'a']] as const) {
    if (state.teams[id]?.pack) belgianAfterMatch(world, id, gf, ga, deriveSeed(seed, side));
  }
  if (!m.neutral && state.teams[m.homeId]?.pack) m.attendance = gate(world, state, m);
}

/**
 * Billetterie à domicile (estimation du jeu, comme les coupes d'Europe) : affluence habituelle du club, majorée
 * de 10 %, plafonnée à la capacité ; billets vendus au prix du championnat majoré de 20 %.
 */
function gate(world: World, state: ContinentalState, m: ContMatch): number {
  const club = world.clubs[m.homeId]!;
  const f = world.finance[club.id];
  if (!f) return 0;
  const base = f.seasonTicketHolders > 0 ? Math.max(f.seasonTicketHolders * 1.1, club.stadiumCapacity * 0.6) : club.stadiumCapacity * 0.6;
  const attendance = Math.round(Math.min(club.stadiumCapacity, base * 1.1));
  const price = f.prices.matchday * 1.2;
  recordFlow(world, club.id, world.currentDate, 'ticketing', cents(Math.round(attendance * price / 100) * 100), `${CONT_NAME[state.comp]} : billetterie contre ${state.teams[m.awayId]!.name} (${attendance} spectateurs)`);
  return attendance;
}

/** Prime en dollars, convertie au taux réel de départ puis dans la devise des comptes. */
function pay(world: World, state: ContinentalState, clubId: string, usd: number, label: string): void {
  if (usd <= 0 || !state.teams[clubId]?.pack || !world.finance[clubId]) return;
  const euros = usd / FX_BASE.perEur.USD!;
  recordFlow(world, clubId, world.currentDate, 'continental-prize', cents(Math.round(u(euros)) * 100), label);
  const run = state.runs.find((r) => r.clubId === clubId);
  if (run) run.prizeEuros += Math.round(euros);
}

// ——— Journée ———

/** Avance la compétition continentale d'un jour : matchs du jour, primes, tours suivants. */
export function continentalDaily(world: World, state: ContinentalState): ContMatch[] {
  const today = world.currentDate;
  const stages = stagesOf(state);
  const prizes = CONT_PRIZES_USD[state.comp];
  const name = CONT_NAME[state.comp];
  const played = state.matches.filter((m) => m.date === today && !m.result);
  for (const m of played) {
    const s = stages.find((x) => x.id === m.stage)!;
    const legs = state.matches.filter((x) => x.stage === m.stage && x.tie !== undefined && x.tie === m.tie);
    playMatch(world, state, m, s, legs);
    if (s.kind !== 'ko') {
      const r = m.result!;
      if (r.home !== r.away) pay(world, state, r.home > r.away ? m.homeId : m.awayId, prizes.win ?? 0, `${name} : prime de victoire`);
      else for (const id of [m.homeId, m.awayId]) pay(world, state, id, prizes.draw ?? 0, `${name} : prime de match nul`);
    }
  }
  if (played.length) settle(world, state);
  return played;
}

/** Fin de tours : parcours des clubs du pack, primes, tirage du tour suivant, vainqueur. */
function settle(world: World, state: ContinentalState): void {
  const stages = stagesOf(state);
  const prizes = CONT_PRIZES_USD[state.comp];
  const name = CONT_NAME[state.comp];
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i]!;
    if (!stageDone(state, s.id)) continue;
    const q = new Set(qualifiers(state, s));
    for (const run of state.runs.filter((r) => !r.out && r.stage === s.id)) {
      if (s.id === 'F') continue;
      if (q.has(run.clubId)) {
        let next = stages[i + 1]!;
        // Premier de groupe exempté du barrage (Sudamericana) : directement au tour suivant.
        if (next.groupRank && s.kind === 'groups') {
          const k = qualifiers(state, s).indexOf(run.clubId) % (s.qualify ?? 2);
          if (k !== next.groupRank - 1) next = stages.find((x) => x.groupWinnersOf === s.id) ?? next;
        }
        run.stage = next.id;
        run.history.push(`${name} : qualifié (${next.name.toLowerCase()})`);
      } else {
        run.out = true;
        pay(world, state, run.clubId, prizes.eliminated?.[s.id] ?? 0, `${name} : prime d'élimination (${s.name.toLowerCase()})`);
        run.history.push(`${name} : éliminé (${s.name.toLowerCase()})`);
      }
    }
  }
  const final = stages.at(-1)!;
  if (!state.winnerId && stageDone(state, final.id)) {
    const legs = tiesOf(state, final.id)[0] ?? [];
    const w = contTieWinner(legs, final.awayGoals);
    if (w) {
      state.winnerId = w;
      state.runnerUpId = legs[0]!.homeId === w ? legs[0]!.awayId : legs[0]!.homeId;
      pay(world, state, w, prizes.winner, `${name} : prime du vainqueur`);
      pay(world, state, state.runnerUpId, prizes.runnerUp, `${name} : prime du finaliste`);
      // Le vainqueur du pack se qualifie pour la Coupe intercontinentale de l'année de la finale (grandes compétitions).
      if (state.teams[w]?.pack && Object.values(CONT_OF).includes(state.comp)) {
        const ic = createIntercontinental(world, state.comp, w, state.year + 1);
        if (ic) world.intercontinental = ic;
      }
      for (const run of state.runs.filter((r) => r.stage === final.id && !r.out)) {
        run.out = run.clubId !== w;
        run.history.push(run.clubId === w ? `${name} : vainqueur !` : `${name} : finaliste`);
      }
    }
  }
  drawReady(world, state);
}

export function isContinentalFinished(state: ContinentalState | undefined): boolean {
  return !state || (!!state.winnerId && state.matches.every((m) => !!m.result));
}

export function contStageName(state: ContinentalState, id: string): string {
  return stagesOf(state).find((s) => s.id === id)?.name ?? id;
}

/** Date interne du premier match d'un tour (calendrier réel converti). */
export function contStageDate(world: World, state: ContinentalState, id: string): IsoDate | null {
  const s = stagesOf(state).find((x) => x.id === id);
  return s ? internal(world, state.year, s.dates[0]!) : null;
}

export function contStages(state: ContinentalState): StageSpec[] {
  return stagesOf(state);
}

/** Matchs continentaux d'un club, dans l'ordre. */
export function continentalMatchesOf(state: ContinentalState | undefined, clubId: string): ContMatch[] {
  return (state?.matches ?? []).filter((m) => m.homeId === clubId || m.awayId === clubId).sort((a, b) => a.date.localeCompare(b.date));
}
