/**
 * Le tir du milieu : à la mi-temps, un supporter tiré au sort essaie de marquer depuis le rond central. Un partenaire offre
 * le lot. Le président choisit qui descend de la tribune, et donne le signal.
 */
import { matchHuisClos } from './huisclos.ts';
import { Rng } from '../rng.ts';
import { daysBetween } from '../world/dates.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { effetGeste } from './gestes.ts';
import { enPro, selonClub } from './grandclub.ts';
import { accorder } from './promenade.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVie, mouvement } from './vie.ts';
import type { MatchJoue, Partie } from './types.ts';

export interface TireurMilieu { id: string; nom: string; age: number; qui: string; /** Chance de base. */ adresse: number; coeur: number }
export interface TirMilieu { date: string; nom: string; reussi: boolean }
const JOURS_ENTRE = 27;
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

const partenaire = (p: Partie) => assurerVie(p).sponsors.filter((s) => !s.nature && !s.part);
/** Une fois par mois au plus, à domicile, quand un partenaire peut offrir le lot. */
export function tirMilieuPossible(p: Partie, m: MatchJoue): boolean {
  return m.homeId === p.clubId && !matchHuisClos(p, m) && partenaire(p).length > 0 && (!p.tirMilieu || daysBetween(p.tirMilieu.date, m.date) > JOURS_ENTRE);
}
export function preparerTirMilieu(p: Partie, m: MatchJoue): { lot: string; sponsor: string; tireurs: TireurMilieu[] } {
  const r = Rng.fromSeed(`milieu:${p.seed}:${m.date}`), s = r.pick(partenaire(p)), nom = (l: readonly string[]) => r.pick(l), pro = enPro(p);
  return {
    sponsor: s.nom, lot: pro ? r.pick(['une voiture pour un an', 'un voyage pour deux', 'un abonnement à vie']) : r.pick(['un jambon', 'un bon de 100 €', 'un vélo d’enfant', 'un abonnement pour la saison']),
    tireurs: [
      { id: 'enfant', nom: nom(['Louis', 'Emma', 'Noah', 'Mila', 'Sacha']), age: r.int(8, 11), qui: 'Vient à chaque match avec son grand-père.', adresse: 0.07, coeur: 3 },
      { id: 'ancien', nom: nom(['Marcel', 'Freddy', 'Guy', 'Roger']), age: r.int(61, 74), qui: selonClub(p, 'A joué en équipe première, il y a longtemps.', 'Abonné depuis quarante ans.'), adresse: 0.17, coeur: 2 },
      { id: 'sportif', nom: nom(['Kevin', 'Laura', 'Mehdi', 'Jessica', 'Bruno']), age: r.int(22, 34), qui: 'Joue le samedi, et le fait savoir.', adresse: 0.28, coeur: 1 },
    ],
  };
}
export interface ResultatMilieu { id: string; nom: string; reussi: boolean; texte: string }
/** Le tir lui-même : rien ne bouge dans la partie tant que le match n'est pas fini. `justesse` : de 0 à 1, le moment où le signal est donné. */
export function tirerMilieu(p: Partie, m: MatchJoue, id: string, justesse: number): ResultatMilieu | null {
  if (!tirMilieuPossible(p, m)) return null;
  const x = preparerTirMilieu(p, m), t = x.tireurs.find((y) => y.id === id); if (!t) return null;
  const reussi = Rng.fromSeed(`milieu-tir:${p.seed}:${m.date}:${id}`).next() < t.adresse + clamp(justesse, 0, 1) * 0.3, f = estPrenomFeminin(t.nom);
  return { id, nom: t.nom, reussi, texte: accorder(p, reussi ? `Dedans, du milieu du terrain ! ${t.nom} repart avec ${x.lot}, et la vidéo fait le tour ${selonClub(p, 'du village', 'du pays')}.` : t.id === 'enfant' ? `Le ballon s’arrête dans la surface. Toute la tribune applaudit ${t.nom} quand même.` : `À côté ! ${t.nom} salue la tribune, {il} s’en souviendra.`, f) };
}
/** Après le match : l'ambiance, les tickets vendus et la vidéo. */
export function reglerTirMilieu(p: Partie, m: MatchJoue, r: ResultatMilieu): string | null {
  if (p.tirMilieu?.date === m.date) return null;
  const s = assurerSupporters(p), v = assurerVie(p), coeur = preparerTirMilieu(p, m).tireurs.find((t) => t.id === r.id)?.coeur ?? 1;
  p.tirMilieu = { date: m.date, nom: r.nom, reussi: r.reussi };
  s.humeur = clamp(s.humeur + effetGeste(p, 'tir-milieu', r.reussi ? 1.5 + coeur : 0.5 + coeur * 0.3));
  const tickets = Math.round(v.derniereAffluence * selonClub(p, 0.5, 0.05)); if (tickets > 0) mouvement(p, 'événements', tickets);
  if (p.courrier && r.reussi) p.courrier.reseau.abonnes += Math.round(10 + v.derniereAffluence * 0.05);
  return tickets > 0 ? `Le tir du milieu a rapporté ${tickets.toLocaleString('fr-BE')} € de tickets.` : null;
}
