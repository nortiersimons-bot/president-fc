/**
 * Panneaux solaires sur le stade, selon le modèle réel des clubs belges : une coopérative d'énergie ou
 * un fournisseur finance et pose les panneaux, le club achète l'électricité produite moins cher que
 * sur le réseau, et les supporters peuvent investir dans la coopérative.
 *
 * Ce qui vient du réel :
 * - Antwerp : 2 000 panneaux et une batterie de 3,7 MWh, financés par la coopérative Plenty avec les
 *   supporters (VRT NWS, 02/05/2026) ;
 * - Lierse : 542 panneaux, coopérative Plenty, parts dès 250 € pour un rendement jusqu'à 6 % brut par an
 *   (VRT NWS, 16/04/2026) ;
 * - OH Leuven : plus de 1 000 panneaux, 475 000 kWh par an, batteries de 1 290 kWh, avec Eneco
 *   (Solar Magazine, 26/07/2025 ; VRT NWS, 16/10/2025) ;
 * - KV Oostende : 1 036 panneaux, 323 000 kWh par an, financement participatif (Solar Magazine, 03/05/2019) ;
 * - Genk : 400 panneaux avec EDF Luminus (communiqué du 07/06/2016) ; Union : 300 panneaux (rusg.brussels, 2026) ;
 * - prix « all-in » hors TVA de l'électricité des plus gros clients professionnels wallons (profil E6) :
 *   environ 178 €/MWh en décembre 2025 (CWaPE, observatoire des clients professionnels).
 * Ce qui est une règle du jeu : 0,11 panneau par place, 312 kWh par panneau et par an (rapport d'Ostende),
 * électricité vendue au club 20 % sous le prix du réseau, 4 mois de travaux, effets sur l'image.
 */
import { cents, formatEuros } from './money.ts';
import { record } from './finance/ledger.ts';
import { applyImage } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { postMessage } from './inbox.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';

export const SOLAR_SOURCES = 'VRT NWS (Antwerp 02/05/2026, Lierse 16/04/2026, OH Leuven 16/10/2025), Solar Magazine (OH Leuven 26/07/2025, KV Oostende 03/05/2019), EDF Luminus (Genk, 07/06/2016), rusg.brussels (Union, 2026), CWaPE (prix professionnels, décembre 2025)';

/** Installations réelles déjà en service ou annoncées (nombre de panneaux). */
export const REAL_SOLAR: Record<string, { panels: number; note: string }> = {
  antwerp: { panels: 2000, note: 'coopérative Plenty avec les supporters, batterie de 3,7 MWh (VRT NWS, 02/05/2026)' },
  'oh-leuven': { panels: 1000, note: 'plus de 1 000 panneaux et 1 290 kWh de batteries avec Eneco, 475 000 kWh par an (Solar Magazine, 26/07/2025)' },
  lierse: { panels: 542, note: 'coopérative Plenty, parts dès 250 € à 6 % brut au plus (VRT NWS, 16/04/2026)' },
  genk: { panels: 400, note: 'installés par EDF Luminus (communiqué du 07/06/2016)' },
  'union-sg': { panels: 300, note: 'sur le toit du stade (rusg.brussels, 2026)' },
};

export const KWH_PER_PANEL = 312;
export const GRID_PRICE_EUR_MWH = 178;
export const DISCOUNT = 0.2;
const WORK_MONTHS = 4;

export interface SolarState {
  panels: number;
  status: 'none' | 'works' | 'running';
  readyOn?: IsoDate;
  supporterShares: boolean;
  /** Économies cumulées (euros). */
  savedEuros: number;
  real?: string;
}

export function solarOf(c: Career): SolarState {
  if (c.solar) return c.solar;
  const real = REAL_SOLAR[c.clubId];
  c.solar = real
    ? { panels: real.panels, status: 'running', supporterShares: false, savedEuros: 0, real: real.note }
    : { panels: 0, status: 'none', supporterShares: false, savedEuros: 0 };
  return c.solar;
}

/** Projet proposé : 0,11 panneau par place (entre 300 et 2 000, bornes des cas belges). */
export function proposedPanels(c: Career): number {
  const cap = c.world.clubs[c.clubId]!.stadiumCapacity;
  return Math.max(300, Math.min(2000, Math.round((cap * 0.11) / 10) * 10));
}

export function yearlySavingEuros(panels: number): number {
  return Math.round(((panels * KWH_PER_PANEL) / 1000) * GRID_PRICE_EUR_MWH * DISCOUNT);
}

function plusMonths(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCMonth(t.getUTCMonth() + n);
  return t.toISOString().slice(0, 10);
}

/** Signe avec une coopérative d'énergie : rien à payer, travaux de 4 mois. */
export function signSolar(c: Career, supporterShares: boolean): string {
  const s = solarOf(c);
  if (s.status !== 'none') throw new Error('Le stade a déjà des panneaux solaires ou un chantier en cours.');
  if (c.phase === 'ended') throw new Error('Partie terminée');
  s.panels = proposedPanels(c);
  s.status = 'works';
  s.readyOn = plusMonths(c.world.currentDate, WORK_MONTHS);
  s.supporterShares = supporterShares;
  if (supporterShares) applyImage(imageOf(c), c.world.currentDate, 'Supporters invités à investir dans les panneaux du stade', { official: 3, subscribers: 2, ultras: 1 });
  return `Accord signé : ${s.panels} panneaux posés par une coopérative d’énergie, en service vers le ${s.readyOn.split('-').reverse().join('/')}.`;
}

/** Tour quotidien : mise en service, puis économie sur la facture le 1er du mois. */
export function solarDaily(c: Career): void {
  const s = c.solar;
  if (!s || s.status === 'none' || c.phase === 'ended') return;
  const d = c.world.currentDate;
  if (s.status === 'works' && s.readyOn && d >= s.readyOn) {
    s.status = 'running';
    applyImage(imageOf(c), d, 'Mise en service des panneaux solaires du stade', { media: 3, sponsors: 2 });
    postMessage(c, { kind: 'info', title: 'Les panneaux solaires du stade sont en service', body: `${s.panels} panneaux, environ ${Math.round((s.panels * KWH_PER_PANEL) / 1000)} MWh par an. Économie attendue : ${formatEuros(cents(yearlySavingEuros(s.panels) * 100))} par an sur la facture d’électricité.` });
  }
  if (s.status === 'running' && d.slice(8) === '01' && !s.real) {
    const m = Math.round(yearlySavingEuros(s.panels) / 12);
    s.savedEuros += m;
    record(c.world, c.clubId, { date: d, category: 'operations', cash: cents(m * 100), pnl: cents(m * 100), label: 'Électricité solaire du stade (économie sur la facture)' });
  }
}
