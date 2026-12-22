/**
 * Consignes du président à ses responsables : une orientation par pôle, suivie à chaque niveau de délégation.
 * La première de chaque liste est celle de départ.
 */
import type { Partie } from './types.ts';
import type { Pole } from './responsables.ts';

export interface Consigne { id: string; nom: string; texte: string }

export const CONSIGNES: Record<Pole, Consigne[]> = {
  benevoles: [
    { id: 'postes', nom: 'Remplir les postes', texte: 'Il cherche d’abord du monde pour les jours de match.' },
    { id: 'ambiance', nom: 'Soigner l’ambiance', texte: 'Il offre le souper des bénévoles plus tôt, avant qu’ils se lassent.' },
  ],
  buvette: [
    { id: 'normal', nom: 'Prévoir ce qu’il faut', texte: 'Le public attendu, avec un peu de marge.' },
    { id: 'large', nom: 'Prévoir large', texte: 'Presque jamais de rupture, mais plus d’argent dans la cave.' },
    { id: 'serre', nom: 'Limiter les stocks', texte: 'Moins d’argent immobilisé et de pertes, au risque de manquer.' },
  ],
  communication: [
    { id: 'varier', nom: 'Un peu de tout', texte: 'Les victoires, les matchs à domicile et la vie du club.' },
    { id: 'public', nom: 'Remplir le stade', texte: 'Il annonce le match à domicile avant tout le reste.' },
    { id: 'sponsors', nom: 'Montrer les sponsors', texte: 'Il parle des partenaires en priorité.' },
    { id: 'benevoles', nom: 'Trouver des bras', texte: 'Il appelle aux bénévoles en priorité.' },
  ],
  secretariat: [
    { id: 'cordial', nom: 'Rester cordial', texte: 'Il dit oui quand c’est possible et garde de bonnes relations.' },
    { id: 'ferme', nom: 'Rester ferme', texte: 'Il décline, conteste et évite les frais.' },
  ],
  jeunes: [
    { id: 'equilibre', nom: 'Un peu de tout', texte: 'Portes ouvertes en septembre et en janvier, stages pendant les congés.' },
    { id: 'nombre', nom: 'Attirer des enfants', texte: 'Des portes ouvertes tous les trois mois pendant la saison.' },
  ],
  sponsors: [
    { id: 'tour', nom: 'Tout proposer', texte: 'Chaque emplacement à tour de rôle.' },
    { id: 'maillot', nom: 'Le maillot d’abord', texte: 'Poitrine, dos et short : plus rentable, plus difficile à vendre.' },
    { id: 'proches', nom: 'Les petits commerces', texte: 'Panneaux et buvette : de petits contrats, plus faciles à signer.' },
  ],
  materiel: [
    { id: 'normal', nom: 'Remplacer à temps', texte: 'Il rachète quand c’est vraiment usé.' },
    { id: 'avance', nom: 'Toujours en bon état', texte: 'Il rachète tôt : de meilleures séances, plus de frais.' },
    { id: 'economie', nom: 'Faire durer', texte: 'Il use le matériel jusqu’au bout.' },
  ],
  evenements: [
    { id: 'varier', nom: 'Varier', texte: 'Souper, tournoi et tombola à tour de rôle.' },
    { id: 'simple', nom: 'Rester simple', texte: 'Le moins cher et le moins lourd pour les bénévoles.' },
    { id: 'grand', nom: 'Voir grand', texte: 'La plus grosse soirée possible : plus de frais, plus de recettes.' },
  ],
  supporters: [
    { id: 'tension', nom: 'Calmer les tensions', texte: 'Il réunit les supporters quand l’ambiance se dégrade.' },
    { id: 'proche', nom: 'Rester proche', texte: 'Il les réunit régulièrement, même quand tout va bien.' },
  ],
  teamManager: [
    { id: 'calme', nom: 'Intervenir si besoin', texte: 'Il réunit les cadres quand le vestiaire se tend.' },
    { id: 'present', nom: 'Rester au contact', texte: 'Il agit dès les premiers signes de tension.' },
  ],
  recruteur: [
    { id: 'faible', nom: 'Les postes faibles', texte: 'Il cherche là où l’équipe est la plus légère.' },
    { id: 'attaque', nom: 'L’attaque', texte: 'Attaquants, ailiers et meneurs.' },
    { id: 'defense', nom: 'La défense', texte: 'Gardiens, défenseurs et milieux défensifs.' },
  ],
  prepa: [
    { id: 'equilibre', nom: 'Équilibrer', texte: 'Un peu de récupération, un peu de prévention.' },
    { id: 'fraicheur', nom: 'La fraîcheur', texte: 'Les joueurs récupèrent plus vite, mais se blessent un peu plus à l’entraînement.' },
    { id: 'prevention', nom: 'Éviter les blessures', texte: 'Moins de blessures à l’entraînement, une récupération plus lente.' },
  ],
  medecin: [
    { id: 'tous', nom: 'Tout le monde', texte: 'Les mêmes soins pour chaque blessé.' },
    { id: 'titulaires', nom: 'Les titulaires d’abord', texte: 'Ceux qui jouent le plus reviennent plus vite, les autres attendent.' },
  ],
  ds: [
    { id: 'meilleur', nom: 'Le plus fort', texte: 'Le meilleur joueur disponible au poste.' },
    { id: 'jeunes', nom: 'Des jeunes', texte: 'Des joueurs de 23 ans au plus.' },
    { id: 'libres', nom: 'Des joueurs libres', texte: 'Sans indemnité à payer à un autre club.' },
  ],
  dtJeunes: [
    { id: 'surs', nom: 'Seulement les sûrs', texte: 'Il fait monter ceux qui ont le niveau ou un bel avenir.' },
    { id: 'oser', nom: 'Oser les jeunes', texte: 'Il tente aussi ceux qui sont un peu justes.' },
  ],
  analyste: [
    { id: 'adversaire', nom: 'Étudier l’adversaire', texte: 'Un avantage le jour du match.' },
    { id: 'nous', nom: 'Faire progresser les nôtres', texte: 'Un avantage réduit de moitié, mais des joueurs qui apprennent.' },
  ],
  prets: [
    { id: 'presses', nom: 'Ceux qui jouent le moins', texte: 'Il place d’abord les jeunes qui ne quittent pas le banc.' },
    { id: 'espoirs', nom: 'Les plus prometteurs', texte: 'Il place d’abord ceux qui ont le plus d’avenir.' },
  ],
};

export function consigneDe(p: Partie, pole: Pole): string {
  const id = p.responsables?.poles[pole]?.consigne;
  const l = CONSIGNES[pole];
  return (l.find((c) => c.id === id) ?? l[0]!).id;
}

export function reglerConsigne(p: Partie, pole: Pole, id: string): void {
  if (p.responsables && CONSIGNES[pole].some((c) => c.id === id)) p.responsables.poles[pole].consigne = id;
}

/** Effets du préparateur physique selon la consigne : points de récupération par jour et part des blessures évitées. */
export function reglagePrepa(p: Partie): { recup: number; prevention: number } {
  const c = consigneDe(p, 'prepa');
  return c === 'fraicheur' ? { recup: 4.5, prevention: 0.25 } : c === 'prevention' ? { recup: 1.5, prevention: 0.75 } : { recup: 3, prevention: 0.5 };
}
/** Chance quotidienne de gagner un jour de guérison, à compétence maximale. */
export function reglageMedecin(p: Partie, titulaire: boolean): number {
  return consigneDe(p, 'medecin') === 'titulaires' ? (titulaire ? 0.6 : 0.2) : 0.4;
}
export function reglageAnalyste(p: Partie): number { return consigneDe(p, 'analyste') === 'nous' ? 0.6 : 1.2; }
