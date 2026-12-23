/**
 * Ceux d'en face : leur président qu'on reçoit avant le match, leur équipe qu'on invite (ou pas) au bar après. Ces liens
 * comptent plus tard, quand on demande un joueur, un prêt ou un changement d'heure.
 */
import { matchHuisClos } from './huisclos.ts';
import { Rng } from '../rng.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { lierContact, presidentDe, rencontrer, visagePresident } from './entourage.ts';
import { effetGeste } from './gestes.ts';
import { selonClub } from './grandclub.ts';
import { lienAvec, signalerJoueur } from './mercato.ts';
import { jourDeMatch } from './mots.ts';
import { prochainRendezVous } from './core.ts';
import { attiser, estDerby } from './rivalites.ts';
import { assurerStade } from './stade.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer } from './vie.ts';

export type AccueilPresident = 'verre' | 'visite' | 'rien';
export type AccueilEquipe = 'tournee' | 'ouvert' | 'non';
export interface Visiteurs { date: string; club: string; president?: AccueilPresident; equipe?: AccueilEquipe }
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${n.toLocaleString('fr-BE')} €`;
const etat = (p: Partie, club: string): Visiteurs => (p.visiteurs?.date === p.date ? p.visiteurs : (p.visiteurs = { date: p.date, club }));

/* ---------------------------------------------------------------- leur président, avant le match */

export interface PresidentRecu { club: string; nom: string; visage: string; lien: number; derby: boolean; bonjour: string }
export function presidentARecevoir(p: Partie): PresidentRecu | null {
  const n = jourDeMatch(p) ? prochainRendezVous(p) : null;
  if (!n || n.homeId !== p.clubId || !p.pyramid.clubs[n.awayId] || (p.visiteurs?.date === p.date && p.visiteurs.president)) return null;
  const club = n.awayId, lien = lienAvec(p, club), derby = estDerby(p, club), nous = p.pyramid.clubs[p.clubId]!.short;
  return {
    club, nom: presidentDe(p, club), visage: visagePresident(club), lien, derby,
    bonjour: lien >= 68 ? 'Content de vous revoir ! La route était longue, mais on vient toujours avec plaisir.' : lien <= 34 ? 'Bonjour. Je ne fais que passer, ne vous dérangez pas.' : derby ? 'Bonjour. Entre voisins, on se dit bonjour. Pour le reste, on verra dans deux heures.' : `Bonjour ! C’est donc ça, ${nous}. On m’avait parlé de votre terrain.`,
  };
}
export const choixPresident = (p: Partie): Record<AccueilPresident, string> => ({ verre: selonClub(p, 'Lui offrir un verre', 'L’inviter dans votre loge'), visite: 'Lui faire visiter le club', rien: 'Un bonjour, sans plus' });
export function accueillirPresident(p: Partie, c: AccueilPresident): string | null {
  const x = presidentARecevoir(p); if (!x) return null;
  const id = `club:${x.club}`, rng = Rng.fromSeed(`president-recu:${p.seed}:${p.date}`);
  etat(p, x.club).president = c; rencontrer(p, id);
  if (c === 'rien') { if (rng.chance(0.5)) lierContact(p, id, 'À peine un bonjour', -2); return '{Il} hoche la tête et va s’asseoir avec les siens.'; }
  let texte: string;
  if (c === 'verre') {
    mouvement(p, 'événements', -Math.max(5, Math.round(ECHELLE[niveau(p)]!.spect / 30)));
    lierContact(p, id, 'Un verre avant le match', effetGeste(p, `president:verre:${x.club}`, 6));
    texte = rng.pick(['« À la vôtre. Et que le meilleur gagne, enfin, le deuxième meilleur. »', '« Vous savez, on a les mêmes soucis que vous : trop de factures, pas assez de bras. »', '« Le dernier qui m’a offert un verre, je lui ai prêté un arrière droit. »']);
  } else {
    // On ne fait pas visiter un club qui tombe en ruine sans que ça se voie.
    const i = Object.values(assurerStade(p).installations), soin = i.reduce((s, e) => s + e.etat, 0) / i.length;
    if (soin < 50) { lierContact(p, id, 'Une visite du club', effetGeste(p, `president:visite:${x.club}`, 2)); texte = '« Ah. Vous aussi, vous avez une douche qui fuit… » {Il} regarde le plafond avec inquiétude.'; }
    else { lierContact(p, id, 'Une visite du club', effetGeste(p, `president:visite:${x.club}`, 9)); texte = '« C’est propre, c’est tenu, on sent qu’il y a quelqu’un derrière. Chapeau. »'; }
  }
  if (lienAvec(p, x.club) >= 66 && rng.chance(0.25)) texte += ` ${signalerJoueur(p, null, `president:${x.club}`).texte}`;
  return texte;
}

/* ---------------------------------------------------------------- leur équipe au bar, après le match */

export interface EquipeAuBar { club: string; nom: string; tournee: number; derby: boolean; gagne: boolean; nul: boolean; mot: string }
/** Le soir d'un match à domicile chez les amateurs, tant qu'on n'est pas passé au lendemain. */
export function equipeAuBar(p: Partie): EquipeAuBar | null {
  const m = p.matchs.at(-1);
  if (!m || m.date !== p.date || m.homeId !== p.clubId || niveau(p) <= 2 || p.comite?.fin || matchHuisClos(p, m) || (p.visiteurs?.date === p.date && p.visiteurs.equipe)) return null;
  const club = m.awayId, d = m.result.homeGoals - m.result.awayGoals, derby = estDerby(p, club), nom = p.pyramid.clubs[club]?.short ?? 'Les visiteurs';
  return { club, nom, tournee: Math.max(20, Math.round((16 * assurerVie(p).prixBiere) / 5) * 5), derby, gagne: d > 0, nul: d === 0, mot: d > 0 ? 'Ils sortent de la douche, la tête basse. Leur car part dans une heure.' : d < 0 ? 'On les entend chanter jusque dans le couloir. Ils ont soif.' : 'Un point chacun. Ils attendent devant la porte, le sac sur l’épaule.' };
}
export const choixEquipe = (x: EquipeAuBar): Record<AccueilEquipe, string> => ({ tournee: `Payer une tournée (${euros(x.tournee)})`, ouvert: 'Les laisser entrer', non: 'Garder le bar pour nous' });
export interface SoireeAuBar { ok: boolean; texte: string; /** Des noms ont circulé. */ piste?: boolean; bagarre?: boolean }
export function recevoirEquipe(p: Partie, c: AccueilEquipe): SoireeAuBar {
  const x = equipeAuBar(p); if (!x) return { ok: false, texte: 'Leur car est déjà parti.' };
  if (c === 'tournee' && !p.bacASable && !peutPayer(p, x.tournee)) return { ok: false, texte: 'Il n’y a pas de quoi payer une tournée.' };
  const id = `club:${x.club}`, rng = Rng.fromSeed(`bar:${p.seed}:${p.date}`), s = assurerSupporters(p), v = assurerVestiaire(p);
  etat(p, x.club).equipe = c; rencontrer(p, id);
  if (c === 'non') {
    lierContact(p, id, 'La porte du bar fermée', -6);
    if (x.derby) { s.humeur = clamp(s.humeur + 1); attiser(p, x.club, 3); return { ok: true, texte: 'Leur car démarre sans un signe. Au comptoir, les nôtres trinquent entre eux et ça leur va très bien.' }; }
    return { ok: true, texte: 'Ils sont repartis avec leur soif. Ça se saura dans la série.' };
  }
  let texte: string, piste = false, bagarre = false;
  if (c === 'tournee') { mouvement(p, 'événements', -x.tournee); lierContact(p, id, 'Une tournée après le match', effetGeste(p, `bar:tournee:${x.club}`, 7)); v.ambiance = clamp(v.ambiance + effetGeste(p, 'bar:ambiance', 2)); if (x.derby) attiser(p, x.club, -4); texte = 'Au deuxième verre, les deux équipes sont mélangées et refont le match sur un sous-bock.'; }
  else { mouvement(p, 'buvette', Math.round(x.tournee * 0.6)); lierContact(p, id, 'Reçus au bar', effetGeste(p, `bar:ouvert:${x.club}`, 3)); texte = 'Ils s’installent près de la porte, commandent, et finissent par rester une heure.'; }
  if (x.derby && !x.nul && rng.chance(c === 'tournee' ? 0.08 : 0.2)) {
    bagarre = true; const casse = Math.round(x.tournee * 0.8); mouvement(p, 'buvette', -casse); attiser(p, x.club, 6); lierContact(p, id, 'Une bousculade au bar', -8);
    return { ok: true, bagarre, texte: `Une remarque de trop près de la pompe, deux chaises par terre. On les a séparés à temps : ${euros(casse)} de casse.` };
  }
  if (rng.chance(c === 'tournee' ? 0.3 : 0.15)) { piste = true; texte += ` Leur numéro 8 vous glisse un mot à l’oreille. ${signalerJoueur(p, x.club, `bar:${x.club}`).texte}`; }
  else if (rng.chance(0.18)) {
    const j = rng.pick((p.squads[p.clubId] ?? []).map((i) => p.players[i]!).filter((y) => y.morale > 20));
    if (j) { j.morale = clamp(j.morale - 3); texte += ` Leur entraîneur a parlé longtemps avec ${j.firstName} ${j.lastName}, un peu à l’écart.`; }
  }
  return { ok: true, texte, ...(piste ? { piste } : {}), ...(bagarre ? { bagarre } : {}) };
}
