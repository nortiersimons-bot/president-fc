/**
 * Le stade en places : places assises et debout, capacité réelle qui plafonne le public, agrandissements par blocs.
 *
 * Réglages calés sur le réel (jamais montrés au joueur) :
 * - capacités réelles des clubs de D1 et D2 (relevé 2026-27) quand le club en a une ;
 * - tribune extérieure en provinciale : 555 € la place (prix plafond wallon 2025), avec subside régional de 50 %
 *   pour une ASBL amateur ; tribune de club professionnel : 1 440 € la place (Antwerp, tribune 2, 2025) ;
 * - places debout (gradins, main courante, terrassement) : estimation du jeu, 150 € la place ;
 * - licence de première division : 8 000 places dont 5 000 assises.
 */
import { addDays } from '../world/dates.ts';
import { BELGIAN_AMATEUR, BELGIAN_D1, BELGIAN_D2 } from '../world/belgium.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import { assurerStade } from './stade.ts';

export type TypePlace = 'assises' | 'debout';
export interface Agrandissement { type: TypePlace; places: number; fin: string; cout: number }
export interface Places { assises: number; debout: number; nom?: string; chantiers: Agrandissement[]; complets: number; /** Niveau de tribune déjà compté dans les places. */ tribuneVue?: number }

export const LICENCE_D1 = { total: 8_000, assises: 5_000 };

function arrondi(x: number, pas = 50): number {
  return Math.max(0, Math.round(x / pas) * pas);
}

export function assurerPlaces(p: Partie): Places {
  const s = assurerStade(p);
  if (s.places) return s.places;
  const reel = [...BELGIAN_D1, ...BELGIAN_D2, ...BELGIAN_AMATEUR].find((c) => c.id === p.clubId);
  const e = ECHELLE[niveau(p)]!;
  let assises: number, debout: number;
  if (reel) {
    const partAssise = reel.capacity >= 8_000 ? 0.8 : reel.capacity >= 3_000 ? 0.45 : 0.25;
    assises = arrondi(reel.capacity * partAssise);
    debout = arrondi(reel.capacity - assises);
  } else {
    const t = s.installations.tribune.niveau;
    assises = t === 0 ? 0 : t === 1 ? Math.max(150, arrondi(e.spect * 0.8)) : Math.max(500, arrondi(e.spect * 1.6));
    debout = Math.max(200, arrondi(e.spect * 4));
  }
  s.places = { assises, debout, chantiers: [], complets: 0, tribuneVue: s.installations.tribune.niveau, ...(reel ? { nom: reel.stadium } : {}) };
  return s.places;
}

export function capacite(p: Partie): number {
  const pl = assurerPlaces(p);
  return pl.assises + pl.debout;
}

/** Prix d'une place selon le type et le niveau du club, et part couverte par le subside régional. */
export function prixPlace(p: Partie, type: TypePlace): { prix: number; subside: number } {
  const pro = niveau(p) <= 4;
  if (type === 'debout') return { prix: pro ? 400 : 150, subside: pro ? 0 : 0.5 };
  return { prix: pro ? 1_440 : 555, subside: pro ? 0 : 0.5 };
}

/** Blocs proposés : à la mesure du club. */
export function blocsProposes(p: Partie): { type: TypePlace; places: number; cout: number; jours: number }[] {
  const l = niveau(p);
  const tailles = l <= 2 ? [1_000, 2_500, 5_000] : l <= 4 ? [250, 500, 1_000] : [100, 150, 300];
  const out: { type: TypePlace; places: number; cout: number; jours: number }[] = [];
  for (const type of ['assises', 'debout'] as TypePlace[]) {
    for (const n of tailles.slice(0, type === 'debout' ? 2 : 3)) {
      const { prix, subside } = prixPlace(p, type);
      out.push({ type, places: n, cout: Math.round(n * prix * (1 - subside)), jours: dureeTravaux(type, n) });
    }
  }
  return out;
}

function dureeTravaux(type: TypePlace, n: number): number {
  // Tribune d'Antwerp : environ 10 mois pour 8 700 places ; petite tribune provinciale : une intersaison.
  return Math.round((type === 'assises' ? 60 : 30) + n * (type === 'assises' ? 0.03 : 0.015));
}

/** Lancer un agrandissement (un chantier par type de places à la fois). */
export function agrandir(p: Partie, type: TypePlace, places: number): Resultat {
  const pl = assurerPlaces(p);
  if (pl.chantiers.some((c) => c.type === type)) return { ok: false, texte: `Un chantier de places ${type} est déjà en cours.` };
  const bloc = blocsProposes(p).find((b) => b.type === type && b.places === places);
  if (!bloc) return { ok: false, texte: 'Ce projet n’est pas possible à ce niveau.' };
  if (!peutPayer(p, bloc.cout)) return { ok: false, texte: `Il faut ${bloc.cout.toLocaleString('fr-BE')} € en caisse.` };
  mouvement(p, 'travaux', -bloc.cout);
  pl.chantiers.push({ type, places, fin: addDays(p.date, bloc.jours), cout: bloc.cout });
  const sub = prixPlace(p, type).subside;
  return { ok: true, texte: `Chantier lancé : ${places.toLocaleString('fr-BE')} places ${type} pour ${bloc.cout.toLocaleString('fr-BE')} €${sub ? ' (subside régional déduit)' : ''}, prêtes dans ${bloc.jours} jours.` };
}

/** Chaque jour : les chantiers terminés ouvrent leurs places ; la tribune suit. */
export function placesJour(p: Partie): void {
  const pl = assurerPlaces(p);
  const s = assurerStade(p);
  // Une tribune construite par le dossier de subside (Installations) ajoute ses places.
  const tn = s.installations.tribune.niveau;
  if (tn > (pl.tribuneVue ?? tn)) {
    const cible = tn >= 2 ? 500 : 150;
    if (pl.assises < cible) pl.assises = cible;
  }
  pl.tribuneVue = tn;
  const finis = pl.chantiers.filter((c) => c.fin <= p.date);
  if (!finis.length) return;
  for (const c of finis) {
    pl[c.type] += c.places;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${c.places.toLocaleString('fr-BE')} nouvelles places ${c.type} ouvertes : le stade compte ${(pl.assises + pl.debout).toLocaleString('fr-BE')} places.` });
  }
  pl.chantiers = pl.chantiers.filter((c) => c.fin > p.date);
  const t = s.installations.tribune;
  if (pl.assises >= 500 && t.niveau < 2) { t.niveau = 2; t.etat = 100; }
  else if (pl.assises >= 150 && t.niveau < 1) { t.niveau = 1; t.etat = 100; }
  pl.tribuneVue = t.niveau;
}

/** Le public ne peut pas dépasser la capacité. Renvoie le public admis et une note si c'est complet. */
export function admettre(p: Partie, demande: number): { public: number; note?: string } {
  const cap = capacite(p);
  if (demande <= cap) return { public: demande };
  const pl = assurerPlaces(p);
  pl.complets++;
  const refoules = demande - cap;
  assurerVie(p);
  return { public: cap, note: `Guichets fermés : ${cap.toLocaleString('fr-BE')} spectateurs, environ ${refoules.toLocaleString('fr-BE')} personnes n’ont pas pu entrer.` };
}
