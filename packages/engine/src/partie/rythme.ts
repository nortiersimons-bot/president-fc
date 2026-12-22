/**
 * Rythme des sujets : un ou deux par semaine suffisent. Chaque nouveau sujet posé au président est noté ;
 * quand la semaine est déjà chargée, les nouveautés qui peuvent attendre attendent.
 */
import { addDays } from '../world/dates.ts';
import type { Partie } from './types.ts';

export function noterSujet(p: Partie): void {
  p.sujetsRecents = [...(p.sujetsRecents ?? []).filter((d) => addDays(d, 7) > p.date), p.date];
}

export function semaineChargee(p: Partie): boolean {
  return (p.sujetsRecents ?? []).filter((d) => addDays(d, 7) > p.date).length >= (p.realisme ? 3 : 2);
}
