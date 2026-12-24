/**
 * Le programme : ce qui se passe au club d'ici au prochain match, un jour où « Continuer » ne s'arrête pas,
 * et l'arrivée peu à peu des petites choses à faire pendant la première saison.
 */
import { retourMaman } from './confidences.ts';
import { cameraPossible, factureEnMain, teleMenace, pretARendre } from './tresor.ts';
import { concertPropose, montageDuJour, serieProposee, soirDeConcert } from './plateau.ts';
import { degatsSangliers, tentesPossibles } from './dehors.ts';
import { butsAVoter, matchAnciens, titreAFeter } from './honneurs.ts';
import { bebeEnVisite, jeunePropose } from './vies.ts';
import { addDays, weekday } from '../world/dates.ts';
import { brocanteDuJour, marcheDuJour } from './agapes.ts';
import { repasPossible } from './cabine.ts';
import { matineePossible } from './centre.ts';
import { continuer, prochainRendezVous } from './core.ts';
import { feteDuJour, standTenu } from './decor.ts';
import { mercrediFilles, mercrediGants, seanceEveilPossible } from './ecoles.ts';
import { sangDuJour } from './entraide.ts';
import { venteRetroOuverte } from './garderobe.ts';
import { nicolasPossible, samediPossible } from './gamins.ts';
import { departTournoi, jeudiDevoirs, lavagePossible } from './jeunesse.ts';
import { mercrediAVoir } from './racines.ts';
import { pariAPayer } from './avantmatch.ts';
import { pompePossible } from './mains.ts';
import { equipeU23, pretesU23 } from './sorties.ts';
import { lundiPossible } from './tablee.ts';
import { SOIRS } from './terrain.ts';
import type { Partie } from './types.ts';
import { joggingDuJour, veilleeDuJour, VEILLEES } from './veillees.ts';

export interface Invitation { id: string; date: string; nom: string }

const enSaison = (p: Partie) => (p.pyramid.rounds[p.seriesId] ?? []).some((r) => r.date >= p.date && r.date <= addDays(p.date, 21));
/** Ce qui vaut le déplacement un autre jour que celui du match. Chaque question se pose au club tel qu'il sera ce jour-là. */
const RENDEZ_VOUS: [id: string, nom: (p: Partie) => string, ouvert: (p: Partie) => boolean][] = [
  ['brocante', () => 'La brocante', (p) => !!brocanteDuJour(p)],
  ['gourmande', () => 'La marche gourmande', (p) => !!marcheDuJour(p)],
  ['jogging', () => 'Le jogging du club', (p) => !!joggingDuJour(p)],
  ['veillee', (p) => VEILLEES[veilleeDuJour(p)!.jeu].nom, (p) => !!veilleeDuJour(p)],
  ['sang', () => 'La collecte de sang', (p) => !!sangDuJour(p)],
  ['venteretro', () => 'La vente des maillots d’époque', (p) => !!venteRetroOuverte(p)],
  ['tournoi', () => 'Le tournoi de Pâques', (p) => !!departTournoi(p)],
  ['fete', () => 'La fête du village', (p) => { const f = feteDuJour(p); return !!f && !standTenu(p, f); }],
  ['nicolas', () => 'La Saint-Nicolas', nicolasPossible],
  ['repas', () => 'Le souper avec l’équipe', repasPossible],
  ['lundi', () => 'La réunion du lundi', lundiPossible],
  ['mercredi', (p) => `L’entraînement des enfants avec ${p.players[mercrediAVoir(p)!]!.lastName}`, (p) => !!mercrediAVoir(p)],
  ['filles', () => 'Le mercredi des filles', mercrediFilles],
  ['gants', () => 'L’école des gardiens', mercrediGants],
  ['devoirs', () => 'L’école des devoirs', jeudiDevoirs],
  ['eveil', () => 'Les tout-petits de l’éveil', seanceEveilPossible],
  ['samedi', () => 'Le samedi des petits', samediPossible],
  ['lavage', () => 'Le lavage de voitures', lavagePossible],
  ['centre', () => 'Une matinée au centre', (p) => [2, 3].includes(weekday(p.date)) && matineePossible(p)],
  ['u23', () => 'Le bus des U23', (p) => weekday(p.date) === 5 && !!equipeU23(p) && !pretesU23(p).length],
  ['bebe', (p) => `${bebeEnVisite(p)!.enfant} vient au club`, (p) => !!bebeEnVisite(p)],
  ['retourmaman', (p) => `${retourMaman(p)!.nom.split(' ')[0]} recourt`, (p) => !!retourMaman(p)],
  ['char', () => 'Le tour du village, sur un char', (p) => !!titreAFeter(p)],
  ['anciens', () => 'Le match des anciens', matchAnciens],
  ['tentes', () => 'La nuit sous tente', tentesPossibles],
  ['butannee', () => 'Le but de l’année', (p) => !!butsAVoter(p)],
  ['concert', (p) => (soirDeConcert(p) ? 'Le concert, ce soir' : 'Un concert au stade ?'), (p) => !!soirDeConcert(p) || concertPropose(p)],
  ['camera', () => 'Filmer le match', cameraPossible],
  ['tele', () => 'La télé ne veut plus payer', (p) => !!teleMenace(p)],
  ['facture', () => 'Une facture à vérifier', (p) => !!factureEnMain(p)],
  ['pret', () => 'Rendre l’argent des supporters', (p) => !!pretARendre(p)],
  ['serie', (p) => (serieProposee(p) ? 'Des caméras au club ?' : 'Le montage de la série'), (p) => serieProposee(p) || !!montageDuJour(p)],
  ['sangliers', () => 'Des sangliers sur le terrain', (p) => !!degatsSangliers(p)],
  ['jeune', () => 'La table au coucher du soleil', jeunePropose],
  ['pari', (p) => `Payer le pari contre ${p.pyramid.clubs[pariAPayer(p)!.adv]!.short}`, (p) => pariAPayer(p)?.etat === 'perdu'],
  ['pompe', () => 'Vous, derrière la pompe', pompePossible],
  ['seance', () => 'L’entraînement du soir', (p) => enSaison(p) && SOIRS.some((s) => s.jour === weekday(p.date))],
];

/** Les invitations d'ici au prochain match, chacune à son premier jour possible. Rien si l'on joue aujourd'hui. */
export function invitationsSemaine(p: Partie): Invitation[] {
  const match = prochainRendezVous(p)?.date, l: Invitation[] = [];
  if (match === p.date || p.comite?.fin) return l;
  const vues = new Set(RENDEZ_VOUS.filter(([, , ouvert]) => ouvert(p)).map(([id]) => id));
  for (let k = 1; k <= 6; k++) {
    const q: Partie = { ...p, date: addDays(p.date, k) }; if (match && q.date >= match) break;
    for (const [id, nom, ouvert] of RENDEZ_VOUS) if (!vues.has(id) && ouvert(q)) { vues.add(id); l.push({ id, date: q.date, nom: nom(q) }); }
  }
  return l;
}

/** Laisse passer les jours jusqu'à celui qu'on a choisi ; on s'arrête avant si le club a besoin de vous. */
export function allerAuJour(p: Partie, date: string): boolean {
  for (let n = 0; n < 7 && p.date < date; n++) {
    if (prochainRendezVous(p)?.date === p.date || p.comite?.fin) return false;
    const a = continuer(p, 1); if (a.arret !== 'semaine') return false;
  }
  return p.date === date;
}

/* ---------- les nouveautés arrivent peu à peu ---------- */
/** Les petites choses que l'on peut laisser passer sans suite, dans l'ordre où un nouveau président les découvre. */
const DOUCEUR = ['visite', 'photo', 'seance', 'mots', 'tonte', 'president', 'samedi', 'entree', 'brassard', 'bar', 'lundi', 'arbitre', 'feuille', 'budget', 'accueil', 'detection', 'rue', 'cote', 'gobelets', 'journal', 'devant', 'repas', 'radio', 'fanzone', 'gamin', 'album', 'voyage', 'tuyau', 'arrosage', 'brocante-plan', 'menage', 'curieux', 'kop', 'pompe', 'ronde', 'kicker', 'boite', 'tentes', 'anciens', 'serie'];
const PAR_JOUR = 2, DUREE = 150;
const jours = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** Première saison d'un joueur qui suit le guide : deux nouveautés par arrêt au plus. Les autres attendent leur tour. */
export function decouvrir<T extends { id: string }>(p: Partie, l: T[]): { visibles: T[]; neuves: Set<string> } {
  const g = p.guide;
  if (!g || g.masque || jours(g.debut, p.date) >= DUREE) return { visibles: l, neuves: new Set() };
  // Une partie commencée avant cette règle : tout y est déjà connu.
  const d = (p.decouvertes ??= p.matchs.length ? Object.fromEntries(DOUCEUR.map((x) => [x, g.debut])) : {});
  let place = PAR_JOUR - Object.values(d).filter((x) => x === p.date).length;
  for (const id of DOUCEUR) if (place > 0 && !d[id] && l.some((x) => x.id === id)) { d[id] = p.date; place--; }
  return { visibles: l.filter((x) => !DOUCEUR.includes(x.id) || !!d[x.id]), neuves: new Set(l.filter((x) => d[x.id] === p.date && p.date !== g.debut).map((x) => x.id)) };
}
