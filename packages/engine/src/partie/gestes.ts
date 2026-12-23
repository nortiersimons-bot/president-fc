/**
 * Un geste répété s'use : la première visite ou le premier tifo de la saison compte beaucoup, le cinquième presque
 * plus, les suivants plus du tout. Le compte se tient par geste et par cible : un autre geste, ou la même attention pour quelqu'un d'autre,
 * garde tout son effet. Un geste espacé reprend de la valeur, et tout repart à zéro la saison suivante.
 */
import { daysBetween } from '../world/dates.ts';
import type { Partie } from './types.ts';

export interface Gestes { annee: number; faits: Record<string, number>; /** Dernière fois, par geste. */ quand?: Record<string, string> }

const USURE = [1, 0.6, 0.35, 0.2, 0.1, 0];
/** Six semaines sans le refaire effacent une répétition. */
const JOURS_REPOS = 45;

function gestes(p: Partie): Gestes {
  if (p.gestes?.annee !== p.pyramid.year) p.gestes = { annee: p.pyramid.year, faits: {} };
  return p.gestes!;
}

/** Compte le geste et rend ce qu'il rapporte encore. */
export function effetGeste(p: Partie, cle: string, gain: number): number {
  const g = gestes(p);
  const avant = g.quand?.[cle];
  const repos = avant ? Math.floor(Math.max(0, daysBetween(avant, p.date)) / JOURS_REPOS) : 0;
  const n = Math.max(0, (g.faits[cle] ?? 0) - repos);
  g.faits[cle] = n + 1;
  (g.quand ??= {})[cle] = p.date;
  return Math.round(gain * USURE[Math.min(n, USURE.length - 1)]! * 10) / 10;
}

/** À dire au président quand le geste ne surprend plus personne (à partir du troisième). */
export function motUsure(p: Partie, cle: string): string {
  return (gestes(p).faits[cle] ?? 0) >= 3 ? ' À force de revenir, le geste ne fait plus le même effet cette saison.' : '';
}
