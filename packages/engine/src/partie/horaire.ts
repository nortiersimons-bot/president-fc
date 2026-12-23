/**
 * L'heure du match : chez les amateurs, le club qui reçoit peut demander à passer du dimanche après-midi au samedi soir
 * (ou l'inverse), si le visiteur est d'accord. Le public et la buvette n'y gagnent pas de la même façon.
 */
import { Rng } from '../rng.ts';
import { addDays, daysBetween, weekday } from '../world/dates.ts';
import { prochainMatchCoupe } from './coupes.ts';
import { lierContact, presidentDe, rencontrer } from './entourage.ts';
import { distance } from './mercato.ts';
import { estDerby } from './rivalites.ts';
import { assurerStade } from './stade.ts';
import type { Partie } from './types.ts';
import { ECHELLE, mouvement, niveau, peutPayer } from './vie.ts';

export type Quand = 'samedi' | 'dimanche';
export interface Horaire {
  annee: number; /** Rang de la journée dans le calendrier. */ k: number; adversaire: string;
  /** Demande refusée : le match reste à sa date. */ refus?: boolean;
  /** Date de la journée au calendrier, et date convenue pour notre match. */ base: string; date: string; quand: Quand;
  /** Clubs des environs qui jouent chez eux le jour qu'on a quitté. */ voisins: number;
}
export const HEURES_MATCH: Record<Quand, string> = { samedi: 'Samedi, 20 h', dimanche: 'Dimanche, 15 h' };
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const quandDe = (d: string): Quand | null => (weekday(d) === 6 ? 'samedi' : weekday(d) === 0 ? 'dimanche' : null);
const cherElle = (p: Partie, base: number) => Math.max(10, Math.round((base * Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45))) / 5) * 5);
const actif = (p: Partie): Horaire | null => { const h = p.horaire; return h && !h.refus && h.annee === p.pyramid.year ? h : null; };

/** La date à laquelle notre match de cette journée se joue vraiment. */
export function dateDuMatch(p: Partie, k: number, date: string): string {
  const r = p.reports?.find((x) => x.annee === p.pyramid.year && x.k === k && x.base === date);
  if (r) return r.date;
  const h = actif(p);
  return h && h.k === k && h.base === date ? h.date : date;
}
/** Ce que l'heure choisie change ce jour-là (rien quand le match est resté à sa place). */
export function effetHoraire(p: Partie, date: string, adversaire: string): { quand: Quand; public: number; buvette: number; lumiere: number } | null {
  const h = actif(p);
  if (!h || h.date !== date || h.adversaire !== adversaire) return null;
  const libre = 1 + Math.min(3, h.voisins) * 0.03;
  return h.quand === 'samedi' ? { quand: h.quand, public: 0.95 * libre, buvette: 1.24, lumiere: cherElle(p, 25) } : { quand: h.quand, public: 1.06 * libre, buvette: 0.9, lumiere: 0 };
}

export interface ChoixHoraire { k: number; adversaire: string; actuel: Quand; autre: Quand; date: string; nouvelle: string; voisins: number; voisinsAutre: number; repas: number; lumiere: number; derby: boolean }
/** Clubs à moins de dix kilomètres qui reçoivent ce jour-là : le public du coin se partage. */
function voisinsQuiRecoivent(p: Partie, date: string, adversaire: string): number {
  let n = 0;
  for (const rounds of Object.values(p.pyramid.rounds)) for (const r of rounds) {
    if (r.date !== date) continue;
    for (const m of r.matches) if (m[0] !== p.clubId && m[0] !== adversaire && !p.pyramid.clubs[m[0]]?.reserveOf && distance(p, p.clubId, m[0]) <= 10) n++;
  }
  return n;
}
/** Le prochain match à domicile, s'il est encore temps d'en changer l'heure. */
export function horairePossible(p: Partie): ChoixHoraire | null {
  if (niveau(p) <= 2 || p.comite?.fin) return null;
  const rounds = p.pyramid.rounds[p.seriesId] ?? [], k = rounds.findIndex((r) => r.date > p.date && r.matches.some((m) => (m[0] === p.clubId || m[1] === p.clubId) && m[2] < 0));
  // Les deux dernières journées se jouent partout à la même heure.
  if (k < 0 || k >= rounds.length - 2) return null;
  const r = rounds[k]!, m = r.matches.find((x) => x[0] === p.clubId), jours = daysBetween(p.date, r.date), actuel = quandDe(r.date);
  if (!m || !actuel || jours < 4 || jours > 16 || (p.horaire?.annee === p.pyramid.year && p.horaire.k === k)) return null;
  const autre: Quand = actuel === 'samedi' ? 'dimanche' : 'samedi', nouvelle = addDays(r.date, autre === 'samedi' ? -1 : 1), coupe = prochainMatchCoupe(p);
  if (autre === 'samedi' && assurerStade(p).installations.eclairage.niveau < 1) return null;
  if (coupe && Math.abs(daysBetween(coupe.date, nouvelle)) < 3) return null;
  return { k, adversaire: m[1], actuel, autre, date: r.date, nouvelle, voisins: voisinsQuiRecoivent(p, r.date, m[1]), voisinsAutre: voisinsQuiRecoivent(p, nouvelle, m[1]), repas: cherElle(p, 90), lumiere: cherElle(p, 25), derby: estDerby(p, m[1]) };
}
/** Chances que le visiteur accepte : on s'entend bien, il n'habite pas loin, et un souper d'après-match aide. */
export function chancesHoraire(p: Partie, c: ChoixHoraire, repas: boolean): number {
  const lien = p.entourage?.liens[`club:${c.adversaire}`] ?? 50;
  return clamp(0.6 + (lien - 50) / 90 + (repas ? 0.25 : 0) - (c.derby ? 0.15 : 0) - (distance(p, p.clubId, c.adversaire) > 40 ? 0.12 : 0), 0.05, 0.97);
}
export function demanderHoraire(p: Partie, repas: boolean): { ok: boolean; texte: string } {
  const c = horairePossible(p);
  if (!c) return { ok: false, texte: 'Il est trop tard pour changer l’heure de ce match.' };
  if (repas && !peutPayer(p, c.repas)) return { ok: false, texte: 'La caisse ne permet pas d’offrir le souper.' };
  const rng = Rng.fromSeed(`horaire:${p.seed}:${p.pyramid.year}:${c.k}`), oui = rng.chance(chancesHoraire(p, c, repas)), id = `club:${c.adversaire}`, qui = presidentDe(p, c.adversaire);
  p.horaire = { annee: p.pyramid.year, k: c.k, adversaire: c.adversaire, base: c.date, date: oui ? c.nouvelle : c.date, quand: oui ? c.autre : c.actuel, voisins: Math.max(0, c.voisins - c.voisinsAutre), ...(oui ? {} : { refus: true }) };
  rencontrer(p, id);
  if (!oui) return { ok: false, texte: `${qui} : « ${rng.pick(c.derby ? ['Un derby, ça se joue à l’heure prévue. Bonne journée.', 'Vous arranger, vous ? Non.'] : c.autre === 'samedi' ? ['Trois de mes gars travaillent le samedi. Désolé, on garde le dimanche.', 'Le car est déjà réservé. On ne change rien.'] : ['Le dimanche, mes joueurs sont en famille. On garde le samedi.', 'Notre car n’est pas libre le dimanche.'])} »` };
  if (repas) { mouvement(p, 'événements', -c.repas); lierContact(p, id, 'Un souper après le match', 3); }
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Le match contre ${p.pyramid.clubs[c.adversaire]!.short} se jouera ${c.autre === 'samedi' ? 'le samedi à 20 h' : 'le dimanche à 15 h'}.` });
  return { ok: true, texte: `${qui} : « ${repas ? 'Avec un souper après ? Vous savez parler à mes joueurs. C’est d’accord.' : c.autre === 'samedi' ? 'Un samedi soir sous les projecteurs ? Ça nous va.' : 'Le dimanche à 15 heures, comme avant. D’accord.'} »` };
}
