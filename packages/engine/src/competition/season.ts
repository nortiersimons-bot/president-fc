/**
 * Déroulement d'une saison, jour par jour, puis passage à la saison suivante.
 * L'ordre de traitement d'une journée est fixe pour rester reproductible.
 */
import { indexMoneyUnit } from '../currency.ts';
import { bumpMorale } from '../morale.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { simulateMatch } from '../match/engine.ts';
import type { Absence, MatchResult } from '../match/types.ts';
import { addDays, daysBetween, parseDate, weekday } from '../world/dates.ts';
import { aiStaffWeekly, payStaffWages, staffSeasonRollover } from '../staff/life.ts';
import { promoteYouth, rollPlayersOver } from '../world/progression.ts';
import { cupPrizes, financeDaily, matchdayRevenue } from '../finance/daily.ts';
import { closeAccounts } from '../finance/ledger.ts';
import { openFinancialSeason } from '../finance/setup.ts';
import { payPartnerBonuses } from '../finance/partners.ts';
import { aiMarketDaily, closeWindowCleanup, contractsRollover, isWindowOpen, graduateReserves, purgeDeparted, refreshAbroadPool, signUnsignedPlayers, type IncomingOffer } from '../transfer/market.ts';
import type { IsoDate, World } from '../world/types.ts';
import { closeUefaSeason, entriesForRank, homeRank, homeTopSeason } from './uefaCoef.ts';
import { createEurope, frenchEntries2026, europeDaily, isEuropeFinished, type EuropeState, type EuroStage } from './europe.ts';
import type { EuroComp } from '../world/europeData.ts';
import { icBusyDays, intercontinentalDaily, isIntercontinentalFinished } from './intercontinental.ts';
import { continental2CompOf, continental2Entries, continentalDaily, continentalEntries, createContinental, isContinentalFinished, type ContinentalState } from './continental.ts';
import { CONT_FORMATS, CONT_NAME, type ContComp } from '../world/continentalData.ts';
import { aggregateBefore, createCup, drawNextCupRound, updateCupWinner, type CupState } from './cup.ts';
import { buildLeagueFixtures, buildSplitLeagueFixtures, DEFAULT_BREAKS } from './schedule.ts';
import { clasicoPairs, createBarrages, createSplitKnockout, drawBarrages, drawSplitKnockout, packFormat, packMoves, recordTopFlight, type BarrageState, type HalfDef, type SplitKnockout } from './formats.ts';
import { leagueRulesFor } from './rules.ts';
import { isPackCountry, PACKS, packFirstMatch } from '../world/packs.ts';
import { createPlayoff, drawPlayoff, promotableOrder } from './playoff.ts';
import { computeStandings } from './standings.ts';
import { cannotPlayD1, isRefused, licenceDaily, startPenalties, type LicenceDecision, type LicenceEvent, type Penalty } from '../licence.ts';
import { DEFAULT_LEAGUE_RULES, type Fixture, type LeagueRules, type StandingRow } from './types.ts';

export interface Competition {
  id: string;
  name: string;
  kind: 'league' | 'cup' | 'playoff';
  divisionId: string | null;
  clubIds: string[];
  rules: LeagueRules;
}

export interface SeasonState {
  year: number;
  competitions: Competition[];
  fixtures: Fixture[];
  cup: CupState;
  /** Barrages de montée de la deuxième division (null : pas de barrages). */
  playoff: CupState | null;
  /** Brèves du monde (changements d'entraîneur…), les plus récentes à la fin. */
  news: { date: IsoDate; text: string }[];
  /** Offres reçues par le club du joueur humain, en attente de traitement. */
  offers: IncomingOffer[];
  /** Sanctions de la Commission des licences (retraits de points) de la saison. */
  penalties?: Penalty[];
  /** Décisions de licence pour la saison suivante, par club. */
  licences?: Record<string, LicenceDecision>;
  /** Étapes de licence du club du joueur, à lui transmettre. */
  licenceEvents?: LicenceEvent[];
  /** Coupes d'Europe de la saison (clubs belges qualifiés et plateau européen). */
  europe?: EuropeState;
  /** Compétition continentale des packs hors Europe (phase 3F). */
  continental?: ContinentalState;
  /** Coupe continentale secondaire (Sudamericana, ACL Two, Confédération CAF : 0.58). */
  continental2?: ContinentalState;
  /** Championnat en deux phases (Apertura, Clausura) : journées de chaque phase. */
  halves?: HalfDef[];
  /** Phases finales de chaque phase du championnat. */
  knockouts?: SplitKnockout[];
  /** Barrages contre la division inférieure non simulée. */
  barrages?: BarrageState;
}

export interface SeasonSummary {
  year: number;
  tables: Record<string, { clubId: string; points: number; position: number }[]>;
  champions: Record<string, string>;
  cupWinnerId: string | null;
  promoted: { clubId: string; from: string; to: string }[];
  relegated: { clubId: string; from: string; to: string }[];
  retiredCount: number;
  youthCount: number;
  /** Joueurs du club humain partis libres en fin de contrat. */
  contractsExpired: string[];
  /** Parcours européens des clubs belges. */
  europe?: { clubId: string; comp: EuroComp; stage: EuroStage; prizeEuros: number; history: string[] }[];
  /** Vainqueurs des trois coupes d'Europe. */
  europeWinners?: Partial<Record<EuroComp, string>>;
  /** Compétition continentale des packs : parcours des clubs du pack et vainqueur. */
  continental?: { comp: ContComp; name: string; winner: string; runs: { clubId: string; stage: string; out: boolean; prizeEuros: number; history: string[] }[] };
  continental2?: { comp: ContComp; name: string; winner: string; runs: { clubId: string; stage: string; out: boolean; prizeEuros: number; history: string[] }[] };
  /** Titres des phases (Apertura, Clausura) remportés en phase finale. */
  titles?: { name: string; clubId: string }[];
  /** Transformation v2 · lot G : clubs dont la licence a été refusée (relégués d'office). */
  licenceRefused?: string[];
  /** Barrages contre la division inférieure. */
  barrages?: { upper: string; lower: string; winner: string }[];
}

/** Tableau à élimination d'une compétition de type « playoff » (barrages belges, phases finales, barrages des packs). */
export function playoffState(season: SeasonState, competitionId: string): CupState | null {
  if (season.playoff?.id === competitionId) return season.playoff;
  if (season.barrages?.id === competitionId) return season.barrages;
  return season.knockouts?.find((k) => k.id === competitionId) ?? null;
}

/** Clubs titrés de la saison : champion de chaque division et vainqueurs des phases. */
export function titleWinners(summary: SeasonSummary): string[] {
  return [...new Set([...Object.values(summary.champions), ...(summary.titles ?? []).map((t) => t.clubId)])];
}

/** Dates de reprise : la D1 commence fin juillet, la D2 une semaine plus tard. */
export function seasonStartDates(year: number): Record<string, IsoDate> {
  return { D1: `${year}-07-24`, D2: `${year}-07-31` };
}

/** La saison sportive s'achève le 30 juin ; la suivante commence le 1er juillet. */
export function seasonEndDate(year: number): IsoDate {
  return `${year + 1}-06-30`;
}

export function createSeason(world: World, europeEntries?: { clubId: string; comp: EuroComp; stage: EuroStage }[], contEntries?: { clubId: string; stage: string }[], cont2Entries?: { clubId: string; stage: string }[]): SeasonState {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'season', world.seasonYear));
  const pack = isPackCountry(world.country) ? PACKS[world.country] : null;
  // Ligue d'un pack : première journée réelle de la saison (date interne, ADR 0008).
  const starts = pack ? { D1: packFirstMatch(pack.country, world.seasonYear) } : seasonStartDates(world.seasonYear);
  const rules = leagueRulesFor(world);
  const competitions: Competition[] = [];
  const fixtures: Fixture[] = [];
  const fmt = packFormat(world);
  const split = fmt?.split;
  let knockouts: SplitKnockout[] | undefined;
  let barrages: BarrageState | undefined;
  for (const div of world.divisions.filter((d) => d.simulated)) {
    const id = `${div.id}-${world.seasonYear}`;
    competitions.push({ id, name: div.name, kind: 'league', divisionId: div.id, clubIds: [...div.clubIds], rules });
    const first = starts[div.id as 'D1'] ?? `${world.seasonYear}-08-01`;
    if (split && pack && div.level === 1) {
      // Apertura et Clausura : deux reprises, journée des clásicos, phase finale après chaque phase.
      const second = addDays(split.secondHalfStart(world.seasonYear), -pack.calendarShift);
      const clasicos = fmt.clasicos ? { round: fmt.clasicos.round, pairs: clasicoPairs(world, pack.country, div.clubIds) } : undefined;
      fixtures.push(...buildSplitLeagueFixtures(id, div.clubIds, rng, [
        { ...split.halves[0], firstDate: first },
        { ...split.halves[1], firstDate: second },
      ], !!pack.singleRoundRobin, clasicos));
      knockouts = split.halves.map((_, i) => createSplitKnockout(world.seasonYear, i, split));
      for (const ko of knockouts) competitions.push({ id: ko.id, name: ko.name, kind: 'playoff', divisionId: div.id, clubIds: [...div.clubIds], rules: DEFAULT_LEAGUE_RULES });
    } else {
      fixtures.push(...buildLeagueFixtures(id, div.clubIds, first, rng, DEFAULT_BREAKS, !!pack?.singleRoundRobin));
    }
    if (fmt?.barrages && pack && div.level === 1) {
      barrages = createBarrages(world.seasonYear, pack.lower ?? 'division inférieure');
      competitions.push({ id: barrages.id, name: barrages.name, kind: 'playoff', divisionId: div.id, clubIds: [...div.clubIds], rules: DEFAULT_LEAGUE_RULES });
    }
  }
  const cup = createCup(world, world.seasonYear);
  if (cup.rounds.length) {
    competitions.push({
      id: cup.id, name: cup.name, kind: 'cup', divisionId: null,
      clubIds: world.divisions.filter((d) => d.simulated).flatMap((d) => d.clubIds), rules: DEFAULT_LEAGUE_RULES,
    });
    fixtures.push(...drawNextCupRound(world, cup, fixtures));
  }
  // Barrages de montée en deuxième division, si elle est simulée sous une première division simulée.
  const second = world.divisions.find((d) => d.simulated && d.level === 2);
  let playoff: CupState | null = null;
  if (second && world.divisions.some((d) => d.simulated && d.level === 1)) {
    playoff = createPlayoff(world.seasonYear, second.id);
    competitions.push({ id: playoff.id, name: `${second.name} : barrages de montée`, kind: 'playoff', divisionId: second.id, clubIds: [...second.clubIds], rules: DEFAULT_LEAGUE_RULES });
  }
  sortFixtures(fixtures);
  if ((world.country ?? 'BEL') !== 'BEL') moveLeagueClashes({ competitions, fixtures } as SeasonState, world.currentDate);
  // Coupes d'Europe : en 2026-27, parcours réels des clubs belges ; ensuite, places gagnées la saison précédente.
  const hasD1 = world.divisions.some((d) => d.simulated && d.level === 1 && d.clubIds.includes('club-brugge'));
  const france = world.country === 'FRA' && world.seasonYear === 2026;
  const europe = europeEntries ? createEurope(world, world.seasonYear, europeEntries)
    : france ? createEurope(world, 2026, frenchEntries2026())
    : world.seasonYear === 2026 && hasD1 ? createEurope(world, 2026) : undefined;
  // Compétition continentale des packs hors Europe : engagés réels en 2026, puis places gagnées en championnat.
  const continental = createContinental(world, contEntries);
  const continental2 = createContinental(world, cont2Entries, continental2CompOf(world));
  if (continental || continental2 || world.intercontinental) moveContinentalClashes({ fixtures, competitions } as SeasonState, [continental, continental2], world.currentDate, icBusyDays(world.intercontinental));
  return {
    year: world.seasonYear, competitions, fixtures, cup, playoff, news: [], offers: [],
    ...(europe ? { europe } : {}),
    ...(continental ? { continental } : {}),
    ...(continental2 ? { continental2 } : {}),
    ...(knockouts && split ? { halves: split.halves.map((h) => ({ ...h })), knockouts } : {}),
    ...(barrages ? { barrages } : {}),
  };
}

function sortFixtures(fixtures: Fixture[]): void {
  fixtures.sort((a, b) => parseDate(a.date) - parseDate(b.date) || a.id.localeCompare(b.id));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Récupération quotidienne : fatigue et blessures. */
export function dailyRecovery(world: World): void {
  for (const p of Object.values(world.players)) {
    if (p.fatigue > 0) p.fatigue = Math.max(0, p.fatigue - (9 + p.attributes.stamina * 0.25));
    if (p.injuryDays > 0) p.injuryDays--;
  }
}

/** Conséquences d'un match pour les joueurs : fatigue, forme, moral, cartons, blessures. */
export function applyMatchConsequences(
  world: World,
  fixture: Fixture,
  result: MatchResult,
  rules: LeagueRules,
  kind: 'league' | 'cup' = 'league',
): void {
  const played = new Set(result.players.map((l) => l.playerId));
  // Décisions disciplinaires reproductibles, propres à ce match.
  const discipline = Rng.fromSeed(deriveSeed(result.seed, 'discipline'));
  const homeWon = result.homeGoals > result.awayGoals;
  const awayWon = result.awayGoals > result.homeGoals;
  for (const line of result.players) {
    const p = world.players[line.playerId];
    if (!p) continue;
    p.fatigue = clamp(p.fatigue + (line.minutes / 90) * (32 - p.attributes.stamina * 0.8), 0, 100);
    p.form = clamp(Math.round((p.form * 0.7 + (line.rating - 6.5) * 1.2) * 10) / 10, -5, 5);
    const won = line.side === 'home' ? homeWon : awayWon;
    const lost = line.side === 'home' ? awayWon : homeWon;
    // Le moral revient doucement vers un niveau normal (65) : une série de victoires ne le bloque pas à 100.
    p.morale = bumpMorale(p.morale + (65 - p.morale) * 0.05, won ? 3 : lost ? -3 : 0);
  }
  for (const ev of result.events) {
    if (ev.type === 'yellow') {
      if (kind === 'cup') continue; // les avertissements de coupe ne comptent pas en championnat
      const p = world.players[ev.playerId]!;
      // Le second jaune d'un même match est sanctionné par l'exclusion, pas par le cumul.
      const sentOff = result.events.some((e) => e.type === 'red' && e.secondYellow && e.playerId === ev.playerId && e.minute === ev.minute);
      if (sentOff) continue;
      p.yellowCards++;
      const threshold = rules.yellowThresholds.find((t) => t.count === p.yellowCards);
      if (threshold) p.suspensionMatches += threshold.matches;
    } else if (ev.type === 'red') {
      const p = world.players[ev.playerId]!;
      const matches = ev.secondYellow ? rules.secondYellowSuspension : discipline.weighted([1, 2, 3], rules.directRedWeights);
      if (kind === 'cup') p.cupSuspensionMatches += matches;
      else p.suspensionMatches += matches;
    } else if (ev.type === 'injury') {
      world.players[ev.playerId]!.injuryDays = Math.max(world.players[ev.playerId]!.injuryDays, ev.days);
    }
  }
  // Les suspendus ont purgé une rencontre de cette compétition ; les remplaçants inutilisés perdent un peu de moral.
  for (const clubId of [fixture.homeId, fixture.awayId]) {
    const club = world.clubs[clubId]!;
    for (const id of club.playerIds) {
      const p = world.players[id]!;
      if (played.has(id)) continue;
      const involved = result.events.some((e) => 'playerId' in e && e.playerId === id);
      if (kind === 'cup' && p.cupSuspensionMatches > 0 && !involved) p.cupSuspensionMatches--;
      else if (kind === 'league' && p.suspensionMatches > 0 && !involved) p.suspensionMatches--;
      else if (p.injuryDays <= 0) p.morale = clamp(p.morale - 0.5, 0, 100);
    }
  }
}

/** Joueurs indisponibles d'un club avant un match : blessés, et suspendus dans cette compétition. */
function absencesOf(world: World, clubId: string, cup: boolean): Absence[] {
  const club = world.clubs[clubId];
  if (!club) return [];
  const out: Absence[] = [];
  for (const id of club.playerIds) {
    const p = world.players[id];
    if (!p) continue;
    if (p.injuryDays > 0) out.push({ playerId: id, reason: 'blessure', days: p.injuryDays });
    else if ((cup ? p.cupSuspensionMatches : p.suspensionMatches) > 0) out.push({ playerId: id, reason: 'suspension', matches: cup ? p.cupSuspensionMatches : p.suspensionMatches });
  }
  return out;
}

/** `detail` (phase 5) : enregistre les tirs et la pression, pour les matchs du club du joueur. */
export function playFixture(world: World, season: SeasonState, fixture: Fixture, detail = false): MatchResult {
  if (fixture.result) return fixture.result; // un match joué n'est jamais rejoué
  const comp = season.competitions.find((c) => c.id === fixture.competitionId)!;
  const isCup = comp.kind !== 'league';
  const isFinal = comp.kind === 'cup' && fixture.round === season.cup.rounds.length;
  const isFirstLeg = fixture.id.endsWith('-L1');
  // Égalité tranchée par le classement (Liguilla) : le match se joue sans prolongation ni tirs au but.
  const agg = aggregateBefore(fixture, season.fixtures);
  const knockout = isCup && !isFirstLeg && !fixture.seedFavorite
    ? { ...(agg ? { aggregateBefore: agg } : {}), ...(fixture.noExtraTime ? { noExtraTime: true } : {}), ...(fixture.awayGoalsRule ? { awayGoals: true } : {}) }
    : undefined;
  const result = simulateMatch({
    seed: deriveSeed(world.seed, 'match', fixture.id),
    home: world.clubs[fixture.homeId]!,
    away: world.clubs[fixture.awayId]!,
    players: world.players,
    neutralVenue: isFinal || !!fixture.neutral,
    competitionKind: isCup ? 'cup' : 'league',
    ...(knockout ? { knockout } : {}),
    ...(detail ? { detail: true } : {}),
  });
  if (detail) result.absent = { home: absencesOf(world, fixture.homeId, isCup), away: absencesOf(world, fixture.awayId, isCup) };
  fixture.result = result;
  if (world.finance[fixture.homeId]) fixture.attendance = matchdayRevenue(world, fixture, isCup, isFinal || !!fixture.neutral);
  applyMatchConsequences(world, fixture, result, comp.rules, isCup ? 'cup' : 'league');
  return result;
}

/** Avance d'un jour : récupération, tirage de coupe éventuel, puis matchs de la nouvelle date. */
export function advanceOneDay(world: World, season: SeasonState, humanClubId: string | null = null): Fixture[] {
  world.currentDate = addDays(world.currentDate, 1);
  dailyRecovery(world);
  const drawn = drawNextCupRound(world, season.cup, season.fixtures);
  if (drawn.length) {
    season.fixtures.push(...drawn);
    sortFixtures(season.fixtures);
  }
  const today = season.fixtures.filter((f) => f.date === world.currentDate && !f.result);
  for (const f of today) playFixture(world, season, f, humanClubId !== null && (f.homeId === humanClubId || f.awayId === humanClubId));
  updateCupWinner(season.cup, season.fixtures);
  if (season.playoff) {
    const comp = season.competitions.find((c) => c.id === season.playoff!.id)!;
    const league = season.competitions.find((c) => c.kind === 'league' && c.divisionId === comp.divisionId)!;
    const done = season.fixtures.every((f) => f.competitionId !== league.id || !!f.result);
    const created = drawPlayoff(world, season.playoff, season.fixtures, done, done ? standingsFor(season, league.id) : null, world.currentDate);
    if (created.length) {
      season.fixtures.push(...created);
      sortFixtures(season.fixtures);
    }
  }
  packFinals(world, season);
  // Un tour fini juste aujourd'hui peut déjà être tiré pour que ses dates soient connues.
  const next = drawNextCupRound(world, season.cup, season.fixtures);
  if (next.length) {
    season.fixtures.push(...next);
    sortFixtures(season.fixtures);
  }
  if ((world.country ?? 'BEL') !== 'BEL') moveLeagueClashes(season, world.currentDate);
  // Le lundi, les clubs gérés par l'IA font le point sur leur staff.
  if (weekday(world.currentDate) === 1) {
    for (const text of aiStaffWeekly(world, humanClubId, leagueSituation(world, season))) season.news.push({ date: world.currentDate, text });
  }
  if (season.europe) {
    europeDaily(world, season.europe);
    rescheduleForEurope(season, world.currentDate);
  }
  for (const ct of [season.continental, season.continental2]) {
    if (!ct) continue;
    const drawnBefore = ct.matches.length, icBefore = world.intercontinental;
    continentalDaily(world, ct);
    if (ct.matches.length !== drawnBefore || world.intercontinental !== icBefore) moveContinentalClashes(season, [season.continental, season.continental2], world.currentDate, icBusyDays(world.intercontinental));
  }
  if (world.intercontinental && !isIntercontinentalFinished(world.intercontinental)) {
    const ic = world.intercontinental;
    const before = ic.matches.length;
    intercontinentalDaily(world, ic);
    if (ic.matches.length !== before) moveContinentalClashes(season, [season.continental, season.continental2], world.currentDate, icBusyDays(ic));
  }
  payStaffWages(world);
  cupPrizes(world, season.cup, season.fixtures, today);
  dailyEconomy(world, season, humanClubId);
  return today;
}

/**
 * Hors Belgique : un match de championnat à moins de deux jours d'un match de coupe ou de phase finale
 * du même club est reporté au premier jour libre pour les deux clubs (comme les ligues le font).
 */
function moveLeagueClashes(season: SeasonState, today: IsoDate): void {
  const leagueIds = new Set(season.competitions.filter((c) => c.kind === 'league').map((c) => c.id));
  const busy = (clubId: string, date: IsoDate, except: Fixture) => season.fixtures.some((g) => g !== except && (g.homeId === clubId || g.awayId === clubId) && Math.abs(daysBetween(g.date, date)) < 2);
  let moved = false;
  for (const k of season.fixtures) {
    if (k.result || leagueIds.has(k.competitionId) || k.date <= today) continue;
    for (const f of season.fixtures) {
      if (f.result || !leagueIds.has(f.competitionId) || f.date <= today) continue;
      if (![f.homeId, f.awayId].some((id) => id === k.homeId || id === k.awayId) || Math.abs(daysBetween(f.date, k.date)) >= 2) continue;
      for (let d = 2; d <= 21; d++) {
        const target = addDays(k.date, d);
        if (!busy(f.homeId, target, f) && !busy(f.awayId, target, f)) { f.date = target; moved = true; break; }
      }
    }
  }
  if (moved) sortFixtures(season.fixtures);
}

/**
 * Un club du pack engagé sur le continent ne joue pas en championnat moins de deux jours avant ou après son
 * match continental : le match de championnat est reporté au premier jour libre pour les deux clubs.
 */
function moveContinentalClashes(season: SeasonState, conts: (ContinentalState | undefined)[], today: IsoDate, extra: { clubId: string; date: IsoDate }[] = []): void {
  const leagueIds = new Set(season.competitions.filter((c) => c.kind === 'league').map((c) => c.id));
  const contDays = new Map<string, IsoDate[]>();
  for (const cont of conts) for (const m of cont?.matches ?? []) {
    if (m.result) continue;
    for (const id of [m.homeId, m.awayId]) if (cont!.teams[id]?.pack) contDays.set(id, [...(contDays.get(id) ?? []), m.date]);
  }
  for (const e of extra) contDays.set(e.clubId, [...(contDays.get(e.clubId) ?? []), e.date]);
  if (!contDays.size) return;
  const near = (clubId: string, date: IsoDate) => (contDays.get(clubId) ?? []).some((d) => Math.abs(daysBetween(d, date)) < 2);
  const busy = (clubId: string, date: IsoDate, except: Fixture) => near(clubId, date) || season.fixtures.some((g) => g !== except && !g.result && (g.homeId === clubId || g.awayId === clubId) && Math.abs(daysBetween(g.date, date)) < 2);
  let moved = false;
  for (const f of season.fixtures) {
    if (f.result || !leagueIds.has(f.competitionId) || f.date <= today) continue;
    if (!near(f.homeId, f.date) && !near(f.awayId, f.date)) continue;
    for (let d = 1; d <= 21; d++) {
      const target = addDays(f.date, d);
      if (!busy(f.homeId, target, f) && !busy(f.awayId, target, f)) { f.date = target; moved = true; break; }
    }
  }
  if (moved) sortFixtures(season.fixtures);
}

/** Phases finales (Apertura, Clausura) et barrages des ligues des packs. */
function packFinals(world: World, season: SeasonState): void {
  const fmt = packFormat(world);
  const league = season.competitions.find((c) => c.kind === 'league' && world.divisions.find((d) => d.id === c.divisionId)?.level === 1);
  if (!fmt || !league) return;
  const created: Fixture[] = [];
  if (season.knockouts && season.halves && fmt.split) {
    for (const ko of season.knockouts) {
      const h = season.halves[ko.half]!;
      const done = season.fixtures.every((f) => f.competitionId !== league.id || f.round < h.fromRound || f.round > h.toRound || !!f.result);
      created.push(...drawSplitKnockout(ko, fmt.split, season.fixtures, done ? halfStandings(season, league.id, ko.half) : null, world.currentDate));
    }
  }
  if (season.barrages && fmt.barrages) {
    const done = season.fixtures.every((f) => f.competitionId !== league.id || !!f.result);
    const lower = world.divisions.find((d) => d.level === 2);
    created.push(...drawBarrages(world, season.barrages, fmt.barrages, fmt.directUp, season.fixtures, done ? standingsFor(season, league.id) : null, lower?.clubIds ?? [], season.year, world.currentDate));
  }
  if (created.length) {
    season.fixtures.push(...created);
    sortFixtures(season.fixtures);
  }
}

/** Classement d'une phase (Apertura ou Clausura) : les seules journées de la phase. */
export function halfStandings(season: SeasonState, competitionId: string, half: number): StandingRow[] {
  const comp = season.competitions.find((c) => c.id === competitionId);
  const h = season.halves?.[half];
  if (!comp || !h) throw new RangeError(`Phase inconnue : ${competitionId} ${half}`);
  const fx = season.fixtures.filter((f) => f.competitionId === competitionId && f.round >= h.fromRound && f.round <= h.toRound);
  const ids = new Set(fx.flatMap((f) => [f.homeId, f.awayId]));
  return computeStandings(comp.clubIds.filter((id) => ids.has(id)), fx, comp.rules, new Map());
}

/**
 * Comme le fait la Pro League, un club engagé en coupe d'Europe le jeudi (ou le mercredi) ne rejoue pas
 * en championnat dans les deux jours : son match est déplacé au troisième jour (le dimanche après un jeudi).
 */
function rescheduleForEurope(season: SeasonState, today: IsoDate): void {
  const eu = season.europe!;
  let moved = false;
  const horizon = addDays(today, 14);
  for (const m of eu.matches) {
    if (m.result || m.date > horizon) continue;
    for (const clubId of [m.homeId, m.awayId]) {
      if (!eu.teams[clubId]?.belgian) continue;
      for (const f of season.fixtures) {
        if (f.result || (f.homeId !== clubId && f.awayId !== clubId)) continue;
        const gap = daysBetween(m.date, f.date);
        if (gap < 1 || gap > 2) continue;
        const target = addDays(m.date, 3);
        const other = f.homeId === clubId ? f.awayId : f.homeId;
        const clash = season.fixtures.some((g) => g !== f && g.date === target && [g.homeId, g.awayId].some((x) => x === other || x === clubId));
        if (!clash) { f.date = target; moved = true; }
      }
    }
  }
  if (moved) sortFixtures(season.fixtures);
}

/** Finances et marché d'une journée (y compris pendant l'intersaison). */
function dailyEconomy(world: World, season: SeasonState, humanClubId: string | null): void {
  financeDaily(world, humanClubId);
  const d = world.currentDate;
  const yesterday = addDays(d, -1);
  if (isWindowOpen(d) && !isWindowOpen(yesterday)) refreshAbroadPool(world);
  if (!isWindowOpen(d) && isWindowOpen(yesterday)) closeWindowCleanup(world);
  for (const o of aiMarketDaily(world, humanClubId)) season.offers.push(o);
  for (const e of licenceDaily(world, season, humanClubId)) (season.licenceEvents ??= []).push(e);
}

export function isSeasonFinished(season: SeasonState): boolean {
  return season.fixtures.every((f) => !!f.result) && (!season.cup.rounds.length || !!season.cup.winnerId) && (!season.playoff || !!season.playoff.winnerId) && isEuropeFinished(season.europe) && isContinentalFinished(season.continental) && isContinentalFinished(season.continental2)
    && (season.knockouts ?? []).every((k) => !!k.winnerId) && (!season.barrages || season.barrages.done);
}

export function lastFixtureDate(season: SeasonState): IsoDate {
  const lastCup = season.cup.rounds.at(-1)?.dates.at(-1) ?? '0000-01-01';
  return season.fixtures.reduce((max, f) => (f.date > max ? f.date : max), lastCup);
}

/** Joue toute la saison (simulation de contrôle, tests). */
export function simulateWholeSeason(world: World, season: SeasonState, humanClubId: string | null = null): void {
  let guard = 0;
  while (!isSeasonFinished(season)) {
    advanceOneDay(world, season, humanClubId);
    if (++guard > 400) throw new Error('Saison bloquée : des matchs restent impossibles à jouer');
  }
}

/** Situation de chaque club en championnat, pour les décisions de l'IA. */
export function leagueSituation(world: World, season: SeasonState): Map<string, { position: number; expected: number; played: number; lastFivePoints: number }> {
  const out = new Map<string, { position: number; expected: number; played: number; lastFivePoints: number }>();
  for (const comp of season.competitions.filter((c) => c.kind === 'league')) {
    const rows = standingsFor(season, comp.id);
    const byRep = [...comp.clubIds].sort((a, b) => world.clubs[b]!.reputation - world.clubs[a]!.reputation || a.localeCompare(b));
    const played = season.fixtures.filter((f) => f.competitionId === comp.id && f.result);
    rows.forEach((r, i) => {
      const mine = played.filter((f) => f.homeId === r.clubId || f.awayId === r.clubId).slice(-5);
      const pts = mine.reduce((s, f) => {
        const gf = f.homeId === r.clubId ? f.result!.homeGoals : f.result!.awayGoals;
        const ga = f.homeId === r.clubId ? f.result!.awayGoals : f.result!.homeGoals;
        return s + (gf > ga ? 3 : gf === ga ? 1 : 0);
      }, 0);
      out.set(r.clubId, { position: i + 1, expected: byRep.indexOf(r.clubId) + 1, played: r.played, lastFivePoints: pts });
    });
  }
  return out;
}

export function standingsFor(season: SeasonState, competitionId: string): StandingRow[] {
  const comp = season.competitions.find((c) => c.id === competitionId);
  if (!comp || comp.kind !== 'league') throw new RangeError(`Championnat inconnu : ${competitionId}`);
  const pen = new Map<string, number>();
  for (const p of season.penalties ?? []) if (p.competitionId === competitionId) pen.set(p.clubId, (pen.get(p.clubId) ?? 0) + p.points);
  return computeStandings(comp.clubIds, season.fixtures.filter((f) => f.competitionId === competitionId), comp.rules, pen);
}

/**
 * Clôture la saison et prépare la suivante : classements finaux, montées et descentes,
 * évolution des joueurs, retraites, jeunes, réputations. Renvoie le bilan et la nouvelle saison.
 */
export function endSeasonAndStartNext(world: World, season: SeasonState, humanClubId: string | null = null): { summary: SeasonSummary; next: SeasonState } {
  if (!isSeasonFinished(season)) throw new Error('La saison n’est pas terminée');
  // Les salaires de mai et juin sont dus même sans match.
  // L'intersaison se joue jour par jour : salaires, échéances, ouverture du mercato.
  while (world.currentDate < seasonEndDate(season.year)) {
    world.currentDate = addDays(world.currentDate, 1);
    payStaffWages(world);
    dailyEconomy(world, season, humanClubId);
  }
  // Bilan sportif par club pour la réputation du staff : rang attendu moins rang obtenu.
  const situation = leagueSituation(world, season);
  const staffResults = new Map<string, number>();
  for (const [clubId, s] of situation) staffResults.set(clubId, Math.max(-6, Math.min(6, s.expected - s.position)));
  if (season.cup.winnerId) staffResults.set(season.cup.winnerId, (staffResults.get(season.cup.winnerId) ?? 0) + 2);
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'intersaison', season.year));
  const tables: SeasonSummary['tables'] = {};
  const champions: Record<string, string> = {};
  const leagues = season.competitions.filter((c) => c.kind === 'league');
  const finalTables = new Map<string, StandingRow[]>();
  for (const comp of leagues) {
    const rows = standingsFor(season, comp.id);
    finalTables.set(comp.divisionId!, rows);
    tables[comp.divisionId!] = rows.map((r, i) => ({ clubId: r.clubId, points: r.points, position: i + 1 }));
    champions[comp.divisionId!] = rows[0]!.clubId;
  }
  // Phases finales (Apertura, Clausura) : titres de la saison ; au Mexique, le dernier vainqueur est le champion.
  const fmt = packFormat(world);
  const titles = (season.knockouts ?? []).filter((k) => k.winnerId).map((k) => ({ name: season.halves?.[k.half]?.name ?? k.name, clubId: k.winnerId! }));
  if (fmt?.split?.championBy === 'last-half' && titles.length) champions.D1 = titles.at(-1)!.clubId;
  if (fmt?.promedios && finalTables.get('D1')) recordTopFlight(world, season.year, finalTables.get('D1')!);
  // Primes de résultat des partenaires : titre de champion, phase de ligue européenne.
  const euroLeague = new Set((season.europe?.runs ?? []).filter((r) => !['Q2', 'Q3', 'PO'].includes(r.stage)).map((r) => r.clubId));
  // Compétition continentale des packs : la phase principale (hors préliminaires) compte comme une campagne européenne.
  if (season.continental) {
    const prelim = new Set(CONT_FORMATS[season.continental.comp].stages.filter((x) => x.packOnly).map((x) => x.id));
    for (const r of season.continental.runs) if (!prelim.has(r.stage)) euroLeague.add(r.clubId);
  }
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    const f = world.finance[club.id];
    const champion = Object.values(champions).includes(club.id) || titles.some((t) => t.clubId === club.id);
    if (f?.partners && (champion || euroLeague.has(club.id))) payPartnerBonuses(world, club, f, champion, euroLeague.has(club.id), world.currentDate);
  }

  // Clôture des comptes de l'exercice (1er juillet – 30 juin) et part de classement pour les droits TV.
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    if (world.finance[club.id]) closeAccounts(world, club.id, season.year);
  }
  for (const rows of finalTables.values()) {
    rows.forEach((r, i) => { world.finance[r.clubId]!.lastRankShare = rows.length > 1 ? 1 - i / (rows.length - 1) : 1; });
  }
  purgeDeparted(world);

  // Réputation : la performance par rapport au rang attendu fait évoluer l'image du club, avec inertie.
  for (const [divId, rows] of finalTables) {
    const expected = [...rows].sort((a, b) => world.clubs[b.clubId]!.reputation - world.clubs[a.clubId]!.reputation).map((r) => r.clubId);
    rows.forEach((row, i) => {
      const club = world.clubs[row.clubId]!;
      // Au-delà de 75, l'image se maintient plus difficilement (départs, attentes du public).
      const delta = (expected.indexOf(row.clubId) - i) * 0.35 + (i === 0 || titles.some((t) => t.clubId === row.clubId) ? 1.5 : 0) - Math.max(0, club.reputation - 75) * 0.08;
      club.reputation = Math.round(clamp(club.reputation + delta, 1, 100));
    });
    void divId;
  }

  // Montées et descentes entre divisions voisines.
  const promoted: SeasonSummary['promoted'] = [];
  const relegated: SeasonSummary['relegated'] = [];
  const ordered = [...world.divisions].sort((a, b) => a.level - b.level);
  const levelOf = (clubId: string) => world.divisions.find((d) => d.clubIds.includes(clubId))!.level;
  // Une équipe U23 doit jouer au moins une division sous son club parent.
  const reserveAllowed = (clubId: string, level: number) => {
    const parent = world.clubs[clubId]!.reserveOf;
    return !parent || !world.clubs[parent] || levelOf(parent) < level;
  };
  // Licence refusée : le club quitte le football professionnel (Division 1 amateur), et le dernier
  // relégable sportif est repêché pour garder la taille de la division (RWDM et Club NXT, mai 2026).
  const amateur = ordered.find((d) => !d.simulated);
  const refused = new Set(ordered.filter((d) => d.simulated).flatMap((d) => d.clubIds).filter((id) => isRefused(season, id)));
  if (amateur) for (const d of ordered) for (const id of d.clubIds) if (refused.has(id) && d.id !== amateur.id) relegated.push({ clubId: id, from: d.id, to: amateur.id });
  const target = new Map(ordered.map((d) => [d.id, d.clubIds.length]));
  const fromAbove = new Map<string, number>();
  const toAbove = new Map<string, number>();
  for (let i = 0; i + 1 < ordered.length; i++) {
    const upper = ordered[i]!;
    const lower = ordered[i + 1]!;
    const rules = leagueRulesFor(world);
    const upperRows = finalTables.get(upper.id);
    if (!upperRows) continue;
    const sizeAfter = target.get(upper.id)! - upper.clubIds.filter((id) => refused.has(id)).length + (fromAbove.get(upper.id) ?? 0) - (toAbove.get(upper.id) ?? 0);
    const eligible = (id: string) => !refused.has(id) && (upper.level > 1 || !cannotPlayD1(season, id));
    let up: string[];
    let candidates: string[];
    const lowerRows = finalTables.get(lower.id);
    if (!lowerRows && fmt && upper.level === 1) {
      // Pack : relégations du format réel (barrages, moyennes), division inférieure non simulée.
      const m = packMoves(world, fmt, upperRows, season.barrages ?? null, lower.clubIds.filter((id) => !refused.has(id)), season.year);
      fromAbove.set(lower.id, m.down.length);
      toAbove.set(lower.id, m.up.length);
      for (const id of m.down) relegated.push({ clubId: id, from: upper.id, to: lower.id });
      for (const id of m.up) promoted.push({ clubId: id, from: lower.id, to: upper.id });
      continue;
    }
    if (lowerRows) {
      // Le champion éligible monte directement ; le vainqueur des barrages l'accompagne.
      candidates = promotableOrder(world, lowerRows).filter((id) => (upper.level > 1 || !world.clubs[id]!.reserveOf) && eligible(id));
      up = candidates.slice(0, 1);
      const po = season.playoff && season.competitions.find((c) => c.id === season.playoff!.id)?.divisionId === lower.id ? season.playoff : null;
      const poWinner = po?.winnerId && world.clubs[po.winnerId] && eligible(po.winnerId) ? po.winnerId : null;
      if (poWinner && !up.includes(poWinner)) up.push(poWinner);
      else if (candidates[1]) up.push(candidates[1]);
    } else {
      // Division non simulée : les clubs les plus réputés montent, avec une part de hasard.
      candidates = rng.shuffle(lower.clubIds)
        .filter((id) => reserveAllowed(id, upper.level) && !refused.has(id))
        .sort((a, b) => world.clubs[b]!.reputation + rng.normal(0, 4) - world.clubs[a]!.reputation);
      up = candidates.slice(0, rules.relegatedCount);
    }
    // Autant de descentes que nécessaire pour garder la taille de la division ; s'il manque des clubs,
    // les suivants du classement de la division inférieure montent en plus.
    let downCount = sizeAfter + up.length - target.get(upper.id)!;
    if (downCount < 0) {
      for (const id of candidates) if (downCount < 0 && !up.includes(id)) { up.push(id); downCount++; }
      downCount = Math.max(0, downCount);
    }
    const downList = downCount === 0 ? [] : upperRows.map((r) => r.clubId).filter((id) => !refused.has(id)).slice(-downCount);
    fromAbove.set(lower.id, downList.length);
    toAbove.set(lower.id, up.length);
    for (const id of downList) relegated.push({ clubId: id, from: upper.id, to: lower.id });
    for (const id of up) promoted.push({ clubId: id, from: lower.id, to: upper.id });
  }
  for (const move of [...relegated, ...promoted]) {
    const from = world.divisions.find((d) => d.id === move.from)!;
    const to = world.divisions.find((d) => d.id === move.to)!;
    from.clubIds = from.clubIds.filter((id) => id !== move.clubId);
    to.clubIds.push(move.clubId);
    const club = world.clubs[move.clubId]!;
    club.divisionId = to.id;
    club.reputation = Math.round(clamp(club.reputation + (to.level < from.level ? 4 : -4), 1, 100));
  }
  // Équipe U23 dans la même division que son club parent (parent relégué) : elle descend d'un cran
  // et un club amateur prend sa place.
  for (const div of ordered.filter((d) => d.simulated)) {
    for (const id of [...div.clubIds]) {
      if (reserveAllowed(id, div.level)) continue;
      const below = ordered.find((d) => d.level === div.level + 1);
      if (!below) continue;
      const replacement = below.simulated ? null : [...below.clubIds].filter((x) => reserveAllowed(x, div.level) && !relegated.some((m) => m.clubId === x)).sort((a, b) => world.clubs[b]!.reputation - world.clubs[a]!.reputation || a.localeCompare(b))[0];
      if (!replacement) continue;
      div.clubIds = div.clubIds.filter((x) => x !== id);
      below.clubIds = below.clubIds.filter((x) => x !== replacement);
      div.clubIds.push(replacement);
      below.clubIds.push(id);
      world.clubs[id]!.divisionId = below.id;
      world.clubs[replacement]!.divisionId = div.id;
      // Une équipe U23 qui venait de monter reste en fait dans sa division : on annule sa montée.
      const justUp = promoted.findIndex((m) => m.clubId === id && m.to === div.id);
      if (justUp >= 0) {
        promoted.splice(justUp, 1);
        world.clubs[id]!.reputation = Math.round(clamp(world.clubs[id]!.reputation - 4, 1, 100));
      } else relegated.push({ clubId: id, from: div.id, to: below.id });
      promoted.push({ clubId: replacement, from: below.id, to: div.id });
    }
  }
  for (const d of world.divisions) d.clubIds.sort();

  // Minutes jouées par joueur sur la saison, pour leur progression.
  const minutes = new Map<string, number>();
  for (const f of season.fixtures) {
    for (const line of f.result?.players ?? []) minutes.set(line.playerId, (minutes.get(line.playerId) ?? 0) + line.minutes);
  }
  const nextYear = season.year + 1;
  const { retired } = rollPlayersOver(world, minutes, `${nextYear}-07-01`, 34 * 90);

  world.seasonYear = nextYear;
  world.currentDate = `${nextYear}-07-01`;
  // Inflation : barèmes de la nouvelle saison indexés dans les devises à forte dérive (3D).
  indexMoneyUnit(world);
  staffSeasonRollover(world, humanClubId, staffResults);
  graduateReserves(world);
  const { leftHuman } = contractsRollover(world, humanClubId);
  const youth = promoteYouth(world, world.currentDate);
  signUnsignedPlayers(world);
  openFinancialSeason(world, humanClubId);
  const summary: SeasonSummary = {
    year: season.year,
    tables,
    champions,
    cupWinnerId: season.cup.winnerId,
    promoted,
    relegated,
    retiredCount: retired.length,
    youthCount: youth.length,
    contractsExpired: leftHuman,
    ...(refused.size ? { licenceRefused: [...refused] } : {}),
    ...(titles.length ? { titles } : {}),
    ...(season.barrages?.outcomes.length ? { barrages: season.barrages.outcomes.map((o) => ({ ...o })) } : {}),
    ...(season.europe ? {
      europe: season.europe.runs.map((r) => ({ clubId: r.clubId, comp: r.comp, stage: r.stage, prizeEuros: r.prizeEuros, history: [...r.history] })),
      europeWinners: Object.fromEntries((['UCL', 'UEL', 'UECL'] as const).map((c) => [c, season.europe!.teams[season.europe!.comps[c].winnerId ?? '']?.name ?? ''])),
    } : {}),
    ...(season.continental2 ? {
      continental2: {
        comp: season.continental2.comp, name: CONT_NAME[season.continental2.comp],
        winner: season.continental2.teams[season.continental2.winnerId ?? '']?.name ?? '',
        runs: season.continental2.runs.map((r) => ({ clubId: r.clubId, stage: r.stage, out: !!r.out, prizeEuros: r.prizeEuros, history: [...r.history] })),
      },
    } : {}),
    ...(season.continental ? {
      continental: {
        comp: season.continental.comp, name: CONT_NAME[season.continental.comp],
        winner: season.continental.teams[season.continental.winnerId ?? '']?.name ?? '',
        runs: season.continental.runs.map((r) => ({ clubId: r.clubId, stage: r.stage, out: !!r.out, prizeEuros: r.prizeEuros, history: [...r.history] })),
      },
    } : {}),
  };
  // Places européennes : classement final de la D1 et vainqueur de la coupe (clubs encore en D1 et licenciés).
  const d1 = world.divisions.find((d) => d.simulated && d.level === 1);
  const d1Table = d1 ? (tables[ordered.find((d) => d.level === 1)!.id] ?? []).map((r) => r.clubId).filter((id) => d1.clubIds.includes(id) && !world.clubs[id]!.reserveOf) : [];
  const cupWinner = season.cup.winnerId && d1?.clubIds.includes(season.cup.winnerId) ? season.cup.winnerId : null;
  // Coupes d'Europe : clubs belges en Belgique, clubs français en France ; ailleurs, compétitions continentales des packs.
  const belgian = (world.country ?? 'BEL') === 'BEL';
  const contNext = belgian ? undefined : continentalEntries(world, d1Table, cupWinner, titles.map((t) => t.clubId));
  // Le vainqueur de la Sudamericana entre en phase de groupes de la Libertadores suivante (place en plus).
  const sudWinner = season.continental2?.comp === 'SUD' ? season.continental2.winnerId : undefined;
  if (contNext && sudWinner && d1Table.includes(sudWinner) && !contNext.some((e) => e.clubId === sudWinner)) contNext.push({ clubId: sudWinner, stage: 'groups' });
  const cont2Next = belgian ? undefined : continental2Entries(world, d1Table, cupWinner, contNext ?? []);
  // Coefficients UEFA : points de la saison, puis places selon le rang de l'association à la fin de la saison
  // précédente (le classement de la saison N fixe les places de N+2) et place de plus en C1 pour les deux
  // meilleures associations de la saison.
  const european = belgian || world.country === 'FRA';
  if (european && d1Table.length) closeUefaSeason(world, season.europe, season.year);
  const euroNext = european ? (d1Table.length ? entriesForRank(homeRank(world, season.year - 1), d1Table, cupWinner, homeTopSeason(world, season.year)) : []) : undefined;
  const next = createSeason(world, euroNext, contNext, cont2Next);
  startPenalties(season, next);
  next.offers = season.offers.filter((o) => world.players[o.playerId]?.clubId === humanClubId);
  return { summary, next };
}
