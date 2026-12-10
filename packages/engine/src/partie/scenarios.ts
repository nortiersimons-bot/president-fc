/**
 * Scénarios : un défi de départ choisi à la création de la partie, avec un objectif et un nombre de saisons.
 * Le scénario change la situation de départ (dettes, budget, confiance du comité) et se juge en fin de saison.
 */
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, niveau } from './vie.ts';

export type ScenarioDepart = 'libre' | 'sauvetage' | 'serre' | 'ascension' | 'formateur' | 'remontee' | 'europe';

export interface ScenarioDef {
  nom: string;
  texte: string;
  objectif: string;
  saisons: number;
  /** Niveaux où le scénario a du sens (1 = D1A, 9 = P4). */
  niveaux: [number, number];
  depart?: (p: Partie) => void;
  /** Objectif atteint (jugé à chaque fin de saison). */
  reussi?: (p: Partie) => boolean;
}

export interface ScenarioEtat { id: ScenarioDepart; debut: number; niveauDepart: number; montes0: number; fin?: { ok: boolean; annee: number } }

const montees = (p: Partie, depuis: number) => p.historique.filter((h) => h.annee >= depuis && h.issue === 'montée').length;

export const SCENARIOS_DEPART: Record<ScenarioDepart, ScenarioDef> = {
  libre: { nom: 'Partie libre', texte: 'Le club tel qu’il est, sans objectif imposé.', objectif: '', saisons: 0, niveaux: [1, 9] },
  sauvetage: {
    nom: 'Sauver le club', texte: 'L’ancien président est parti en laissant des dettes. Le comité doute.',
    objectif: 'Remettre la caisse dans le vert', saisons: 3, niveaux: [1, 9],
    depart: (p) => { const v = assurerVie(p); v.caisse = -Math.round(ECHELLE[niveau(p)]!.caisse * 0.6); v.comite.confiance = 40; },
    reussi: (p) => (p.vie?.caisse ?? 0) >= 0,
  },
  serre: {
    nom: 'Budget serré', texte: 'Les sponsors historiques sont partis et la caisse est presque vide.',
    objectif: 'Ne jamais descendre', saisons: 3, niveaux: [1, 8],
    depart: (p) => { const v = assurerVie(p); v.caisse = Math.round(v.caisse * 0.3); v.sponsors = []; },
  },
  ascension: {
    nom: 'Du village à la nationale', texte: 'Un petit club de village, un grand rêve.',
    objectif: 'Atteindre la D3 nationale', saisons: 8, niveaux: [7, 9],
    reussi: (p) => niveau(p) <= 5,
  },
  formateur: {
    nom: 'Le club formateur', texte: 'Le comité veut un club qui fait jouer ses jeunes.',
    objectif: 'Faire monter cinq jeunes de l’école en équipe première', saisons: 5, niveaux: [1, 9],
    reussi: (p) => (p.jeunes?.montes ?? 0) - (p.scenario?.montes0 ?? 0) >= 5,
  },
  remontee: {
    nom: 'La remontée', texte: 'Le club a connu des jours meilleurs. Le public attend un retour.',
    objectif: 'Monter deux fois de division', saisons: 5, niveaux: [2, 9],
    depart: (p) => { assurerVie(p).comite.confiance = 50; },
    reussi: (p) => montees(p, p.scenario!.debut) >= 2,
  },
  europe: {
    nom: 'Une nuit européenne', texte: 'Les supporters rêvent de soirées européennes.',
    objectif: 'Se qualifier pour une coupe d’Europe', saisons: 4, niveaux: [1, 2],
    reussi: (p) => !!p.europeQualif,
  },
};

/** Scénarios proposés pour un club de ce niveau. */
export function scenariosPour(level: number): ScenarioDepart[] {
  return (Object.keys(SCENARIOS_DEPART) as ScenarioDepart[]).filter((id) => { const [a, b] = SCENARIOS_DEPART[id].niveaux; return level >= a && level <= b; });
}

/** Mise en place à la création de la partie. */
export function demarrerScenario(p: Partie, id: ScenarioDepart): void {
  if (id === 'libre') return;
  p.scenario = { id, debut: p.pyramid.year, niveauDepart: niveau(p), montes0: p.jeunes?.montes ?? 0 };
  if (!p.bacASable) SCENARIOS_DEPART[id].depart?.(p);
  else if (id !== 'sauvetage' && id !== 'serre') SCENARIOS_DEPART[id].depart?.(p);
}

/** Saisons jouées depuis le début du scénario. */
export function saisonsScenario(p: Partie): number {
  return p.scenario ? p.historique.filter((h) => h.annee >= p.scenario!.debut).length : 0;
}

/** Jugement en fin de saison (après l'historique de la saison). Renvoie la nouvelle à afficher, s'il y en a une. */
export function scenarioFinSaison(p: Partie): string | null {
  const s = p.scenario;
  if (!s || s.fin) return null;
  const d = SCENARIOS_DEPART[s.id];
  const n = saisonsScenario(p);
  const derniere = p.historique.at(-1);
  // « Budget serré » : raté dès la première descente, réussi au bout des saisons.
  if (s.id === 'serre') {
    if (derniere?.issue === 'descente') { s.fin = { ok: false, annee: p.pyramid.year }; return `Scénario « ${d.nom} » raté : le club est descendu.`; }
    if (n >= d.saisons) { s.fin = { ok: true, annee: p.pyramid.year }; return `Scénario « ${d.nom} » réussi : ${d.saisons} saisons sans descendre.`; }
    return null;
  }
  if (d.reussi?.(p)) { s.fin = { ok: true, annee: p.pyramid.year }; return `Scénario « ${d.nom} » réussi en ${n} saison${n > 1 ? 's' : ''} !`; }
  if (n >= d.saisons) { s.fin = { ok: false, annee: p.pyramid.year }; return `Scénario « ${d.nom} » raté : objectif non atteint en ${d.saisons} saisons. La partie continue.`; }
  return null;
}
