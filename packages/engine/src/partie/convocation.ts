/**
 * Convoquer un joueur au bureau : le rassurer, le recadrer ou parler d'avenir. Ce qui marche dépend de ce qui le travaille et de son caractère,
 * et il se souvient de ce qu'on lui a dit la dernière fois : une promesse tenue ouvre la porte, une promesse oubliée la ferme.
 */
import { addDays, daysBetween } from '../world/dates.ts';
import { effetGeste } from './gestes.ts';
import { enPro } from './grandclub.ts';
import { ageDe, assurerMercato, promettre, tempsDeJeu, tempsDepuisPromesse } from './mercato.ts';
import { caractereJoueur, type CaractereJoueur } from './mots.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';

export type Souci = 'jeu' | 'ami' | 'effort' | 'moral' | 'avenir' | 'bien';
export type Sujet = 'rassurer' | 'recadrer' | 'avenir';
export type Phrase = 'confiance' | 'chance' | 'calme' | 'ferme' | 'rester' | 'ouverte';
export const PHRASES: Record<Sujet, [Phrase, string, string][]> = {
  rassurer: [['confiance', '« Je compte sur vous. »', 'Sans rien promettre'], ['chance', '« Vous aurez votre chance. »', 'Une promesse à tenir']],
  recadrer: [['calme', '« J’attends plus de vous. »', 'Calmement'], ['ferme', '« Ça ne peut plus durer. »', 'Porte fermée']],
  avenir: [['rester', '« Je vous vois ici longtemps. »', 'Il s’en souviendra'], ['ouverte', '« Si vous voulez partir, partez. »', 'Il cherchera un autre club']],
};
export interface Entretien { date: string; phrase: Phrase; /** Le jeu de jambes d'alors, pour mesurer la suite. */ forme: number }
export type Convocations = Record<string, Entretien[]>;
export type Reaction = 'content' | 'froid' | 'vexe' | 'parti';
export interface Reponse { reaction: Reaction; texte: string; moral: number }
export const JOURS_ENTRE = 12;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Pourquoi il ne peut pas venir, ou null. Chacun son délai : en voir un n'empêche pas d'en voir un autre. */
export function empechementBureau(p: Partie, id: string): string | null {
  const der = p.convocations?.[id]?.at(-1);
  if (!(p.squads[p.clubId] ?? []).includes(id)) return 'Il n’est plus au club.';
  return der && addDays(der.date, JOURS_ENTRE) > p.date ? `Vous l’avez vu ${daysBetween(der.date, p.date) < 1 ? 'aujourd’hui' : `il y a ${daysBetween(der.date, p.date)} jour${daysBetween(der.date, p.date) > 1 ? 's' : ''}`}.` : null;
}
/** Ce qui le travaille vraiment. */
export function souciDe(p: Partie, id: string): Souci {
  const j = p.players[id]!; if (p.groupes?.suivre?.id === id) return 'ami';
  if (p.matchs.length >= 4 && tempsDeJeu(p, id) < 0.28 && j.injuryDays <= 0) return 'jeu';
  if (j.form <= -1.8) return 'effort';
  if (j.morale < 45) return 'moral';
  const fin = p.pro?.contrats[id]?.fin; if (fin && daysBetween(p.date, fin) < 200) return 'avenir';
  return 'bien';
}
/** Ce qu'il a retenu du dernier entretien. */
export function souvenirDe(p: Partie, id: string): { texte: string; bon: boolean } | null {
  const e = p.convocations?.[id]?.at(-1), j = p.players[id]!; if (!e) return null;
  if (e.phrase === 'chance') { const t = tempsDepuisPromesse(p, id); if (t.matchs < 3) return null; return t.part >= 0.3 ? { texte: '« Vous m’aviez promis ma chance. Je l’ai eue. »', bon: true } : { texte: `« Vous m’aviez promis ma chance. ${t.matchs} matchs plus tard, je connais surtout le banc. »`, bon: false }; }
  if (e.phrase === 'rester') return { texte: '« La dernière fois, vous me voyiez ici longtemps. J’ai gardé ça en tête. »', bon: true };
  if (e.phrase === 'ouverte') return { texte: '« La dernière fois, vous m’avez montré la porte. »', bon: false };
  if (e.phrase === 'calme' || e.phrase === 'ferme') return j.form > e.forme + 0.8 ? { texte: '« J’ai repensé à ce que vous m’aviez dit. Ça se voit, non ? »', bon: true } : e.phrase === 'ferme' ? { texte: '« Vous n’allez pas encore crier ? »', bon: false } : null;
  return null;
}
const ENTREE: Record<Souci, Record<'doux' | 'fort', string>> = {
  jeu: { doux: '« Je m’entraîne comme les autres… mais le samedi, je regarde. »', fort: '« Vous savez combien de minutes j’ai jouées ? Moi, je sais. »' },
  ami: { doux: '« Depuis qu’il est parti, ce n’est plus pareil ici. »', fort: '« Vous avez laissé partir mon meilleur ami. Pourquoi je resterais ? »' },
  effort: { doux: '« Je sais que je ne suis pas bon en ce moment. »', fort: '« Si c’est pour mes derniers matchs, tout le monde peut être moins bien. »' },
  moral: { doux: '« Ça va, ça va. » Il n’a pas l’air d’aller.', fort: '« Honnêtement ? Je viens sans envie. »' },
  avenir: { doux: '« Mon contrat se termine bientôt. Je ne sais pas trop quoi penser. »', fort: '« Mon contrat se termine. D’autres clubs appellent, vous savez. »' },
  bien: { doux: '« J’ai fait quelque chose de mal ? »', fort: '« Vous vouliez me voir ? Tout va bien, de mon côté. »' },
};
export const motEntree = (p: Partie, id: string): string => ENTREE[souciDe(p, id)][['fier', 'meneur'].includes(caractereJoueur(p, id)) ? 'fort' : 'doux'];

/** Effet sur le moral, selon ce qui le travaille. */
const TABLE: Record<Phrase, Record<Souci, number>> = {
  confiance: { jeu: 1, ami: 3, effort: 3, moral: 8, avenir: 3, bien: 3 }, chance: { jeu: 10, ami: 2, effort: 1, moral: 5, avenir: 3, bien: 2 },
  calme: { jeu: -4, ami: -4, effort: -1, moral: -4, avenir: -3, bien: -3 }, ferme: { jeu: -9, ami: -10, effort: -5, moral: -10, avenir: -7, bien: -8 },
  rester: { jeu: 1, ami: 8, effort: 3, moral: 5, avenir: 9, bien: 5 }, ouverte: { jeu: -4, ami: -6, effort: -9, moral: -8, avenir: -8, bien: -10 },
};
const PENTE: Record<CaractereJoueur, Partial<Record<Phrase, number>>> = {
  reserve: { confiance: 2, ferme: -3 }, fier: { confiance: 1, calme: -2, ferme: -4, rester: 2 }, meneur: { calme: 2, ferme: 2, confiance: 1 }, insouciant: { ferme: 5, calme: 1, confiance: -1 }, anxieux: { confiance: 3, ferme: -5, chance: 1 },
};
export function convoquer(p: Partie, id: string, phrase: Phrase): Reponse | null {
  if (empechementBureau(p, id)) return null;
  const j = p.players[id]!, s = souciDe(p, id), c = caractereJoueur(p, id), m = souvenirDe(p, id), brut = TABLE[phrase][s] + (PENTE[c][phrase] ?? 0) + (m ? (m.bon ? 2 : -4) : 0), k = effetGeste(p, `convoquer:${id}`, 1);
  // Un compliment s'use à force d'être répété ; un reproche, non.
  const moral = Math.round(brut > 0 ? brut * k : brut), recadre = phrase === 'calme' || phrase === 'ferme';
  j.morale = clamp(j.morale + moral, 0, 100);
  if (recadre && s === 'effort') j.form = clamp(Math.round((j.form + (phrase === 'ferme' ? 1.4 : 0.9) + (moral > -3 ? 0.4 : 0)) * 10) / 10, -5, 5);
  if (recadre && s !== 'effort' && phrase === 'ferme') { const v = assurerVestiaire(p); v.ambiance = Math.max(0, v.ambiance - 2); }
  if (phrase === 'chance' && p.mercato?.promesses[id] !== 'titulaire') promettre(p, id, 'rotation');
  if (phrase === 'rester' && p.groupes?.suivre?.id === id && moral > 0) delete p.groupes.suivre;
  if (phrase === 'ouverte') { if (enPro(p)) j.transferListed = true; else { const d = assurerMercato(p).departs; if (!d.some((x) => x.playerId === id)) d.push({ playerId: id, raison: 'ambition' }); } if (p.groupes?.suivre?.id === id) delete p.groupes.suivre; }
  const l = (p.convocations ??= {})[id] ??= []; l.push({ date: p.date, phrase, forme: j.form }); if (l.length > 4) l.shift();
  for (const x of Object.keys(p.convocations)) if (!p.players[x]) delete p.convocations[x];
  const reaction: Reaction = phrase === 'ouverte' ? 'parti' : moral >= 3 ? 'content' : moral <= -5 ? 'vexe' : 'froid', jeune = ageDe(j, p.date) <= 21;
  return { reaction, moral, texte: mot(phrase, s, reaction, jeune) };
}
function mot(f: Phrase, s: Souci, r: Reaction, jeune: boolean): string {
  if (r === 'parti') return 'Il se lève. « Au moins, c’est clair. » La porte se referme doucement. C’est pire.';
  if (r === 'content') return f === 'chance' ? '« Merci. Je serai prêt. » Il note la date dans sa tête, vous le voyez faire.' : f === 'rester' ? (s === 'ami' ? '« Vous avez raison. Il me l’a dit aussi, de rester. » Il souffle un grand coup.' : 'Il sourit pour la première fois. « Ma famille est bien, ici. »')
    : f === 'confiance' ? (jeune ? 'Il rougit jusqu’aux oreilles. « Je ne vous décevrai pas. »' : 'Il se redresse sur sa chaise. « Ça fait du bien à entendre. »') : 'Il hoche la tête. « C’est juste. »';
  if (r === 'vexe') return f === 'ferme' ? (s === 'effort' ? 'Il serre les dents. « Vous verrez samedi. »' : '« Mais qu’est-ce que j’ai fait ? » Il regarde le mur jusqu’à la fin.') : '« J’ai compris. » Il n’a surtout pas compris pourquoi.';
  return f === 'confiance' && s === 'jeu' ? '« Merci. Mais ça ne me fait pas jouer. »' : f === 'calme' && s === 'effort' ? '« D’accord. Je vais m’y remettre. » Il n’a pas discuté.' : f === 'chance' ? '« On verra bien. » Il a déjà entendu ça ailleurs.' : f === 'ferme' ? 'Il encaisse sans un mot, puis vous tend la main.' : '« D’accord, président. » Difficile de savoir ce qu’il pense.';
}
/** Il part alors qu'on lui avait promis un avenir ici : les autres l'ont entendu aussi. */
export function promesseAvenir(p: Partie, id: string): boolean { const e = p.convocations?.[id]?.at(-1); return e?.phrase === 'rester' && daysBetween(e.date, p.date) < 240; }
