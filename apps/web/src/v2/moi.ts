/** Le président vu par le décor : ses traits et sa tenue, sans rien de la bibliothèque de dessin. */
import { lookPresident, portraitDuLook, type Look, type Partie, type Portrait } from '@president-fc/engine';
import type { Habit, Traits } from './relief/personnage.ts';

const melanger = (c: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
export const traitsDe = (t: Portrait): Traits => ({ peau: t.skin, cheveux: t.hairColor, coiffure: t.hair, barbe: t.beard, lunettes: t.glasses });
export function habitDuLook(l: Look, [c1]: readonly [string, string]): Habit {
  const [haut, bas] = l.tenue === 'veste' ? ['#7b5b3d', '#33455e'] : l.tenue === 'pull' ? ['#5e7350', '#a8946c'] : l.tenue === 'training' ? [c1!, melanger(c1!, .45)] : ['#28303d', '#28303d'];
  return { type: l.tenue, haut: haut!, bas: bas!, echarpe: l.echarpe };
}
export function moiDe(p: Partie): { traits: Traits; habit: Habit } {
  const l = lookPresident(p);
  return { traits: traitsDe(portraitDuLook(l)), habit: habitDuLook(l, p.pyramid.clubs[p.clubId]!.colors) };
}
