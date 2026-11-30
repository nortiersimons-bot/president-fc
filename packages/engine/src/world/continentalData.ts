/**
 * Données des compétitions continentales des packs (phase 3F) : Copa Libertadores (Argentine), Coupe des
 * champions de la Concacaf (Mexique), Ligue des champions de l'AFC Élite (Japon), Ligue des champions de la
 * CAF (Maroc) et Ligue des champions de l'OFC (Nouvelle-Zélande).
 *
 * Sources (relevées le 30/11/2026, détail dans docs/sources/competitions-continentales.md) :
 * - Formats et places par pays : CONMEBOL et presse argentine (Libertadores 2027), Concacaf (Champions Cup
 *   2027), J.League et AFC (règlement ACL Élite 2026-27), CAF (Ligue des champions 2026-27), OFC (bilan de
 *   l'édition 2026).
 * - Force des championnats : Global Football Rankings du 29/11/2026 (`LEAGUE_RATING`). Sans note publiée,
 *   la note est une ESTIMATION du jeu (`RATING_ESTIMATED`).
 * - Primes : CONMEBOL 2026 (Libertadores), presse (Concacaf 2026 : vainqueur et finaliste seulement ;
 *   ACL Élite 2026-27 : victoires, nuls et tours ; participation au barème 2024), CAF 2025-26 (par stade
 *   atteint). OFC : aucune prime publiée, donc aucune prime dans le jeu.
 * - Clubs étrangers : clubs réels des championnats concernés, rangés selon leur classement récent ; le rang
 *   donne le niveau (méthode du jeu, voir continental.ts).
 * - Dates : calendrier réel publié (ACL Élite, CAF, OFC 2026) ou calqué sur l'édition 2026 (ESTIMATION),
 *   en date réelle ; le jeu les convertit en date interne avec le décalage du calendrier du pack.
 */
import type { PackCountry } from './packs.ts';

export type ContComp = 'LIB' | 'CCC' | 'ACL' | 'CAF' | 'OFC' | 'SUD' | 'ACL2' | 'CAFCC';

export const CONT_NAME: Record<ContComp, string> = {
  LIB: 'Copa Libertadores',
  CCC: 'Coupe des champions de la Concacaf',
  ACL: 'Ligue des champions de l’AFC Élite',
  CAF: 'Ligue des champions de la CAF',
  OFC: 'Ligue des champions de l’OFC',
  SUD: 'Copa Sudamericana',
  ACL2: 'Ligue des champions de l’AFC Two',
  CAFCC: 'Coupe de la Confédération CAF',
};

/** Compétition continentale principale de chaque pack (la France relève de l'UEFA). */
export const CONT_OF: Partial<Record<PackCountry, ContComp>> = { ARG: 'LIB', MEX: 'CCC', JPN: 'ACL', MAR: 'CAF', NZL: 'OFC' };
/** Coupe continentale secondaire des packs (0.58). */
export const CONT2_OF: Partial<Record<PackCountry, ContComp>> = { ARG: 'SUD', JPN: 'ACL2', MAR: 'CAFCC' };

/** Note de force des championnats (Global Football Rankings, 29/11/2026), par code FIFA. */
export const LEAGUE_RATING: Record<string, number> = {
  FRA: 85.0, BRA: 84.0, BEL: 82.8, ARG: 81.6, USA: 80.1, MEX: 80.0, COL: 79.8, ECU: 79.6, CHI: 78.7, PAR: 78.5, URU: 78.1,
  JPN: 77.4, KSA: 76.5, PER: 76.2, MAR: 76.2, EGY: 76.0, KOR: 75.8, BOL: 75.6, CRC: 75.5, VEN: 75.5, ALG: 75.3, HON: 73.6,
  RSA: 73.5, IRN: 73.4, UAE: 73.2, AUS: 72.5, QAT: 71.9, TUN: 70.5, CHN: 69.2,
  // Estimations du jeu (championnats absents du classement relevé).
  CAN: 71, GUA: 70, PAN: 70, NCA: 66, CAR: 62, THA: 70, MAS: 68, VIE: 67, TAN: 70, ANG: 69, CIV: 70, MLI: 69, NGA: 69, COD: 70, SDN: 68,
  SGP: 64, PHI: 60, IDN: 66, HKG: 61, LBY: 68, SEN: 67, GHA: 67, CMR: 66, ZAM: 66,
};
export const RATING_ESTIMATED = new Set(['CAN', 'GUA', 'PAN', 'NCA', 'CAR', 'THA', 'MAS', 'VIE', 'TAN', 'ANG', 'CIV', 'MLI', 'NGA', 'COD', 'SDN', 'SGP', 'PHI', 'IDN', 'HKG', 'LBY', 'SEN', 'GHA', 'CMR', 'ZAM']);

export interface ForeignClub {
  name: string;
  /** Pays affiché. */
  country: string;
  /** Championnat (clé de LEAGUE_RATING). */
  league: string;
  /** Rang récent dans son championnat (1 = le plus fort). */
  rank: number;
  /** Niveau imposé (Océanie : championnats sans note, ESTIMATION). */
  level?: number;
  /** Zone (ACL : est ou ouest). */
  zone?: 'est' | 'ouest';
  /** Palier de la réserve (Sudamericana : 2 = troisièmes de groupe de la Libertadores, qui arrivent en barrage). */
  tier?: number;
}

const f = (league: string, country: string, rank: number, name: string, extra: Partial<ForeignClub> = {}): ForeignClub => ({ name, country, league, rank, ...extra });

export const FOREIGN_POOL: Record<ContComp, ForeignClub[]> = {
  LIB: [
    f('BRA', 'Brésil', 1, 'Flamengo'), f('BRA', 'Brésil', 2, 'Palmeiras'), f('BRA', 'Brésil', 3, 'Cruzeiro'), f('BRA', 'Brésil', 4, 'Mirassol'),
    f('BRA', 'Brésil', 5, 'Fluminense'), f('BRA', 'Brésil', 6, 'Botafogo'), f('BRA', 'Brésil', 7, 'Bahia'), f('BRA', 'Brésil', 8, 'São Paulo'),
    f('BRA', 'Brésil', 9, 'Corinthians'),
    f('COL', 'Colombie', 1, 'Atlético Nacional'), f('COL', 'Colombie', 2, 'Independiente Medellín'), f('COL', 'Colombie', 3, 'Junior'),
    f('COL', 'Colombie', 4, 'Deportes Tolima'), f('COL', 'Colombie', 5, 'América de Cali'),
    f('CHI', 'Chili', 1, 'Coquimbo Unido'), f('CHI', 'Chili', 2, 'Universidad Católica'), f('CHI', 'Chili', 3, 'O’Higgins'),
    f('CHI', 'Chili', 4, 'Universidad de Chile'), f('CHI', 'Chili', 5, 'Colo-Colo'),
    f('URU', 'Uruguay', 1, 'Peñarol'), f('URU', 'Uruguay', 2, 'Nacional'), f('URU', 'Uruguay', 3, 'Liverpool FC'), f('URU', 'Uruguay', 4, 'Defensor Sporting'),
    f('PAR', 'Paraguay', 1, 'Cerro Porteño'), f('PAR', 'Paraguay', 2, 'Libertad'), f('PAR', 'Paraguay', 3, 'Olimpia'), f('PAR', 'Paraguay', 4, 'Guaraní'),
    f('ECU', 'Équateur', 1, 'Independiente del Valle'), f('ECU', 'Équateur', 2, 'LDU Quito'), f('ECU', 'Équateur', 3, 'Barcelona SC'),
    f('ECU', 'Équateur', 4, 'Universidad Católica (Quito)'),
    f('PER', 'Pérou', 1, 'Universitario'), f('PER', 'Pérou', 2, 'Sporting Cristal'), f('PER', 'Pérou', 3, 'Alianza Lima'), f('PER', 'Pérou', 4, 'Cusco FC'),
    f('BOL', 'Bolivie', 1, 'Bolívar'), f('BOL', 'Bolivie', 2, 'The Strongest'), f('BOL', 'Bolivie', 3, 'Always Ready'), f('BOL', 'Bolivie', 4, 'Blooming'),
    f('VEN', 'Venezuela', 1, 'Deportivo La Guaira'), f('VEN', 'Venezuela', 2, 'Universidad Central'), f('VEN', 'Venezuela', 3, 'Carabobo'),
    f('VEN', 'Venezuela', 4, 'Academia Puerto Cabello'),
  ],
  CCC: [
    f('USA', 'États-Unis', 1, 'Philadelphia Union'), f('USA', 'États-Unis', 2, 'Inter Miami'), f('USA', 'États-Unis', 2, 'San Diego FC'),
    f('USA', 'Canada', 2, 'Vancouver Whitecaps'), f('USA', 'États-Unis', 3, 'LAFC'), f('USA', 'États-Unis', 3, 'FC Cincinnati'),
    f('USA', 'États-Unis', 4, 'Seattle Sounders'), f('USA', 'États-Unis', 5, 'Nashville SC'),
    f('CAN', 'Canada', 1, 'Forge FC'), f('CAN', 'Canada', 2, 'Cavalry FC'), f('CAN', 'Canada', 3, 'Atlético Ottawa'),
    f('CRC', 'Costa Rica', 1, 'Deportivo Saprissa'), f('CRC', 'Costa Rica', 2, 'LD Alajuelense'), f('CRC', 'Costa Rica', 3, 'CS Herediano'),
    f('HON', 'Honduras', 1, 'CD Olimpia'), f('HON', 'Honduras', 2, 'FC Motagua'), f('HON', 'Honduras', 3, 'Real España'),
    f('GUA', 'Guatemala', 1, 'Comunicaciones'), f('GUA', 'Guatemala', 2, 'CSD Municipal'),
    f('PAN', 'Panama', 1, 'Plaza Amador'), f('PAN', 'Panama', 2, 'CAI La Chorrera'),
    f('NCA', 'Nicaragua', 1, 'Real Estelí'),
    f('CAR', 'Jamaïque', 1, 'Cavalier SC'), f('CAR', 'Jamaïque', 2, 'Mount Pleasant FA'), f('CAR', 'Trinité-et-Tobago', 3, 'Defence Force'),
  ],
  ACL: [
    f('KOR', 'Corée du Sud', 1, 'Jeonbuk Hyundai Motors', { zone: 'est' }), f('KOR', 'Corée du Sud', 2, 'Daejeon Hana Citizen', { zone: 'est' }),
    f('KOR', 'Corée du Sud', 3, 'FC Seoul', { zone: 'est' }), f('KOR', 'Corée du Sud', 4, 'Pohang Steelers', { zone: 'est' }),
    f('KOR', 'Corée du Sud', 5, 'Ulsan HD', { zone: 'est' }), f('KOR', 'Corée du Sud', 6, 'Gangwon FC', { zone: 'est' }),
    f('CHN', 'Chine', 1, 'Shanghai Port', { zone: 'est' }), f('CHN', 'Chine', 2, 'Shanghai Shenhua', { zone: 'est' }),
    f('CHN', 'Chine', 3, 'Chengdu Rongcheng', { zone: 'est' }),
    f('AUS', 'Nouvelle-Zélande', 1, 'Auckland FC', { zone: 'est' }), f('AUS', 'Australie', 2, 'Melbourne City', { zone: 'est' }),
    f('THA', 'Thaïlande', 1, 'Buriram United', { zone: 'est' }), f('THA', 'Thaïlande', 2, 'Bangkok United', { zone: 'est' }),
    f('MAS', 'Malaisie', 1, 'Johor Darul Ta’zim', { zone: 'est' }), f('VIE', 'Vietnam', 1, 'Thép Xanh Nam Định', { zone: 'est' }),
    f('KSA', 'Arabie saoudite', 1, 'Al-Hilal', { zone: 'ouest' }), f('KSA', 'Arabie saoudite', 2, 'Al-Nassr', { zone: 'ouest' }),
    f('KSA', 'Arabie saoudite', 3, 'Al-Ahli', { zone: 'ouest' }), f('KSA', 'Arabie saoudite', 4, 'Al-Ittihad', { zone: 'ouest' }),
    f('QAT', 'Qatar', 1, 'Al-Sadd', { zone: 'ouest' }), f('UAE', 'Émirats arabes unis', 1, 'Shabab Al-Ahli', { zone: 'ouest' }),
    f('IRN', 'Iran', 1, 'Tractor', { zone: 'ouest' }),
  ],
  CAF: [
    f('EGY', 'Égypte', 1, 'Al Ahly'), f('EGY', 'Égypte', 2, 'Pyramids FC'), f('EGY', 'Égypte', 3, 'Zamalek'),
    f('ALG', 'Algérie', 1, 'MC Alger'), f('ALG', 'Algérie', 2, 'CR Belouizdad'), f('ALG', 'Algérie', 3, 'JS Kabylie'),
    f('TUN', 'Tunisie', 1, 'Espérance de Tunis'), f('TUN', 'Tunisie', 2, 'US Monastir'), f('TUN', 'Tunisie', 3, 'Stade tunisien'),
    f('RSA', 'Afrique du Sud', 1, 'Mamelodi Sundowns'), f('RSA', 'Afrique du Sud', 2, 'Orlando Pirates'),
    f('TAN', 'Tanzanie', 1, 'Young Africans'), f('TAN', 'Tanzanie', 2, 'Simba SC'),
    f('ANG', 'Angola', 1, 'Petro de Luanda'),
    f('CIV', 'Côte d’Ivoire', 1, 'ASEC Mimosas'), f('CIV', 'Côte d’Ivoire', 2, 'Stade d’Abidjan'),
    f('MLI', 'Mali', 1, 'Stade malien'), f('MLI', 'Mali', 2, 'Djoliba AC'),
    f('NGA', 'Nigeria', 1, 'Remo Stars'), f('NGA', 'Nigeria', 2, 'Rivers United'),
    f('COD', 'RD Congo', 1, 'TP Mazembe'), f('COD', 'RD Congo', 2, 'AS Maniema Union'), f('COD', 'RD Congo', 3, 'AS Vita Club'),
    f('SDN', 'Soudan', 1, 'Al-Hilal Omdurman'), f('SDN', 'Soudan', 2, 'Al-Merrikh'),
  ],
  // Sudamericana : clubs réels susceptibles d'y participer (liste 2027 inconnue au 30/11/2026, ESTIMATION) ;
  // palier 2 : clubs du niveau des troisièmes de groupe de la Libertadores, qui arrivent en barrage.
  SUD: [
    f('BRA', 'Brésil', 10, 'Vasco da Gama'), f('BRA', 'Brésil', 11, 'Grêmio'), f('BRA', 'Brésil', 12, 'Internacional'),
    f('BRA', 'Brésil', 13, 'Atlético Mineiro'), f('BRA', 'Brésil', 14, 'Fortaleza'), f('BRA', 'Brésil', 15, 'Red Bull Bragantino'),
    f('COL', 'Colombie', 6, 'Millonarios'), f('COL', 'Colombie', 7, 'Deportivo Cali'), f('CHI', 'Chili', 6, 'Palestino'), f('CHI', 'Chili', 7, 'Everton'),
    f('URU', 'Uruguay', 5, 'Danubio'), f('URU', 'Uruguay', 6, 'Montevideo Wanderers'), f('PAR', 'Paraguay', 5, 'Nacional (Asunción)'),
    f('PAR', 'Paraguay', 6, 'Sportivo Luqueño'), f('ECU', 'Équateur', 5, 'Emelec'), f('ECU', 'Équateur', 6, 'Aucas'),
    f('PER', 'Pérou', 5, 'Melgar'), f('PER', 'Pérou', 6, 'ADT'), f('BOL', 'Bolivie', 5, 'Nacional Potosí'), f('BOL', 'Bolivie', 6, 'Real Tomayapo'),
    f('VEN', 'Venezuela', 5, 'Monagas'), f('VEN', 'Venezuela', 6, 'Deportivo Táchira'),
    f('COL', 'Colombie', 8, 'Once Caldas'), f('URU', 'Uruguay', 7, 'Racing (Montevideo)'), f('PAR', 'Paraguay', 7, 'Sportivo Trinidense'), f('ECU', 'Équateur', 7, 'Deportivo Cuenca'),
    ...[['BRA', 'Brésil', 8, 'São Paulo'], ['BRA', 'Brésil', 9, 'Corinthians'], ['CHI', 'Chili', 4, 'Universidad de Chile'], ['PAR', 'Paraguay', 3, 'Olimpia'],
      ['PER', 'Pérou', 3, 'Alianza Lima'], ['ECU', 'Équateur', 3, 'Barcelona SC'], ['BOL', 'Bolivie', 2, 'The Strongest'], ['COL', 'Colombie', 3, 'Junior']]
      .map(([l, c, r, n]) => f(l as string, c as string, r as number, n as string, { tier: 2 })),
  ],
  // ACL Two, zone Est : clubs réels susceptibles d'y participer (ESTIMATION) ; zone Ouest : finaliste.
  ACL2: [
    f('KOR', 'Corée du Sud', 7, 'Gimcheon Sangmu', { zone: 'est' }), f('KOR', 'Corée du Sud', 8, 'Jeju SK', { zone: 'est' }),
    f('CHN', 'Chine', 4, 'Beijing Guoan', { zone: 'est' }), f('CHN', 'Chine', 5, 'Shandong Taishan', { zone: 'est' }),
    f('AUS', 'Australie', 3, 'Sydney FC', { zone: 'est' }), f('AUS', 'Australie', 4, 'Macarthur FC', { zone: 'est' }),
    f('THA', 'Thaïlande', 3, 'Port FC', { zone: 'est' }), f('THA', 'Thaïlande', 4, 'BG Pathum United', { zone: 'est' }),
    f('MAS', 'Malaisie', 2, 'Selangor', { zone: 'est' }), f('MAS', 'Malaisie', 3, 'Sabah', { zone: 'est' }),
    f('VIE', 'Vietnam', 2, 'Công An Hà Nội', { zone: 'est' }), f('VIE', 'Vietnam', 3, 'Hà Nội FC', { zone: 'est' }),
    f('SGP', 'Singapour', 1, 'Lion City Sailors', { zone: 'est' }), f('PHI', 'Philippines', 1, 'Kaya FC', { zone: 'est' }),
    f('IDN', 'Indonésie', 1, 'Persib Bandung', { zone: 'est' }), f('HKG', 'Hong Kong', 1, 'Tai Po', { zone: 'est' }),
    f('KSA', 'Arabie saoudite', 6, 'Al-Taawoun', { zone: 'ouest' }), f('IRN', 'Iran', 2, 'Sepahan', { zone: 'ouest' }),
    f('UAE', 'Émirats arabes unis', 2, 'Al-Wasl', { zone: 'ouest' }), f('IRN', 'Iran', 3, 'Esteghlal', { zone: 'ouest' }),
  ],
  // Coupe de la Confédération : clubs réels susceptibles d'y participer (ESTIMATION, sauf la Libye : Al Ahly Tripoli, tirage 2026-27).
  CAFCC: [
    f('EGY', 'Égypte', 4, 'Al Masry'), f('EGY', 'Égypte', 5, 'Future FC'), f('ALG', 'Algérie', 4, 'USM Alger'), f('ALG', 'Algérie', 5, 'CS Constantine'),
    f('TUN', 'Tunisie', 4, 'CS Sfaxien'), f('TUN', 'Tunisie', 5, 'Club africain'), f('RSA', 'Afrique du Sud', 3, 'Stellenbosch FC'),
    f('RSA', 'Afrique du Sud', 4, 'Kaizer Chiefs'), f('LBY', 'Libye', 1, 'Al Ahly Tripoli'), f('LBY', 'Libye', 2, 'Al Ittihad Tripoli'),
    f('TAN', 'Tanzanie', 3, 'Azam FC'), f('CIV', 'Côte d’Ivoire', 3, 'Africa Sports'), f('NGA', 'Nigeria', 3, 'Enyimba'),
    f('COD', 'RD Congo', 4, 'FC Lupopo'), f('ANG', 'Angola', 2, 'Primeiro de Agosto'), f('SEN', 'Sénégal', 1, 'ASC Jaraaf'),
    f('GHA', 'Ghana', 1, 'Asante Kotoko'), f('CMR', 'Cameroun', 1, 'Coton Sport'), f('ZAM', 'Zambie', 1, 'Zesco United'),
  ],
  // Océanie : participants de l'édition 2026 (bilan OFC), niveaux estimés sous le club néo-zélandais le plus fort.
  OFC: [
    f('OCE', 'Îles Salomon', 1, 'Central Coast FC', { level: 6.8 }), f('OCE', 'Fidji', 1, 'Rewa FC', { level: 6.6 }),
    f('OCE', 'Vanuatu', 1, 'Galaxy FC', { level: 6.4 }), f('OCE', 'Tahiti', 1, 'AS Vénus', { level: 6.4 }),
    f('OCE', 'Nouvelle-Calédonie', 1, 'AS Tiga Sport', { level: 6.1 }), f('OCE', 'Papouasie-Nouvelle-Guinée', 1, 'Lae City FC', { level: 5.9 }),
    f('OCE', 'Îles Cook', 1, 'Tupapa Maraerenga', { level: 4.5 }),
  ],
};

/** Une date réelle relative à la saison du jeu : décalage d'année (0 = année de début) et jour « MM-JJ ». */
export type RelDate = `${0 | 1}:${string}`;

export interface StageSpec {
  id: string;
  name: string;
  kind: 'ko' | 'groups' | 'league';
  /** Tour joué par les seuls clubs du pack (préliminaires) contre un adversaire de la réserve. */
  packOnly?: boolean;
  /** Nombre de participants (tours non préliminaires). */
  size?: number;
  legs: 1 | 2;
  /** Dates réelles : une par manche (ko) ou par journée (groupes, ligue). */
  dates: RelDate[];
  groups?: number;
  /** Qualifiés par groupe (groups) ou au total (league). */
  qualify?: number;
  neutral?: boolean;
  /** Une finale sur un match se joue chez le club au meilleur parcours. */
  homeOfBetter?: boolean;
  /** Règle des buts à l'extérieur avant les tirs au but. */
  awayGoals?: boolean;
  /** Prolongation avant les tirs au but (sinon tirs au but directement). */
  extraTime?: boolean;
  /** Clubs de la réserve admissibles pour compléter le tour (ACL : zone). */
  fillZone?: 'est' | 'ouest';
  /** Palier de la réserve qui complète le tour (Sudamericana : barrage contre les troisièmes de la Libertadores). */
  fillTier?: number;
  /** Après des groupes : seuls les clubs de ce rang dans leur groupe jouent ce tour (Sudamericana : les 2es). */
  groupRank?: number;
  /** Les premiers de groupe de ce tour, exemptés du barrage, rejoignent ce tour. */
  groupWinnersOf?: string;
}

export interface ContFormat {
  comp: ContComp;
  stages: StageSpec[];
  /** Dates estimées (calquées sur l'édition précédente) plutôt que publiées. */
  estimatedDates: boolean;
}

export const CONT_FORMATS: Record<ContComp, ContFormat> = {
  // Libertadores 2027 : calendrier calqué sur 2026 (ESTIMATION). Phases 2 et 3 en aller-retour, 8 groupes de 4,
  // puis élimination directe en aller-retour sans prolongation, finale sur un match en terrain neutre.
  LIB: {
    comp: 'LIB', estimatedDates: true, stages: [
      { id: 'P2', name: 'Phase 2', kind: 'ko', packOnly: true, legs: 2, dates: ['1:02-24', '1:03-03'] },
      { id: 'P3', name: 'Phase 3', kind: 'ko', packOnly: true, legs: 2, dates: ['1:03-10', '1:03-17'] },
      { id: 'groups', name: 'Phase de groupes', kind: 'groups', size: 32, groups: 8, qualify: 2, legs: 2, dates: ['1:04-07', '1:04-14', '1:04-21', '1:05-05', '1:05-12', '1:05-26'] },
      { id: 'R16', name: 'Huitièmes de finale', kind: 'ko', size: 16, legs: 2, dates: ['1:08-11', '1:08-18'] },
      { id: 'QF', name: 'Quarts de finale', kind: 'ko', size: 8, legs: 2, dates: ['1:09-15', '1:09-22'] },
      { id: 'SF', name: 'Demi-finales', kind: 'ko', size: 4, legs: 2, dates: ['1:10-20', '1:10-27'] },
      { id: 'F', name: 'Finale', kind: 'ko', size: 2, legs: 1, neutral: true, extraTime: true, dates: ['1:11-27'] },
    ],
  },
  // Concacaf 2027 : 22 clubs au 1er tour (11 confrontations) et 5 exemptés en huitièmes ; finale sur un match
  // chez le club au meilleur parcours. Dates calquées sur 2026 (ESTIMATION).
  CCC: {
    comp: 'CCC', estimatedDates: true, stages: [
      { id: 'R1', name: 'Premier tour', kind: 'ko', size: 22, legs: 2, dates: ['1:02-10', '1:02-17'] },
      { id: 'R16', name: 'Huitièmes de finale', kind: 'ko', size: 16, legs: 2, dates: ['1:03-03', '1:03-10'] },
      { id: 'QF', name: 'Quarts de finale', kind: 'ko', size: 8, legs: 2, dates: ['1:04-07', '1:04-14'] },
      { id: 'SF', name: 'Demi-finales', kind: 'ko', size: 4, legs: 2, dates: ['1:04-28', '1:05-05'] },
      { id: 'F', name: 'Finale', kind: 'ko', size: 2, legs: 1, homeOfBetter: true, extraTime: true, dates: ['1:05-29'] },
    ],
  },
  // ACL Élite 2026-27 : tour préliminaire sur un match (11/08), zone Est de 16 clubs, 8 journées, 8 qualifiés en
  // huitièmes aller-retour ; quarts, demies et finale (01/05/2027) centralisés, sur terrain neutre.
  // Journées intermédiaires et dates des quarts et demies : ESTIMATION entre les dates publiées.
  ACL: {
    comp: 'ACL', estimatedDates: false, stages: [
      { id: 'P', name: 'Tour préliminaire', kind: 'ko', packOnly: true, legs: 1, extraTime: true, fillZone: 'est', dates: ['0:08-11'] },
      { id: 'league', name: 'Phase de ligue (zone Est)', kind: 'league', size: 16, qualify: 8, legs: 1, fillZone: 'est', dates: ['0:09-16', '0:09-30', '0:10-21', '0:11-04', '0:11-25', '0:12-09', '1:02-10', '1:02-17'] },
      { id: 'R16', name: 'Huitièmes de finale', kind: 'ko', size: 8, legs: 2, extraTime: true, dates: ['1:03-03', '1:03-10'] },
      { id: 'QF', name: 'Quarts de finale', kind: 'ko', size: 8, legs: 1, neutral: true, extraTime: true, fillZone: 'ouest', dates: ['1:04-23'] },
      { id: 'SF', name: 'Demi-finales', kind: 'ko', size: 4, legs: 1, neutral: true, extraTime: true, dates: ['1:04-27'] },
      { id: 'F', name: 'Finale', kind: 'ko', size: 2, legs: 1, neutral: true, extraTime: true, dates: ['1:05-01'] },
    ],
  },
  // CAF 2026-27 : préliminaires aller-retour (buts à l'extérieur, puis tirs au but, sans prolongation), 4 groupes
  // de 4 du 27/11 au 24/01, quarts (26/02-07/03), demies (avril) et finale (mai) en aller-retour.
  CAF: {
    comp: 'CAF', estimatedDates: false, stages: [
      { id: 'P1', name: '1er tour préliminaire', kind: 'ko', packOnly: true, legs: 2, awayGoals: true, dates: ['0:09-12', '0:09-19'] },
      { id: 'P2', name: '2e tour préliminaire', kind: 'ko', packOnly: true, legs: 2, awayGoals: true, dates: ['0:10-17', '0:10-24'] },
      { id: 'groups', name: 'Phase de groupes', kind: 'groups', size: 16, groups: 4, qualify: 2, legs: 2, dates: ['0:11-27', '0:12-05', '1:01-02', '1:01-09', '1:01-17', '1:01-24'] },
      { id: 'QF', name: 'Quarts de finale', kind: 'ko', size: 8, legs: 2, awayGoals: true, dates: ['1:02-26', '1:03-07'] },
      { id: 'SF', name: 'Demi-finales', kind: 'ko', size: 4, legs: 2, awayGoals: true, dates: ['1:04-09', '1:04-18'] },
      { id: 'F', name: 'Finale', kind: 'ko', size: 2, legs: 2, awayGoals: true, dates: ['1:05-15', '1:05-22'] },
    ],
  },
  // Sudamericana 2027 (calendrier publié) : les clubs argentins entrent en groupes (8 groupes de 4) ; les 2es jouent
  // un barrage contre les troisièmes de groupe de la Libertadores, les 1ers vont en huitièmes ; élimination
  // directe aller-retour sans prolongation ; finale sur un match (Santa Cruz, Bolivie). Journées de groupes
  // intermédiaires : ESTIMATION entre les dates publiées.
  SUD: {
    comp: 'SUD', estimatedDates: false, stages: [
      { id: 'groups', name: 'Phase de groupes', kind: 'groups', size: 32, groups: 8, qualify: 2, legs: 2, dates: ['1:04-07', '1:04-14', '1:04-28', '1:05-05', '1:05-19', '1:05-26'] },
      { id: 'KPO', name: 'Barrages', kind: 'ko', size: 16, legs: 2, groupRank: 2, fillTier: 2, dates: ['1:07-21', '1:07-28'] },
      { id: 'R16', name: 'Huitièmes de finale', kind: 'ko', size: 16, legs: 2, groupWinnersOf: 'groups', dates: ['1:08-11', '1:08-18'] },
      { id: 'QF', name: 'Quarts de finale', kind: 'ko', size: 8, legs: 2, dates: ['1:09-08', '1:09-15'] },
      { id: 'SF', name: 'Demi-finales', kind: 'ko', size: 4, legs: 2, dates: ['1:10-13', '1:10-20'] },
      { id: 'F', name: 'Finale', kind: 'ko', size: 2, legs: 1, neutral: true, extraTime: true, dates: ['1:11-20'] },
    ],
  },
  // ACL Two 2026-27, zone Est (calendrier publié) : 4 groupes de 4 aller-retour, 2 qualifiés par groupe ; huitièmes,
  // quarts et demies aller-retour dans la zone (prolongation puis tirs au but) ; finale sur un match contre le
  // finaliste de l'Ouest, chez le club de l'Est en 2026-27 (rotation des zones non simulée : ESTIMATION).
  ACL2: {
    comp: 'ACL2', estimatedDates: false, stages: [
      { id: 'groups', name: 'Phase de groupes (zone Est)', kind: 'groups', size: 16, groups: 4, qualify: 2, legs: 2, fillZone: 'est', dates: ['0:09-16', '0:10-14', '0:10-28', '0:11-04', '0:11-25', '0:12-02'] },
      { id: 'R16', name: 'Huitièmes de finale', kind: 'ko', size: 8, legs: 2, extraTime: true, dates: ['1:02-10', '1:02-17'] },
      { id: 'QF', name: 'Quarts de finale', kind: 'ko', size: 4, legs: 2, extraTime: true, dates: ['1:03-10', '1:03-17'] },
      { id: 'SF', name: 'Demi-finales', kind: 'ko', size: 2, legs: 2, extraTime: true, dates: ['1:04-07', '1:04-14'] },
      { id: 'F', name: 'Finale', kind: 'ko', size: 2, legs: 1, extraTime: true, fillZone: 'ouest', dates: ['1:05-15'] },
    ],
  },
  // Coupe de la Confédération 2026-27 (calendrier publié) : deux tours préliminaires aller-retour (buts à l'extérieur,
  // puis tirs au but), 4 groupes de 4, quarts et demies aller-retour ; finale aller-retour comme en 2025-26
  // (ESTIMATION : fenêtre du 9 au 31 mai 2027).
  CAFCC: {
    comp: 'CAFCC', estimatedDates: false, stages: [
      { id: 'P1', name: '1er tour préliminaire', kind: 'ko', packOnly: true, legs: 2, awayGoals: true, dates: ['0:09-05', '0:09-12'] },
      { id: 'P2', name: '2e tour préliminaire', kind: 'ko', packOnly: true, legs: 2, awayGoals: true, dates: ['0:10-17', '0:10-24'] },
      { id: 'groups', name: 'Phase de groupes', kind: 'groups', size: 16, groups: 4, qualify: 2, legs: 2, dates: ['0:11-28', '0:12-05', '0:12-19', '1:01-09', '1:01-16', '1:01-23'] },
      { id: 'QF', name: 'Quarts de finale', kind: 'ko', size: 8, legs: 2, awayGoals: true, dates: ['1:02-27', '1:03-06'] },
      { id: 'SF', name: 'Demi-finales', kind: 'ko', size: 4, legs: 2, awayGoals: true, dates: ['1:04-10', '1:04-17'] },
      { id: 'F', name: 'Finale', kind: 'ko', size: 2, legs: 2, dates: ['1:05-09', '1:05-16'] },
    ],
  },
  // OFC 2027 : 8 clubs en 2 groupes de 4 (un match), demies et finale, tout à Fidji ; dates calquées sur
  // l'édition 2026 (ESTIMATION).
  OFC: {
    comp: 'OFC', estimatedDates: true, stages: [
      { id: 'groups', name: 'Phase de groupes', kind: 'groups', size: 8, groups: 2, qualify: 2, legs: 1, neutral: true, dates: ['1:08-01', '1:08-04', '1:08-07'] },
      { id: 'SF', name: 'Demi-finales', kind: 'ko', size: 4, legs: 1, neutral: true, extraTime: true, dates: ['1:08-11'] },
      { id: 'F', name: 'Finale', kind: 'ko', size: 2, legs: 1, neutral: true, extraTime: true, dates: ['1:08-14'] },
    ],
  },
};

/** Primes en dollars : à l'entrée d'un tour, par match de groupe ou de ligue, à l'élimination, en finale. */
export interface ContPrizes {
  reach: Record<string, number>;
  win?: number;
  draw?: number;
  /** Prime d'un club éliminé dans ce tour (CAF : préliminaires). */
  eliminated?: Record<string, number>;
  runnerUp: number;
  winner: number;
  /** Montants au barème d'une édition antérieure (estimation pour l'édition jouée). */
  estimated?: string[];
}

export const CONT_PRIZES_USD: Record<ContComp, ContPrizes> = {
  // CONMEBOL 2026 ; groupes : 1 M$ par match à domicile (3 matchs), montant non confirmé.
  LIB: { reach: { P2: 500_000, P3: 600_000, groups: 3_000_000, R16: 1_250_000, QF: 1_700_000, SF: 2_300_000 }, win: 340_000, runnerUp: 7_000_000, winner: 25_000_000, estimated: ['groups'] },
  // Concacaf 2026 : seuls le vainqueur et le finaliste sont publiés.
  CCC: { reach: {}, runnerUp: 300_000, winner: 5_000_000 },
  // ACL Élite 2026-27 ; participation au barème 2024.
  ACL: { reach: { league: 800_000, R16: 100_000, QF: 150_000, SF: 250_000 }, win: 50_000, draw: 10_000, runnerUp: 2_000_000, winner: 4_000_000, estimated: ['league'] },
  // CAF 2025-26, par stade atteint (versé par paliers : 0,7 M$ en groupes, puis la différence à chaque tour).
  CAF: { reach: { groups: 700_000, QF: 200_000, SF: 300_000 }, eliminated: { P1: 100_000, P2: 100_000 }, runnerUp: 800_000, winner: 4_800_000 },
  OFC: { reach: {}, runnerUp: 0, winner: 0 },
  // Sudamericana 2026 (primicias.ec, 19/03/2026) ; groupes : 300 000 $, fixe ou par match à domicile, non précisé (fixe retenu).
  SUD: { reach: { groups: 300_000, KPO: 500_000, R16: 600_000, QF: 700_000, SF: 800_000 }, win: 125_000, runnerUp: 2_500_000, winner: 10_000_000, estimated: ['groups'] },
  // ACL Two : barème 2024-25 (AFC, juin 2024), barème 2026-27 non publié ; primes de match non trouvées.
  ACL2: { reach: { groups: 300_000, R16: 80_000, QF: 160_000, SF: 240_000 }, runnerUp: 1_000_000, winner: 2_500_000, estimated: ['groups', 'R16', 'QF', 'SF', 'F'] },
  // Confédération CAF 2025-26, par stade atteint (versé par paliers : 0,4 M$ en groupes, puis la différence).
  CAFCC: { reach: { groups: 400_000, QF: 150_000, SF: 200_000 }, eliminated: { P1: 100_000, P2: 100_000 }, runnerUp: 250_000, winner: 3_250_000 },
};

/**
 * Engagés réels de la première édition jouée (saison 2026 du jeu). Argentine : qualifiés 2027 pas encore
 * tous connus au 30/11/2026, désignés par réputation (ESTIMATION, voir continental.ts).
 */
export const FIRST_ENTRANTS: Partial<Record<ContComp, { clubId: string; stage: string }[]>> = {
  CCC: [
    { clubId: 'cruz-azul', stage: 'R16' }, { clubId: 'toluca', stage: 'R16' },
    ...['tigres', 'pumas', 'america', 'guadalajara', 'pachuca', 'monterrey', 'leon'].map((clubId) => ({ clubId, stage: 'R1' })),
  ],
  ACL: [...['kashima', 'kobe', 'kashiwa', 'kyoto'].map((clubId) => ({ clubId, stage: 'league' })), { clubId: 'gamba', stage: 'P' }],
  CAF: [{ clubId: 'mas-fes', stage: 'P1' }, { clubId: 'berkane', stage: 'P1' }],
  OFC: [{ clubId: 'auckland-city', stage: 'groups' }],
  // Machida Zelvia, vainqueur de la Coupe de l'Empereur 2025 ; Raja (3e) et AS FAR (4e) au 2e tour préliminaire.
  ACL2: [{ clubId: 'machida', stage: 'groups' }],
  CAFCC: [{ clubId: 'raja', stage: 'P2' }, { clubId: 'as-far', stage: 'P2' }],
};
