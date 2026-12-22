/**
 * Rythme des sujets : un ou deux par semaine suffisent. Chaque nouveau sujet posé au président est noté ;
 * quand la semaine est déjà chargée, les nouveautés qui peuvent attendre attendent.
 */
import { addDays } from '../world/dates.ts';
import type { MatchJoue, Partie } from './types.ts';

export function noterSujet(p: Partie): void {
  p.sujetsRecents = [...(p.sujetsRecents ?? []).filter((d) => addDays(d, 7) > p.date), p.date];
}

/** Le dernier match du club, s'il date de quelques jours (à domicile seulement si demandé). */
export function matchRecent(p: Partie, jours = 8, domicile = false): MatchJoue | null {
  const m = p.matchs.at(-1);
  return m && addDays(m.date, jours) >= p.date && (!domicile || m.homeId === p.clubId) ? m : null;
}

export function semaineChargee(p: Partie): boolean {
  return (p.sujetsRecents ?? []).filter((d) => addDays(d, 7) > p.date).length >= (p.realisme ? 3 : 2);
}
