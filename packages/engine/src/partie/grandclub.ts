/**
 * Ce qui change quand le club devient un grand club (Challenger Pro League et Pro League) : les mots et les montants.
 * Un club de Pro League n'a ni buvette tenue par des bénévoles, ni tondeuse à réviser, ni tombola : il a des salons,
 * une équipe technique et un gala des partenaires. Les mécanismes restent les mêmes, l'échelle non.
 */
import type { Partie } from './types.ts';
import type { Emplacement, Evenement } from './vie.ts';
import { poidsArgent } from './mesure.ts';
import type { Installation } from './stade.ts';

/** Niveau de la série du club (lu ici pour ne dépendre d'aucun autre module). */
const niveauDe = (p: Partie): number => p.pyramid.series[p.seriesId]!.level;

export const enPro = (p: Partie): boolean => niveauDe(p) <= 2;

/** Choisir le mot selon la taille du club. */
export const selonClub = <T>(p: Partie, amateur: T, pro: T): T => (enPro(p) ? pro : amateur);

/** Montant de grand club : `milliers` d'euros en Pro League, environ un sixième en Challenger Pro League. */
export function enMilliers(p: Partie, milliers: number): number {
  const x = milliers * 1_000 * (niveauDe(p) === 1 ? 1 : 0.16) * poidsArgent(niveauDe(p)) ** 0.6;
  const pas = x >= 100_000 ? 5_000 : x >= 10_000 ? 1_000 : 100;
  return Math.round(x / pas) * pas;
}

/** Montant lisible dans un texte. */
export const somme = (n: number): string => (Math.abs(n) >= 1_000_000 ? `${(n / 1_000_000).toLocaleString('fr-BE', { maximumFractionDigits: 1 })} million${Math.abs(n) >= 2_000_000 ? 's' : ''} d’euros` : `${Math.round(n).toLocaleString('fr-BE')} €`);

/* ---------- Événements ---------- */

export interface FicheEvenement { nom: string; cout: number; benevoles: number; texte: string; mois?: number[]; quand?: string; rendement?: number }

const EVENEMENTS_PRO: Partial<Record<Evenement, FicheEvenement>> = {
  souper: { nom: 'Gala des partenaires', cout: 60, benevoles: 0, texte: 'Quatre cents couverts, les joueurs à table avec les entreprises.', rendement: 1.35 },
  tournoi: { nom: 'Tournoi international de jeunes', cout: 45, benevoles: 0, texte: 'Les écoles des grands clubs européens sur vos terrains.', rendement: 1.05 },
  tombola: { nom: 'Vente aux enchères de maillots', cout: 4, benevoles: 0, texte: 'Les maillots portés par les joueurs, signés après le match.', rendement: 2.4 },
  car: { nom: 'Train spécial de supporters', cout: 40, benevoles: 0, texte: 'Un train entier pour le prochain déplacement : les places paient presque tout, et l’équipe se sent portée.', rendement: 0.85 },
  stage: { nom: 'Stages d’été au centre d’entraînement', cout: 35, benevoles: 0, texte: 'Trois semaines avec les entraîneurs du centre de formation.', mois: [7, 8], quand: 'en juillet et août', rendement: 1.3 },
  entreprises: { nom: 'Tournoi des partenaires', cout: 20, benevoles: 0, texte: 'Les entreprises partenaires jouent sur la pelouse du stade.', mois: [5, 6], quand: 'en mai et juin', rendement: 1.5 },
  fete: { nom: 'Fête du personnel', cout: 25, benevoles: 0, texte: 'Une soirée pour ceux qu’on ne voit jamais à la télévision. Elle ne rapporte rien.', rendement: 0 },
  portes: { nom: 'Stade ouvert aux familles', cout: 30, benevoles: 0, texte: 'Visite des vestiaires, entraînement public, séance de signatures.', mois: [8, 9], quand: 'en août et septembre', rendement: 0.7 },
  gala: { nom: 'Match des anciennes gloires', cout: 80, benevoles: 0, texte: 'Les héros des grandes années rechaussent les crampons devant leur public.', mois: [5, 6, 7], quand: 'de mai à juillet', rendement: 1.4 },
  diables: { nom: 'Fan zone Diables Rouges', cout: 30, benevoles: 0, texte: 'Écran géant sur le parvis pour un match de l’équipe nationale.', mois: [3, 6, 9, 10, 11], quand: 'les mois de matchs internationaux', rendement: 1.5 },
  ecole: { nom: 'Le club dans les écoles de la ville', cout: 12, benevoles: 0, texte: 'Deux joueurs et un entraîneur chaque semaine dans une école.', rendement: 0.1 },
};

/** Fiche d'un événement à l'échelle du club ; null s'il n'a pas de sens à ce niveau. */
export function evenementPro(p: Partie, ev: Evenement): FicheEvenement | null {
  const f = EVENEMENTS_PRO[ev];
  return f ? { ...f, cout: enMilliers(p, f.cout) } : null;
}

/* ---------- Emplacements et installations ---------- */

const EMPLACEMENTS_PRO: Partial<Record<Emplacement, string>> = {
  panneau: 'Écrans au bord de la pelouse', poitrine: 'Partenaire principal du maillot', dos: 'Dos du maillot', short: 'Manche et short',
  buvette: 'Nom des salons', tableau: 'Écran géant',
};
export const nomEmplacementPro = (e: Emplacement): string | undefined => EMPLACEMENTS_PRO[e];

export interface MotsInstallation { nom: string; niveaux: [string, string, string]; effet: string }

export const INSTALLATIONS_PRO: Record<Installation, MotsInstallation> = {
  terrain: { nom: 'Pelouse', niveaux: ['Pelouse usée', 'Pelouse naturelle', 'Pelouse hybride'], effet: 'Une pelouse qui tient tout l’hiver, moins de blessures et d’entraînements déplacés ; à l’abandon, elle blesse et gêne le jeu.' },
  eclairage: { nom: 'Éclairage', niveaux: ['Éclairage vieillissant', 'Éclairage aux normes', 'Éclairage pour la télévision'], effet: 'Des soirées télévisées sans dérogation, plus de public.' },
  vestiaires: { nom: 'Vestiaires et soins', niveaux: ['Vestiaires dépassés', 'Vestiaires modernes', 'Vestiaires et espace médical'], effet: 'Des joueurs de meilleure humeur, mieux soignés.' },
  tribune: { nom: 'Confort des tribunes', niveaux: ['Tribunes vieillissantes', 'Tribunes rénovées', 'Tribunes couvertes et confortables'], effet: 'Plus de spectateurs, même sous la pluie.' },
  buvette: { nom: 'Bars et salons', niveaux: ['Bars d’appoint', 'Bars rénovés', 'Salons et village d’avant-match'], effet: 'Le public arrive plus tôt et reste plus longtemps.' },
};

/** Les travaux d'un stade professionnel ne se comparent pas à ceux d'un terrain de village. */
export const facteurTravaux = (p: Partie): number => (niveauDe(p) === 1 ? 10 : niveauDe(p) === 2 ? 4 : 1);
