/**
 * Le centre d'entraînement : un second site, dès la nationale. On choisit un terrain, on y pose ses bâtiments un par un,
 * et ce qu'on met à côté de quoi compte. Tout se sent ensuite : blessés, récupération, jeunes, préparation des matchs.
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { bouger, type Levier, type Mensuel } from './acquis.ts';
import type { Partie } from './types.ts';
import { debutDeMois, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type LieuCentre = 'gare' | 'campagne' | 'friche';
export type Batiment = 'herbe' | 'synthe' | 'muscu' | 'soins' | 'jeunes' | 'table';
export type Matinee = 'duel' | 'jeu' | 'repos';
export interface EtatCentre { lieu: LieuCentre; depuis: string; places: (Batiment | null)[]; travaux: { b: Batiment; place: number; debut: string; fin: string }[]; /** Mois sans pouvoir le payer. */ ferme?: true; matin?: { date: string; quoi: Matinee; jusqua: string } }
const NON: Resultat = { ok: false, texte: 'Ce n’est pas possible maintenant.' };
export const NIVEAU_CENTRE = 5;
export const PLACES_CENTRE = 6;
const ECH: Record<number, number> = { 1: 1, 2: .45, 3: .25, 4: .18, 5: .12 };
const cher = (p: Partie, milliers: number): number => { const x = milliers * 1_000 * (ECH[niveau(p)] ?? .1), pas = x >= 100_000 ? 5_000 : x >= 10_000 ? 1_000 : 100; return Math.round(x / pas) * pas; };
type Effets = { leviers?: Partial<Record<Levier, number>>; mois?: Partial<Record<Mensuel, number>> };
export const LIEUX_CENTRE: Record<LieuCentre, Effets & { nom: string; effet: string; prix: number; duree: number }> = {
  gare: { nom: 'Près de la gare', effet: 'Les gamins viennent en train : plus d’inscrits. Les voisins vous entendent.', prix: 420, duree: 1, mois: { enfants: 1, commune: -.3 } },
  campagne: { nom: 'À la campagne', effet: 'Le moins cher. On y récupère mieux, mais c’est loin pour tout le monde.', prix: 180, duree: 1, leviers: { recuperation: .1 }, mois: { vestiaire: -.4 } },
  friche: { nom: 'La vieille usine', effet: 'Les patrons du coin applaudissent. Le sol est à nettoyer : chaque chantier est plus long.', prix: 260, duree: 1.4, leviers: { sponsors: .05 }, mois: { commune: .4 } },
};
export const BATIMENTS: Record<Batiment, Effets & { nom: string; effet: string; prix: number; jours: number; max: number }> = {
  herbe: { nom: 'Terrain en herbe', effet: 'Des matchs mieux préparés, et la pelouse du stade souffle', prix: 300, jours: 100, max: 2, leviers: { preparation: .2 }, mois: { terrain: 1 } },
  synthe: { nom: 'Synthétique', effet: 'On s’entraîne même sous la neige, les jeunes aussi', prix: 480, jours: 80, max: 2, leviers: { preparation: .15 }, mois: { jeunes: .5 } },
  muscu: { nom: 'Salle de force', effet: 'Des corps qui cassent moins longtemps', prix: 260, jours: 60, max: 1, leviers: { blessures: .1 } },
  soins: { nom: 'Pavillon des soins', effet: 'Les blessés reviennent plus tôt, les jambes aussi', prix: 340, jours: 75, max: 1, leviers: { blessures: .12, recuperation: .12 } },
  jeunes: { nom: 'Maison des jeunes', effet: 'Des chambres et des bureaux d’école : les jeunes montent plus vite', prix: 620, jours: 150, max: 1, mois: { jeunes: 1, enfants: 1 } },
  table: { nom: 'La cantine', effet: 'On mange ensemble, et mieux', prix: 180, jours: 50, max: 1, leviers: { recuperation: .1 }, mois: { vestiaire: .6 } },
};
export const LISTE_BATIMENTS = Object.keys(BATIMENTS) as Batiment[];
/** Côte à côte, certains bâtiments s'aident. */
export const VOISINS_CENTRE: (Effets & { a: Batiment[]; b: Batiment[]; dit: string })[] = [
  { a: ['soins'], b: ['herbe', 'synthe'], dit: 'Le kiné voit le terrain depuis sa table', leviers: { blessures: .06 } },
  { a: ['muscu'], b: ['soins'], dit: 'Une seule porte entre la force et les soins', leviers: { recuperation: .06 } },
  { a: ['jeunes'], b: ['table'], dit: 'Les jeunes mangent à deux pas de leur lit', mois: { jeunes: .5 } },
  { a: ['jeunes'], b: ['synthe'], dit: 'La lumière du synthétique reste allumée le soir', mois: { jeunes: .5 } },
];
const touche = (i: number, j: number): boolean => Math.abs(i % 3 - j % 3) + Math.abs(Math.floor(i / 3) - Math.floor(j / 3)) === 1;
export const centrePossible = (p: Partie): boolean => niveau(p) <= NIVEAU_CENTRE && !p.centre && !p.bacASable;
export const prixLieu = (p: Partie, l: LieuCentre): number => cher(p, LIEUX_CENTRE[l].prix);
export const prixBatiment = (p: Partie, b: Batiment): number => cher(p, BATIMENTS[b].prix);
export const joursBatiment = (p: Partie, b: Batiment): number => Math.round(BATIMENTS[b].jours * (p.centre ? LIEUX_CENTRE[p.centre.lieu].duree : 1));
export function acheterLieu(p: Partie, l: LieuCentre): Resultat {
  if (!centrePossible(p)) return NON; const c = prixLieu(p, l); if (!peutPayer(p, c)) return { ok: false, texte: 'La caisse dit non, et elle a raison.' }; mouvement(p, 'travaux', -c); p.centre = { lieu: l, depuis: p.date, places: Array.from({ length: PLACES_CENTRE }, () => null), travaux: [] };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club achète un terrain : ${LIEUX_CENTRE[l].nom.toLowerCase()}. Le centre d’entraînement commence par six carrés de boue.` }); return { ok: true, texte: 'Six carrés de boue, et ils sont à vous.' };
}
export const batimentsDe = (p: Partie, b: Batiment): number => (p.centre ? p.centre.places.filter((x) => x === b).length + p.centre.travaux.filter((x) => x.b === b).length : 0);
/** Chaque carré a son propre chantier : on peut en ouvrir plusieurs à la fois. */
export function batirCentre(p: Partie, place: number, b: Batiment): Resultat {
  const c = p.centre; if (!c || place < 0 || place >= PLACES_CENTRE || c.places[place] || c.travaux.some((x) => x.place === place) || batimentsDe(p, b) >= BATIMENTS[b].max) return NON; const x = prixBatiment(p, b); if (!peutPayer(p, x)) return { ok: false, texte: 'La caisse dit non, et elle a raison.' };
  mouvement(p, 'travaux', -x); c.travaux.push({ b, place, debut: p.date, fin: addDays(p.date, joursBatiment(p, b)) }); return { ok: true, texte: `${BATIMENTS[b].nom} : la première pelle est la vôtre. Les suivantes ont un moteur.` };
}
export const voisinsCentre = (places: (Batiment | null)[]) => VOISINS_CENTRE.filter((v) => places.some((x, i) => x && v.a.includes(x) && places.some((y, j) => y && v.b.includes(y) && touche(i, j))));
export const entretienCentre = (p: Partie): number => (p.centre ? Math.round((prixLieu(p, p.centre.lieu) * .001 + p.centre.places.reduce((s, b) => s + (b ? prixBatiment(p, b) * .006 : 0), 0)) / 10) * 10 : 0);
const effetsCentre = (p: Partie): Effets[] => { const c = p.centre; if (!c || c.ferme) return []; const l = c.places.filter((x): x is Batiment => !!x); return l.length ? [LIEUX_CENTRE[c.lieu], ...l.map((b) => BATIMENTS[b]), ...voisinsCentre(c.places)] : []; };
const MATIN: Record<Matinee, Partial<Record<Levier, number>>> = { duel: { preparation: .25, recuperation: -.1 }, jeu: { preparation: .15 }, repos: { recuperation: .25 } };
export function levierCentre(p: Partie, l: Levier): number { if (!p.centre) return 0; const m = p.centre.matin; return effetsCentre(p).reduce((s, e) => s + (e.leviers?.[l] ?? 0), 0) + (m && m.jusqua >= p.date ? MATIN[m.quoi][l] ?? 0 : 0); }

/* ---------- La matinée du président ---------- */
export const MATINEES: Record<Matinee, { nom: string; effet: string; faut: Batiment[]; apres: string[] }> = {
  duel: { nom: 'Des duels', effet: 'Prêts à mordre, un peu entamés', faut: ['herbe', 'synthe'], apres: ['Deux tacles, trois excuses. L’entraîneur sourit, c’est rare.', 'Le capitaine a taclé l’adjoint. Sans excuse.'] },
  jeu: { nom: 'Le ballon', effet: 'Le jeu se règle', faut: ['herbe', 'synthe'], apres: ['Vingt passes de suite. La vingt et unième vous était destinée. Vous l’avez ratée.', 'Un petit pont sur le gardien. Il l’a très mal pris.'] },
  repos: { nom: 'Des soins', effet: 'Les jambes se refont avant le match', faut: ['soins', 'table'], apres: ['Le bain froid est à huit degrés. Vous avez trempé un doigt, par solidarité.', 'Silence complet, onze joueurs, onze siestes.'] },
};
/** Une matinée par semaine : ce qu'on y travaille vaut jusqu'au match suivant (six jours). */
export const matineePossible = (p: Partie): boolean => { const c = p.centre; return !!c && !c.ferme && (Object.keys(MATINEES) as Matinee[]).some((m) => MATINEES[m].faut.some((b) => c.places.includes(b))) && !(c.matin && addDays(c.matin.date, 7) > p.date); };
export const matineesOuvertes = (p: Partie): Matinee[] => (Object.keys(MATINEES) as Matinee[]).filter((m) => MATINEES[m].faut.some((b) => p.centre?.places.includes(b)));
export function passerMatinee(p: Partie, quoi: Matinee): Resultat { if (!matineePossible(p) || !matineesOuvertes(p).includes(quoi)) return NON; p.centre!.matin = { date: p.date, quoi, jusqua: addDays(p.date, 6) }; bouger(p, 'vestiaire', 1); return { ok: true, texte: Rng.fromSeed(`matin:${p.seed}:${p.date}`).pick(MATINEES[quoi].apres) }; }

export function centreJour(p: Partie): void {
  const c = p.centre; if (!c) return;
  for (const t of c.travaux.filter((x) => x.fin <= p.date)) { c.places[t.place] = t.b; p.nouvelles.push({ date: p.date, type: 'club', texte: `Au centre d’entraînement : ${BATIMENTS[t.b].nom.toLowerCase()}, c’est ouvert. ${BATIMENTS[t.b].effet}.` }); } c.travaux = c.travaux.filter((x) => x.fin > p.date);
  if (!debutDeMois(p.date)) return; const cout = entretienCentre(p); if (!cout) return;
  if (!peutPayer(p, cout)) { if (!c.ferme) p.nouvelles.push({ date: p.date, type: 'club', texte: 'La caisse ne paie plus le centre d’entraînement. Il ferme ce mois-ci, lumières éteintes.' }); c.ferme = true; return; }
  delete c.ferme; mouvement(p, 'frais fixes', -cout); const n: Partial<Record<Mensuel, number>> = {}; for (const e of effetsCentre(p)) for (const [k, v] of Object.entries(e.mois ?? {}) as [Mensuel, number][]) n[k] = (n[k] ?? 0) + v; for (const [k, v] of Object.entries(n) as [Mensuel, number][]) bouger(p, k, k === 'enfants' ? Math.round(v) : v);
}
