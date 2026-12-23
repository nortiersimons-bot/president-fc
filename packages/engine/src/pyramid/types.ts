/**
 * Pyramide du football belge (niveaux 1 à 9) : séries, clubs et règles de montée et de descente.
 *
 * Seule la série du club du joueur est jouée en détail (effectifs, matchs complets). Les autres séries
 * sont « légères » : leurs clubs ont une force, et leurs matchs sont tirés au sort selon cette force.
 * Tout est sérialisable en JSON pour la sauvegarde.
 */
import type { IsoDate } from '../world/types.ts';

/** Aile de la fédération : néerlandophone (Voetbal Vlaanderen), francophone (FFA), ou ligue professionnelle. */
export type Wing = 'PRO' | 'VV' | 'FFA';

/** Provinces (et Bruxelles rattachée au Brabant de chaque aile). */
export type ProvinceBelge = 'ANT' | 'LIM' | 'OVL' | 'WVL' | 'VBR' | 'LG' | 'HT' | 'NA' | 'LX' | 'BW';
/** Ligues régionales françaises. */
export type LigueFrance = 'HDF' | 'ARA' | 'GES' | 'NOR' | 'BRE' | 'PDL' | 'CVL' | 'BFC' | 'NAQ' | 'OCC' | 'MED' | 'COR' | 'IDF';
export type Province = ProvinceBelge | LigueFrance;

export const PROVINCE_NAMES: Record<Province, string> = {
  ANT: 'Anvers', LIM: 'Limbourg', OVL: 'Flandre orientale', WVL: 'Flandre occidentale', VBR: 'Brabant flamand et Bruxelles',
  LG: 'Liège', HT: 'Hainaut', NA: 'Namur', LX: 'Luxembourg', BW: 'Brabant wallon et Bruxelles',
  HDF: 'Hauts-de-France', ARA: 'Auvergne-Rhône-Alpes', GES: 'Grand Est', NOR: 'Normandie', BRE: 'Bretagne', PDL: 'Pays de la Loire', CVL: 'Centre-Val de Loire',
  BFC: 'Bourgogne-Franche-Comté', NAQ: 'Nouvelle-Aquitaine', OCC: 'Occitanie', MED: 'Méditerranée', COR: 'Corse', IDF: 'Paris Île-de-France',
};

export const PROVINCE_WING: Record<Province, Exclude<Wing, 'PRO'>> = {
  ANT: 'VV', LIM: 'VV', OVL: 'VV', WVL: 'VV', VBR: 'VV', LG: 'FFA', HT: 'FFA', NA: 'FFA', LX: 'FFA', BW: 'FFA',
  HDF: 'FFA', ARA: 'FFA', GES: 'FFA', NOR: 'FFA', BRE: 'FFA', PDL: 'FFA', CVL: 'FFA', BFC: 'FFA', NAQ: 'FFA', OCC: 'FFA', MED: 'FFA', COR: 'FFA', IDF: 'FFA',
};

/** Club tel que relevé (fichier de données). */
export interface ClubSeed {
  id: string;
  /** Nom complet. */
  n: string;
  /** Nom court. */
  s: string;
  lat?: number;
  lon?: number;
  /** Équipe B d'un club amateur. */
  b?: 1;
  /** Équipe U23 d'un club professionnel. */
  u23?: 1;
  /** Club dont c'est l'équipe B ou U23. */
  parent?: string;
}

export interface SeriesSeed {
  id: string;
  level: number;
  name: string;
  wing: Wing;
  province?: Province;
  clubs: ClubSeed[];
}

export interface PyramidClub {
  id: string;
  name: string;
  short: string;
  /** Force sur l'échelle des attributs (1 à 20). */
  strength: number;
  /** Rang habituel du club (même échelle) : il évolue lentement et rappelle un club à sa place. */
  base?: number;
  colors: [string, string];
  /** Équipe B ou U23 : club parent. Elle ne peut pas jouer au même niveau ou plus haut que lui. */
  reserveOf?: string;
  /** Équipe U23 d'un club professionnel (interdite en première division). */
  u23?: boolean;
  /** Province de rattachement (descente vers les séries provinciales). */
  province?: Province;
  wing: Exclude<Wing, 'PRO'>;
  lat?: number;
  lon?: number;
  /** Disparu dans une fusion : il ne joue plus. */
  fusionne?: boolean;
}

export interface PyramidSeries {
  id: string;
  level: number;
  name: string;
  wing: Wing;
  province?: Province;
  clubIds: string[];
  /** Saison en deux temps : 22 journées, puis play-offs et play-downs. */
  phases?: boolean;
}

/** Match d'une série légère : [domicile, extérieur, buts dom., buts ext.] (buts à -1 tant qu'il n'est pas joué). */
export type LightMatch = [string, string, number, number];

export interface LightRound {
  date: IsoDate;
  matches: LightMatch[];
}

export interface Pyramid {
  /** Saison en cours (2026 pour 2026-27). */
  year: number;
  /** Absent : la Belgique. En France, l'aile « FFA » porte tous les clubs. */
  pays?: 'FR';
  series: Record<string, PyramidSeries>;
  clubs: Record<string, PyramidClub>;
  /** Calendrier des séries légères. */
  rounds: Record<string, LightRound[]>;
  /** Clubs des provinces dont les séries ne sont pas encore relevées (réservoir, par province). */
  reservoir: Partial<Record<Province, string[]>>;
  /** Points retirés dans la saison en cours (licence). */
  penalites?: Record<string, number>;
  /** Clubs dont la licence est refusée : classés derniers, ils descendent. */
  licenceRefusee?: string[];
  /** Montants décidés hors classement (play-offs de montée), par série. */
  montantsForces?: Record<string, string[]>;
  /** Les six premiers de la première phase, par série : ils restent devant les six autres. */
  coupure?: Record<string, string[]>;
  /** L'été où les séries ont été refaites, et la série d'avant de chaque club. */
  reforme?: { annee: number; avant: Record<string, string> };
  /** Match entre deuxièmes pour le dernier ticket de montée. */
  testMatch?: { clubs: string[]; gagnant: string };
}

export interface SeasonMove {
  clubId: string;
  from: string;
  to: string;
  kind: 'montée' | 'descente';
}
