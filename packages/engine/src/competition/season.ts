/**
 * Déroulement d'une saison, jour par jour.
 * L'ordre de traitement d'une journée est fixe pour rester reproductible.
 */
import { Rng, deriveSeed } from '../rng.ts';
import { simulateMatch } from '../match/engine.ts';
import type { MatchResult } from '../match/types.ts';
import { addDays, parseDate } from '../world/dates.ts';
import type { IsoDate, World } from '../world/types.ts';
import { buildLeagueFixtures } from './schedule.ts';
import { computeStandings } from './standings.ts';
import { DEFAULT_LEAGUE_RULES, type Fixture, type LeagueRules, type StandingRow } from './types.ts';

export interface Competition {
  id: string;
  name: string;
  kind: 'league';
  divisionId: string;
  clubIds: string[];
  rules: LeagueRules;
}

export interface SeasonState {
  year: number;
  competitions: Competition[];
  fixtures: Fixture[];
}

/** Dates de reprise : la D1 commence fin juillet, la D2 une semaine plus tard. */
export function seasonStartDates(year: number): Record<string, IsoDate> {
  return { D1: `${year}-07-24`, D2: `${year}-07-31` };
}

export function createSeason(world: World): SeasonState {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'season', world.seasonYear));
  const starts = seasonStartDates(world.seasonYear);
  const competitions: Competition[] = [];
  const fixtures: Fixture[] = [];
  for (const div of world.divisions) {
    const id = `${div.id}-${world.seasonYear}`;
    competitions.push({ id, name: div.name, kind: 'league', divisionId: div.id, clubIds: [...div.clubIds], rules: DEFAULT_LEAGUE_RULES });
    fixtures.push(...buildLeagueFixtures(id, div.clubIds, starts[div.id] ?? `${world.seasonYear}-08-01`, rng));
  }
  fixtures.sort((a, b) => parseDate(a.date) - parseDate(b.date) || a.id.localeCompare(b.id));
  return { year: world.seasonYear, competitions, fixtures };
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
export function applyMatchConsequences(world: World, fixture: Fixture, result: MatchResult, rules: LeagueRules): void {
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
    p.morale = clamp(p.morale + (won ? 3 : lost ? -3 : 0), 0, 100);
  }
  for (const ev of result.events) {
    if (ev.type === 'yellow') {
      const p = world.players[ev.playerId]!;
      // Le second jaune d'un même match est sanctionné par l'exclusion, pas par le cumul.
      const sentOff = result.events.some((e) => e.type === 'red' && e.secondYellow && e.playerId === ev.playerId && e.minute === ev.minute);
      if (sentOff) continue;
      p.yellowCards++;
      const threshold = rules.yellowThresholds.find((t) => t.count === p.yellowCards);
      if (threshold) p.suspensionMatches += threshold.matches;
    } else if (ev.type === 'red') {
      const p = world.players[ev.playerId]!;
      p.suspensionMatches += ev.secondYellow
        ? rules.secondYellowSuspension
        : discipline.weighted([1, 2, 3], rules.directRedWeights);
    } else if (ev.type === 'injury') {
      world.players[ev.playerId]!.injuryDays = Math.max(world.players[ev.playerId]!.injuryDays, ev.days);
    }
  }
  // Les suspendus de ce match ont purgé une rencontre ; les remplaçants inutilisés perdent un peu de moral.
  for (const clubId of [fixture.homeId, fixture.awayId]) {
    const club = world.clubs[clubId]!;
    for (const id of club.playerIds) {
      const p = world.players[id]!;
      if (played.has(id)) continue;
      const involved = result.events.some((e) => 'playerId' in e && e.playerId === id);
      if (p.suspensionMatches > 0 && !involved) p.suspensionMatches--;
      else if (p.injuryDays <= 0) p.morale = clamp(p.morale - 0.5, 0, 100);
    }
  }
}

export function playFixture(world: World, season: SeasonState, fixture: Fixture): MatchResult {
  if (fixture.result) return fixture.result; // un match joué n'est jamais rejoué
  const comp = season.competitions.find((c) => c.id === fixture.competitionId)!;
  const result = simulateMatch({
    seed: deriveSeed(world.seed, 'match', fixture.id),
    home: world.clubs[fixture.homeId]!,
    away: world.clubs[fixture.awayId]!,
    players: world.players,
  });
  fixture.result = result;
  applyMatchConsequences(world, fixture, result, comp.rules);
  return result;
}

/** Avance d'un jour : récupération, puis matchs de la nouvelle date. */
export function advanceOneDay(world: World, season: SeasonState): Fixture[] {
  world.currentDate = addDays(world.currentDate, 1);
  dailyRecovery(world);
  const today = season.fixtures.filter((f) => f.date === world.currentDate && !f.result);
  for (const f of today) playFixture(world, season, f);
  return today;
}

export function isSeasonFinished(season: SeasonState): boolean {
  return season.fixtures.every((f) => !!f.result);
}

export function lastFixtureDate(season: SeasonState): IsoDate {
  return season.fixtures.reduce((max, f) => (f.date > max ? f.date : max), season.fixtures[0]!.date);
}

/** Joue toute la saison (simulation de contrôle, tests). */
export function simulateWholeSeason(world: World, season: SeasonState): void {
  const end = lastFixtureDate(season);
  while (world.currentDate < end) advanceOneDay(world, season);
}

export function standingsFor(season: SeasonState, competitionId: string): StandingRow[] {
  const comp = season.competitions.find((c) => c.id === competitionId);
  if (!comp) throw new RangeError(`Compétition inconnue : ${competitionId}`);
  return computeStandings(comp.clubIds, season.fixtures.filter((f) => f.competitionId === competitionId), comp.rules);
}
