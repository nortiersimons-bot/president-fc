/**
 * Coupes nationales des packs (phase 3D, version 0.48). Dates réelles de la saison 2026-27 (ou 2027)
 * quand elles sont publiées, sinon projetées (estimations signalées ci-dessous). Les matchs sont
 * placés le mercredi le plus proche de la date réelle, pour ne pas croiser le championnat.
 *
 * - Coupe de France 2026-27 (règlement FFF, calendrier FFF) : la Ligue 1 entre en 32es (64 clubs),
 *   matchs secs, tirs au but directs jusqu'aux demi-finales, prolongation en finale (Stade de France).
 * - Copa Argentina 2027 (bulletin AFA 6812, règlement 2026) : 64 clubs, terrain neutre, tirs au but
 *   directs à tous les tours. Dates 2027 non publiées : projetées sur l'édition 2026 (estimation).
 * - Coupe du Trône (LNFP) : la Botola entre en 16es (32 clubs), matchs secs. Reprise 2026-27 sans
 *   calendrier publié : dates et départage (prolongation puis tirs au but) estimés.
 * - Coupe de l'Empereur 2026 (JFA) : la J1 entre au 2e tour (64 clubs, estimation), finale le 1er janvier
 *   au stade national, prolongation puis tirs au but (usage, estimation).
 * - Chatham Cup (NZF) : saison 2027 projetée sur l'édition 2026, prolongation puis tirs au but,
 *   finale sur terrain neutre.
 * - Mexique : pas de coupe nationale (Copa MX supprimée en 2020).
 *
 * Les clubs amateurs des premiers tours ne sont pas dans le jeu : le tableau commence au tour où les
 * clubs connus (élite et deuxième division) le remplissent, les moins réputés jouant le tour d'avant.
 */
import type { PackCountry } from '../world/packs.ts';
import type { IsoDate } from '../world/types.ts';

export interface PackCupRound {
  name: string;
  /** Date réelle (mois-jour) et décalage d'année par rapport à l'année de début de la saison du jeu. */
  date: [number, string];
  neutral?: boolean;
  /** Égalité : tirs au but sans prolongation. */
  noExtraTime?: boolean;
}

export interface PackCup {
  name: string;
  /** Tours depuis l'entrée de l'élite jusqu'à la finale ; le premier tour compte 2^(n) clubs. */
  rounds: PackCupRound[];
}

export const PACK_CUPS: Partial<Record<PackCountry, PackCup>> = {
  FRA: {
    name: 'Coupe de France',
    rounds: [
      { name: '32es de finale', date: [0, '12-20'], noExtraTime: true },
      { name: '16es de finale', date: [1, '01-10'], noExtraTime: true },
      { name: 'Huitièmes de finale', date: [1, '02-03'], noExtraTime: true },
      { name: 'Quarts de finale', date: [1, '03-03'], noExtraTime: true },
      { name: 'Demi-finales', date: [1, '04-21'], noExtraTime: true },
      { name: 'Finale', date: [1, '05-15'], neutral: true },
    ],
  },
  ARG: {
    name: 'Copa Argentina',
    rounds: [
      { name: '32es de finale', date: [1, '02-24'], neutral: true, noExtraTime: true },
      { name: '16es de finale', date: [1, '05-19'], neutral: true, noExtraTime: true },
      { name: 'Huitièmes de finale', date: [1, '08-11'], neutral: true, noExtraTime: true },
      { name: 'Quarts de finale', date: [1, '09-15'], neutral: true, noExtraTime: true },
      { name: 'Demi-finales', date: [1, '10-20'], neutral: true, noExtraTime: true },
      { name: 'Finale', date: [1, '12-01'], neutral: true, noExtraTime: true },
    ],
  },
  MAR: {
    name: 'Coupe du Trône',
    rounds: [
      { name: '16es de finale', date: [0, '12-16'] },
      { name: 'Huitièmes de finale', date: [1, '02-17'] },
      { name: 'Quarts de finale', date: [1, '03-17'] },
      { name: 'Demi-finales', date: [1, '04-21'] },
      { name: 'Finale', date: [1, '06-02'], neutral: true },
    ],
  },
  JPN: {
    name: 'Coupe de l’Empereur',
    rounds: [
      { name: '2e tour', date: [0, '08-26'] },
      { name: '3e tour', date: [0, '10-07'] },
      { name: 'Huitièmes de finale', date: [0, '12-09'] },
      { name: 'Quarts de finale', date: [0, '12-23'] },
      { name: 'Demi-finales', date: [0, '12-27'] },
      { name: 'Finale', date: [1, '01-01'], neutral: true },
    ],
  },
  NZL: {
    name: 'Chatham Cup',
    rounds: [
      { name: '1er tour', date: [1, '05-08'] },
      { name: '2e tour', date: [1, '05-30'] },
      { name: '3e tour', date: [1, '06-13'] },
      { name: '4e tour', date: [1, '07-04'] },
      { name: 'Quarts de finale', date: [1, '07-25'] },
      { name: 'Demi-finales', date: [1, '08-15'] },
      { name: 'Finale', date: [1, '09-04'], neutral: true },
    ],
  },
};

/** Date réelle d'un tour pour la saison `year` du jeu. */
export function packCupRealDate(r: PackCupRound, year: number): IsoDate {
  return `${year + r.date[0]}-${r.date[1]}`;
}
