/**
 * Assister à l'entraînement : qui est là, qui se donne, qui traîne. Le président ne lit pas de note, il observe, et ses
 * mots portent s'il a bien compris pourquoi un joueur est à la peine.
 */
import { Rng } from '../rng.ts';
import { weekday } from '../world/dates.ts';
import { prochainRendezVous } from './core.ts';
import { effetGeste } from './gestes.ts';
import { terrainImpraticable } from './stade.ts';
import { assurerTerrain, SOIRS, type Seance } from './terrain.ts';
import type { Partie } from './types.ts';
import { absentsTravail, type Resultat } from './vie.ts';

export type Allure = 'fort' | 'normal' | 'traine' | 'soin';
export type MotSeance = 'feliciter' | 'secouer' | 'menager';
export const MOTS_SEANCE: Record<MotSeance, string> = { feliciter: 'Le féliciter', secouer: 'Le secouer', menager: 'Le laisser souffler' };
export interface JoueurSeance { id: string; allure: Allure; /** Ce qu'on voit de lui, sans chiffre. */ vu: string }
export interface SeanceVue { type: Seance; presents: JoueurSeance[]; absents: string[]; annulee: boolean }
export interface VisiteSeance { date: string; parles: string[] }
/** On ne parle qu'à quelques joueurs par soir : après, l'entraîneur vous regarde de travers. */
export const MOTS_PAR_SOIR = 3;

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function seanceDuSoir(p: Partie): SeanceVue | null {
  const k = SOIRS.findIndex((s) => s.jour === weekday(p.date)), mois = Number(p.date.slice(5, 7));
  if (k < 0 || mois === 6 || mois === 7 || prochainRendezVous(p)?.date === p.date) return null;
  const type: Seance = p.mode === 'total' ? assurerTerrain(p).entrainement[k] ?? 'repos' : (['physique', 'tactique', 'opposition'] as const)[k]!;
  const travail = new Set(absentsTravail(p, p.date)), eff = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  const rng = Rng.fromSeed(`regard:${p.seed}:${p.date}`), pick = (l: string[]) => rng.pick(l);
  const presents = eff.filter((j) => !travail.has(j.id)).map((j): JoueurSeance => {
    const note = (j.morale - 60) * 0.6 + j.form * 4 - Math.max(0, j.fatigue - 30) * 0.7 + (rng.next() - 0.5) * 60;
    if (j.injuryDays > 0) return { id: j.id, allure: 'soin', vu: pick(['Il regarde les autres, une poche de glace sur la jambe.', 'Il trottine seul au bord du terrain.']) };
    if (note > 14) return { id: j.id, allure: 'fort', vu: pick(['Premier arrivé, premier sur chaque ballon.', 'Il court pour deux et encourage les autres.', 'Il recommence l’exercice alors que personne ne le lui demande.']) };
    if (note > -22) return { id: j.id, allure: 'normal', vu: pick(['Il fait le travail, sans bruit.', 'Il suit le rythme du groupe.', 'Sérieux, appliqué, rien à dire.']) };
    return { id: j.id, allure: 'traine', vu: j.fatigue > 45 ? pick(['Les mains sur les genoux, il cherche son souffle.', 'Il voudrait bien, mais les jambes ne suivent pas.'])
      : j.morale < 48 ? pick(['Il fixe le parking. La tête est ailleurs.', 'Il ne parle à personne et baisse les yeux.'])
        : pick(['Il raconte une blague dans le dos de l’entraîneur.', 'Il refait ses lacets pour la quatrième fois.']) };
  });
  return { type, presents, absents: eff.filter((j) => travail.has(j.id)).map((j) => j.id), annulee: terrainImpraticable(p) };
}

export function motsRestants(p: Partie): number {
  return p.visiteSeance?.date === p.date ? Math.max(0, MOTS_PAR_SOIR - p.visiteSeance.parles.length) : MOTS_PAR_SOIR;
}
export const dejaParle = (p: Partie, id: string): boolean => p.visiteSeance?.date === p.date && p.visiteSeance.parles.includes(id);

export function direSeance(p: Partie, id: string, mot: MotSeance): Resultat {
  const x = seanceDuSoir(p)?.presents.find((y) => y.id === id), j = p.players[id];
  if (!x || !j) return { ok: false, texte: 'Il n’est pas à l’entraînement ce soir.' };
  if (dejaParle(p, id)) return { ok: false, texte: 'Vous lui avez déjà parlé ce soir.' };
  if (!motsRestants(p)) return { ok: false, texte: 'L’entraîneur aimerait récupérer son groupe. Vous reviendrez.' };
  if (p.visiteSeance?.date !== p.date) p.visiteSeance = { date: p.date, parles: [] };
  p.visiteSeance!.parles.push(id);
  const moral = (n: number) => { j.morale = clamp(j.morale + n, 0, 100); }, forme = (n: number) => { j.form = clamp(Math.round((j.form + n) * 10) / 10, -5, 5); }, k = effetGeste(p, `seance:${id}`, 1);
  if (mot === 'feliciter') {
    if (x.allure === 'fort') { moral(4 * k); forme(0.2 * k); return { ok: true, texte: '« Merci. » Il repart en sprint. Trop vite, d’ailleurs.' }; }
    if (x.allure === 'traine') { moral(1 * k); forme(-0.2); return { ok: true, texte: '« Ah bon ? » Il n’en revient pas. L’entraîneur non plus.' }; }
    moral(2 * k); return { ok: true, texte: x.allure === 'soin' ? '« Ça fait plaisir que quelqu’un passe me voir. »' : '« Merci, je fais ce que je peux. »' };
  }
  if (mot === 'secouer') {
    if (x.allure === 'soin') { moral(-4); return { ok: true, texte: '« Je suis blessé… » Un silence. Vous regardez vos chaussures.' }; }
    if (x.allure !== 'traine') { moral(-3); return { ok: true, texte: '« Pardon ? » Il donnait déjà ce qu’il avait. Il est vexé.' }; }
    if (j.fatigue > 45) { moral(-4); return { ok: true, texte: '« Je suis cuit, moi. » Il n’avait pas besoin d’un reproche, mais de repos.' }; }
    if (j.morale < 48) { moral(-3); return { ok: true, texte: 'Il hausse les épaules. Ce soir, le problème n’était pas dans les jambes.' }; }
    forme(0.5 * k); return { ok: true, texte: '« Compris. » Il range ses blagues et gagne trois duels de suite.' };
  }
  if (x.allure === 'traine' && j.fatigue > 45) { j.fatigue = clamp(j.fatigue - 12, 0, 100); moral(2 * k); return { ok: true, texte: '« Vraiment ? Merci. » Il s’assied, enfin. Il sera plus frais au match.' }; }
  if (x.allure === 'traine' && j.morale < 48) { moral(4 * k); return { ok: true, texte: '« C’est un peu compliqué à la maison. » Il parle cinq minutes. Ça va déjà mieux.' }; }
  if (x.allure === 'soin') { moral(1 * k); return { ok: true, texte: '« Je ne fais que ça, souffler. » Il sourit quand même.' }; }
  forme(-0.1); return { ok: true, texte: x.allure === 'traine' ? '« Avec plaisir ! » Il est déjà sous la douche.' : '« Non non, je continue. » Il voulait s’entraîner.' };
}
