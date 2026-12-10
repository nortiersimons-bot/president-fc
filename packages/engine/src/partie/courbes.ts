/**
 * Courbes de la saison : la caisse chaque lundi, la place après chaque journée, l'affluence et la buvette de chaque
 * match à domicile. Gardées pour la saison en cours et la précédente.
 */
import { weekday } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Partie } from './types.ts';

export interface Courbes {
  annee: number;
  caisse: { date: string; v: number }[];
  place: { date: string; v: number; sur: number }[];
  match: { date: string; affluence: number; buvette: number; adversaire: string }[];
  precedente?: Omit<Courbes, 'precedente'>;
}

export function assurerCourbes(p: Partie): Courbes {
  if (p.courbes && p.courbes.annee === p.pyramid.year) return p.courbes;
  const anc = p.courbes;
  p.courbes = { annee: p.pyramid.year, caisse: [], place: [], match: [] };
  if (anc) { const { precedente: _, ...reste } = anc; p.courbes.precedente = reste; }
  return p.courbes;
}

/** Chaque jour : la caisse est relevée le lundi. */
export function courbesJour(p: Partie): void {
  if (weekday(p.date) !== 1 || !p.vie) return;
  const c = assurerCourbes(p);
  if (c.caisse.at(-1)?.date !== p.date) c.caisse.push({ date: p.date, v: Math.round(p.vie.caisse) });
}

/** Après une journée de championnat du club. */
export function courbePlace(p: Partie): void {
  const t = seriesTable(p.pyramid, p.seriesId);
  const pos = t.findIndex((r) => r.clubId === p.clubId) + 1;
  if (pos > 0) assurerCourbes(p).place.push({ date: p.date, v: pos, sur: t.length });
}

export function courbeMatch(p: Partie, affluence: number, buvette: number, adversaire: string): void {
  assurerCourbes(p).match.push({ date: p.date, affluence, buvette: Math.round(buvette), adversaire });
}
