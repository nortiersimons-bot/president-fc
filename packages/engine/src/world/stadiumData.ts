/**
 * Stades réels des clubs de D1 2026-27 : propriétaire, mode d'occupation, pelouse, projets en cours.
 * Relevé du 29/11/2026 ; chaque donnée porte sa source. Champ absent : non trouvé (rien d'inventé).
 */

export type PitchType = 'naturelle' | 'hybride' | 'synthétique';

export interface RealStadiumProject {
  label: string;
  status: string;
  source: string;
  /** Projet simulé par le jeu (coût et date d'ouverture publiés). */
  simulated?: { newCapacity: number; costEuros: number; worksStart: string; opening: string; financing: string };
}

export interface RealStadiumInfo {
  opened?: number;
  lastWorks?: string;
  owner?: string;
  use?: string;
  pitch?: PitchType;
  pitchSource?: string;
  projects: RealStadiumProject[];
  sources: string[];
}

const S25 = 'Sporza, 01/04/2025 (projets de stade des clubs)';

export const REAL_STADIUMS_2026: Record<string, RealStadiumInfo> = {
  'club-brugge': {
    opened: 1975, lastWorks: '1998, travaux réguliers jusqu’en 2016', owner: 'Ville de Bruges', use: 'Locataire (avec le Cercle)',
    pitch: 'hybride', pitchSource: 'Wikipedia (Mixto depuis 2015)',
    projects: [{
      label: 'Nouveau stade sur le site Olympia (40 116 places, dont environ 5 000 places B2B)',
      status: 'Permis d’environnement 2024 ; recours rejeté par le Raad voor Vergunningsbetwistingen (07/2026) ; recours au Conseil d’État (non suspensif) ; travaux préparatoires depuis le 27/10/2026, première pierre début 2027, ouverture prévue pour 2029-30. Terrain de la Ville en emphytéose.',
      source: 'Sporza 09/07/2026 et 06/09/2026 ; VRT 27/10/2026',
      simulated: { newCapacity: 40_116, costEuros: 200_000_000, worksStart: '2027-01-01', opening: '2029-07-01', financing: 'Fonds propres du club (200 M€, Sporza 06/09/2026)' },
    }],
    sources: ['Wikipedia, Jan Breydelstadion'],
  },
  'cercle-brugge': {
    opened: 1975, owner: 'Ville de Bruges', use: 'Locataire ; accord-cadre de 2021 avec la Ville',
    pitch: 'hybride', pitchSource: 'Wikipedia (stade partagé)',
    projects: [{ label: 'Stade propre d’au moins 8 500 places (modèle Easi Arena)', status: 'Plan d’aménagement (RUP) en préparation par la province ; location possible dans le nouveau stade du Club en attendant.', source: 'Sporza, 09/07/2026' }],
    sources: ['Sporza, 09/07/2026'],
  },
  'union-sg': {
    owner: 'Donation royale (emphytéose à la commune de Saint-Gilles, qui loue au club)', use: 'Locataire ; stade hors normes UEFA (Europe à Ostende)',
    projects: [{ label: 'Nouveau stade au Bempt, Forest (15 881 places), financé à 100 % par le club', status: 'Demande déposée le 06/06/2025, dossier complet le 29/04/2026, avis favorable sous conditions de la commission de concertation ; permis définitif et calendrier non connus ; achat du terrain à la commune après le permis.', source: 'DH 29/04/2026 ; Brussels Times 06/07/2026' }],
    sources: ['archi.ulb.be ; Brussels Times, 06/07/2026'],
  },
  gent: {
    opened: 2013, owner: 'Ville de Gand (montage avec Ghelamco, bail adapté en 2010)', pitch: 'hybride', pitchSource: 'Wikipedia (Mixto)',
    projects: [{ label: 'Agrandissement (+5 000 puis +15 000)', status: 'Idée de 2015 mise de côté ; aucun projet actuel.', source: S25 }],
    sources: ['Wikipedia, Planet Group Arena (coût 80 M€ en 2013)'],
  },
  anderlecht: {
    opened: 1917, lastWorks: 'Reconstruction 1983-1991, travaux 2012', owner: 'Commune d’Anderlecht (terrain) ; bâtiments au club par emphytéose jusqu’en 2050', pitch: 'hybride', pitchSource: 'Wikipedia (Desso GrassMaster), nouvelle pelouse 01/2025',
    projects: [{ label: 'Hausse de capacité du Lotto Park et centres d’entraînement (plus de 30 M€)', status: 'Nouveau stade « pas une priorité » (24/11/2026) ; troisième anneau (30 000 places) abandonné en 2022.', source: 'anderlecht-online.be, 24/11/2026 ; Wikipedia' }],
    sources: ['anderlecht.be, dossier stade'],
  },
  genk: {
    opened: 1999,
    projects: [{ label: 'Centre d’entraînement de 70 M€, stade pour Jong Genk et Genk Ladies, hospitalité', status: 'En construction ; pas de hausse de capacité du stade.', source: S25 }],
    sources: [S25],
  },
  'sint-truiden': {
    opened: 1927, lastWorks: 'Reconstruction 2011', owner: 'Roland Duchâtelet (propriétaire privé)', use: 'Locataire', pitch: 'synthétique', pitchSource: 'VRT, 04/09/2025 ; Voetbalkrant, 22/08/2026',
    projects: [{ label: 'Mise aux normes UEFA catégorie 4 : nouvelle tribune visiteurs, environ 1 700 places en plus au nord', status: 'Tribune sud démolie dès la mi-juin 2026, prête à l’été 2027 ; recours d’un riverain en cours (suspension refusée). Coût non publié.', source: 'VRT, 28/04/2026' }],
    sources: ['VRT, 03/08/2026'],
  },
  standard: {
    opened: 1909, lastWorks: '2012', owner: 'Société Immobilière du Standard (détention exacte non confirmée)',
    projects: [{ label: 'Rénovation « Sclessin 2.0 » (plafond de 95 M€)', status: 'Permis obtenu, chantier arrêté en mars 2022 ; litige avec l’architecte (jugement du 01/03/2026). Plans des nouveaux propriétaires non connus.', source: 'Walfoot, 01/03/2026' }],
    sources: ['Walfoot, 01/03/2026'],
  },
  charleroi: {
    projects: [{ label: 'Nouveau stade à Marchienne-au-Pont (plus de 20 000 places, environ 70 M€)', status: 'Permis de janvier 2024 ; appel à candidatures de la Ville le 15/06/2026 (sous-bail emphytéotique, redevance) ; le Sporting seul candidat connu ; prévu pour 2026-27, fortement retardé, pas de nouvelle date.', source: 'RTBF, 19/06/2026' }],
    sources: ['RTBF, 19/06/2026'],
  },
  westerlo: {
    projects: [{ label: 'Rénovation de la tribune ouest (places debout), phase 1 d’une modernisation', status: 'Permis communal du 05/05/2025 ; capacité autorisée maximale 9 000.', source: 'VRT, 06/05/2025' }],
    sources: ['VRT, 06/05/2025'],
  },
  'oh-leuven': {
    projects: [{ label: 'Rénovation des tribunes derrière les buts', status: 'Pas à l’ordre du jour (tribunes latérales déjà rénovées).', source: S25 }],
    sources: [S25],
  },
  antwerp: {
    owner: 'Famille Mintjens (terrain) ; droit de superficie du club jusqu’en 2052', use: 'Droit de superficie avec redevance annuelle',
    projects: [{ label: 'Nouvelle tribune 2 (12,5 M€, financée par le club) : 16 000 à 21 000 places, puis 24 500 au maximum', status: 'Tribune 2 ouverte le 07/12/2025 ; rénovation de la tribune 3 plus tard, sans date.', source: 'Sporza, 01/05/2025 ; VRT, 05/12/2025' }],
    sources: ['Sporza, 07/06/2023'],
  },
  mechelen: {
    projects: [{ label: 'Achèvement du stade', status: 'Pas poursuivi : budget limité, matchs rarement complets.', source: S25 }],
    sources: [S25],
  },
  'zulte-waregem': { projects: [], sources: [] },
  lommel: {
    pitch: 'hybride', pitchSource: 'VRT, 27/05/2026 (pelouse hybride chauffée, 1,3 M€)',
    projects: [{ label: 'Pelouse hybride avec drainage et chauffage (1,3 M€), caméras, accès visiteurs', status: 'Travaux depuis fin mai 2026.', source: 'VRT, 27/05/2026' }],
    sources: ['VRT, 27/05/2026'],
  },
  'la-louviere': {
    opened: 2025, owner: 'Stade payé par le président Salvatore Curaba (16,5 M€)', use: 'Convention avec la Ville (abords 1 M€, 3 événements par an, pas de subside Infrasport)', pitch: 'synthétique', pitchSource: 'Sporza, 18/06/2025',
    projects: [],
    sources: ['Sporza, 18/06/2025 ; L’Avenir, 20/09/2023'],
  },
  kortrijk: {
    owner: 'Ville de Courtrai', use: 'Convention d’usage jusqu’en 2033 au moins (engagements sociaux, foot féminin)',
    projects: [{ label: 'Centre d’entraînement (club 2 M€, Ville 2,2 M€)', status: 'Pas de nouveau stade recherché.', source: 'VRT, 09/07/2024 ; Sporza, 01/04/2025' }],
    sources: ['VRT, 09/07/2024'],
  },
  beveren: { projects: [], sources: [] },
};

/**
 * Coûts réels par place, utilisés pour estimer un projet du président (euros par place).
 * Tribune : Antwerp, tribune 2, 12,5 M€ pour environ 8 700 places (Sporza 01/05/2025 ; VRT 18/02/2025).
 * Nouveau stade : La Louvière, 16,5 M€ pour 8 000 places (Sporza 18/06/2025) ; Club Brugge, 200 M€ pour
 * environ 40 000 places (Sporza 06/09/2026). Entre les deux, interpolation linéaire (estimation).
 */
export const COST_PER_SEAT = {
  stand: { euros: 1_440, source: 'Antwerp, tribune 2 (Sporza 01/05/2025)' },
  newSmall: { seats: 8_000, euros: 2_060, source: 'La Louvière, Easi Arena (Sporza 18/06/2025)' },
  newLarge: { seats: 40_000, euros: 5_000, source: 'Club Brugge, nouveau stade (Sporza 06/09/2026)' },
};

/** Durées réelles observées (mois). */
export const STADIUM_DURATIONS = {
  /** La Louvière : première pierre en mars 2024, prêt pour 2025-26 (environ 15 mois). */
  newSmallWorksMonths: 15,
  /** Club Brugge : première pierre début 2027, ouverture 2029-30 (environ 30 mois). */
  newLargeWorksMonths: 30,
  /** Antwerp : permis en février 2025, tribune ouverte le 07/12/2025 (environ 10 mois). */
  standMonths: 10,
  /** Union : demande déposée le 06/06/2025, dossier complet le 29/04/2026 (environ 11 mois, permis non encore délivré). */
  permitMonths: 11,
};

/**
 * Participation de la commune aux abords : La Louvière, environ 1 M€ pour un stade de 16,5 M€ (6 %),
 * convention ratifiée le 20/09/2023 (L'Avenir).
 */
export const COMMUNE_SHARE = { pct: 6, source: 'La Louvière : la Ville paie environ 1 M€ pour les abords (L’Avenir, 20/09/2023)' };

/** Aucun règlement Pro League n'interdit le synthétique en D1 en 2026-27 (VRT 04/09/2025 ; Voetbalkrant 22/08/2026). */
export const SYNTHETIC_RULE = 'Synthétique autorisé en D1 en 2026-27 (aucune interdiction annoncée) ; le manuel « Pitch Management » de la Pro League vise le naturel (VRT, 04/09/2025).';
