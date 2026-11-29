/**
 * Partie du joueur : le club présidé, le temps qui avance, la boîte de réception.
 * Tout l'état est sérialisable en JSON (sauvegarde sur l'appareil, export fichier).
 */
import { ENGINE_VERSION_INTERNAL } from './version.ts';
import { roundTies, tieWinner } from './competition/cup.ts';
import {
  advanceOneDay,
  createSeason,
  endSeasonAndStartNext,
  isSeasonFinished,
  standingsFor,
  type SeasonState,
  type SeasonSummary,
} from './competition/season.ts';
import type { Fixture } from './competition/types.ts';
import { daysBetween } from './world/dates.ts';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from './world/generate.ts';
import type { Club, IsoDate, World } from './world/types.ts';

export const CAREER_SCHEMA_VERSION = 1;

export type InboxKind = 'welcome' | 'result' | 'cup-draw' | 'cup-out' | 'injury' | 'suspension' | 'season-end' | 'info';

export interface InboxMessage {
  id: string;
  date: IsoDate;
  kind: InboxKind;
  title: string;
  body: string;
  read: boolean;
  fixtureId?: string;
  /** Un message bloquant doit être traité avant de pouvoir avancer le temps. */
  blocking?: boolean;
}

export interface Career {
  schemaVersion: number;
  engineVersion: string;
  id: string;
  createdAt: string;
  presidentName: string;
  clubId: string;
  world: World;
  season: SeasonState;
  history: SeasonSummary[];
  inbox: InboxMessage[];
  nextMessageId: number;
  phase: 'season' | 'season-end';
}

export interface SelectableClub {
  club: Club;
  divisionId: string;
  divisionName: string;
  /** Rang du club par réputation dans sa division (1 = favori). */
  expectedPosition: number;
}

/** Nombre maximal de messages conservés (les plus anciens lus disparaissent). */
const INBOX_LIMIT = 250;

export function createCareerWorld(seed: string, seasonYear = 2026): World {
  return generateWorld({ seed, seasonYear, divisions: BELGIAN_SPEC_DIVISIONS });
}

/** Rang attendu d'un club dans sa division d'après la réputation. */
export function expectedPosition(world: World, clubId: string): number {
  const club = world.clubs[clubId]!;
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const sorted = [...div.clubIds].sort((a, b) => world.clubs[b]!.reputation - world.clubs[a]!.reputation || a.localeCompare(b));
  return sorted.indexOf(clubId) + 1;
}

/** Clubs que le joueur peut présider : ceux des divisions simulées. */
export function selectableClubs(world: World): SelectableClub[] {
  return world.divisions
    .filter((d) => d.simulated)
    .flatMap((d) =>
      d.clubIds.map((id) => ({ club: world.clubs[id]!, divisionId: d.id, divisionName: d.name, expectedPosition: expectedPosition(world, id) })),
    )
    .sort((a, b) => a.divisionId.localeCompare(b.divisionId) || a.expectedPosition - b.expectedPosition);
}

export function expectationLabel(position: number, divisionSize: number, level: number): string {
  if (position <= 2) return level === 1 ? 'Jouer le titre' : 'Monter en D1';
  if (position <= 5) return level === 1 ? 'Finir dans le haut du classement' : 'Viser la montée';
  if (position <= Math.ceil(divisionSize / 2)) return 'Finir dans la première moitié';
  if (position <= divisionSize - 4) return 'Maintien tranquille';
  return 'Se maintenir';
}

export function newCareer(params: { world: World; clubId: string; presidentName: string; now?: string }): Career {
  const { world, clubId } = params;
  const club = world.clubs[clubId];
  if (!club) throw new RangeError(`Club inconnu : ${clubId}`);
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  if (!div.simulated) throw new RangeError('Ce club ne joue pas dans une division simulée');
  const career: Career = {
    schemaVersion: CAREER_SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION_INTERNAL,
    id: `${world.seed}-${clubId}`,
    createdAt: params.now ?? new Date().toISOString(),
    presidentName: params.presidentName.trim() || 'Président',
    clubId,
    world,
    season: createSeason(world),
    history: [],
    inbox: [],
    nextMessageId: 1,
    phase: 'season',
  };
  const pos = expectedPosition(world, clubId);
  postMessage(career, {
    kind: 'welcome',
    title: `Bienvenue à la présidence : ${club.name}`,
    body:
      `Le conseil d'administration vous confie le club pour la saison ${world.seasonYear}-${String(world.seasonYear + 1).slice(2)} en ${div.name}. ` +
      `Attente des supporters : ${expectationLabel(pos, div.clubIds.length, div.level).toLowerCase()}. ` +
      `L'entraîneur s'occupe des compositions et des matchs ; à vous la direction du club.`,
  });
  return career;
}

function postMessage(career: Career, msg: Omit<InboxMessage, 'id' | 'date' | 'read'> & { date?: IsoDate }): InboxMessage {
  const full: InboxMessage = { id: `m${career.nextMessageId++}`, date: msg.date ?? career.world.currentDate, read: false, ...msg };
  career.inbox.unshift(full);
  if (career.inbox.length > INBOX_LIMIT) {
    // On ne supprime jamais un message bloquant ou non lu.
    for (let i = career.inbox.length - 1; i >= 0 && career.inbox.length > INBOX_LIMIT; i--) {
      const m = career.inbox[i]!;
      if (m.read && !m.blocking) career.inbox.splice(i, 1);
    }
  }
  return full;
}

export function pendingDecisions(career: Career): InboxMessage[] {
  return career.inbox.filter((m) => m.blocking);
}

export function myFixtures(career: Career): Fixture[] {
  return career.season.fixtures.filter((f) => f.homeId === career.clubId || f.awayId === career.clubId);
}

export function myNextFixture(career: Career): Fixture | undefined {
  return myFixtures(career).find((f) => !f.result);
}

export function myLeagueCompetitionId(career: Career): string {
  const divId = career.world.clubs[career.clubId]!.divisionId;
  return career.season.competitions.find((c) => c.kind === 'league' && c.divisionId === divId)!.id;
}

export function myLeaguePosition(career: Career): number {
  return standingsFor(career.season, myLeagueCompetitionId(career)).findIndex((r) => r.clubId === career.clubId) + 1;
}

export function competitionName(career: Career, competitionId: string): string {
  return career.season.competitions.find((c) => c.id === competitionId)?.name ?? competitionId;
}

export function fixtureLabel(career: Career, f: Fixture): string {
  const comp = career.season.competitions.find((c) => c.id === f.competitionId)!;
  if (comp.kind === 'cup') return `${comp.name} · ${career.season.cup.rounds[f.round - 1]!.name}${f.id.endsWith('-L1') ? ' (aller)' : f.id.endsWith('-L2') ? ' (retour)' : ''}`;
  return `${comp.name} · journée ${f.round}`;
}

export type AdvanceMode = { kind: 'day' } | { kind: 'next-match' } | { kind: 'date'; date: IsoDate };

export interface AdvanceReport {
  days: number;
  myResults: Fixture[];
  stoppedBecause: 'done' | 'match' | 'season-end' | 'decision';
}

function scoreLine(career: Career, f: Fixture): string {
  const r = f.result!;
  const h = career.world.clubs[f.homeId]!.name;
  const a = career.world.clubs[f.awayId]!.name;
  let s = `${h} ${r.homeGoals}-${r.awayGoals} ${a}`;
  if (r.penalties) s += ` (${r.penalties.home}-${r.penalties.away} aux tirs au but)`;
  else if (r.extraTime) s += ' (après prolongation)';
  return s;
}

/** Messages du jour pour le club du joueur. */
function reportDay(career: Career, played: Fixture[], newCupFixtures: Fixture[], before: Map<string, { injury: number; susp: number; cupSusp: number }>): Fixture[] {
  const { world, clubId } = career;
  const mine = played.filter((f) => f.homeId === clubId || f.awayId === clubId);
  for (const f of mine) {
    const r = f.result!;
    const isHome = f.homeId === clubId;
    const gf = isHome ? r.homeGoals : r.awayGoals;
    const ga = isHome ? r.awayGoals : r.homeGoals;
    const outcome = gf > ga ? 'Victoire' : gf < ga ? 'Défaite' : 'Match nul';
    postMessage(career, { kind: 'result', title: `${outcome} : ${scoreLine(career, f)}`, body: fixtureLabel(career, f), fixtureId: f.id });
    const comp = career.season.competitions.find((c) => c.id === f.competitionId)!;
    if (comp.kind === 'cup') {
      const legs = roundTies(career.season.fixtures, career.season.cup, f.round - 1).find((t) => t.some((x) => x.id === f.id))!;
      const w = tieWinner(legs);
      if (w && w !== clubId) {
        postMessage(career, { kind: 'cup-out', title: `Éliminés de la ${comp.name}`, body: `${career.season.cup.rounds[f.round - 1]!.name} : fin du parcours en coupe cette saison.` });
      } else if (w === clubId && f.round === career.season.cup.rounds.length) {
        postMessage(career, { kind: 'info', title: `${world.clubs[clubId]!.name} remporte la ${comp.name} !`, body: 'Un trophée pour le palmarès du club.' });
      }
    }
  }
  const drawnMine = newCupFixtures.filter((f) => f.homeId === clubId || f.awayId === clubId);
  if (drawnMine.length) {
    const f = drawnMine[0]!;
    const opp = world.clubs[f.homeId === clubId ? f.awayId : f.homeId]!;
    const round = career.season.cup.rounds[f.round - 1]!;
    const venue = round.neutral ? 'sur terrain neutre' : f.homeId === clubId ? 'à domicile' : 'à l’extérieur';
    postMessage(career, {
      kind: 'cup-draw',
      title: `Tirage de la coupe : ${round.name} contre ${opp.name}`,
      body: `Premier match ${venue}, le ${f.date}.${drawnMine.length > 1 ? ' Confrontation en aller-retour.' : ''}`,
    });
  }
  for (const id of world.clubs[clubId]!.playerIds) {
    const p = world.players[id]!;
    const b = before.get(id);
    if (!b) continue;
    const name = `${p.firstName} ${p.lastName}`;
    if (p.injuryDays >= 7 && p.injuryDays > b.injury) {
      postMessage(career, { kind: 'injury', title: `Blessure : ${name}`, body: `Indisponible environ ${Math.round(p.injuryDays / 7)} semaine(s) selon le staff médical.` });
    }
    if (p.suspensionMatches > b.susp) {
      postMessage(career, { kind: 'suspension', title: `Suspension : ${name}`, body: `${p.suspensionMatches} match(s) de championnat de suspension.` });
    }
    if (p.cupSuspensionMatches > b.cupSusp) {
      postMessage(career, { kind: 'suspension', title: `Suspension en coupe : ${name}`, body: `${p.cupSuspensionMatches} match(s) de coupe de suspension.` });
    }
  }
  return mine;
}

/** Avance d'un seul jour en produisant les messages du président. */
function stepDay(career: Career): Fixture[] {
  const { world, season, clubId } = career;
  const before = new Map(
    world.clubs[clubId]!.playerIds.map((id) => {
      const p = world.players[id]!;
      return [id, { injury: p.injuryDays, susp: p.suspensionMatches, cupSusp: p.cupSuspensionMatches }] as const;
    }),
  );
  const known = new Set(season.fixtures.filter((f) => f.competitionId === season.cup.id).map((f) => f.id));
  const played = advanceOneDay(world, season);
  const newCup = season.fixtures.filter((f) => f.competitionId === season.cup.id && !known.has(f.id));
  return reportDay(career, played, newCup, before);
}

/**
 * Fait avancer le temps. S'arrête toujours en fin de saison ou si une décision attend le président :
 * aucune décision obligatoire n'est jamais sautée.
 */
export function advance(career: Career, mode: AdvanceMode, maxDays = 400): AdvanceReport {
  const report: AdvanceReport = { days: 0, myResults: [], stoppedBecause: 'done' };
  if (career.phase === 'season-end') return { ...report, stoppedBecause: 'season-end' };
  if (pendingDecisions(career).length) return { ...report, stoppedBecause: 'decision' };
  if (mode.kind === 'date' && mode.date <= career.world.currentDate) return report;
  while (report.days < maxDays) {
    const mine = stepDay(career);
    report.days++;
    report.myResults.push(...mine);
    if (isSeasonFinished(career.season)) {
      enterSeasonEnd(career);
      report.stoppedBecause = 'season-end';
      break;
    }
    if (pendingDecisions(career).length) {
      report.stoppedBecause = 'decision';
      break;
    }
    if (mode.kind === 'day') break;
    if (mode.kind === 'next-match' && mine.length) {
      report.stoppedBecause = 'match';
      break;
    }
    if (mode.kind === 'date' && career.world.currentDate >= mode.date) break;
  }
  return report;
}

function enterSeasonEnd(career: Career): void {
  career.phase = 'season-end';
  const pos = myLeaguePosition(career);
  const club = career.world.clubs[career.clubId]!;
  postMessage(career, {
    kind: 'season-end',
    title: `Fin de saison : ${club.name} termine ${pos}${pos === 1 ? 'er' : 'e'}`,
    body: 'Le bilan de la saison est prêt. Validez-le pour lancer l’intersaison et la saison suivante.',
    blocking: true,
  });
}

/** Valide le bilan : montées, descentes, évolution des joueurs, puis nouvelle saison. */
export function closeSeason(career: Career): SeasonSummary {
  if (career.phase !== 'season-end') throw new Error('La saison n’est pas terminée');
  const { summary, next } = endSeasonAndStartNext(career.world, career.season);
  career.history.push(summary);
  career.season = next;
  career.phase = 'season';
  for (const m of career.inbox) if (m.kind === 'season-end') m.blocking = false;
  const club = career.world.clubs[career.clubId]!;
  const div = career.world.divisions.find((d) => d.id === club.divisionId)!;
  const moved = [...summary.promoted, ...summary.relegated].find((m) => m.clubId === career.clubId);
  const pos = expectedPosition(career.world, career.clubId);
  postMessage(career, {
    kind: 'info',
    title: `Saison ${career.world.seasonYear}-${String(career.world.seasonYear + 1).slice(2)} : en route`,
    body:
      (moved ? (summary.promoted.includes(moved) ? `Le club est promu en ${div.name} ! ` : `Le club est relégué en ${div.name}. `) : '') +
      `Attente des supporters : ${expectationLabel(pos, div.clubIds.length, div.level).toLowerCase()}. ` +
      `${summary.retiredCount} joueurs ont pris leur retraite dans le pays, ${summary.youthCount} jeunes ont rejoint les effectifs.`,
  });
  return summary;
}

export function daysUntil(career: Career, date: IsoDate): number {
  return daysBetween(career.world.currentDate, date);
}

/** Vérifie qu'un objet chargé (sauvegarde, fichier importé) ressemble bien à une partie. */
export function validateCareer(data: unknown): Career {
  const c = data as Partial<Career> | null;
  if (!c || typeof c !== 'object') throw new Error('Fichier illisible');
  if (c.schemaVersion !== CAREER_SCHEMA_VERSION) throw new Error(`Version de sauvegarde non prise en charge (${String(c.schemaVersion)})`);
  if (!c.world || !c.season || !c.clubId || !c.world.clubs?.[c.clubId]) throw new Error('Sauvegarde incomplète ou corrompue');
  if (!Array.isArray(c.inbox) || !Array.isArray(c.history)) throw new Error('Sauvegarde incomplète ou corrompue');
  return c as Career;
}
