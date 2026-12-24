/** Le président vu par le décor : ses traits et sa tenue, sans rien de la bibliothèque de dessin. */
import { echarpeRivale, estPrenomFeminin, lookPresident, portraitDuLook, portraitOf, type Look, type Partie, type Portrait } from '@president-fc/engine';
import type { Habit, Traits } from './relief/personnage.ts';
import type { Quelquun } from './relief/soirees.ts';

const melanger = (c: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
export const traitsDe = (t: Portrait): Traits => ({ peau: t.skin, cheveux: t.hairColor, coiffure: t.hair, barbe: t.beard, lunettes: t.glasses });
export function habitDuLook(l: Look, [c1]: readonly [string, string]): Habit {
  const [haut, bas] = l.tenue === 'veste' ? ['#7b5b3d', '#33455e'] : l.tenue === 'pull' ? ['#5e7350', '#a8946c'] : l.tenue === 'training' ? [c1!, melanger(c1!, .45)] : ['#28303d', '#28303d'];
  return { type: l.tenue, haut: haut!, bas: bas!, echarpe: l.echarpe };
}
export function moiDe(p: Partie): { traits: Traits; habit: Habit } {
  const l = lookPresident(p);
  const habit = habitDuLook(l, p.pyramid.clubs[p.clubId]!.colors), rival = p.pyramid.clubs[echarpeRivale(p) ?? '']?.colors;
  if (rival) { habit.echarpe = true; habit.echarpeDe = [rival[0], rival[1]]; }
  return { traits: traitsDe(portraitDuLook(l)), habit };
}
/** Quelqu'un d'autre, avec le visage de son portrait et des vêtements à lui. */
const VESTES = ['#39424f', '#5a4a3b', '#2f4a3d', '#4a3b52', '#7a4038', '#3f5566'];
export function autrui(p: Partie, visage: string, nom: string, genre: 'player' | 'staff' | 'supporter' | 'partner' | 'owner', habit: Partial<Habit> = {}, age?: number): Quelquun {
  let n = 0; for (const c of visage) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const t = portraitOf(`${p.seed}:${visage}`, { kind: genre, ...(age !== undefined ? { age } : {}), ...(genre !== 'player' && estPrenomFeminin(nom) ? { femme: true } : {}) });
  return { traits: traitsDe(t), habit: { type: 'veste', haut: VESTES[n % VESTES.length]!, bas: '#2c3440', ...habit } };
}
