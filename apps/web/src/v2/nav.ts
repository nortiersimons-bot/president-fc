import type { IdAcquis } from '@president-fc/engine';

/** Demande d'ouverture d'un onglet précis, lue par l'écran au moment où il s'affiche. */
let demande: string | null = null;

export function demanderOnglet(onglet: string | undefined): void {
  demande = onglet ?? null;
}

export function prendreOnglet<T extends string>(defaut: T, permis: readonly string[]): T {
  const d = demande;
  demande = null;
  return d && permis.includes(d) ? (d as T) : defaut;
}

/** Un lieu où l'on se rend, en plein écran : chez soi, à table, à la maison communale, ou la visite du premier jour. */
export type Lieu = { quoi: 'facture' } | { quoi: 'pret' } | { quoi: 'tele' } | { quoi: 'serie' } | { quoi: 'concert' } | { quoi: 'tapis' } | { quoi: 'sangliers' } | { quoi: 'tentes' } | { quoi: 'boite' } | { quoi: 'char' } | { quoi: 'butannee' } | { quoi: 'anciens' } | { quoi: 'maman' } | { quoi: 'retourmaman' } | { quoi: 'parieur' } | { quoi: 'groupe' } | { quoi: 'papa' } | { quoi: 'bebe' } | { quoi: 'jeune' } | { quoi: 'tractation' } | { quoi: 'reprise' } | { quoi: 'dopage' } | { quoi: 'car' } | { quoi: 'pari' } | { quoi: 'police' } | { quoi: 'piquet' } | { quoi: 'pompe' } | { quoi: 'ronde' } | { quoi: 'deblai' } | { quoi: 'kicker' } | { quoi: 'chien' } | { quoi: 'arene' } | { quoi: 'centre' } | { quoi: 'u23' } | { quoi: 'salonvip' } | { quoi: 'escale' } | { quoi: 'siege' } | { quoi: 'releve' } | { quoi: 'adieux' } | { quoi: 'voisin'; id: string } | { quoi: 'curieux' } | { quoi: 'valise' } | { quoi: 'trophee' } | { quoi: 'orphelins' } | { quoi: 'sifflet' } | { quoi: 'divisions' } | { quoi: 'cap' } | { quoi: 'budget' } | { quoi: 'ficelles' } | { quoi: 'film' } | { quoi: 'journal' } | { quoi: 'ancien' } | { quoi: 'coachrival' } | { quoi: 'repos' } | { quoi: 'sang' } | { quoi: 'crue' } | { quoi: 'musee' } | { quoi: 'anniversaire' } | { quoi: 'menage' } | { quoi: 'kop' } | { quoi: 'nomtribune' } | { quoi: 'exterieur' } | { quoi: 'retro' } | { quoi: 'venteretro' } | { quoi: 'web' } | { quoi: 'tournee' } | { quoi: 'cartemembre' } | { quoi: 'cercle' } | { quoi: 'journeesponsors' } | { quoi: 'assurances' } | { quoi: 'toit' } | { quoi: 'veille' } | { quoi: 'padel' } | { quoi: 'terminal' } | { quoi: 'controleur' } | { quoi: 'arrosage' } | { quoi: 'veillee' } | { quoi: 'location' } | { quoi: 'jogging' } | { quoi: 'tables' } | { quoi: 'cartons' } | { quoi: 'brocante' } | { quoi: 'gourmande' } | { quoi: 'salle' } | { quoi: 'tonte' } | { quoi: 'chantier' } | { quoi: 'maison' } | { quoi: 'visite' } | { quoi: 'mots' } | { quoi: 'accueil' } | { quoi: 'arbitre' } | { quoi: 'entree' } | { quoi: 'president' } | { quoi: 'bar' } | { quoi: 'horaire' } | { quoi: 'radio' } | { quoi: 'huisclos' } | { quoi: 'fanzone' } | { quoi: 'stadecoupe' } | { quoi: 'gobelets' } | { quoi: 'devant' } | { quoi: 'travail'; id?: string } | { quoi: 'convoquer'; id: string } | { quoi: 'extrait'; id: string } | { quoi: 'tuyau' } | { quoi: 'detection' } | { quoi: 'enchere'; id: string } | { quoi: 'soir' } | { quoi: 'recrues' } | { quoi: 'cabine'; onglet?: 'numeros' | 'capitaine' | 'charte' | 'murs' } | { quoi: 'conseil' } | { quoi: 'repas' } | { quoi: 'medical'; id: string } | { quoi: 'hopital' } | { quoi: 'retour' } | { quoi: 'gardiens' } | { quoi: 'adieu' } | { quoi: 'patron' } | { quoi: 'emploi'; id: string } | { quoi: 'parking' } | { quoi: 'cote' } | { quoi: 'mercredi'; id?: string } | { quoi: 'accueilloin' } | { quoi: 'rue' } | { quoi: 'mental' } | { quoi: 'candidats' } | { quoi: 'mur' } | { quoi: 'lundi' } | { quoi: 'dispute' } | { quoi: 'stage' } | { quoi: 'secours' } | { quoi: 'gamin'; id: string } | { quoi: 'samedi' } | { quoi: 'ramassage' } | { quoi: 'nicolas' } | { quoi: 'album' } | { quoi: 'eveil' } | { quoi: 'filles' } | { quoi: 'gants' } | { quoi: 'voyage' } | { quoi: 'lavage' } | { quoi: 'tournoi' } | { quoi: 'devoirs' } | { quoi: 'parents' } | { quoi: 'etudes' } | { quoi: 'cellule' } | { quoi: 'acquis'; id?: IdAcquis } | { quoi: 'rencontre'; cle: string };
let surLieu: ((l: Lieu) => void) | null = null;
export function ecouterLieux(f: ((l: Lieu) => void) | null): void { surLieu = f; }
export function allerA(l: Lieu): void { if (courant && !demande) demande = courant; surLieu?.(l); }
/** L'onglet ouvert, pour y revenir quand on sort d'un lieu. */
let courant: string | null = null;
export function suivreOnglet(onglet: string): () => void { courant = onglet; return () => { if (courant === onglet) courant = null; }; }

/** La série à montrer dans Compétition, quand on cherche un club d'ailleurs. */
let serie: string | null = null;
export function demanderSerie(s: string | undefined): void { serie = s ?? null; }
export function prendreSerie(): string | null { const s = serie; serie = null; return s; }
