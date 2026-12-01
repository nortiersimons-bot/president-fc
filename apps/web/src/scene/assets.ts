/**
 * Transformation v2 · images générées (choix de Simon, 1/12 : « vous générez, j'intègre »).
 *
 * Les illustrations livrées sont déposées dans `public/art/` et déclarées dans `public/art/manifest.json`, avec leur
 * géométrie (zones tactiles, points d'alerte, emplacements des personnes) en pixels de l'image. Tant qu'une image
 * manque, le lieu garde son dessin SVG : rien ne dépend de leur présence. Chargement à la demande, lieu par lieu.
 */
import { useEffect, useState } from 'react';
import type { BuildingId, DayLight } from '@president-fc/engine';

export type Pt = [number, number];

/** Une image de lieu et sa géométrie, en pixels de l'image. */
export interface ArtEntry {
  src: string;
  w: number;
  h: number;
  /** Zones tactiles des bâtiments (polygones). */
  zones?: Partial<Record<BuildingId, Pt[]>>;
  /** Point au-dessus du toit où se pose une alerte. */
  tops?: Partial<Record<BuildingId, Pt>>;
  /** Pied de façade où se tiennent les personnes de ce poste. */
  posts?: Partial<Record<BuildingId, Pt>>;
  /** Bord du terrain d'entraînement où attendent les joueurs. */
  pitch?: Pt;
  /** Échelle d'une personne (hauteur en pixels de l'image). */
  personHeight?: number;
}

export interface ArtManifest { version: number; images: Record<string, ArtEntry> }

const EMPTY: ArtManifest = { version: 1, images: {} };
let pending: Promise<ArtManifest> | null = null;
let loaded: ArtManifest | null = null;

const base = () => (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export function loadArtManifest(): Promise<ArtManifest> {
  pending ??= fetch(`${base()}art/manifest.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? (r.json() as Promise<ArtManifest>) : EMPTY))
    .catch(() => EMPTY)
    .then((m) => (loaded = m?.images ? m : EMPTY));
  return pending;
}

export function useArtManifest(): ArtManifest | null {
  const [m, setM] = useState<ArtManifest | null>(loaded);
  useEffect(() => { if (!loaded) void loadArtManifest().then(setM); }, []);
  return m;
}

/** URL publique d'un fichier du dossier `art/`. */
export const artUrl = (src: string) => `${base()}art/${src}`;

/**
 * Choisit l'image d'un lieu : variante du moment de la journée, format portrait sur un écran étroit, paysage sinon,
 * en se rabattant sur ce qui existe (journée, puis l'autre format).
 */
export function pickArt(m: ArtManifest | null, place: string, light: DayLight, narrow: boolean): (ArtEntry & { key: string }) | null {
  if (!m) return null;
  const formats = narrow ? ['portrait', 'paysage'] : ['paysage', 'portrait'];
  // Le format compte plus que l'heure : sur un téléphone, l'image portrait de la journée (assombrie le soir) vaut
  // mieux qu'une image paysage réduite au tiers de sa hauteur.
  for (const f of formats) for (const l of [light, 'journee']) {
    const key = `${place}-${l}-${f}`;
    const e = m.images[key];
    if (e) return { ...e, key };
  }
  return null;
}

/**
 * Image isolée d'un bâtiment, fidèle à son état : chantier en cours, puis usure avancée (état < 45), sinon le niveau
 * livré le plus proche. Rien si aucune image ne correspond (le dessin SVG reste alors seul).
 */
export function pickBuildingArt(m: ArtManifest | null, id: BuildingId, level: number, state: number, works: boolean): (ArtEntry & { key: string; approx: boolean }) | null {
  if (!m) return null;
  const at = (k: string) => (m.images[k] ? { ...m.images[k]!, key: k } : null);
  if (works) { const e = at(`bat-${id}-chantier`); return e ? { ...e, approx: false } : null; }
  if (state < 45) { const e = at(`bat-${id}-use`); return e ? { ...e, approx: false } : null; }
  const levels = [1, 2, 3, 4, 5].filter((n) => m.images[`bat-${id}-n${n}`]).sort((a, b) => Math.abs(a - level) - Math.abs(b - level) || b - a);
  if (!levels.length) return null;
  return { ...at(`bat-${id}-n${levels[0]}`)!, approx: levels[0] !== level };
}
