/**
 * Transformation v2 · géométrie d'un lieu, indépendante de son dessin.
 *
 * La scène ne sait pas si le campus est dessiné en SVG (art.ts) ou par une image générée (manifeste) : elle demande
 * à la géométrie où sont les zones tactiles, les alertes, les postes des personnes et le bord du terrain.
 *
 * Pour une image, ses pixels sont ramenés aux unités monde du SVG grâce à la hauteur d'une personne dans l'image :
 * une personne mesure toujours FIG_WORLD unités. Ainsi pastilles, figures, écarts et zones de 44 px gardent les mêmes
 * règles quel que soit le dessin.
 */
import type { BuildingId } from '@president-fc/engine';
import { CAMPUS_VIEWBOX, buildingAnchor, iso, LOTS, type Pt } from './art.ts';
import type { ArtEntry } from './assets.ts';

export const BUILDINGS: BuildingId[] = ['stade', 'entrainement', 'bureaux', 'academie', 'medical', 'boutique'];
/** Hauteur d'une personne en unités monde (figure de 72 à l'échelle 0,42). */
export const FIG_WORLD = 72 * 0.42;

export interface PlaceGeometry {
  vb: { x: number; y: number; w: number; h: number };
  /** Zone tactile d'un bâtiment (emprise prolongée jusqu'au toit). */
  zone(id: BuildingId): Pt[];
  /** Contour au sol, montré au survol et au focus. */
  ring(id: BuildingId): Pt[];
  /** Point au-dessus du toit où se pose l'alerte. */
  top(id: BuildingId): Pt;
  /** Où se tient une personne d'un poste, décalée de `off` unités le long de la façade. */
  post(id: BuildingId, off: number): Pt;
  /** Où attend un joueur, décalé de `off` unités le long du terrain. */
  pitch(off: number): Pt;
  /** Image de fond quand le lieu a une illustration générée. */
  image?: { href: string; w: number; h: number; key: string };
}

export const svgGeometry: PlaceGeometry = {
  vb: CAMPUS_VIEWBOX,
  ring(id) {
    const L = LOTS[id];
    return [iso(L.x, L.y), iso(L.x + L.w, L.y), iso(L.x + L.w, L.y + L.d), iso(L.x, L.y + L.d)];
  },
  zone(id) {
    const f = this.ring(id);
    const top = Math.min(...f.map((p) => p[1]), buildingAnchor(id).top[1]) - 6;
    return [[f[0]![0], top], [f[1]![0], top], f[1]!, f[2]!, f[3]!, f[0]!];
  },
  top: (id) => buildingAnchor(id).top,
  post(id, off) {
    const L = LOTS[id];
    return iso(L.x + L.w * 0.55 + off, L.y + L.d + 8);
  },
  pitch(off) {
    const L = LOTS.entrainement;
    return iso(L.x + 26 + off, L.y + L.d - 34);
  },
};

/** Une entrée du manifeste est utilisable si elle décrit chaque bâtiment (zone, alerte, poste) et le terrain. */
export function artIsComplete(e: ArtEntry): boolean {
  return e.w > 0 && e.h > 0 && (e.personHeight ?? 0) > 0 && !!e.pitch
    && BUILDINGS.every((b) => (e.zones?.[b]?.length ?? 0) >= 3 && !!e.tops?.[b] && !!e.posts?.[b]);
}

/** Géométrie d'une image générée, ramenée aux unités monde. `href` est l'URL publique de l'image. */
export function rasterGeometry(e: ArtEntry & { key: string }, href: string): PlaceGeometry {
  const s = FIG_WORLD / e.personHeight!;
  const P = ([x, y]: Pt): Pt => [x * s, y * s];
  const zones = Object.fromEntries(BUILDINGS.map((b) => [b, e.zones![b]!.map(P)])) as Record<BuildingId, Pt[]>;
  const W = e.w * s, H = e.h * s;
  return {
    vb: { x: 0, y: 0, w: W, h: H },
    zone: (id) => zones[id],
    // Le contour au sol est la partie basse de la zone : on reprend la zone, plus lisible qu'une approximation.
    ring: (id) => zones[id],
    top: (id) => P(e.tops![id]!),
    post: (id, off) => { const [x, y] = P(e.posts![id]!); return [x + off, y]; },
    pitch: (off) => { const [x, y] = P(e.pitch!); return [x + off, y]; },
    image: { href, w: W, h: H, key: e.key },
  };
}
