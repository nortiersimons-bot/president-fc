/**
 * Reprise 0.67 · lot 4 : la gazette du club.
 *
 * Chaque lundi paraît un numéro tiré du journal de la partie de la semaine écoulée : une couverture (le fait le plus
 * important), des articles par rubrique avec leur « pourquoi » (les causes inscrites au journal), les résultats, et
 * les rumeurs avec leur source (qui parle). Rien n'est inventé : chaque article renvoie à une entrée du journal.
 * Les numéros passés restent consultables (60 derniers).
 */
import type { Career } from './career.ts';
import { myLeaguePosition } from './career.ts';
import { simAddDays, simOf, type Certainty, type JournalEntry, type SystemTag } from './sim/core.ts';
import type { IsoDate } from './world/types.ts';

export type GazetteSection = 'Club' | 'Sport' | 'Mercato' | 'Tribunes' | 'Ville' | 'Finances';
export interface GazetteArticle { journalId: number; section: GazetteSection; title: string; body: string; why: string[]; certainty: Certainty; date: IsoDate }
export interface GazetteRumour { journalId: number; text: string; source: string }
export interface GazetteIssue {
  number: number;
  date: IsoDate;
  from: IsoDate;
  cover: GazetteArticle | null;
  articles: GazetteArticle[];
  rumours: GazetteRumour[];
  results: string[];
  position: number;
}
export interface GazetteState { issues: GazetteIssue[]; next: number }

const SECTION: Partial<Record<SystemTag, GazetteSection>> = {
  sport: 'Sport', effectif: 'Sport', formation: 'Sport', staff: 'Club', mercato: 'Mercato', supporters: 'Tribunes', image: 'Tribunes', presse: 'Club',
  ville: 'Ville', licence: 'Ville', stade: 'Ville', finances: 'Finances', conseil: 'Finances', monde: 'Sport',
};

export function gazetteOf(c: Career): GazetteState {
  const s = simOf(c);
  s.gazette ??= { issues: [], next: 1 };
  return s.gazette;
}

/** Qui parle : la source d'une rumeur, d'après qui a agi. */
export function rumourSource(e: JournalEntry): string {
  const who = e.actors.find((a) => a !== 'Le président');
  switch (e.by) {
    case 'initiative': return who ? `Entourage de ${who}` : 'Une personne proche du dossier';
    case 'delegue': return 'Une source au sein du club';
    case 'president': return 'Un proche de la direction';
    default: return who ? `Milieu du football (${who})` : 'Bruits de couloir';
  }
}

function weight(e: JournalEntry): number {
  return (e.major ? 3 : 0) + (e.by === 'president' ? 2 : 0) + (e.dossierId ? 1 : 0) + e.effects.length * 0.3 + (e.certainty === 'fait' ? 0.5 : 0);
}

function article(c: Career, e: JournalEntry): GazetteArticle {
  const j = simOf(c).journal;
  const why = e.causes.map((id) => j.find((x) => x.id === id)?.title).filter((t): t is string => !!t).slice(0, 2);
  const fx = e.effects.filter((x) => x.label).map((x) => x.label).slice(0, 3);
  const body = [e.detail, fx.length ? `Conséquences : ${fx.join(' ; ')}.` : ''].filter(Boolean).join(' ');
  return { journalId: e.id, section: SECTION[e.systems[0] ?? 'monde'] ?? 'Club', title: e.title, body, why, certainty: e.certainty, date: e.date };
}

/** Compose le numéro de la semaine qui se termine la veille de `date`. Renvoie null si la semaine est vide. */
export function composeIssue(c: Career, date: IsoDate): Omit<GazetteIssue, 'number'> | null {
  const from = simAddDays(date, -7);
  const entries = simOf(c).journal.filter((e) => e.date >= from && e.date < date);
  const results = c.season.fixtures
    .filter((f) => (f.homeId === c.clubId || f.awayId === c.clubId) && f.result && f.date >= from && f.date < date)
    .map((f) => `${c.world.clubs[f.homeId]?.shortName ?? f.homeId} ${f.result!.homeGoals}-${f.result!.awayGoals} ${c.world.clubs[f.awayId]?.shortName ?? f.awayId}`);
  if (!entries.length && !results.length) return null;
  const facts = entries.filter((e) => e.certainty !== 'rumeur');
  const sorted = [...facts].sort((a, b) => weight(b) - weight(a) || b.id - a.id);
  const cover = sorted[0] ? article(c, sorted[0]) : null;
  const articles = sorted.slice(1, 9).map((e) => article(c, e));
  const rumours = entries.filter((e) => e.certainty === 'rumeur').slice(-5).map((e) => ({ journalId: e.id, text: e.title, source: rumourSource(e) }));
  return { date, from, cover, articles, rumours, results, position: myLeaguePosition(c) };
}

/** Chaque lundi, un numéro paraît. */
export function gazetteDaily(c: Career): void {
  const today = c.world.currentDate;
  if (new Date(`${today}T00:00:00Z`).getUTCDay() !== 1) return;
  const g = gazetteOf(c);
  if (g.issues.at(-1)?.date === today) return;
  const issue = composeIssue(c, today);
  if (!issue) return;
  g.issues.push({ number: g.next++, ...issue });
  if (g.issues.length > 60) g.issues.splice(0, g.issues.length - 60);
}
