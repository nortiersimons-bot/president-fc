/**
 * La mesure de l'argent : ce que pèse une division, et en France ce que pèse chaque club.
 *
 * Les barèmes du jeu sont belges. Un club français de même niveau vit avec un tout autre budget (Ligue 2 : 18 millions en
 * moyenne, contre deux à trois en Challenger Pro League), et l'écart entre deux clubs d'une même division va de un à
 * trente. Les réglages du club en cours remplacent donc ceux de la Belgique dès que la partie est liée (`lierMesure`).
 *
 * Sources (consultées le 23/12/2026) : budgets 2026-27 de Ligue 1 (L'Équipe) et de Ligue 2 (Sportune), budgets 2025-26
 * de National (Ouest-France), comptes 2024-25 par club (DNCG), droits TV 2026-27 (LFP : 112,5 M€ entre tous les clubs de
 * Ligue 1, de 3,6 à 11,7 M€ chacun, 71,6 M€ entre les clubs européens, 29,2 M€ pour la Ligue 2), aides de la Ligue 3 (FFF :
 * 450 000 € au plus). Les budgets marqués (e) sont estimés, comme ceux des divisions sans relevé.
 */
import { playerWageEuros } from '../finance/economy.ts';
import { enFrance, placesFrance } from '../pyramid/france.ts';
import { SERIES_FRANCE } from '../pyramid/france2026.ts';
import type { Pyramid } from '../pyramid/types.ts';

export interface Echelle {
  spect: number; entree: number; biere: number; fixes: number; arbitre: number; sponsor: number;
  subside: number; caisse: number; cotisation: number; defraiementMax: number; benevoles: number;
}

/** Réglages par niveau (1 = Pro League … 9 = P4). Les frais fixes excluent le staff (payé à part chaque mois). */
const BELGIQUE: Record<number, Echelle> = {
  9: { spect: 45, entree: 3, biere: 2.5, fixes: 7_200, arbitre: 70, sponsor: 400, subside: 1_500, caisse: 3_000, cotisation: 180, defraiementMax: 100, benevoles: 6 },
  8: { spect: 60, entree: 4, biere: 2.5, fixes: 8_600, arbitre: 75, sponsor: 550, subside: 2_000, caisse: 4_000, cotisation: 170, defraiementMax: 100, benevoles: 7 },
  7: { spect: 85, entree: 5, biere: 2.7, fixes: 9_500, arbitre: 85, sponsor: 800, subside: 2_500, caisse: 6_000, cotisation: 150, defraiementMax: 100, benevoles: 8 },
  6: { spect: 140, entree: 6, biere: 2.8, fixes: 15_500, arbitre: 120, sponsor: 1_300, subside: 4_000, caisse: 10_000, cotisation: 120, defraiementMax: 100, benevoles: 10 },
  5: { spect: 260, entree: 8, biere: 3, fixes: 21_000, arbitre: 250, sponsor: 3_000, subside: 8_000, caisse: 25_000, cotisation: 0, defraiementMax: 100, benevoles: 14 },
  4: { spect: 420, entree: 10, biere: 3, fixes: 74_000, arbitre: 300, sponsor: 6_000, subside: 12_000, caisse: 45_000, cotisation: 0, defraiementMax: 100, benevoles: 18 },
  3: { spect: 750, entree: 12, biere: 3.2, fixes: 105_000, arbitre: 350, sponsor: 12_000, subside: 18_000, caisse: 80_000, cotisation: 0, defraiementMax: 100, benevoles: 12 },
  2: { spect: 2_800, entree: 15, biere: 3.5, fixes: 250_000, arbitre: 1_200, sponsor: 90_000, subside: 50_000, caisse: 600_000, cotisation: 0, defraiementMax: 600, benevoles: 10 },
  1: { spect: 12_000, entree: 25, biere: 4, fixes: 4_200_000, arbitre: 3_500, sponsor: 600_000, subside: 150_000, caisse: 4_000_000, cotisation: 0, defraiementMax: 3_000, benevoles: 8 },
};

/** Réglages du club en cours, par niveau : ceux de la Belgique, sauf en France. */
export const ECHELLE: Record<number, Echelle> = { ...BELGIQUE };

/** Budgets annuels en millions d'euros. */
const BUDGETS: Record<string, number> = {
  'fr-paris-sg': 900, 'fr-marseille': 185, 'fr-rennes': 130, 'fr-paris-fc': 130, 'fr-monaco': 125, 'fr-lille': 110, 'fr-lyon': 110,
  'fr-lens': 100, 'fr-strasbourg': 100, 'fr-toulouse': 70, 'fr-lorient': 60, 'fr-nice': 60, 'fr-auxerre': 50, 'fr-brest': 45,
  'fr-troyes': 40, 'fr-angers': 30, 'fr-le-havre': 28, 'fr-le-mans': 25,
  'fr-metz': 40, 'fr-saint-etienne': 35, 'fr-nantes': 30, 'fr-reims': 30, 'fr-guingamp': 20, 'fr-montpellier': 20, 'fr-sochaux': 15,
  'fr-red-star': 15, 'fr-annecy': 13, 'fr-dijon': 12, 'fr-dunkerque': 10.5, 'fr-clermont': 10, 'fr-laval': 10, 'fr-grenoble': 10,
  'fr-pau': 9, 'fr-nancy': 9, 'fr-rodez': 8, 'fr-boulogne': 7,
  'fr-caen': 12, 'fr-valenciennes': 11, 'fr-bastia': 9, 'fr-amiens': 8 /* (e) */, 'fr-versailles': 7.5, 'fr-rouen': 5.5, 'fr-quevilly-rouen': 5,
  'fr-orleans': 4.5, 'fr-cannes': 4 /* (e) */, 'fr-villefranche': 4, 'fr-concarneau': 3.3, 'fr-le-puy': 3, 'fr-thionville': 2.5 /* (e) */,
  'fr-bourg-peronnas': 2.4, 'fr-fleury': 2.4, 'fr-paris-13-atletico': 2.2, 'fr-la-roche-sur-yon': 2 /* (e) */, 'fr-aubagne': 1.9,
};
/** Budget courant d'un club par division, en millions ; en dessous, le football régional vaut celui de Belgique. */
const COURANT: Record<number, number> = { 1: 45, 2: 13, 3: 4, 4: 1.1, 5: 0.42 };
/** Ce que brasse un club belge ordinaire de la même division (mesuré dans le jeu). */
const COURANT_BELGE: Record<number, number> = { 1: 16, 2: 2.6, 3: 0.377, 4: 0.167, 5: 0.12 };

export interface MesureFrance {
  budget: Record<number, number>;
  /** Échelle des salaires des joueurs professionnels, par niveau. */
  salaires: Record<number, number>;
  /** Salaires d'un effectif de vingt-deux joueurs, à l'année, en Ligue 3 et en National (pas encore de contrats professionnels). */
  effectif: Record<number, number>;
  /** Aides de la fédération et des collectivités, à l'année. */
  aides: Record<number, number>;
}

let france: MesureFrance | null = null;
let cle = 'BE';

const rond = (x: number): number => { const p = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, x))) - 1); return Math.round(x / p) * p; };
const borne = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));

/** Budget d'un club français à chaque étage : le sien là où il est, un budget courant ailleurs, un peu plus s'il est grand. */
function budgets(id: string): { budget: Record<number, number>; chezLui: number; force: number | undefined } {
  let chezLui = 9, force: number | undefined;
  for (const s of SERIES_FRANCE) for (const c of s.clubs) if (c.id === id) { chezLui = s.level; force = c.f; }
  const sien = BUDGETS[id], taille = sien ? borne(Math.sqrt(sien / COURANT[chezLui]!), 0.6, 3) : 1, budget: Record<number, number> = {};
  for (const l of [1, 2, 3, 4, 5]) budget[l] = (sien && l === chezLui ? sien : COURANT[l]! * taille) * 1_000_000;
  return { budget, chezLui, force };
}

/** Droits télé d'une saison en France, selon la réputation et la dernière place connue (part de 1, le premier, à 0). */
export function teleFrance(level: number, reputation: number, part: number): number {
  if (level === 1) return 3_600_000 + 8_100_000 * (0.5 * (reputation / 100) + 0.5 * part) + 11_000_000 * Math.max(0, (reputation - 60) / 40) ** 1.5;
  return level === 2 ? 1_050_000 + 700_000 * part + 500_000 * Math.min(1, reputation / 70) : 0;
}

function preparer(id: string): MesureFrance {
  const { budget, chezLui, force } = budgets(id), salaires: Record<number, number> = {}, effectif: Record<number, number> = {}, aides: Record<number, number> = {}, cap = placesFrance(id);
  for (const l of [1, 2, 3, 4, 5]) {
    const b = budget[l]!, e = (ECHELLE[l] = { ...BELGIQUE[l]! });
    e.spect = Math.round(l === 1 ? borne((cap ?? 20_000) * 0.85, 9_000, 62_000) : l === 2 ? borne((cap ?? 13_000) * 0.42, 2_600, 22_000) : l === 3 ? borne((cap ?? 6_000) * 0.22, 700, 6_000) : l === 4 ? 600 : 300);
    e.entree = Math.round(l === 1 ? 22 * (b / 50e6) ** 0.22 : l === 2 ? 14 * (b / 13e6) ** 0.15 : l === 3 ? 10 : l === 4 ? 7 : 6);
    if (l <= 2) {
      // La réputation de départ, telle que le jeu la déduit de la force.
      const s = l === chezLui && force ? force : l === 1 ? 12 : 10.3, rep = l === 1 ? borne(50 + (s - 12.6) * 35, 5, 100) : borne(30 + (s - 10.6) * 30, 5, 70);
      const guichets = 17 * e.spect * e.entree * 0.72 * 1.2, tele = teleFrance(l, rep, 0.5), partenaires = borne(b - guichets - tele, b * 0.3, b * 0.5), total = partenaires + guichets + tele;
      e.sponsor = rond(partenaires / (15.6 * Math.exp(0.015 * (rep - 50))));
      e.fixes = rond(total * (l === 1 ? 0.27 + 0.17 * borne((b - 50e6) / 450e6, 0, 1) : 0.3));
      e.defraiementMax = rond((l === 1 ? 3_000 : 1_200) * borne((b / (l === 1 ? 30e6 : 13e6)) ** 0.4, 0.8, 3));
      e.subside = l === 1 ? 300_000 : 200_000;
      e.caisse = rond(total * 0.2);
      const modele = 23 * 12 * 0.65 * playerWageEuros(s, 25, rep, l) * (1 + 0.2 * Math.max(0, s - 14));
      salaires[l] = borne((total * 0.46) / modele, 1, 12);
    } else {
      e.sponsor = rond((b * (l === 3 ? 0.44 : l === 4 ? 0.38 : 0.4)) / 5.4);
      e.fixes = rond(b * (l === 3 ? 0.24 : l === 4 ? 0.28 : 0.34));
      e.subside = l === 3 ? 100_000 : l === 4 ? 40_000 : 15_000;
      e.caisse = rond(b * 0.2);
      effectif[l] = rond(b * (l === 3 ? 0.42 : l === 4 ? 0.32 : 0.2));
      aides[l] = rond((l === 3 ? 400_000 : 0) + b * (l === 3 ? 0.2 : l === 4 ? 0.38 : 0.28));
    }
  }
  return { budget, salaires, effectif, aides };
}

/** Prendre les mesures du club en cours. À appeler à la création, à chaque avance et à l'ouverture d'une sauvegarde. */
export function lierMesure(pyr: Pyramid, clubId?: string): void {
  const c = enFrance(pyr) && clubId ? clubId : 'BE';
  if (c === cle) return;
  cle = c;
  for (const l of Object.keys(BELGIQUE).map(Number)) ECHELLE[l] = BELGIQUE[l]!;
  france = c === 'BE' ? null : preparer(c);
}

/** Les réglages belges d'un niveau (pour convertir une partie commencée avant les vrais budgets). */
export const echelleBelge = (l: number): Echelle => BELGIQUE[l]!;
export const mesureFrance = (): MesureFrance | null => france;
export const echelleSalaires = (l: number): number => france?.salaires[l] ?? 1;
/** Combien de fois le club brasse l'argent d'un club belge de sa division (1 en Belgique). */
export const poidsArgent = (l: number): number => (france?.budget[l] ? Math.max(1, france.budget[l]! / 1_000_000 / COURANT_BELGE[l]!) : 1);
