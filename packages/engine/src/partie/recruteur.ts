/**
 * Faire suivre un joueur : chaque semaine quelqu'un du club retourne le voir, et le portrait se précise. Il peut se tromper, surtout au début ;
 * plus le recruteur est bon, plus vite il voit juste. Au bout de deux passages, il rapporte trois actions filmées.
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { playerAbility, POSITION_WEIGHTS } from '../world/positions.ts';
import { levier } from './acquis.ts';
import type { AttributeKey, Player } from '../world/types.ts';
import { enPro } from './grandclub.ts';
import { assurerMercato } from './mercato.ts';
import { CARACTERES_JOUEUR, caractereJoueur } from './mots.ts';
import { effetStaff, responsableDe } from './responsables.ts';
import type { Partie } from './types.ts';
import { mouvement, peutPayer, type Resultat } from './vie.ts';

export interface Suivi { depuis: string; prochain: string; passages: number; /** Ce que le recruteur se trompe toujours à propos de ce joueur. */ biais: number; somme: number; fini?: boolean }
export const PASSAGES_MAX = 5;
const VU: Record<AttributeKey, [string, string]> = {
  finishing: ['Il marque sur la moindre occasion', 'Devant le but, il s’affole'], passing: ['Il voit et fait la bonne passe', 'Une passe sur deux part à l’adversaire'], dribbling: ['Il élimine son homme', 'Il perd le ballon dès qu’on le presse'], tackling: ['Il gagne ses duels', 'Il se jette, et il est battu'],
  marking: ['Il ne lâche jamais son homme', 'Il oublie son homme dans la surface'], heading: ['Il prend tout de la tête', 'Il ne saute pas'], pace: ['Personne ne le rattrape', 'Il est lent, et ça se voit'], stamina: ['Il court encore à la dernière minute', 'Il n’a plus de jambes après une heure'],
  strength: ['On ne le bouge pas', 'On le bouscule trop facilement'], positioning: ['Toujours bien placé', 'Souvent mal placé'], vision: ['Il voit le jeu avant les autres', 'Il lève rarement la tête'], composure: ['Il garde son calme', 'Il panique ballon au pied'], goalkeeping: ['Il sauve des ballons impossibles', 'Il lâche des ballons faciles'],
};
export const vuDe = (k: AttributeKey, bon: boolean): string => VU[k][bon ? 0 : 1];
const lesAttributs = (j: Player): AttributeKey[] => (Object.keys(POSITION_WEIGHTS[j.position]) as AttributeKey[]).sort((a, b) => j.attributes[b] - j.attributes[a] || (a < b ? -1 : 1));

/** Combien de joueurs on peut faire suivre à la fois. */
export const suivisMax = (p: Partie): number => (enPro(p) ? 4 : 2) + (responsableDe(p, 'recruteur') ? 1 : 0) + (levier(p, 'recrutement') >= 0.2 ? 1 : 0);
export const suiviDe = (p: Partie, id: string): Suivi | null => p.suivis?.[id] ?? null;
export const suivisEnCours = (p: Partie): number => Object.values(p.suivis ?? {}).filter((s) => !s.fini).length;
export const nomRecruteur = (p: Partie): string => responsableDe(p, 'recruteur')?.nom ?? (enPro(p) ? 'Votre recruteur' : 'Un ancien du club');
export const coutPassage = (p: Partie, id: string): number => { const c = assurerMercato(p).candidats.find((x) => x.playerId === id); return enPro(p) ? 250 : (c?.distanceKm ?? 0) > 25 ? 20 : 10; };

export function faireSuivre(p: Partie, id: string): Resultat {
  const c = assurerMercato(p).candidats.find((x) => x.playerId === id), j = p.players[id];
  if (!c || !j) return { ok: false, texte: 'Ce joueur n’est plus sur la liste.' };
  if (suiviDe(p, id)) return { ok: false, texte: 'On le suit déjà.' };
  if (suivisEnCours(p) >= suivisMax(p)) return { ok: false, texte: `On ne peut suivre que ${suivisMax(p)} joueurs à la fois.` };
  if (!peutPayer(p, coutPassage(p, id))) return { ok: false, texte: 'La caisse ne permet même pas l’essence.' };
  const r = Rng.fromSeed(`suivre-joueur:${p.seed}:${id}`);
  (p.suivis ??= {})[id] = { depuis: p.date, prochain: addDays(p.date, 3), passages: 0, biais: r.normal(0, 0.75 * (1 - 0.75 * effetStaff(p, 'recruteur'))), somme: 0 };
  c.suivi = p.date;
  return { ok: true, texte: `${nomRecruteur(p)} ira voir ${j.lastName} chaque semaine. Premier rapport dans trois jours.` };
}
export function arreterSuivi(p: Partie, id: string): void { if (p.suivis) { delete p.suivis[id]; if (!Object.keys(p.suivis).length) delete p.suivis; } }

/** Chaque jour : ceux qu'on suit sont revus une fois par semaine. */
export function suivisJour(p: Partie): void {
  if (!p.suivis) return;
  for (const [id, s] of Object.entries(p.suivis)) {
    const c = assurerMercato(p).candidats.find((x) => x.playerId === id), j = p.players[id];
    if (!c || !j || c.refus) { arreterSuivi(p, id); continue; }
    if (s.fini || s.prochain > p.date || !peutPayer(p, coutPassage(p, id))) continue;
    const r = Rng.fromSeed(`passage:${p.seed}:${id}:${s.passages}`), k = 1 - 0.55 * effetStaff(p, 'recruteur');
    mouvement(p, 'transferts', -coutPassage(p, id)); s.passages++; s.prochain = addDays(p.date, 7); s.somme += s.biais + r.normal(0, 1.1 * k); c.suivi = p.date;
    if (c.essai == null) c.flou = Math.round((s.somme / s.passages) * 100) / 100;
    if (s.passages >= PASSAGES_MAX) s.fini = true;
    if (s.passages === 2 || s.fini) p.nouvelles.push({ date: p.date, type: 'club', texte: s.fini ? `Le rapport sur ${j.firstName} ${j.lastName} est complet : cinq matchs, vus du bord du terrain.` : `${nomRecruteur(p)} a filmé ${j.firstName} ${j.lastName} : trois actions à regarder.` });
  }
}

export type Rubrique = 'niveau' | 'fort' | 'faible' | 'caractere' | 'avenir';
export interface LigneSuivi { rubrique: Rubrique; titre: string; texte: string | null; /** Encore une seule impression : il peut se tromper. */ douteux: boolean }
/** L'écart encore possible sur le niveau, en étoiles de part et d'autre. */
export const precision = (p: Partie, id: string): number => { const s = suiviDe(p, id), c = assurerMercato(p).candidats.find((x) => x.playerId === id); return c?.essai != null ? 0.2 : !s?.passages ? 1.6 : Math.round((0.35 + 0.95 / Math.sqrt(s.passages)) * (1 - 0.4 * effetStaff(p, 'recruteur')) * 10) / 10; };

/** Le rapport se remplit passage après passage. Une ligne sur cinq ou six est fausse ; les derniers passages en corrigent une partie. */
export function rapport(p: Partie, id: string): LigneSuivi[] {
  const j = p.players[id]!, n = suiviDe(p, id)?.passages ?? 0, l = lesAttributs(j), k = 1 - 0.8 * effetStaff(p, 'recruteur');
  const faux = (q: Rubrique, vuAu: number) => Rng.fromSeed(`erreur:${p.seed}:${id}:${q}`).chance(0.24 * k * (n - vuAu >= 2 ? 0.35 : 1));
  const fort = faux('fort', 2) ? l[2]! : l[0]!, faible = faux('faible', 3) ? l[Math.max(1, l.length - 3)]! : l.at(-1)!, marge = j.potential - playerAbility(j) + (faux('avenir', 5) ? (j.potential - playerAbility(j) > 2 ? -2 : 2.5) : 0);
  const c = caractereJoueur(p, id), mots: Record<string, string> = { reserve: 'il parle peu, il écoute', fier: 'il aime qu’on parle de lui', meneur: 'les autres le suivent', insouciant: 'il arrive en retard, et en riant', anxieux: 'un rien le fait douter' };
  return [
    { rubrique: 'niveau', titre: 'Niveau', texte: n >= 1 ? (n === 1 ? 'Une première impression, rien de plus.' : n < 4 ? 'L’idée se précise.' : 'Vu assez souvent pour être sûr.') : null, douteux: n < 3 },
    { rubrique: 'fort', titre: 'Son atout', texte: n >= 2 ? `${vuDe(fort, true)}.` : null, douteux: n < 4 },
    { rubrique: 'faible', titre: 'Son défaut', texte: n >= 3 ? `${vuDe(faible, false)}.` : null, douteux: n < 5 },
    { rubrique: 'caractere', titre: 'Caractère', texte: n >= 4 ? `${CARACTERES_JOUEUR[c]} : ${mots[c]}.` : null, douteux: false },
    { rubrique: 'avenir', titre: 'Avenir', texte: n >= 5 ? (marge > 3 ? 'Il ira bien plus haut.' : marge > 1.2 ? 'Il peut encore progresser.' : 'Il est déjà à son meilleur niveau.') : null, douteux: false },
  ];
}

/* ---------- Trois actions filmées ---------- */
export type Geste = 'tir' | 'tete' | 'course' | 'dribble' | 'passe' | 'tacle' | 'arret';
export interface Extrait { titre: string; geste: Geste; ok: boolean; minute: number; texte: string }
const GESTE: Record<AttributeKey, Geste> = { finishing: 'tir', heading: 'tete', pace: 'course', stamina: 'course', dribbling: 'dribble', passing: 'passe', vision: 'passe', composure: 'passe', tackling: 'tacle', marking: 'tacle', strength: 'tacle', positioning: 'tacle', goalkeeping: 'arret' };
/** Une vidéo existe après deux passages, ou tout de suite pour un joueur d'une division filmée. */
export const videoPrete = (p: Partie, id: string): boolean => { const c = assurerMercato(p).candidats.find((x) => x.playerId === id); return !!c && !!p.players[id] && (!!c.vuAmical || (suiviDe(p, id)?.passages ?? 0) >= 2 || (c.origine !== null && c.niveauOrigine <= 2)); };
export function extraits(p: Partie, id: string): Extrait[] {
  const j = p.players[id]!, l = lesAttributs(j), r = Rng.fromSeed(`extraits:${p.seed}:${id}`), gardien = j.position === 'GK', bon = gardien ? 'goalkeeping' as const : l[0]!, bas = l.at(-1)!, force = p.pyramid.clubs[p.clubId]!.strength;
  const g1 = GESTE[bon], duel: Geste = gardien ? 'arret' : j.attributes.tackling >= j.attributes.dribbling ? 'tacle' : 'dribble', val = gardien ? j.attributes.goalkeeping : j.attributes[duel === 'tacle' ? 'tackling' : 'dribbling'], gagne = r.chance(Math.max(0.15, Math.min(0.9, 0.55 + (val - force) * 0.09)));
  const m = [r.int(6, 28), r.int(31, 58), r.int(62, 88)];
  return [
    { titre: 'Sa meilleure action', geste: g1, ok: true, minute: m[0]!, texte: vuDe(bon, true) + '.' },
    { titre: 'Un duel', geste: duel, ok: gagne, minute: m[1]!, texte: gardien ? (gagne ? 'Seul face à l’attaquant, il ne recule pas.' : 'Seul face à l’attaquant, il part trop tôt.') : gagne ? 'Un contre un : il passe, et il garde le ballon.' : 'Un contre un : l’autre a été plus malin.' },
    { titre: 'Une erreur', geste: gardien ? 'arret' : GESTE[bas], ok: false, minute: m[2]!, texte: vuDe(bas, false) + '.' },
  ];
}
