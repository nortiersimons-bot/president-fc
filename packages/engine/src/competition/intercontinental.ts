/**
 * Coupe intercontinentale de la FIFA (phase 3F), jouée quand un club du pack remporte sa compétition
 * continentale. Format réel à 6 clubs : le vainqueur de l'ACL Élite reçoit celui de l'OFC Pro League, le
 * qualifié affronte le vainqueur de la CAF (Coupe Afrique-Asie-Pacifique) ; les vainqueurs de la Libertadores
 * et de la Concacaf s'affrontent (Derby des Amériques) ; les deux qualifiés jouent la Challenger Cup ; le
 * vainqueur affronte celui de la Ligue des champions de l'UEFA en finale. Matchs uniques, prolongation et tirs
 * au but ; tout se joue en terrain neutre sauf le premier tour.
 *
 * ESTIMATIONS du jeu : les dates reprennent l'édition 2025 (23/09, 10/12, 13/12, 17/12) ; les autres
 * confédérations n'étant pas simulées, leur vainqueur est tiré parmi leurs meilleurs clubs réels, selon le
 * niveau. Primes 2025 de la FIFA (dollars) : 5 M au vainqueur, 4 M au finaliste, 2,5 M au perdant de la
 * Challenger Cup, 2 M au perdant du Derby des Amériques, 1,5 M au perdant de la Coupe Afrique-Asie-Pacifique,
 * 1 M au perdant du premier tour (répartition par tour : estimation).
 *
 * L'état vit dans le monde : la compétition chevauche souvent deux saisons du jeu.
 */
import { Rng, deriveSeed } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { recordFlow } from '../finance/ledger.ts';
import { cents } from '../money.ts';
import { u } from '../world/context.ts';
import { FX_BASE } from '../currency.ts';
import type { IsoDate, World } from '../world/types.ts';
import { GOAL_MODEL, belgianAfterMatch, belgianLevel, uefaPotOneTeams } from './europe.ts';
import { foreignLevel } from './continental.ts';
import { FOREIGN_POOL, type ContComp, type ForeignClub } from '../world/continentalData.ts';

export type IcSlot = 'ACL' | 'OFC' | 'CAF' | 'LIB' | 'CCC' | 'UEFA';
export type IcStage = 'R1' | 'AAP' | 'DERBY' | 'CHAL' | 'F';

export const IC_NAME = 'Coupe intercontinentale de la FIFA';
export const IC_STAGE_NAME: Record<IcStage, string> = {
  R1: 'Premier tour', AAP: 'Coupe Afrique-Asie-Pacifique', DERBY: 'Derby des Amériques', CHAL: 'Challenger Cup', F: 'Finale',
};
const IC_DATES: Record<IcStage, string> = { R1: '09-23', AAP: '12-10', DERBY: '12-10', CHAL: '12-13', F: '12-17' };
/** Prime du perdant de chaque tour, et du vainqueur (dollars). */
const IC_PRIZES_USD: Record<IcStage | 'W', number> = { R1: 1_000_000, AAP: 1_500_000, DERBY: 2_000_000, CHAL: 2_500_000, F: 4_000_000, W: 5_000_000 };

export interface IcTeam { id: string; name: string; country: string; slot: IcSlot; level?: number; pack?: boolean }
export interface IcMatch {
  id: string;
  stage: IcStage;
  date: IsoDate;
  homeId: string;
  awayId: string;
  neutral: boolean;
  result?: { home: number; away: number; extraTime?: boolean; penalties?: { home: number; away: number } };
  attendance?: number;
}
export interface IntercontinentalState {
  /** Année réelle de l'édition. */
  year: number;
  teams: Record<string, IcTeam>;
  matches: IcMatch[];
  /** Club du pack engagé. */
  packClubId: string;
  winnerId?: string;
  /** Parcours du club du pack (messages). */
  history: string[];
  prizeEuros: number;
}

/** Meilleurs clubs réels des confédérations non simulées (rang 1 ou 2), plus les grands clubs des pays des packs. */
const EXTRA: Record<Exclude<IcSlot, 'UEFA'>, ForeignClub[]> = {
  LIB: [{ name: 'River Plate', country: 'Argentine', league: 'ARG', rank: 1 }, { name: 'Boca Juniors', country: 'Argentine', league: 'ARG', rank: 2 }],
  CCC: [{ name: 'Toluca', country: 'Mexique', league: 'MEX', rank: 1 }, { name: 'Cruz Azul', country: 'Mexique', league: 'MEX', rank: 1 }, { name: 'Tigres UANL', country: 'Mexique', league: 'MEX', rank: 2 }],
  ACL: [{ name: 'Vissel Kobe', country: 'Japon', league: 'JPN', rank: 1 }, { name: 'Kashima Antlers', country: 'Japon', league: 'JPN', rank: 1 }],
  CAF: [{ name: 'RS Berkane', country: 'Maroc', league: 'MAR', rank: 1 }, { name: 'AS FAR', country: 'Maroc', league: 'MAR', rank: 2 }],
  // OFC Pro League : Auckland FC, premier champion (2026).
  OFC: [{ name: 'Auckland FC', country: 'Nouvelle-Zélande', league: 'AUS', rank: 1 }],
};

function slug(name: string): string {
  return 'IC-' + name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
}

/** Vainqueur estimé d'une confédération non simulée : tirage pondéré par le niveau parmi ses meilleurs clubs. */
function drawChampion(slot: IcSlot, rng: Rng, exclude: Set<string>): IcTeam {
  let cands: { name: string; country: string; level: number }[];
  if (slot === 'UEFA') cands = uefaPotOneTeams().map((t) => ({ name: t.name, country: t.country, level: t.level! }));
  else {
    // Auckland FC joue en Australie mais représente l'Océanie : jamais pour l'Asie.
    const pool = slot === 'OFC' ? [] : FOREIGN_POOL[slot as ContComp].filter((c) => c.rank <= 2 && c.name !== 'Auckland FC');
    cands = [...pool, ...EXTRA[slot]].map((c) => ({ name: c.name, country: c.country, level: foreignLevel(c) }));
  }
  cands = cands.filter((c) => !exclude.has(c.name));
  const w = cands.map((c) => Math.exp(c.level * 0.6));
  let x = rng.next() * w.reduce((a, b) => a + b, 0);
  let k = 0;
  while (k < cands.length - 1 && (x -= w[k]!) > 0) k++;
  const c = cands[k]!;
  return { id: slug(c.name), name: c.name, country: c.country, slot, level: Math.round(c.level * 100) / 100 };
}

const SLOT_OF: Partial<Record<ContComp, IcSlot>> = { LIB: 'LIB', CCC: 'CCC', ACL: 'ACL', CAF: 'CAF', OFC: 'OFC' };

function internal(world: World, year: number, md: string): IsoDate {
  return addDays(`${year}-${md}`, -(world.calendarShift ?? 0));
}

/**
 * Crée l'édition quand un club du pack remporte sa compétition continentale (sauf l'OFC : la place de
 * l'Océanie revient au champion de l'OFC Pro League, que les clubs du pack ne jouent pas).
 */
export function createIntercontinental(world: World, comp: ContComp, clubId: string, year: number): IntercontinentalState | undefined {
  // Seuls les vainqueurs des grandes compétitions (hors Océanie) se qualifient.
  if (comp === 'OFC' || !SLOT_OF[comp]) return undefined;
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'intercontinental', year));
  const club = world.clubs[clubId]!;
  const mine: IcTeam = { id: clubId, name: club.name, country: '', slot: SLOT_OF[comp]!, pack: true };
  const teams: Record<string, IcTeam> = { [clubId]: mine };
  const exclude = new Set([club.name]);
  for (const slot of ['ACL', 'OFC', 'CAF', 'LIB', 'CCC', 'UEFA'] as IcSlot[]) {
    if (slot === mine.slot) continue;
    const t = drawChampion(slot, rng, exclude);
    exclude.add(t.name);
    teams[t.id] = t;
  }
  const state: IntercontinentalState = { year, teams, matches: [], packClubId: clubId, history: [], prizeEuros: 0 };
  const bySlot = (s: IcSlot) => Object.values(teams).find((t) => t.slot === s)!.id;
  // Premier tour chez le vainqueur asiatique ; Derby des Amériques en terrain neutre.
  add(world, state, 'R1', bySlot('ACL'), bySlot('OFC'), false);
  add(world, state, 'DERBY', bySlot('LIB'), bySlot('CCC'), true);
  // Un match déjà passé dans le calendrier interne (vainqueur couronné tard) est joué au premier jour libre.
  for (const m of state.matches) if (m.date <= world.currentDate) m.date = addDays(world.currentDate, 3);
  state.history.push(`${IC_NAME} ${year} : qualifié comme vainqueur continental`);
  return state;
}

function add(world: World, state: IntercontinentalState, stage: IcStage, homeId: string, awayId: string, neutral: boolean): void {
  let date = internal(world, state.year, IC_DATES[stage]);
  const prev = state.matches.at(-1);
  if (prev && date <= prev.date && stage !== 'DERBY') date = addDays(prev.date, 3);
  if (date <= world.currentDate) date = addDays(world.currentDate, 3);
  state.matches.push({ id: `IC-${state.year}-${stage}`, stage, date, homeId, awayId, neutral });
}

function level(world: World, state: IntercontinentalState, id: string, seed: string): number {
  const t = state.teams[id]!;
  return t.pack ? belgianLevel(world, id, seed) : t.level!;
}

function play(world: World, state: IntercontinentalState, m: IcMatch): void {
  const seed = deriveSeed(world.seed, 'ic-match', m.id);
  const rng = Rng.fromSeed(seed);
  const d = level(world, state, m.homeId, deriveSeed(seed, 'h')) - level(world, state, m.awayId, deriveSeed(seed, 'a'));
  const adv = m.neutral ? 0 : GOAL_MODEL.home;
  const lamH = GOAL_MODEL.base * Math.exp(GOAL_MODEL.perLevel * d + adv);
  const lamA = GOAL_MODEL.base * Math.exp(-GOAL_MODEL.perLevel * d - adv);
  let home = rng.poisson(lamH), away = rng.poisson(lamA);
  const result: IcMatch['result'] = { home, away };
  if (home === away) {
    home += rng.poisson(lamH / 3); away += rng.poisson(lamA / 3);
    result.home = home; result.away = away; result.extraTime = true;
    if (home === away) {
      let ph = 0, pa = 0;
      for (let i = 0; i < 5; i++) { if (rng.chance(0.76)) ph++; if (rng.chance(0.76)) pa++; }
      while (ph === pa) { if (rng.chance(0.76)) ph++; if (rng.chance(0.76)) pa++; }
      result.penalties = { home: ph, away: pa };
    }
  }
  m.result = result;
  for (const [id, gf, ga, side] of [[m.homeId, home, away, 'h'], [m.awayId, away, home, 'a']] as const) {
    if (state.teams[id]?.pack) belgianAfterMatch(world, id, gf, ga, deriveSeed(seed, side));
  }
  if (!m.neutral && state.teams[m.homeId]?.pack) {
    const club = world.clubs[m.homeId]!, f = world.finance[club.id];
    if (f) {
      const base = f.seasonTicketHolders > 0 ? Math.max(f.seasonTicketHolders * 1.1, club.stadiumCapacity * 0.6) : club.stadiumCapacity * 0.6;
      m.attendance = Math.round(Math.min(club.stadiumCapacity, base * 1.2));
      recordFlow(world, club.id, world.currentDate, 'ticketing', cents(Math.round(m.attendance * f.prices.matchday * 1.3 / 100) * 100), `${IC_NAME} : billetterie contre ${state.teams[m.awayId]!.name} (${m.attendance} spectateurs)`);
    }
  }
}

export function icWinner(m: IcMatch): string | null {
  const r = m.result;
  if (!r) return null;
  if (r.penalties) return r.penalties.home > r.penalties.away ? m.homeId : m.awayId;
  return r.home > r.away ? m.homeId : m.awayId;
}

function pay(world: World, state: IntercontinentalState, clubId: string, usd: number, label: string): void {
  if (clubId !== state.packClubId || !world.finance[clubId]) return;
  const euros = usd / FX_BASE.perEur.USD!;
  recordFlow(world, clubId, world.currentDate, 'continental-prize', cents(Math.round(u(euros)) * 100), label);
  state.prizeEuros += Math.round(euros);
}

/** Joue les matchs du jour et programme le tour suivant. */
export function intercontinentalDaily(world: World, state: IntercontinentalState): IcMatch[] {
  const played = state.matches.filter((m) => m.date === world.currentDate && !m.result);
  for (const m of played) {
    play(world, state, m);
    const w = icWinner(m)!, l = w === m.homeId ? m.awayId : m.homeId;
    pay(world, state, l, IC_PRIZES_USD[m.stage], `${IC_NAME} : prime (${IC_STAGE_NAME[m.stage].toLowerCase()})`);
    if (m.stage === 'F') {
      state.winnerId = w;
      pay(world, state, w, IC_PRIZES_USD.W, `${IC_NAME} : prime du vainqueur`);
    }
    if (state.packClubId === w || state.packClubId === l) {
      state.history.push(m.stage === 'F' && w === state.packClubId ? `${IC_NAME} : vainqueur !` : w === state.packClubId ? `${IC_NAME} : qualifié après le tour « ${IC_STAGE_NAME[m.stage]} »` : `${IC_NAME} : éliminé (${IC_STAGE_NAME[m.stage].toLowerCase()})`);
    }
  }
  const done = (s: IcStage) => state.matches.find((m) => m.stage === s)?.result;
  const has = (s: IcStage) => state.matches.some((m) => m.stage === s);
  const win = (s: IcStage) => icWinner(state.matches.find((m) => m.stage === s)!)!;
  const slot = (s: IcSlot) => Object.values(state.teams).find((t) => t.slot === s)!.id;
  if (done('R1') && !has('AAP')) add(world, state, 'AAP', win('R1'), slot('CAF'), true);
  if (done('AAP') && done('DERBY') && !has('CHAL')) add(world, state, 'CHAL', win('DERBY'), win('AAP'), true);
  if (done('CHAL') && !has('F')) add(world, state, 'F', slot('UEFA'), win('CHAL'), true);
  return played;
}

export function isIntercontinentalFinished(state: IntercontinentalState | undefined): boolean {
  return !state || !!state.winnerId;
}

/** Jours de match intercontinentaux à venir du club du pack (pour reporter le championnat). */
export function icBusyDays(state: IntercontinentalState | undefined): { clubId: string; date: IsoDate }[] {
  if (!state || state.winnerId) return [];
  return state.matches.filter((m) => !m.result && (m.homeId === state.packClubId || m.awayId === state.packClubId)).map((m) => ({ clubId: state.packClubId, date: m.date }));
}

