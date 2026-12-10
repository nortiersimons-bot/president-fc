/**
 * Fiche d'un joueur : quelques caractéristiques lisibles (pas quarante attributs), la saison en chiffres, le rôle,
 * le contrat ou la prime, la progression depuis le début de saison et ce que le joueur veut.
 */
import type { Player } from '../world/types.ts';
import { playerAbility } from '../world/positions.ts';
import type { Partie } from './types.ts';
import { humeur } from './vestiaire.ts';
import { niveau } from './vie.ts';

export interface FicheJoueur {
  id: string; nom: string; age: number; poste: Player['position'];
  caracteristiques: { nom: string; valeur: number }[];
  saison: { matchs: number; titulaire: number; minutes: number; buts: number; passes: number; jaunes: number; rouges: number; note: number | null };
  role: 'titulaire' | 'rotation' | 'remplaçant';
  contrat: string;
  forme: number; moral: number; fatigue: number;
  progression: number | null;
  humeur: string;
  souhait: string;
  aLaClub: number;
  /** Notes des cinq derniers matchs joués (du plus ancien au plus récent). */
  dernieresNotes: number[];
  /** Ce qu'il a fait avec le club, toutes saisons confondues. */
  auClub: { matchs: number; buts: number; saisons: number } | null;
  /** Vie hors du football. */
  vie: string;
  /** Objectif personnel de la saison et où il en est. */
  objectif: { texte: string; fait: number; cible: number };
}

const METIERS = ['ouvrier en usine', 'enseignant', 'employé de banque', 'infirmier', 'électricien', 'policier', 'chauffeur-livreur', 'commercial', 'agriculteur', 'kinésithérapeute', 'menuisier', 'employé communal', 'mécanicien', 'comptable'];
function hash(s: string): number {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

const moy = (...x: number[]) => Math.round(x.reduce((a, b) => a + b, 0) / x.length);

export function ficheJoueur(p: Partie, id: string): FicheJoueur | null {
  const j = p.players[id];
  if (!j) return null;
  const a = j.attributes;
  const caracteristiques = j.position === 'GK'
    ? [{ nom: 'Arrêts', valeur: a.goalkeeping }, { nom: 'Placement', valeur: a.positioning }, { nom: 'Jeu au pied', valeur: a.passing }, { nom: 'Physique', valeur: moy(a.strength, a.stamina) }, { nom: 'Mental', valeur: moy(a.composure, a.vision) }]
    : [
      { nom: 'Technique', valeur: moy(a.dribbling, a.passing) }, { nom: 'Défense', valeur: moy(a.tackling, a.marking, a.positioning) },
      { nom: 'Physique', valeur: moy(a.strength, a.stamina) }, { nom: 'Vitesse', valeur: a.pace }, { nom: 'Passes', valeur: moy(a.passing, a.vision) },
      { nom: 'Finition', valeur: moy(a.finishing, a.heading) }, { nom: 'Mental', valeur: moy(a.composure, a.vision) },
    ];
  const s = { matchs: 0, titulaire: 0, minutes: 0, buts: 0, passes: 0, jaunes: 0, rouges: 0, note: null as number | null };
  let notes = 0;
  for (const m of p.matchs) {
    const l = m.result.players.find((x) => x.playerId === id);
    if (l && l.minutes > 0) { s.matchs++; s.minutes += l.minutes; if (l.started) s.titulaire++; s.buts += l.goals; notes += l.rating; }
    for (const e of m.result.events) {
      if (e.type === 'goal' && e.assistId === id) s.passes++;
      if (e.type === 'yellow' && e.playerId === id) s.jaunes++;
      if (e.type === 'red' && e.playerId === id) s.rouges++;
    }
  }
  if (s.matchs) s.note = Math.round((notes / s.matchs) * 10) / 10;
  const joues = p.matchs.length || 1;
  const role = s.titulaire / joues >= 0.6 ? 'titulaire' : s.matchs / joues >= 0.3 ? 'rotation' : 'remplaçant';
  const contratPro = p.pro?.contrats[id];
  const contrat = contratPro
    ? `${Math.round(contratPro.salaire).toLocaleString('fr-BE')} € par mois jusqu’au ${contratPro.fin.split('-').reverse().join('/')}`
    : niveau(p) <= 5 ? 'Joueur défrayé (primes de match)' : 'Joueur amateur affilié (primes de match)';
  const avant = p.photoSaison?.niveaux[id];
  const age = Number(p.date.slice(0, 4)) - Number(j.birthDate.slice(0, 4)) - (p.date.slice(5) < j.birthDate.slice(5) ? 1 : 0);
  const h = humeur(p, id);
  const souhait = h === 'frustré'
    ? (role === 'remplaçant' ? 'Veut plus de temps de jeu.' : 'N’est pas heureux au club.')
    : age >= 33 ? 'Pense à la fin de sa carrière.' : age <= 21 && role !== 'titulaire' ? 'Veut progresser et jouer.' : 'Se sent bien au club.';
  const depuis = (p.historique ?? []).length;
  const dernieresNotes = p.matchs.flatMap((m) => m.result.players.filter((x) => x.playerId === id && x.minutes > 0).map((x) => Math.round(x.rating * 10) / 10)).slice(-5);
  const anc = p.memoire?.joueurs[id];
  const auClub = anc ? { matchs: anc.matchs, buts: anc.buts, saisons: anc.saisons.length } : null;
  const h2 = hash(`${p.seed}:${id}`);
  const vie = niveau(p) <= 2 ? 'Joueur professionnel : le football est son métier.'
    : niveau(p) <= 4 ? (age <= 22 ? 'Joue sous contrat et suit des cours du soir.' : 'Joueur sous contrat ; prépare sa reconversion.')
    : age <= 22 ? `Étudiant${h2 % 2 ? ' en haute école' : ' à l’université'} : les examens passent parfois avant les matchs.`
    : `Travaille comme ${METIERS[h2 % METIERS.length]} : il s’entraîne le soir après sa journée.`;
  const offensif = ['ST', 'W', 'AM'].includes(j.position);
  const objectif = age <= 21 && role !== 'titulaire'
    ? { texte: 'Gagner sa place de titulaire', fait: s.titulaire, cible: Math.max(5, Math.ceil(joues * 0.5)) }
    : age >= 33 && (auClub?.matchs ?? 0) < 100
      ? { texte: 'Atteindre les 100 matchs avec le club', fait: auClub?.matchs ?? 0, cible: 100 }
      : offensif
        ? { texte: `Marquer ${role === 'titulaire' ? 10 : 5} buts cette saison`, fait: s.buts, cible: role === 'titulaire' ? 10 : 5 }
        : { texte: 'Jouer 20 matchs cette saison', fait: s.matchs, cible: 20 };
  return {
    dernieresNotes, auClub, vie, objectif,
    id, nom: `${j.firstName} ${j.lastName}`, age, poste: j.position, caracteristiques, saison: s, role, contrat,
    forme: j.form, moral: Math.round(j.morale), fatigue: Math.round(j.fatigue),
    progression: avant === undefined ? null : Math.round(playerAbility(j, j.position)) - avant,
    humeur: h, souhait, aLaClub: depuis,
  };
}
