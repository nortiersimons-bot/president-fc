/**
 * Déroulement d'une saison, jour par jour, puis passage à la saison suivante.
 * L'ordre de traitement d'une journée est fixe pour rester reproductible.
 */
import { Rng, deriveSeed } from '../rng.ts';
import { simulateMatch } from '../match/engine.ts';
import type { MatchResult } from '../match/types.ts';
import { addDays, parseDate, weekday } from '../world/dates.ts';
import { aiStaffWeekly, payStaffWages, staffSeasonRollover } from '../staff/life.ts';
import { rollPlayersOver } from '../world/progression.ts';
import type { IsoDate, World } from '../world/types.ts';
import { aggregateBefore, createCup, drawNextCupRound, updateCupWinner, type CupState } from './cup.ts';
import { buildLeagueFixtures } from './schedule.ts';
import { computeStandings } from './standings.ts';
import { DEFAULT_LEAGUE_RULES, type Fixture, type LeagueRules, type StandingRow } from './types.ts';

export interface Competition {
  id: string;
  name: string;
  kind: 'league' | 'cup';
  divisionId: string | null;
  clubIds: string[];
  rules: LeagueRules;
}

export interface SeasonState {
  year: number;
  competitions: Competition[];
  fixtures: Fixture[];
  cup: CupState;
  /** Brèves du monde (changements d'entraîneur…), les plus récentes à la fin. */
  news: { date: IsoDate; text: string }[];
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
}

/** Dates de reprise : la D1 commence fin juillet, la D2 une semaine plus tard. */
export function seasonStartDates(year: number): Record<string, IsoDate> {
  return { D1: `${year}-07-24`, D2: `${year}-07-31` };
}

/** La saison sportive s'achève le 30 juin ; la suivante commence le 1er juillet. */
export function seasonEndDate(year: number): IsoDate {
  return `${year + 1}-06-30`;
}

export function createSeason(world: World): SeasonState {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'season', world.seasonYear));
  const starts = seasonStartDates(world.seasonYear);
  const competitions: Competition[] = [];
  const fixtures: Fixture[] = [];
  for (const div of world.divisions.filter((d) => d.simulated)) {
    const id = `${div.id}-${world.seasonYear}`;
    competitions.push({ id, name: div.name, kind: 'league', divisionId: div.id, clubIds: [...div.clubIds], rules: DEFAULT_LEAGUE_RULES });
    fixtures.push(...buildLeagueFixtures(id, div.clubIds, starts[div.id] ?? `${world.seasonYear}-08-01`, rng));
  }
  const cup = createCup(world, world.seasonYear);
  competitions.push({
    id: cup.id, name: cup.name, kind: 'cup', divisionId: null,
    clubIds: world.divisions.filter((d) => d.simulated).flatMap((d) => d.clubIds), rules: DEFAULT_LEAGUE_RULES,
  });
  fixtures.push(...drawNextCupRound(world, cup, fixtures));
  sortFixtures(fixtures);
  return { year: world.seasonYear, competitions, fixtures, cup, news: [] };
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
    p.morale = clamp(p.morale + (won ? 3 : lost ? -3 : 0), 0, 100);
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

export function playFixture(world: World, season: SeasonState, fixture: Fixture): MatchResult {
  if (fixture.result) return fixture.result; // un match joué n'est jamais rejoué
  const comp = season.competitions.find((c) => c.id === fixture.competitionId)!;
  const isCup = comp.kind === 'cup';
  const isFinal = isCup && fixture.round === season.cup.rounds.length;
  const isFirstLeg = fixture.id.endsWith('-L1');
  const knockout = isCup && !isFirstLeg ? { ...(aggregateBefore(fixture, season.fixtures) ? { aggregateBefore: aggregateBefore(fixture, season.fixtures)! } : {}) } : undefined;
  const result = simulateMatch({
    seed: deriveSeed(world.seed, 'match', fixture.id),
    home: world.clubs[fixture.homeId]!,
    away: world.clubs[fixture.awayId]!,
    players: world.players,
    neutralVenue: isFinal,
    competitionKind: comp.kind,
    ...(knockout ? { knockout } : {}),
  });
  fixture.result = result;
  applyMatchConsequences(world, fixture, result, comp.rules, comp.kind);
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
  for (const f of today) playFixture(world, season, f);
  updateCupWinner(season.cup, season.fixtures);
  // Un tour fini juste aujourd'hui peut déjà être tiré pour que ses dates soient connues.
  const next = drawNextCupRound(world, season.cup, season.fixtures);
  if (next.length) {
    season.fixtures.push(...next);
    sortFixtures(season.fixtures);
  }
  // Le lundi, les clubs gérés par l'IA font le point sur leur staff.
  if (weekday(world.currentDate) === 1) {
    for (const text of aiStaffWeekly(world, humanClubId, leagueSituation(world, season))) season.news.push({ date: world.currentDate, text });
  }
  payStaffWages(world);
  return today;
}

export function isSeasonFinished(season: SeasonState): boolean {
  return season.fixtures.every((f) => !!f.result) && !!season.cup.winnerId;
}

export function lastFixtureDate(season: SeasonState): IsoDate {
  const lastCup = season.cup.rounds.at(-1)!.dates.at(-1)!;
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
  return computeStandings(comp.clubIds, season.fixtures.filter((f) => f.competitionId === competitionId), comp.rules);
}

/**
 * Clôture la saison et prépare la suivante : classements finaux, montées et descentes,
 * évolution des joueurs, retraites, jeunes, réputations. Renvoie le bilan et la nouvelle saison.
 */
export function endSeasonAndStartNext(world: World, season: SeasonState, humanClubId: string | null = null): { summary: SeasonSummary; next: SeasonState } {
  if (!isSeasonFinished(season)) throw new Error('La saison n’est pas terminée');
  // Les salaires de mai et juin sont dus même sans match.
  for (let d = addDays(world.currentDate, 1); d <= seasonEndDate(season.year); d = addDays(d, 1)) payStaffWages(world, d);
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

  // Réputation : la performance par rapport au rang attendu fait évoluer l'image du club, avec inertie.
  for (const [divId, rows] of finalTables) {
    const expected = [...rows].sort((a, b) => world.clubs[b.clubId]!.reputation - world.clubs[a.clubId]!.reputation).map((r) => r.clubId);
    rows.forEach((row, i) => {
      const club = world.clubs[row.clubId]!;
      const delta = (expected.indexOf(row.clubId) - i) * 0.35 + (i === 0 ? 2 : 0);
      club.reputation = Math.round(clamp(club.reputation + delta, 1, 100));
    });
    void divId;
  }

  // Montées et descentes entre divisions voisines.
  const promoted: SeasonSummary['promoted'] = [];
  const relegated: SeasonSummary['relegated'] = [];
  const ordered = [...world.divisions].sort((a, b) => a.level - b.level);
  for (let i = 0; i + 1 < ordered.length; i++) {
    const upper = ordered[i]!;
    const lower = ordered[i + 1]!;
    const rules = DEFAULT_LEAGUE_RULES;
    const upperRows = finalTables.get(upper.id);
    if (!upperRows) continue;
    const down = upperRows.slice(-rules.relegatedCount).map((r) => r.clubId);
    let up: string[];
    const lowerRows = finalTables.get(lower.id);
    if (lowerRows) up = lowerRows.slice(0, rules.promotedCount).map((r) => r.clubId);
    else {
      // Division non simulée : les clubs les plus réputés montent, avec une part de hasard.
      up = rng.shuffle(lower.clubIds)
        .sort((a, b) => world.clubs[b]!.reputation + rng.normal(0, 4) - world.clubs[a]!.reputation)
        .slice(0, rules.relegatedCount);
    }
    for (const id of down) relegated.push({ clubId: id, from: upper.id, to: lower.id });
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
  for (const d of world.divisions) d.clubIds.sort();

  // Minutes jouées par joueur sur la saison, pour leur progression.
  const minutes = new Map<string, number>();
  for (const f of season.fixtures) {
    for (const line of f.result?.players ?? []) minutes.set(line.playerId, (minutes.get(line.playerId) ?? 0) + line.minutes);
  }
  const nextYear = season.year + 1;
  const { retired, youth } = rollPlayersOver(world, minutes, `${nextYear}-07-01`, 34 * 90);

  world.seasonYear = nextYear;
  world.currentDate = `${nextYear}-07-01`;
  staffSeasonRollover(world, humanClubId, staffResults);
  const summary: SeasonSummary = {
    year: season.year,
    tables,
    champions,
    cupWinnerId: season.cup.winnerId,
    promoted,
    relegated,
    retiredCount: retired.length,
    youthCount: youth.length,
  };
  return { summary, next: createSeason(world) };
}
