/**
 * Ce que les décisions du président laissent derrière elles : une cellule d'analyse, une salle de musculation, une
 * convention avec l'école… Chaque chose décidée existe vraiment. Elle a un nom, un endroit, un coût, un effet chaque
 * mois ou à chaque match, et elle peut fermer. Rien ici ne se joue en une phrase : ce qui est annoncé continue.
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Partie } from './types.ts';
import { ficheAdversaire } from './adversaire.ts';
import { assurerCarriere } from './carriere.ts';
import { assurerCourrier } from './courrier.ts';
import { enMilliers, enPro, somme } from './grandclub.ts';
import { levierArene } from './arene.ts';
import { levierCentre } from './centre.ts';
import { delier, relier, renouerLiens } from './liens.ts';
import { assurerJeunes, inscrireEnfants } from './jeunes.ts';
import { assurerSupporters } from './supporters.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerVie, debutDeMois, ECHELLE, mouvement, niveau, peutPayer, type Categorie, type Resultat } from './vie.ts';

export type IdAcquis =
  | 'cellule' | 'centre' | 'fondation' | 'salons' | 'stageSoleil'
  | 'rubrique' | 'antenne' | 'tarifFamilles' | 'plaques' | 'ecoleVoisine' | 'rotation' | 'voyage' | 'interdits' | 'noir' | 'filDeFer' | 'fetards' | 'cercleParents'
  | 'tribuneVendue' | 'actionnaireSportif' | 'stewards' | 'policePayee' | 'quartier' | 'cameras' | 'remiseJeunes' | 'ligneAbonnes'
  | 'muscu' | 'repasJeudi' | 'covoiturage' | 'echarpes' | 'marquoir' | 'jeunesArbitres' | 'defibrillateur' | 'journalClub' | 'salleLouee' | 'citerne' | 'robot' | 'kineLundi' | 'musee' | 'fanfare' | 'garderie' | 'parrains' | 'solidarite'
  | 'restaurant' | 'labo' | 'ecranGeant' | 'boutiqueVille' | 'reseauMonde' | 'studio' | 'psychologue' | 'residence' | 'prixVariables' | 'accueilJoueurs' | 'visites' | 'clubFrere' | 'sansLiquide' | 'laboPelouse' | 'carClub'
  | 'apprenti' | 'champion' | 'potager' | 'camp' | 'jumeauPro' | 'fresqueEcole' | 'veillee' | 'marcheClub' | 'collecte' | 'brocante' | 'documentaire' | 'maillotHopital' | 'tableCapitaines' | 'arbitrageOuvert' | 'chantreTribune' | 'conseilSupporters' | 'pariPropre' | 'donneesPartagees' | 'stadePrete' | 'cuisinierLocal' | 'chien';

/** Où l'effet se fait sentir. Les valeurs sont des parts (0,05 = 5 %), sauf la préparation (points d'entraîneur). */
export type Levier = 'preparation' | 'recrutement' | 'blessures' | 'recuperation' | 'public' | 'sponsors';
export const LEVIERS: Record<Levier, string> = {
  preparation: 'Préparation des matchs', recrutement: 'Avis sur les recrues', blessures: 'Guérison des blessés', recuperation: 'Récupération', public: 'Affluence', sponsors: 'Partenaires',
};
/** Ce qui bouge un peu chaque mois. */
export type Mensuel = 'vestiaire' | 'supporters' | 'commune' | 'comite' | 'benevoles' | 'reputation' | 'jeunes' | 'enfants' | 'abonnes' | 'terrain' | 'actionnaire';
export const MENSUELS: Record<Mensuel, string> = {
  vestiaire: 'Vestiaire', supporters: 'Supporters', commune: 'Commune', comite: 'Comité', benevoles: 'Bénévoles', reputation: 'Réputation', jeunes: 'Niveau des jeunes', enfants: 'Inscriptions', abonnes: 'Abonnés en ligne', terrain: 'Terrain', actionnaire: 'Actionnaire',
};
/** L'objet posé sur la table du club (écran « Né de vos décisions »). */
export type ObjetNe = 'ecran' | 'maison' | 'coeur' | 'verre' | 'micro' | 'journal' | 'banc' | 'haltere' | 'ballon' | 'sifflet' | 'camion' | 'livre' | 'arbre' | 'euro' | 'lampe' | 'plaque' | 'casserole' | 'gilet' | 'camera' | 'echarpe' | 'chien';

export type Mission = 'adversaires' | 'recrues' | 'blessures';
export const MISSIONS: Record<Mission, { nom: string; note: string }> = {
  adversaires: { nom: 'Préparer les matchs', note: 'L’équipe entre mieux armée' },
  recrues: { nom: 'Suivre les recrues', note: 'On se trompe moins au mercato' },
  blessures: { nom: 'Éviter les blessures', note: 'Les blessés reviennent plus tôt' },
};

export interface Acquis {
  id: IdAcquis; depuis: string;
  /** La décision qui l'a fait naître. */ origine: string;
  /** Dernier jour prévu. */ jusqua?: string;
  /** Fermé ce jour-là, et pourquoi. */ fin?: string; raison?: string;
  /** Mois de suite sans pouvoir le payer. */ pause?: number;
  /** Combien de fois la décision a été répétée (plaques, projets de quartier). */ rang?: number;
  /** Argent gagné (ou coûté) depuis l'ouverture. */ total?: number;
  gens?: { nom: string; metier: string }[]; mission?: Mission;
  /** Le président est passé la voir. */ vu?: true;
  /** Les derniers mots de cette chose-là, un par mois. */ mots?: { date: string; texte: string }[];
}

export interface FicheAcquis {
  nom: string; lieu: string; objet: ObjetNe;
  /** Une phrase : ce que c'est, maintenant que ça existe. */ note: string;
  /** Par mois : ce que ça coûte (négatif) ou rapporte. */ argent?: (p: Partie) => number; cat?: Categorie;
  leviers?: Partial<Record<Levier, number>>;
  mois?: Partial<Record<Mensuel, number>>;
  /** Durée prévue, en jours ; sans elle, c'est là pour de bon. */ jours?: number;
  /** Peut se répéter jusqu'à ce rang, avec un effet plus fort. */ max?: number;
  /** Fermer : ce que ça provoque. Absent : on ne revient pas dessus. */ fermer?: string;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
/** Montant d'un petit club : la base vaut en P4 et grandit avec le niveau. */
export const petit = (p: Partie, base: number): number => { const x = base * Math.sqrt(ECHELLE[niveau(p)]!.spect / 45), pas = Math.abs(x) >= 1_000 ? 50 : 10; return Math.round(x / pas) * pas; };
const a = (base: number) => (p: Partie) => petit(p, base);
const k = (milliers: number) => (p: Partie) => enMilliers(p, milliers);

export const ACQUIS: Record<IdAcquis, FicheAcquis> = {
  /* ---------- Nés des sujets de toujours ---------- */
  cellule: { nom: 'La cellule d’analyse de données', lieu: 'Salle d’analyse', objet: 'ecran', note: 'Trois ingénieurs, six écrans, une mission à la fois.', argent: k(-14), cat: 'personnel', fermer: 'Les trois ingénieurs partent, avec leurs modèles.' },
  centre: { nom: 'Les nouveaux terrains du centre', lieu: 'Centre de formation', objet: 'ballon', note: 'Deux entraîneurs de plus. Les jeunes progressent un peu chaque mois.', argent: k(-9), cat: 'jeunes', mois: { jeunes: 0.6 } },
  fondation: { nom: 'La fondation agrandie', lieu: 'En ville', objet: 'coeur', note: 'Écoles, hôpitaux, quartiers : elle sort toutes les semaines.', argent: k(-6), cat: 'événements', mois: { commune: 0.8, supporters: 0.4 }, max: 3, fermer: 'La ville et les écoles l’apprennent par le journal.' },
  salons: { nom: 'Les salons refaits', lieu: 'Tribune principale', objet: 'verre', note: 'Les partenaires viennent plus tôt et repartent plus tard.', argent: k(9), cat: 'hospitalité', leviers: { sponsors: 0.1 }, jours: 1460 },
  stageSoleil: { nom: 'Les jambes du stage', lieu: 'Vestiaire', objet: 'arbre', note: 'Une semaine de travail au calme, encore dans les jambes.', leviers: { recuperation: 0.25 }, jours: 75 },
  rubrique: { nom: 'La rubrique du mois', lieu: 'Dans le journal', objet: 'journal', note: 'Une demi-page sur le club, tous les premiers du mois.', leviers: { sponsors: 0.06 }, mois: { abonnes: 1, supporters: 0.3 }, jours: 730, fermer: 'Le journaliste ira raconter le club voisin.' },
  antenne: { nom: 'La radio en tribune', lieu: 'Tribune', objet: 'micro', note: 'Chaque match à domicile est commenté en direct.', leviers: { public: -0.01, sponsors: 0.04 }, mois: { abonnes: 1.4, supporters: 0.5 }, jours: 330 },
  tarifFamilles: { nom: 'Le tarif des familles', lieu: 'École des jeunes', objet: 'coeur', note: 'Le deuxième enfant paie la moitié.', argent: a(-35), cat: 'cotisations', mois: { enfants: 0.5, commune: 0.3 }, fermer: 'Plusieurs parents parlent de changer de club.' },
  plaques: { nom: 'Le mur des anciens', lieu: 'Buvette', objet: 'plaque', note: 'Une plaque de plus à chaque hommage. On s’arrête devant.', mois: { supporters: 0.2, comite: 0.2 }, max: 6 },
  ecoleVoisine: { nom: 'Le mercredi à l’école', lieu: 'École communale', objet: 'ballon', note: 'Un formateur y va chaque mois. Des enfants s’inscrivent.', mois: { enfants: 1, commune: 0.4, benevoles: -0.4 }, jours: 270, fermer: 'La directrice appelle le club voisin.' },
  rotation: { nom: 'Tout le monde joue', lieu: 'École des jeunes', objet: 'ballon', note: 'Chaque enfant a sa mi-temps. On gagne moins, on revient plus.', mois: { enfants: 0.6, jeunes: -0.3 }, jours: 270, fermer: 'Le parent qui avait écrit récrit.' },
  cercleParents: { nom: 'Les parents du samedi', lieu: 'École des jeunes', objet: 'coeur', note: 'On leur explique, ils aident au lieu de râler.', mois: { benevoles: 0.6 }, jours: 240 },
  voyage: { nom: 'Les souvenirs du voyage', lieu: 'Vestiaire', objet: 'camion', note: 'Une chanson, trois surnoms : le groupe en vit encore.', mois: { vestiaire: 1.2 }, jours: 200 },
  interdits: { nom: 'Les interdictions de stade', lieu: 'Entrée', objet: 'gilet', note: 'Quelques-uns restent dehors. Les autres reviennent.', leviers: { public: -0.01 }, mois: { supporters: 0.4, reputation: 0.2 }, jours: 365 },
  noir: { nom: 'Le terrain dans le noir', lieu: 'Terrain', objet: 'lampe', note: 'On s’entraîne aux phares de voiture jusqu’au printemps.', leviers: { preparation: -0.7 }, mois: { vestiaire: -1.2 }, jours: 110, fermer: 'L’électricien passe enfin.' },
  filDeFer: { nom: 'L’éclairage au fil de fer', lieu: 'Terrain', objet: 'lampe', note: 'Ça tient. Personne ne veut savoir comment.', mois: { benevoles: -0.4 }, jours: 60 },
  fetards: { nom: 'Le règlement oublié', lieu: 'Vestiaire', objet: 'banc', note: 'Une fois, on a fermé les yeux. D’autres essaient.', mois: { vestiaire: -0.8 }, jours: 120 },
  tribuneVendue: { nom: 'La tribune au nom d’une entreprise', lieu: 'Stade', objet: 'euro', note: 'L’enseigne est posée. Le chèque revient chaque mois.', argent: k(12), cat: 'sponsors', mois: { supporters: -0.4 }, jours: 1095 },
  actionnaireSportif: { nom: 'L’actionnaire aux transferts', lieu: 'Comité sportif', objet: 'banc', note: 'Il assiste à chaque réunion de recrutement. Il parle.', leviers: { recrutement: -0.12 }, mois: { vestiaire: -0.7, actionnaire: 1.6 }, jours: 365, fermer: 'Vous lui retirez sa chaise. Il s’en souviendra.' },
  stewards: { nom: 'Les stewards en plus', lieu: 'Entrée', objet: 'gilet', note: 'La ville compte moins de policiers, vous comptez plus de gilets.', argent: k(-6), cat: 'personnel', mois: { commune: 0.5, supporters: 0.2 }, jours: 300 },
  policePayee: { nom: 'La police payée par le club', lieu: 'Autour du stade', objet: 'gilet', note: 'Le club paie, le bourgmestre remercie.', mois: { commune: 0.9 }, jours: 300 },
  quartier: { nom: 'Le terrain du quartier', lieu: 'Derrière les tours', objet: 'ballon', note: 'Deux séances par semaine. On y repère aussi des talents.', argent: k(-4), cat: 'événements', mois: { commune: 0.6, jeunes: 0.3 }, max: 3, fermer: 'Le terrain se vide, puis se dégrade.' },
  cameras: { nom: 'Les caméras de la série', lieu: 'Vestiaire', objet: 'camera', note: 'Elles sont là toute la saison. On finit presque par les oublier.', leviers: { sponsors: 0.08 }, mois: { vestiaire: -0.9, abonnes: 3 }, jours: 270 },
  remiseJeunes: { nom: 'La remise des moins de 25 ans', lieu: 'Tribune debout', objet: 'echarpe', note: 'La tribune rajeunit et chante plus fort.', argent: k(-5), cat: 'entrées', leviers: { public: 0.03 }, mois: { supporters: 0.6 }, jours: 365, fermer: 'La tribune prépare une banderole.' },
  ligneAbonnes: { nom: 'La ligne des abonnés', lieu: 'Billetterie', objet: 'micro', note: 'Ouverte pour la fuite, gardée depuis : on y répond en deux minutes.', argent: k(-2), cat: 'personnel', mois: { supporters: 0.5 }, fermer: 'Les abonnés retombent sur un répondeur.' },

  /* ---------- Un petit club : le comité ---------- */
  muscu: { nom: 'Le local de musculation', lieu: 'Vestiaires', objet: 'haltere', note: 'Quatre machines d’occasion et un miroir qui flatte.', leviers: { blessures: 0.1, recuperation: 0.1 } },
  repasJeudi: { nom: 'Le repas du jeudi', lieu: 'Buvette', objet: 'casserole', note: 'Après l’entraînement, tout le monde reste à table.', argent: a(-90), cat: 'matériel', mois: { vestiaire: 1, benevoles: -0.5 }, fermer: 'Le jeudi, chacun rentre chez soi.' },
  covoiturage: { nom: 'Le covoiturage des jeunes', lieu: 'Parking', objet: 'camion', note: 'Un tableau, des noms, des sièges : plus d’enfant oublié.', mois: { enfants: 0.6, benevoles: 0.2 } },
  echarpes: { nom: 'Les écharpes en ligne', lieu: 'Sur internet', objet: 'echarpe', note: 'Un carton de commandes chaque semaine, emballé au bar.', argent: a(65), cat: 'boutique', mois: { abonnes: 0.6, benevoles: -0.3 }, fermer: 'Il reste quarante écharpes dans un carton.' },
  marquoir: { nom: 'Le marquoir lumineux', lieu: 'Stade', objet: 'ecran', note: 'On lit le score depuis la route.', leviers: { public: 0.02, sponsors: 0.05 } },
  jeunesArbitres: { nom: 'Les jeunes arbitres du club', lieu: 'Terrain annexe', objet: 'sifflet', note: 'Quatre gamins au sifflet, et des parents qui se taisent.', argent: a(-20), cat: 'arbitrage', mois: { reputation: 0.3, commune: 0.3 }, fermer: 'Deux d’entre eux arrêtent le foot.' },
  defibrillateur: { nom: 'Le défibrillateur', lieu: 'Mur de la buvette', objet: 'coeur', note: 'Dix personnes savent s’en servir. On espère que non.', mois: { commune: 0.2, supporters: 0.1 } },
  journalClub: { nom: 'Le journal du club', lieu: 'Dans les boîtes', objet: 'journal', note: 'Huit pages par mois, des fautes, et des annonces payées.', argent: a(35), cat: 'sponsors', mois: { supporters: 0.5, benevoles: -0.4 }, fermer: 'Le dernier numéro s’arrête au milieu d’une histoire.' },
  salleLouee: { nom: 'La salle louée le samedi', lieu: 'Buvette', objet: 'euro', note: 'Communions, anniversaires, et du bruit jusqu’à deux heures.', argent: a(170), cat: 'locations', mois: { commune: -0.7, benevoles: -0.6 }, fermer: 'Les voisins dorment, le trésorier moins.' },
  citerne: { nom: 'La citerne d’eau de pluie', lieu: 'Derrière le but', objet: 'arbre', note: 'Le terrain boit l’eau du toit.', argent: a(40), cat: 'frais fixes', mois: { terrain: 0.8 } },
  robot: { nom: 'Le robot tondeuse', lieu: 'Terrain', objet: 'arbre', note: 'Il tond la nuit. Les enfants lui ont donné un prénom.', argent: a(-12), cat: 'matériel', mois: { terrain: 1.4, benevoles: 0.5 } },
  kineLundi: { nom: 'Le kiné du lundi', lieu: 'Vestiaires', objet: 'coeur', note: 'Une table, des mains, des bobos pris à temps.', argent: a(-150), cat: 'staff', leviers: { blessures: 0.15 }, mois: { vestiaire: 0.3 }, fermer: 'On ressort la poche de glace.' },
  musee: { nom: 'Le couloir des souvenirs', lieu: 'Couloir du clubhouse', objet: 'plaque', note: 'Des maillots jaunis, une coupe cabossée, des visiteurs.', leviers: { sponsors: 0.03 }, mois: { supporters: 0.4 } },
  fanfare: { nom: 'La fanfare d’avant-match', lieu: 'Bord du terrain', objet: 'micro', note: 'Elle joue faux et tout le monde vient l’écouter.', argent: a(-45), cat: 'événements', leviers: { public: 0.03 }, mois: { supporters: 0.4 }, fermer: 'Un silence un peu triste avant le coup d’envoi.' },
  garderie: { nom: 'La garderie des jours de match', lieu: 'Clubhouse', objet: 'maison', note: 'Les petits dessinent, les parents regardent le match entier.', leviers: { public: 0.03 }, mois: { benevoles: -0.6, enfants: 0.3 }, fermer: 'Des parents repartent à la mi-temps.' },
  parrains: { nom: 'Les parrains des nouveaux', lieu: 'Buvette', objet: 'coeur', note: 'Chaque nouveau bénévole a quelqu’un à qui demander.', mois: { benevoles: 1 } },
  solidarite: { nom: 'La caisse de solidarité', lieu: 'Secrétariat', objet: 'coeur', note: 'Aucun enfant n’arrête parce que ses parents ne peuvent pas payer.', argent: a(-45), cat: 'cotisations', mois: { enfants: 0.6, commune: 0.6 }, fermer: 'Trois enfants ne reviennent pas.' },

  /* ---------- Un grand club : le conseil ---------- */
  restaurant: { nom: 'Le restaurant des joueurs', lieu: 'Centre d’entraînement', objet: 'casserole', note: 'Deux cuisiniers, zéro friture, sauf le vendredi.', argent: k(-8), cat: 'personnel', leviers: { recuperation: 0.2, blessures: 0.05 }, mois: { vestiaire: 0.4 }, fermer: 'Les livreurs retrouvent le chemin du parking.' },
  labo: { nom: 'Le laboratoire du sport', lieu: 'Centre d’entraînement', objet: 'haltere', note: 'Capteurs, sommeil, charge : on voit venir la déchirure.', argent: k(-7), cat: 'personnel', leviers: { blessures: 0.18 }, fermer: 'Les capteurs finissent dans un tiroir.' },
  ecranGeant: { nom: 'Le nouvel écran géant', lieu: 'Stade', objet: 'ecran', note: 'Les ralentis, les publicités, et les visages qui se découvrent.', leviers: { public: 0.02, sponsors: 0.08 } },
  boutiqueVille: { nom: 'La boutique du centre-ville', lieu: 'Rue commerçante', objet: 'maison', note: 'Deux étages, une vitrine, et des gens qui n’étaient jamais venus au stade.', argent: k(17), cat: 'boutique', mois: { supporters: 0.2 }, fermer: 'Un magasin de téléphones reprend le bail.' },
  reseauMonde: { nom: 'Le réseau de recruteurs', lieu: 'Six pays', objet: 'livre', note: 'Six paires d’yeux, et des rapports qui arrivent la nuit.', argent: k(-20), cat: 'personnel', leviers: { recrutement: 0.25 }, fermer: 'Les rapports s’arrêtent net.' },
  studio: { nom: 'Le studio du club', lieu: 'Sous la tribune', objet: 'camera', note: 'Le club raconte ses histoires lui-même.', argent: k(-4), cat: 'personnel', leviers: { sponsors: 0.06 }, mois: { abonnes: 2.5, supporters: 0.3 }, fermer: 'La chaîne se tait.' },
  psychologue: { nom: 'La psychologue du groupe', lieu: 'Au bout du couloir', objet: 'banc', note: 'Sa porte est ouverte. On y entre de plus en plus.', argent: k(-6), cat: 'personnel', mois: { vestiaire: 1.1 }, fermer: 'Le capitaine trouve que c’est dommage.' },
  residence: { nom: 'La résidence des jeunes', lieu: 'Centre de formation', objet: 'maison', note: 'Vingt-quatre chambres, un couvre-feu, des parents rassurés.', argent: k(-9), cat: 'jeunes', mois: { jeunes: 0.6, commune: 0.2 } },
  prixVariables: { nom: 'Les prix qui bougent', lieu: 'Billetterie', objet: 'euro', note: 'Un derby coûte cher, un lundi de pluie presque rien.', argent: k(22), cat: 'entrées', mois: { supporters: -0.9 }, fermer: 'La tribune y voit sa victoire.' },
  accueilJoueurs: { nom: 'L’accueil des nouveaux', lieu: 'Centre d’entraînement', objet: 'maison', note: 'Un logement, une école, un dentiste : trois jours au lieu de trois mois.', argent: k(-4), cat: 'personnel', mois: { vestiaire: 0.7 }, fermer: 'Les nouveaux se débrouillent.' },
  visites: { nom: 'Les visites du stade', lieu: 'Stade', objet: 'plaque', note: 'Chaque samedi matin, on s’assoit dans votre fauteuil.', argent: k(7), cat: 'événements', mois: { supporters: 0.3, abonnes: 0.5 }, fermer: 'Le guide rend son badge.' },
  clubFrere: { nom: 'Le club frère', lieu: 'À l’étranger', objet: 'ballon', note: 'Leurs meilleurs jeunes passent chez vous, vos entraîneurs passent chez eux.', argent: k(-11), cat: 'jeunes', leviers: { recrutement: 0.08 }, mois: { jeunes: 0.5, reputation: 0.2 }, fermer: 'Ils signent avec un concurrent.' },
  sansLiquide: { nom: 'Le stade sans argent liquide', lieu: 'Bars du stade', objet: 'euro', note: 'Des files plus courtes, et des grands-pères qui cherchent leur carte.', argent: k(12), cat: 'buvette', leviers: { public: -0.01 }, mois: { supporters: -0.3 }, fermer: 'Les pièces reviennent, les files aussi.' },
  laboPelouse: { nom: 'Les lampes de la pelouse', lieu: 'Stade', objet: 'lampe', note: 'De l’herbe de juin en plein mois de janvier.', argent: k(-6), cat: 'personnel', mois: { terrain: 1.6 }, leviers: { blessures: 0.04 }, fermer: 'Le premier gel fait le reste.' },
  carClub: { nom: 'Le car aux couleurs du club', lieu: 'Sur la route', objet: 'camion', note: 'Des sièges qui se couchent, et des enfants qui saluent.', leviers: { recuperation: 0.12, sponsors: 0.03 } },

  /* ---------- Nés du courrier ---------- */
  apprenti: { nom: 'L’apprenti du terrain', lieu: 'Terrain', objet: 'arbre', note: 'Dix-sept ans, un râteau, et enfin une raison de se lever.', argent: a(-40), cat: 'staff', mois: { terrain: 0.9, commune: 0.4 }, jours: 300, fermer: 'Il rend ses gants sans rien dire.' },
  champion: { nom: 'Le champion en visite', lieu: 'École des jeunes', objet: 'plaque', note: 'Son maillot est encadré. Les gamins le touchent avant de jouer.', mois: { jeunes: 0.3, enfants: 0.4 }, jours: 365 },
  potager: { nom: 'Le potager du club', lieu: 'Derrière la buvette', objet: 'arbre', note: 'La soupe du dimanche vient de là.', argent: a(15), cat: 'buvette', mois: { commune: 0.4, benevoles: 0.3 }, fermer: 'Les poireaux montent en fleur.' },
  camp: { nom: 'Le camp des mouvements de jeunesse', lieu: 'Terrain annexe', objet: 'maison', note: 'Trente tentes chaque été, et une pelouse à refaire.', argent: a(25), cat: 'locations', mois: { commune: 0.5, terrain: -0.4 }, jours: 365, fermer: 'Ils iront camper ailleurs.' },
  jumeauPro: { nom: 'L’accord avec le club pro', lieu: 'École des jeunes', objet: 'ballon', note: 'Leurs entraîneurs viennent, leurs recruteurs regardent.', argent: a(50), cat: 'jeunes', mois: { jeunes: 0.6, enfants: -0.3 }, jours: 730, fermer: 'Leurs entraîneurs ne viendront plus.' },
  fresqueEcole: { nom: 'Les dessins des enfants', lieu: 'Mur du stade', objet: 'plaque', note: 'Cent vingt dessins sur le mur, et des grands-parents devant.', leviers: { public: 0.015 }, mois: { commune: 0.3 }, jours: 540 },
  veillee: { nom: 'La table des isolés', lieu: 'Buvette', objet: 'casserole', note: 'Un dimanche par mois, personne ne mange seul.', argent: a(-30), cat: 'événements', mois: { commune: 0.7, supporters: 0.4 }, jours: 540, fermer: 'Monsieur Albert demande quand ça reprend.' },
  marcheClub: { nom: 'Le marché du samedi', lieu: 'Parking', objet: 'euro', note: 'Six échoppes sur le parking, et du monde au bar dès dix heures.', argent: a(75), cat: 'locations', mois: { supporters: 0.2, commune: 0.3, benevoles: -0.5 }, jours: 365, fermer: 'Le parking redevient un parking.' },
  collecte: { nom: 'La collecte de sang', lieu: 'Clubhouse', objet: 'coeur', note: 'Quatre fois par an, le vestiaire se remplit de courageux.', mois: { commune: 0.5, reputation: 0.2 } },
  brocante: { nom: 'La brocante du club', lieu: 'Rue du stade', objet: 'euro', note: 'Les emplacements se réservent d’une année à l’autre.', argent: a(45), cat: 'événements', mois: { benevoles: -0.4, commune: 0.2 }, jours: 365, fermer: 'Un autre club la reprend.' },
  documentaire: { nom: 'Le film sur le club', lieu: 'En salle', objet: 'camera', note: 'Il passe encore dans les écoles de cinéma. Et au bar.', leviers: { sponsors: 0.05 }, mois: { reputation: 0.3, abonnes: 1 }, jours: 540 },
  maillotHopital: { nom: 'Les visites à l’hôpital', lieu: 'Pédiatrie', objet: 'coeur', note: 'Deux joueurs, un mardi par mois. Ils en reviennent changés.', mois: { commune: 0.5, vestiaire: 0.4 }, jours: 540, fermer: 'Les infirmières demandent des nouvelles.' },
  tableCapitaines: { nom: 'La table des capitaines', lieu: 'Votre bureau', objet: 'banc', note: 'Quatre joueurs, un café, une fois par mois. Rien ne traîne.', mois: { vestiaire: 1, comite: -0.2 }, jours: 365, fermer: 'Le capitaine prend note.' },
  arbitrageOuvert: { nom: 'Les arbitres expliquent', lieu: 'Salle de presse', objet: 'sifflet', note: 'Une fois par mois, un arbitre revoit ses images avec le public.', mois: { reputation: 0.5, supporters: 0.2 }, jours: 365 },
  chantreTribune: { nom: 'La sono de la tribune', lieu: 'Tribune debout', objet: 'micro', note: 'Un meneur, un tambour, un volume que les voisins connaissent.', leviers: { public: 0.02 }, mois: { supporters: 0.6, commune: -0.4 }, jours: 365, fermer: 'Un match entier sans un chant.' },
  conseilSupporters: { nom: 'Le conseil des supporters', lieu: 'Salle du conseil', objet: 'banc', note: 'Deux chaises pour eux, et des questions que personne n’osait poser.', mois: { supporters: 1, comite: -0.4 }, fermer: 'Ils ressortent par la porte de devant, micro tendu.' },
  pariPropre: { nom: 'Le maillot sans pari', lieu: 'Sur le maillot', objet: 'echarpe', note: 'Vous avez refusé un gros chèque. Les parents vous arrêtent dans la rue.', leviers: { sponsors: 0.05 }, mois: { reputation: 0.4, commune: 0.4 }, jours: 730 },
  donneesPartagees: { nom: 'Le partenariat avec l’université', lieu: 'Centre d’entraînement', objet: 'livre', note: 'Des doctorants comptent les sprints. L’entraîneur lit leurs rapports.', argent: k(-2), cat: 'personnel', leviers: { blessures: 0.08, preparation: 0.2 }, jours: 730, fermer: 'Les doctorants plient leurs trépieds.' },
  stadePrete: { nom: 'Le stade prêté aux associations', lieu: 'Stade', objet: 'maison', note: 'Une journée par mois, le stade est à la ville.', argent: k(-3), cat: 'événements', mois: { commune: 1, terrain: -0.5 }, jours: 365, fermer: 'Le bourgmestre l’apprend en réunion.' },
  cuisinierLocal: { nom: 'Les producteurs du coin', lieu: 'Bars du stade', objet: 'casserole', note: 'Des frites d’ici, un peu plus chères, beaucoup meilleures.', argent: k(-3), cat: 'buvette', mois: { commune: 0.5, supporters: 0.5 }, jours: 540, fermer: 'Les frites congelées reviennent.' },
  /* ---------- Trouvé sur le parking ---------- */
  chien: { nom: 'Le chien du club', lieu: 'Devant la buvette', objet: 'chien', note: 'Il dort dans le rond central et connaît l’heure des saucisses.', argent: a(-22), cat: 'frais fixes', mois: { supporters: 0.4, enfants: 0.4 }, fermer: 'Il retourne chez une dame du village. Les petits ne vous parlent plus.' },
};

/* ---------- Lire ---------- */

export const acquisActifs = (p: Partie): Acquis[] => (p.acquis ?? []).filter((x) => !x.fin);
export const acquisDe = (p: Partie, id: IdAcquis): Acquis | undefined => p.acquis?.find((x) => x.id === id && !x.fin);
export const aDeja = (p: Partie, id: IdAcquis): boolean => !!acquisDe(p, id);
/** Né depuis peu (ou retrouvé dans une partie déjà commencée) et pas encore vu par le président. */
export const acquisNeufs = (p: Partie): Acquis[] => acquisActifs(p).filter((x) => !x.vu && (addDays(x.depuis, 28) >= p.date || (!!p.acquisRattrapes && x.depuis < p.acquisRattrapes && addDays(p.acquisRattrapes, 28) >= p.date)));
/** Fermés ou arrivés à leur terme, le plus récent d'abord. */
export const acquisFinis = (p: Partie): Acquis[] => (p.acquis ?? []).filter((x) => !!x.fin).sort((x, y) => (y.fin! < x.fin! ? -1 : 1));

/** Une cellule qui débute rend la moitié de ce qu'elle rendra au bout de six mois. */
export const rodage = (p: Partie, x: Acquis): number => Math.min(1, 0.5 + (Date.parse(p.date) - Date.parse(x.depuis)) / 864e5 / 360);
const LEVIER_MISSION: Record<Mission, [Levier, number]> = { adversaires: ['preparation', 1.1], recrues: ['recrutement', 0.45], blessures: ['blessures', 0.2] };

/** Ce qu'une chose change aujourd'hui à chaque match ou à chaque dossier. */
export function leviersDe(p: Partie, x: Acquis): Partial<Record<Levier, number>> {
  if (x.fin || x.pause) return {};
  if (x.id === 'cellule') { const [l, n] = LEVIER_MISSION[x.mission ?? 'adversaires']; return { [l]: Math.round(n * rodage(p, x) * 100) / 100 }; }
  return ACQUIS[x.id].leviers ?? {};
}

/** Somme d'un levier sur tout ce que le club a construit. */
export function levier(p: Partie, l: Levier): number {
  if (!p.acquis?.length && !p.centre && !p.arene) return 0;
  let n = levierCentre(p, l) + levierArene(p, l);
  for (const x of p.acquis ?? []) n += leviersDe(p, x)[l] ?? 0;
  const max: Record<Levier, number> = { preparation: 1.8, recrutement: 0.7, blessures: 0.4, recuperation: 0.6, public: 0.15, sponsors: 0.35 };
  return clamp(n, -0.7, max[l]);
}

const rangDe = (x: Acquis) => 1 + ((x.rang ?? 1) - 1) * 0.5;
export const argentMensuel = (p: Partie, x: Acquis): number => Math.round((ACQUIS[x.id].argent?.(p) ?? 0) * rangDe(x));
/** Ce que coûte chaque mois tout ce qui a été décidé (nombre négatif : ça coûte). */
export const chargeAcquis = (p: Partie): number => acquisActifs(p).reduce((n, x) => n + argentMensuel(p, x), 0);
/** Une dépense mensuelle de plus tient-elle six mois avec la caisse d'aujourd'hui ? */
export function supporteCharge(p: Partie, id: IdAcquis): boolean {
  const c = ACQUIS[id].argent?.(p) ?? 0;
  return c >= 0 || p.bacASable === true || assurerVie(p).caisse >= -(Math.min(0, chargeAcquis(p)) + c) * 6;
}

/* ---------- Ouvrir, régler, fermer ---------- */

const PRENOMS = ['Inès', 'Karim', 'Laura', 'Simon', 'Yasmine', 'Olivier', 'Chloé', 'Bram', 'Sofia', 'Antoine', 'Lotte', 'Mehdi'];
const NOMS = ['Verhaegen', 'Bouzid', 'Lacroix', 'Peeters', 'Moreau', 'Jacobs', 'Diallo', 'Marchal', 'Willems', 'Ferrari'];

/** Une chose naît d'une décision. La même décision, une seconde fois, la prolonge ou la renforce. */
export function acquerir(p: Partie, id: IdAcquis, origine: string, depuis = p.date): Acquis {
  const f = ACQUIS[id], deja = acquisDe(p, id), jusqua = f.jours ? addDays(depuis, f.jours) : undefined;
  if (deja) {
    if (f.max) deja.rang = Math.min(f.max, (deja.rang ?? 1) + 1);
    if (jusqua && (!deja.jusqua || jusqua > deja.jusqua)) deja.jusqua = jusqua;
    return deja;
  }
  const x: Acquis = { id, depuis, origine, ...(jusqua ? { jusqua } : {}) };
  if (id === 'cellule') {
    const rng = Rng.fromSeed(`cellule:${p.seed}:${p.clubId}`), pr = rng.shuffle(PRENOMS), nm = rng.shuffle(NOMS);
    x.gens = ['Images et tactique', 'Suivi des recrues', 'Charge et blessures'].map((metier, i) => ({ nom: `${pr[i]} ${nm[i]}`, metier }));
    x.mission = 'adversaires';
  }
  (p.acquis ??= []).push(x);
  relier(p, x);
  return x;
}

export function fermerAcquis(p: Partie, id: IdAcquis, raison?: string): Resultat {
  const x = acquisDe(p, id), f = ACQUIS[id];
  if (!x) return { ok: false, texte: 'Le club ne l’a pas, ou plus.' };
  if (!raison && !f.fermer) return { ok: false, texte: 'C’est là pour de bon.' };
  x.fin = p.date; x.raison = raison ?? 'Fermé par vous'; delete x.pause; delier(p, id);
  // Ce que chaque mois apportait se perd d'un coup, et un peu plus.
  if (!raison) for (const [m, n] of Object.entries(f.mois ?? {}) as [Mensuel, number][]) if (m !== 'jeunes' && m !== 'enfants' && m !== 'abonnes') bouger(p, m, -n * (n > 0 ? 6 : 3));
  if (id === 'noir' && !raison) mouvement(p, 'matériel', -petit(p, 600));
  if (id === 'actionnaireSportif' && !raison && p.actionnaire) p.actionnaire.patience = clamp(p.actionnaire.patience - 10);
  const texte = `${f.nom} : c’est fini. ${raison ? `${raison}.` : f.fermer}`;
  p.nouvelles.push({ date: p.date, type: 'club', texte });
  return { ok: true, texte };
}

export function donnerMission(p: Partie, m: Mission): Resultat {
  const x = acquisDe(p, 'cellule');
  if (!x) return { ok: false, texte: 'Le club n’a pas de cellule d’analyse.' };
  if (x.mission === m) return { ok: false, texte: 'Ils y travaillent déjà.' };
  x.mission = m;
  return { ok: true, texte: m === 'adversaires' ? 'Dès le prochain match, l’entraîneur aura leurs images.' : m === 'recrues' ? 'Chaque joueur repéré passera d’abord par leurs écrans.' : 'Ils suivent les charges : les blessés reviendront plus tôt.' };
}

/* ---------- Chaque mois ---------- */

/** Fait bouger une jauge du club ; les inscriptions se comptent en enfants. */
export function bouger(p: Partie, m: Mensuel, n: number): void {
  if (m === 'enfants') { if (n > 0) inscrireEnfants(p, n); else for (let i = 0; i < -n; i++) { const e = [...assurerJeunes(p).equipes].sort((u, v) => v.enfants - u.enfants)[0]; if (e && e.enfants > 7) e.enfants--; } }
  if (m === 'vestiaire') { const v = assurerVestiaire(p); v.ambiance = clamp(v.ambiance + n); for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale + n * 0.8); } }
  if (m === 'supporters') { const s = assurerSupporters(p); s.humeur = clamp(s.humeur + n); }
  if (m === 'commune') { const v = assurerVie(p); v.commune.relation = clamp(v.commune.relation + n); }
  if (m === 'comite') { const v = assurerVie(p); v.comite.confiance = clamp(v.comite.confiance + n); }
  if (m === 'benevoles') for (const b of assurerVie(p).benevoles) b.motivation = clamp(b.motivation + n);
  if (m === 'reputation') { const c = assurerCarriere(p); c.reputation = clamp(c.reputation + n); }
  if (m === 'jeunes') for (const e of assurerJeunes(p).equipes) e.qualite = clamp(e.qualite + n);
  if (m === 'abonnes') assurerCourrier(p).reseau.abonnes += Math.round(assurerCourrier(p).reseau.abonnes * 0.006 * n) + Math.round(3 * n);
  if (m === 'terrain' && p.stade) { const t = p.stade.installations.terrain; t.etat = clamp(t.etat + n); }
  if (m === 'actionnaire' && p.actionnaire) p.actionnaire.patience = clamp(p.actionnaire.patience + n);
}

/** Ce que la cellule a trouvé ce mois-ci : du concret, tiré de la partie. */
export function rapportCellule(p: Partie, x: Acquis): string {
  if (x.mission === 'recrues') {
    const c = p.mercato?.candidats ?? [];
    if (!c.length) return 'Aucun joueur repéré à passer au crible. Envoyez les recruteurs, ils sont prêts.';
    const m = [...c].sort((u, v) => playerAbility(p.players[v.playerId]!) - playerAbility(p.players[u.playerId]!))[0]!, j = p.players[m.playerId]!;
    return `Sur ${c.length} joueur${c.length > 1 ? 's' : ''} repéré${c.length > 1 ? 's' : ''}, leurs chiffres en sortent un : ${j.firstName} ${j.lastName}.`;
  }
  const noyau = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  if (x.mission === 'blessures') {
    const b = noyau.filter((j) => j.injuryDays > 0).length, u = [...noyau].filter((j) => !j.injuryDays).sort((s, t) => t.fatigue - s.fatigue)[0];
    return `${b ? `${b} blessé${b > 1 ? 's' : ''} suivi${b > 1 ? 's' : ''} de près.` : 'Aucun blessé.'}${u && u.fatigue > 8 ? ` Les jambes les plus lourdes : ${u.firstName} ${u.lastName}.` : ' Les jambes sont légères.'}`;
  }
  const adv = prochainAdversaire(p), f = adv ? ficheAdversaire(p, adv) : null;
  if (!f) return 'Pas de match en vue : ils revoient toute votre saison, image par image.';
  if (!f.buts && !f.encaisses) return `${f.nom} n’a encore rien montré cette saison. On passe l’année dernière au ralenti.`;
  const total = Math.max(1, f.buts + f.encaisses);
  return `${f.nom} : ${f.encaisses > f.buts ? 'une défense qui craque' : 'une attaque à surveiller'} (${f.buts} buts marqués, ${f.encaisses} encaissés). ${f.encaisses / total > 0.55 ? 'Il faut les presser haut.' : 'Il faut fermer l’axe.'}`;
}
export function prochainAdversaire(p: Partie): string | null {
  for (const r of p.pyramid.rounds[p.seriesId] ?? []) { const m = r.matches.find((q) => q[2] < 0 && (q[0] === p.clubId || q[1] === p.clubId)); if (m) return m[0] === p.clubId ? m[1] : m[0]; }
  return null;
}

/** Chaque jour : ce qui arrive à son terme ; le premier du mois : factures, recettes et effets. */
export function acquisJour(p: Partie): void {
  renouerLiens(p);
  for (const x of acquisActifs(p)) if (x.jusqua && x.jusqua < p.date) {
    fermerAcquis(p, x.id, x.id === 'noir' ? 'Les jours rallongent, on n’y pense plus' : 'C’était prévu pour ce temps-là');
  }
  if (!debutDeMois(p.date)) return;
  for (const x of acquisActifs(p)) {
    const f = ACQUIS[x.id], argent = argentMensuel(p, x);
    if (argent < 0 && !peutPayer(p, -argent)) {
      x.pause = (x.pause ?? 0) + 1;
      if (x.pause >= 3) fermerAcquis(p, x.id, 'Trois mois sans pouvoir payer');
      else p.nouvelles.push({ date: p.date, type: 'club', texte: `${f.nom} : plus d’argent pour ce mois-ci (${somme(-argent)}). Tout s’arrête en attendant.` });
      continue;
    }
    delete x.pause;
    if (argent) { mouvement(p, f.cat ?? 'événements', argent); x.total = (x.total ?? 0) + argent; }
    // On vit déjà depuis quelques semaines avec ce qui date du mois passé ; le reste commence au mois suivant.
    if (addDays(x.depuis, 14) > p.date) continue;
    for (const [m, n] of Object.entries(f.mois ?? {}) as [Mensuel, number][]) {
      if (m === 'enfants') { if (Rng.fromSeed(`acquis:${p.seed}:${x.id}:${p.date}`).chance(Math.abs(n) * rangDe(x))) bouger(p, m, Math.sign(n)); }
      else bouger(p, m, n * rangDe(x));
    }
    if (x.id === 'cellule') {
      const texte = rapportCellule(p, x);
      x.mots = [...(x.mots ?? []), { date: p.date, texte }].slice(-6);
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Cellule d’analyse · ${texte}` });
      if (x.mission === 'recrues') for (const c of p.mercato?.candidats ?? []) c.flou = Math.round(c.flou * (1 - 0.5 * rodage(p, x)) * 100) / 100;
    }
  }
}

/* ---------- Les parties déjà commencées ---------- */

/** Ce qu'une décision du comité, déjà votée avant cette version, aurait dû laisser. */
const DU_COMITE: Partial<Record<string, IdAcquis>> = { donnees: 'cellule', centre: 'centre', fondation: 'fondation', loges: 'salons', familles: 'tarifFamilles', hommage: 'plaques' };
/** Et une réponse à une lettre. */
const DU_COURRIER: Record<string, Partial<Record<number, IdAcquis>>> = {
  journalSuite: { 0: 'rubrique' }, radio: { 0: 'antenne' }, ecole: { 0: 'ecoleVoisine' }, proTribune: { 0: 'tribuneVendue' }, proActionnaire: { 1: 'actionnaireSportif' }, proFondation: { 0: 'quartier' }, proSerie: { 0: 'cameras' }, proUltras: { 1: 'remiseJeunes' }, proPolice: { 0: 'policePayee', 1: 'stewards' },
};

/**
 * Une seule fois par partie : ce que le président a décidé avant que ces choses existent apparaît dans son club, à la
 * date de sa décision. Un projet voté mais reporté faute d'argent attend toujours la caisse.
 */
export function rattraperAcquis(p: Partie): IdAcquis[] {
  if (p.acquisRattrapes) return [];
  p.acquisRattrapes = p.date;
  const crees: IdAcquis[] = [];
  const naitre = (id: IdAcquis, origine: string, date: string) => { const f = ACQUIS[id]; if (f.jours && addDays(date, f.jours) < p.date) return; if (!aDeja(p, id)) crees.push(id); acquerir(p, id, origine, date); };
  const c = p.comite;
  for (const d of c?.decisions ?? []) {
    const id = d.sujet && DU_COMITE[d.sujet];
    if (!id || !d.adopte) continue;
    const reporte = c!.reportes?.some((r) => r.sujet === d.sujet && r.date === d.date) || p.nouvelles.some((n) => n.date === d.date && n.texte.startsWith(`Comité · ${d.titre}`) && n.texte.includes('reporté'));
    if (reporte) { if (d.sujet && !(c!.attente ?? []).some((q) => q.sujet === d.sujet)) { (c!.attente ??= []).push({ sujet: d.sujet, date: d.date }); d.attend = true; } c!.reportes = (c!.reportes ?? []).filter((r) => r.sujet !== d.sujet); continue; }
    naitre(id, d.titre, d.date);
    if (aDeja(p, id)) d.ouvre = id;
  }
  for (const l of p.courrier?.lettres ?? []) {
    const id = l.reponse === undefined ? undefined : DU_COURRIER[l.modele]?.[l.reponse];
    if (id) naitre(id, l.objet.replace(/ \[[^\]]*\]$/, ''), l.date);
  }
  if (crees.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Ce que vous aviez décidé est là : ${crees.map((id) => ACQUIS[id].nom.toLowerCase()).join(', ')}. À voir dans Club › Direction.` });
  return crees;
}
