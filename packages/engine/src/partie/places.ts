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
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { BELGIAN_AMATEUR, BELGIAN_D1, BELGIAN_D2 } from '../world/belgium.ts';
import { placesFrance } from '../pyramid/france.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import { assurerStade } from './stade.ts';
import { emphyteose } from './commune.ts';

export type TypePlace = 'assises' | 'debout';
export interface Agrandissement { type: TypePlace; places: number; fin: string; /** Prix complet. */ cout: number; subside?: number; /** Absent (anciennes parties) : travaux. */ etape?: 'dossier' | 'travaux'; /** La Région a dit oui, la caisse ne suit pas encore. */ accorde?: boolean }
export interface Places { assises: number; debout: number; nom?: string; chantiers: Agrandissement[]; complets: number; /** Niveau de tribune déjà compté dans les places. */ tribuneVue?: number; /** Saison du dernier refus et du dernier subside, par type de places. */ refusees?: Partial<Record<TypePlace, number>>; derniersSubsides?: Partial<Record<TypePlace, number>> }

export const LICENCE_D1 = { total: 8_000, assises: 5_000 };

function arrondi(x: number, pas = 50): number {
  return Math.max(0, Math.round(x / pas) * pas);
}

export function assurerPlaces(p: Partie): Places {
  const s = assurerStade(p);
  if (s.places) return s.places;
  const reel = [...BELGIAN_D1, ...BELGIAN_D2, ...BELGIAN_AMATEUR].find((c) => c.id === p.clubId);
  const e = ECHELLE[niveau(p)]!, total = reel?.capacity ?? placesFrance(p.clubId);
  let assises: number, debout: number;
  if (total) {
    const partAssise = total >= 8_000 ? 0.8 : total >= 3_000 ? 0.45 : 0.25;
    assises = arrondi(total * partAssise);
    debout = arrondi(total - assises);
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

/** Prix d'une place selon le type et le niveau du club, et part que la Région peut couvrir (clubs amateurs). */
export function prixPlace(p: Partie, type: TypePlace): { prix: number; subside: number } {
  const pro = niveau(p) <= 4;
  // Comme pour les travaux : il faut une commune qui porte le dossier (ou un droit réel), et pas deux subsides en six ans.
  const dernier = assurerPlaces(p).derniersSubsides?.[type];
  const recent = dernier !== undefined && p.pyramid.year - dernier < 6;
  const subside = !pro && !recent && (assurerVie(p).commune.relation >= 45 || emphyteose(p)) ? 0.5 : 0;
  return type === 'debout' ? { prix: pro ? 400 : 150, subside } : { prix: pro ? 1_440 : 555, subside };
}

export interface Bloc { type: TypePlace; places: number; /** Prix complet. */ cout: number; /** Ce que la Région paierait si elle accepte le dossier. */ subside: number; jours: number }

/** Blocs proposés : à la mesure du club. */
export function blocsProposes(p: Partie): Bloc[] {
  const l = niveau(p);
  const tailles = l <= 2 ? [1_000, 2_500, 5_000] : l <= 4 ? [250, 500, 1_000] : [100, 150, 300];
  const out: Bloc[] = [];
  for (const type of ['assises', 'debout'] as TypePlace[]) {
    const { prix, subside } = prixPlace(p, type);
    for (const n of tailles.slice(0, type === 'debout' ? 2 : 3)) out.push({ type, places: n, cout: n * prix, subside: Math.round(n * prix * subside), jours: dureeTravaux(type, n) });
  }
  return out;
}

/** La Région a-t-elle déjà refusé ce type de places cette saison ? */
export function dossierRefuse(p: Partie, type: TypePlace): boolean {
  return assurerPlaces(p).refusees?.[type] === p.pyramid.year;
}

function dureeTravaux(type: TypePlace, n: number): number {
  // Tribune d'Antwerp : environ 10 mois pour 8 700 places ; petite tribune provinciale : une intersaison.
  return Math.round((type === 'assises' ? 60 : 30) + n * (type === 'assises' ? 0.03 : 0.015));
}

/**
 * Agrandir (un chantier par type de places à la fois). Avec subside : un dossier, une réponse de la Région après quatre
 * mois, qui peut être un refus. Sans subside : le club paie tout et les travaux commencent tout de suite.
 */
export function agrandir(p: Partie, type: TypePlace, places: number, avecSubside = false): Resultat {
  const pl = assurerPlaces(p);
  if (pl.chantiers.some((c) => c.type === type)) return { ok: false, texte: `Un dossier ou un chantier de places ${type} est déjà en cours.` };
  const bloc = blocsProposes(p).find((b) => b.type === type && b.places === places);
  if (!bloc) return { ok: false, texte: 'Ce projet n’est pas possible à ce niveau.' };
  const nom = `${places.toLocaleString('fr-BE')} places ${type}`;
  if (avecSubside) {
    if (!bloc.subside) return { ok: false, texte: 'Pas de subside possible : il faut une commune bien disposée ou un bail de trente ans, et six ans depuis le dernier subside.' };
    if (dossierRefuse(p, type)) return { ok: false, texte: 'La Région a refusé ce dossier cette saison. Représentez-le la saison prochaine, ou payez tout vous-même.' };
    const part = bloc.cout - bloc.subside;
    if (!peutPayer(p, part)) return { ok: false, texte: `Il faudra ${part.toLocaleString('fr-BE')} € en caisse pour la part du club.` };
    pl.chantiers.push({ type, places, fin: addDays(p.date, 120), cout: bloc.cout, subside: bloc.subside, etape: 'dossier' });
    return { ok: true, texte: `Dossier déposé pour ${nom}. La Région répond dans quatre mois environ ; la part du club (${part.toLocaleString('fr-BE')} €) se paie au début des travaux.` };
  }
  if (!peutPayer(p, bloc.cout)) return { ok: false, texte: `Il faut ${bloc.cout.toLocaleString('fr-BE')} € en caisse.` };
  mouvement(p, 'travaux', -bloc.cout);
  pl.chantiers.push({ type, places, fin: addDays(p.date, bloc.jours), cout: bloc.cout, etape: 'travaux' });
  return { ok: true, texte: `Chantier lancé : ${nom} pour ${bloc.cout.toLocaleString('fr-BE')} €, prêtes dans ${bloc.jours} jours.` };
}

/** Réponse de la Région, puis début des travaux quand la part du club est en caisse. Rend faux si le dossier tombe. */
function avancerDossier(p: Partie, pl: Places, c: Agrandissement): boolean {
  const nom = `${c.places.toLocaleString('fr-BE')} places ${c.type}`;
  const subside = c.subside ?? 0;
  if (!c.accorde && !Rng.fromSeed(`dossier-places:${p.seed}:${p.date}:${c.type}`).chance(0.7 + assurerVie(p).commune.relation / 400)) {
    (pl.refusees ??= {})[c.type] = p.pyramid.year;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `La Région refuse le dossier d’agrandissement (${nom}). Vous pourrez le représenter la saison prochaine, ou tout payer vous-même.` });
    return false;
  }
  c.accorde = true;
  const part = c.cout - subside;
  if (!peutPayer(p, part)) {
    c.fin = addDays(p.date, 30);
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Subside accordé pour ${nom}, mais il manque ${part.toLocaleString('fr-BE')} € en caisse pour lancer le chantier.` });
    return true;
  }
  mouvement(p, 'travaux', -part);
  (pl.derniersSubsides ??= {})[c.type] = p.pyramid.year;
  c.etape = 'travaux';
  c.fin = addDays(p.date, dureeTravaux(c.type, c.places));
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Subside accordé : les travaux commencent pour ${nom} (${part.toLocaleString('fr-BE')} € à charge du club).` });
  return true;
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
  pl.chantiers = pl.chantiers.filter((c) => c.etape !== 'dossier' || c.fin > p.date || avancerDossier(p, pl, c));
  const finis = pl.chantiers.filter((c) => c.etape !== 'dossier' && c.fin <= p.date);
  if (!finis.length) return;
  for (const c of finis) {
    pl[c.type] += c.places;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${c.places.toLocaleString('fr-BE')} nouvelles places ${c.type} ouvertes : le stade compte ${(pl.assises + pl.debout).toLocaleString('fr-BE')} places.` });
  }
  pl.chantiers = pl.chantiers.filter((c) => !finis.includes(c));
  const t = s.installations.tribune;
  if (pl.assises >= 500 && t.niveau < 2) { t.niveau = 2; t.etat = 100; }
  else if (pl.assises >= 150 && t.niveau < 1) { t.niveau = 1; t.etat = 100; }
  pl.tribuneVue = t.niveau;
}

/** Le public ne peut pas dépasser la capacité. Renvoie le public admis et une note si c'est complet. */
export function admettre(p: Partie, demande: number, ailleurs?: number): { public: number; note?: string } {
  const cap = ailleurs ?? capacite(p);
  if (demande <= cap) return { public: demande };
  const pl = assurerPlaces(p);
  if (ailleurs === undefined) pl.complets++;
  const refoules = demande - cap;
  assurerVie(p);
  return { public: cap, note: `Guichets fermés : ${cap.toLocaleString('fr-BE')} spectateurs, environ ${refoules.toLocaleString('fr-BE')} personnes n’ont pas pu entrer.` };
}
