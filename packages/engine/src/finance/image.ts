/**
 * Image du club du président : trois jauges (public, sponsors, médias) et l'humeur de trois groupes
 * de supporters (ultras, clubs de supporters officiels, abonnés), sans vrais noms de groupes.
 *
 * Aucun indicateur publié ne mesure l'image d'un club belge : le point de départ est neutre (60 sur 100)
 * et les jauges bougent selon des règles du jeu, affichées au joueur, à partir d'événements réels du jeu
 * (résultats, prix des places, nom du stade, sponsors sensibles, ventes à un rival, trophées).
 *
 * Effets : le public pèse sur l'affluence (±16 % au plus), la jauge sponsors sur les montants proposés
 * par les entreprises (±16 % au plus).
 */
import type { IsoDate } from '../world/types.ts';

export type ImageGauge = 'public' | 'sponsors' | 'media';
export type SupporterGroup = 'ultras' | 'official' | 'subscribers';

export const GAUGE_LABEL: Record<ImageGauge, string> = { public: 'Public et supporters', sponsors: 'Sponsors et économie', media: 'Médias et image sportive' };
export const GROUP_LABEL: Record<SupporterGroup, string> = { ultras: 'Groupes ultras', official: 'Clubs de supporters officiels', subscribers: 'Abonnés' };

export interface ImageEvent {
  date: IsoDate;
  reason: string;
  changes: Partial<Record<ImageGauge | SupporterGroup, number>>;
}

export interface ClubImage {
  public: number;
  sponsors: number;
  media: number;
  groups: Record<SupporterGroup, number>;
  events: ImageEvent[];
}

export const IMAGE_NEUTRAL = 60;
export const IMAGE_METHOD = 'Point de départ neutre (60/100) faute d’indicateur publié ; les jauges suivent des règles du jeu à partir des événements de la partie.';

export function newImage(): ClubImage {
  return { public: IMAGE_NEUTRAL, sponsors: IMAGE_NEUTRAL, media: IMAGE_NEUTRAL, groups: { ultras: IMAGE_NEUTRAL, official: IMAGE_NEUTRAL, subscribers: IMAGE_NEUTRAL }, events: [] };
}

const clamp = (v: number) => Math.min(100, Math.max(0, Math.round(v * 10) / 10));

/**
 * Rendement décroissant : plus une jauge est haute, plus il est dur de la monter encore (et plus elle est
 * basse, plus elle résiste à la baisse). Au-dessus du neutre (60), à 70 un geste vaut 75 %, à 90 il vaut 25 %.
 */
function damped(v: number, d: number): number {
  if (d > 0 && v > IMAGE_NEUTRAL) return d * Math.max(0.1, (100 - v) / (100 - IMAGE_NEUTRAL));
  if (d < 0 && v < IMAGE_NEUTRAL) return d * Math.max(0.1, v / IMAGE_NEUTRAL);
  return d;
}

export function applyImage(img: ClubImage, date: IsoDate, reason: string, changes: ImageEvent['changes']): void {
  for (const [k, d] of Object.entries(changes) as [ImageGauge | SupporterGroup, number][]) {
    if (k === 'public' || k === 'sponsors' || k === 'media') img[k] = clamp(img[k] + damped(img[k], d));
    else img.groups[k] = clamp(img.groups[k] + damped(img.groups[k], d));
  }
  img.events.unshift({ date, reason, changes });
  if (img.events.length > 40) img.events.length = 40;
}

/** Multiplicateur d'affluence selon la jauge public (0,84 à 1,16). */
export function attendanceFactor(img: ClubImage | undefined): number {
  return img ? 1 + (img.public - IMAGE_NEUTRAL) * 0.004 : 1;
}

/** Multiplicateur des offres des entreprises selon la jauge sponsors (0,84 à 1,16). */
export function sponsorFactor(img: ClubImage | undefined): number {
  return img ? 1 + (img.sponsors - IMAGE_NEUTRAL) * 0.004 : 1;
}

/**
 * Point mensuel : résultats par rapport à l'objectif, prix des places, puis lent retour vers le neutre
 * (10 % de l'écart par mois). La jauge sponsors suit la moyenne du public et des médias.
 */
export function imageMonthly(img: ClubImage, date: IsoDate, s: { position: number; expected: number; played: number; priceRatio: number; inEurope: boolean }): void {
  const changes: ImageEvent['changes'] = {};
  if (s.played >= 3) {
    const gap = Math.max(-4, Math.min(4, (s.expected - s.position) * 0.8));
    if (Math.abs(gap) >= 0.5) {
      changes.public = gap;
      changes.media = gap;
      changes.ultras = gap * 1.3;
      changes.official = gap;
      changes.subscribers = gap * 0.8;
    }
  }
  if (s.priceRatio > 1.2) changes.subscribers = (changes.subscribers ?? 0) - Math.min(4, (s.priceRatio - 1.2) * 10);
  if (s.inEurope) changes.media = (changes.media ?? 0) + 1;
  if (Object.keys(changes).length) applyImage(img, date, 'Bilan du mois (résultats, prix des places)', changes);
  for (const k of ['public', 'media'] as const) img[k] = clamp(img[k] + (IMAGE_NEUTRAL - img[k]) * 0.1);
  for (const g of ['ultras', 'official', 'subscribers'] as const) img.groups[g] = clamp(img.groups[g] + (IMAGE_NEUTRAL - img.groups[g]) * 0.1);
  img.sponsors = clamp(img.sponsors + ((img.public + img.media) / 2 - img.sponsors) * 0.3);
  img.public = clamp(img.public * 0.7 + ((img.groups.ultras + img.groups.official + img.groups.subscribers) / 3) * 0.3);
}

/** Vente du nom du stade : réaction selon l'histoire du stade (règle du jeu). */
export function namingReaction(historic: boolean): ImageEvent['changes'] {
  return historic ? { ultras: -25, official: -15, subscribers: -10, public: -12, sponsors: 3 } : { ultras: -6, official: -3, public: -3, sponsors: 3 };
}

/** Sponsor d'un secteur sensible (règle du jeu). */
export const SENSITIVE_REACTION: ImageEvent['changes'] = { public: -8, media: -6, ultras: -10, official: -5 };
