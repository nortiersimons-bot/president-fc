/**
 * Reprise 0.67 · lot 5 : le modèle économique de chaque club.
 *
 * - Formateur : vit de la vente de jeunes formés au club (centre de formation parmi les meilleurs, ventes fortes).
 * - Vendeur : achète pour revendre ; les ventes pèsent autant ou plus que les recettes.
 * - Acheteur : un actionnaire couvre des dépenses supérieures aux recettes ; il garde ses joueurs.
 * - Stable : équilibre recettes et ventes ponctuelles.
 *
 * Le modèle de départ est tiré des comptes publiés (part des produits de transferts dans les recettes, poids des
 * rémunérations, fonds propres) et du classement des centres de formation. La tolérance au risque vient des mêmes
 * comptes. Le modèle change lors d'un rachat (selon le repreneur) ou d'une crise de trésorerie (le club devient
 * vendeur), et l'historique de gouvernance le garde en mémoire.
 *
 * Effets sur le marché (`transfer/market.ts`) :
 * - vendeur et formateur acceptent une offre étrangère plus tôt ;
 * - avant l'été, ils mettent en vente leurs meilleurs éléments de moins de 26 ans ;
 * - un formateur attire davantage les acheteurs pour ses jeunes ;
 * - un acheteur ne vend qu'au-dessus du prix demandé et cherche des renforts plus souvent.
 */
import { ACADEMY_RANK } from './academy.ts';
import { PUBLISHED_ACCOUNTS } from './world/accounts.ts';
import type { IsoDate, World } from './world/types.ts';

export type ClubModel = 'formateur' | 'vendeur' | 'acheteur' | 'stable';
export const CLUB_MODEL_LABEL: Record<ClubModel, string> = { formateur: 'Club formateur', vendeur: 'Club vendeur', acheteur: 'Club acheteur', stable: 'Club stable' };

export interface ClubModelInfo {
  model: ClubModel;
  /** Tolérance au risque financier, 0 (prudent) à 1 (vit au-dessus de ses moyens). */
  risk: number;
  /** Ce qui a changé le modèle (rachat, crise), du plus récent au plus ancien. */
  history: { date: IsoDate; model: ClubModel; reason: string }[];
}

/** Modèle de départ, tiré des comptes publiés et du classement des centres de formation. */
export function initialModel(clubId: string): { model: ClubModel; risk: number; reason: string } {
  const a = PUBLISHED_ACCOUNTS[clubId];
  if (!a) return { model: 'stable', risk: 0.4, reason: 'pas de comptes publiés' };
  const revenue = a.turnover ?? (a.grossMargin ?? 0) + (a.goodsAndServices ?? 0);
  const sales = (a.otherOperatingIncome ?? 0) + (a.nonRecurringIncome ?? 0);
  const share = revenue > 0 ? sales / revenue : 0;
  const personnel = revenue > 0 ? a.personnel / revenue : 1;
  const rank = ACADEMY_RANK[clubId] ?? 99;
  const risk = Math.round(Math.max(0, Math.min(1, 0.2 + Math.max(0, personnel - 0.7) * 0.8 + (a.equity < 0 ? 0.2 : 0))) * 100) / 100;
  if (rank <= 4 && share >= 0.3) return { model: 'formateur', risk, reason: 'centre de formation parmi les meilleurs, ventes fortes' };
  if (share >= 0.9) return { model: 'vendeur', risk, reason: 'les ventes pèsent autant que les recettes' };
  if (personnel >= 1 && share < 0.3) return { model: 'acheteur', risk, reason: 'rémunérations au-dessus des recettes, peu de ventes' };
  return { model: 'stable', risk, reason: 'recettes et ventes équilibrées' };
}

export function clubModelOf(world: World, clubId: string): ClubModelInfo {
  const cur = world.clubModels?.[clubId];
  if (cur) return cur;
  const m = initialModel(clubId);
  return { model: m.model, risk: m.risk, history: [] };
}

/** Change le modèle d'un club (rachat, crise) et le garde dans son historique de gouvernance. */
export function setClubModel(world: World, clubId: string, model: ClubModel, reason: string): void {
  const cur = clubModelOf(world, clubId);
  if (cur.model === model) return;
  (world.clubModels ??= {})[clubId] = { ...cur, model, history: [{ date: world.currentDate, model, reason }, ...cur.history].slice(0, 10) };
}

export const isSellingModel = (world: World, clubId: string) => {
  const m = clubModelOf(world, clubId).model;
  return m === 'vendeur' || m === 'formateur';
};
