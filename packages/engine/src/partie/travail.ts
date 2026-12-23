/**
 * Le travail en plus : quelques joueurs restent après la séance pour répéter un geste. Le progrès vient lentement, plus vite chez les jeunes,
 * et s'arrête près du plafond de chacun. Répéter fatigue, et un joueur cuit finit par se blesser.
 */
import { Rng } from '../rng.ts';
import type { AttributeKey, Player } from '../world/types.ts';
import { bonusEntrainement, effetKine, membre } from './encadrement.ts';
import { ageDe } from './mercato.ts';
import type { Partie } from './types.ts';
import type { Resultat } from './vie.ts';

export type Exercice = 'tirs' | 'tetes' | 'centres' | 'sprints' | 'endurance' | 'placement' | 'duels' | 'arrets';
export const EXERCICES: Record<Exercice, { nom: string; cle: AttributeKey; fatigue: number; gagne: string }> = {
  tirs: { nom: 'Les tirs', cle: 'finishing', fatigue: 2, gagne: 'devant le but' }, tetes: { nom: 'La tête', cle: 'heading', fatigue: 2.5, gagne: 'dans les airs' }, centres: { nom: 'Les centres', cle: 'passing', fatigue: 2, gagne: 'balle au pied' },
  sprints: { nom: 'Les sprints', cle: 'pace', fatigue: 5, gagne: 'en vitesse' }, endurance: { nom: 'L’endurance', cle: 'stamina', fatigue: 5, gagne: 'en fin de match' }, placement: { nom: 'Le placement', cle: 'positioning', fatigue: 1, gagne: 'au placement' },
  duels: { nom: 'Les duels', cle: 'tackling', fatigue: 3.5, gagne: 'dans les duels' }, arrets: { nom: 'Les arrêts', cle: 'goalkeeping', fatigue: 2.5, gagne: 'sur sa ligne' },
};
export interface Travail { ex: Exercice; depuis: string; /** Vers le prochain palier, de 0 à 1. */ progres: number; seances: number; /** Paliers franchis depuis le début. */ acquis: number; /** Réussite du premier soir, sur dix. */ depart: number }
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** L'entraîneur en garde deux, l'adjoint en prend un de plus. */
export const placesTravail = (p: Partie): number => 2 + (membre(p, 'adjoint') ? 1 : 0);
export const exercicesDe = (j: Player): Exercice[] => (j.position === 'GK' ? ['arrets', 'placement', 'centres'] : ['tirs', 'tetes', 'centres', 'duels', 'placement', 'sprints', 'endurance']);
export const travailDe = (p: Partie, id: string): Travail | null => p.travail?.[id] ?? null;
/** Les joueurs au travail, sans ceux qui ont quitté le club. */
export const auTravail = (p: Partie): string[] => { const eff = new Set(p.squads[p.clubId] ?? []); return Object.keys(p.travail ?? {}).filter((id) => eff.has(id)); };
const reussite = (v: number): number => Math.round(clamp(1.5 + v * 0.28, 1, 7));
/** Ce qu'on voit au bord du terrain : combien de bons gestes sur dix. */
export function surDix(p: Partie, id: string, ex: Exercice): number {
  const t = travailDe(p, id), j = p.players[id]; if (!j) return 0;
  return t?.ex === ex ? Math.min(10, t.depart + t.acquis * 2 + Math.floor(t.progres * 2)) : reussite(j.attributes[EXERCICES[ex].cle]);
}
/** Ce qu'il peut encore gagner, dans les mots de l'entraîneur. */
export function avisTravail(p: Partie, id: string, ex: Exercice): { marge: 'grande' | 'petite' | 'aucune'; texte: string } {
  const j = p.players[id]!, m = j.potential - j.attributes[EXERCICES[ex].cle], age = ageDe(j, p.date);
  if (m <= -1 || age >= 34) return { marge: 'aucune', texte: '« Là, il est au bout de ce qu’il peut faire. »' };
  if (j.fatigue > 55) return { marge: 'petite', texte: '« Il a les jambes lourdes. On risque la blessure. »' };
  return m > 2 && age <= 25 ? { marge: 'grande', texte: '« Il peut encore gagner beaucoup, là. »' } : { marge: 'petite', texte: age > 28 ? '« À son âge, ça viendra lentement. »' : '« Il y a un petit quelque chose à gagner. »' };
}

export function donnerTravail(p: Partie, id: string, ex: Exercice): Resultat {
  const j = p.players[id]; if (!j || !(p.squads[p.clubId] ?? []).includes(id)) return { ok: false, texte: 'Ce joueur n’est pas au club.' };
  if (!exercicesDe(j).includes(ex)) return { ok: false, texte: 'Ce n’est pas pour lui.' };
  if (travailDe(p, id)?.ex === ex) return { ok: false, texte: 'Il y travaille déjà.' };
  if (!travailDe(p, id) && auTravail(p).length >= placesTravail(p)) return { ok: false, texte: 'L’entraîneur ne peut pas en garder plus. Libérez d’abord un joueur.' };
  (p.travail ??= {})[id] = { ex, depuis: p.date, progres: 0, seances: 0, acquis: 0, depart: reussite(j.attributes[EXERCICES[ex].cle]) };
  j.morale = clamp(j.morale + 1, 0, 100);
  return { ok: true, texte: `${j.lastName} restera une demi-heure de plus après chaque entraînement.` };
}
export function arreterTravail(p: Partie, id: string): void { if (p.travail) { delete p.travail[id]; if (!Object.keys(p.travail).length) delete p.travail; } }

/** Chaque soir d'entraînement. */
export function travailDuSoir(p: Partie, absents: ReadonlySet<string>): void {
  if (!p.travail) return;
  const la = new Set(auTravail(p));
  for (const id of Object.keys(p.travail)) if (!la.has(id)) arreterTravail(p, id);
  for (const id of la) {
    const j = p.players[id]!, t = p.travail![id]!, e = EXERCICES[t.ex]; if (j.injuryDays > 0 || absents.has(id)) continue;
    const rng = Rng.fromSeed(`travail-plus:${p.seed}:${id}:${p.date}`), age = ageDe(j, p.date), marge = j.potential - j.attributes[e.cle];
    t.seances++; t.progres += (1 / 30) * (age <= 21 ? 1.5 : age <= 25 ? 1.15 : age <= 30 ? 0.75 : 0.35) * bonusEntrainement(p, j.position === 'GK') * (marge > 2 ? 1 : marge > 0 ? 0.65 : marge > -1 ? 0.3 : 0) * (j.fatigue > 55 ? 0.5 : 1) * (0.8 + rng.next() * 0.4);
    j.fatigue = clamp(j.fatigue + e.fatigue, 0, 100);
    if (j.fatigue > 30 && rng.chance((j.fatigue / 3_200) * effetKine(p).prevention)) {
      j.injuryDays = rng.int(4, 16); p.nouvelles.push({ date: p.date, type: 'club', texte: `${j.firstName} ${j.lastName} s’est blessé en travaillant après la séance. Il était déjà fatigué.` });
    }
    if (t.progres >= 1 && j.attributes[e.cle] < 20) {
      t.progres -= 1; t.acquis++; j.attributes[e.cle]++; j.morale = clamp(j.morale + 4, 0, 100);
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Le travail paie : ${j.firstName} ${j.lastName} a progressé ${e.gagne}.` });
    }
  }
}
