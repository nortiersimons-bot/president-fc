/**
 * Ce qui relie entre elles les choses du club. Une décision prise à un endroit (une lettre, un vote, un bouton) doit se
 * retrouver partout où l'on parle de la même chose : un seul défibrillateur, un seul club professionnel ami, une seule psychologue.
 */
import { addDays } from '../world/dates.ts';
import { acquisDe, fermerAcquis, type Acquis, type IdAcquis } from './acquis.ts';
import { assurerFederation } from './federation.ts';
import { assurerMarche, partenairesPossibles } from './marche.ts';
import { assurerRacines, mentalPossible } from './racines.ts';
import { assurerVieStaff } from './tablee.ts';
import type { Partie } from './types.ts';

/** Personnes formées aux premiers gestes par une soirée au club. */
export const FORMES_SOIREE = 10;

/** Les secours : l'appareil et les gens qui savent s'en servir. */
export function formerAuxGestes(p: Partie): void {
  const c = (assurerVieStaff(p).coeur ??= { formes: 0, sauves: 0 });
  c.formes = Math.max(c.formes, FORMES_SOIREE);
}

/** Une décision vient de faire naître quelque chose : le reste du club le sait. */
export function relier(p: Partie, x: Acquis): void {
  switch (x.id) {
    case 'defibrillateur': {
      const c = (assurerVieStaff(p).coeur ??= { formes: 0, sauves: 0 });
      // Acheté à la main, l'appareil vient sans la soirée de formation ; voté ou commandé après un malaise, elle est comprise.
      if (!c.appareil) { c.appareil = x.depuis; formerAuxGestes(p); }
      break;
    }
    case 'psychologue': if (mentalPossible(p)) { const r = assurerRacines(p); r.mental = { ...(r.mental ?? { seances: {} }), nom: 'Claire Vandamme', depuis: x.depuis }; } break;
    case 'jeunesArbitres': assurerFederation(p).arbitres++; break;
    case 'jumeauPro': {
      const mk = assurerMarche(p), club = partenairesPossibles(p)[0];
      if (!mk.partenaire && club) { mk.partenaire = { clubId: club, depuis: p.pyramid.year }; p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club professionnel avec qui l’on travaille désormais : ${p.pyramid.clubs[club]?.name}.` }); }
      break;
    }
    case 'chantreTribune': if (p.kop) { p.kop.tambour = true; p.kop.confiance.capo = Math.min(100, p.kop.confiance.capo + 8); } break;
    default:
  }
}

/** Une chose a fermé : ce qui en dépendait s'arrête aussi. */
export function delier(p: Partie, id: IdAcquis): void {
  if (id === 'chien' && p.mains) { delete p.mains.chien; p.mains.chienRefuse = p.date; }
  if (id === 'psychologue' && p.racines) delete p.racines.mental;
  if (id === 'jumeauPro' && p.marche) delete p.marche.partenaire;
  if (id === 'jeunesArbitres' && p.federation) p.federation.arbitres = Math.max(0, p.federation.arbitres - 1);
}

/** La boutique en ligne prend la suite de la petite page d'écharpes : un seul site, un seul carton. */
export function reprendreEcharpes(p: Partie): boolean {
  if (!acquisDe(p, 'echarpes')) return false;
  fermerAcquis(p, 'echarpes', 'La boutique en ligne a pris la suite');
  return true;
}

/** Les parties commencées avant que ces liens existent : on les noue une fois. */
export function renouerLiens(p: Partie): void {
  if (p.liensNoues) return;
  p.liensNoues = p.date;
  for (const id of ['defibrillateur', 'psychologue', 'jeunesArbitres', 'jumeauPro', 'chantreTribune'] as const) { const x = acquisDe(p, id); if (x) relier(p, x); }
  const c = p.vieStaff?.coeur;
  if (c?.appareil && !acquisDe(p, 'defibrillateur')) (p.acquis ??= []).push({ id: 'defibrillateur', depuis: c.appareil, origine: 'Acheté par vous', vu: true });
  if (p.garderobe?.web) reprendreEcharpes(p);
}

/** Avec la convention signée avec le service du sang, la salle est promise d'avance : une collecte par saison de l'année. */
export const MOIS_COLLECTE = ['10', '01', '04', '07'];
export const prochaineCollecte = (date: string): string => addDays(date, 17);
