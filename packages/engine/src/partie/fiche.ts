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
  return {
    id, nom: `${j.firstName} ${j.lastName}`, age, poste: j.position, caracteristiques, saison: s, role, contrat,
    forme: j.form, moral: Math.round(j.morale), fatigue: Math.round(j.fatigue),
    progression: avant === undefined ? null : Math.round(playerAbility(j, j.position)) - avant,
    humeur: h, souhait, aLaClub: depuis,
  };
}
