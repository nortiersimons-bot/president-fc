/**
 * Transformation immersive · bibliothèque d'illustrations (docs/transformation/art-bible.md).
 *
 * Tout est dessiné en code (choix de Simon, 30/11) : des chaînes SVG pures, sans React, utilisables telles quelles
 * dans le DOM ou comme textures d'un moteur 2D. Projection isométrique 2:1, lumière venant du haut à gauche :
 * dessus clair, face gauche moyenne, face droite sombre. Les états du moteur (niveau, usure, chantier, lumière du
 * jour) changent le dessin ; rien n'est décoratif sans raison.
 */
import { portraitOf, type BuildingId, type DayLight, type StaffRole } from '@president-fc/engine';

/* ------------------------------------------------------------------ */
/* Palette (art bible §2)                                              */
/* ------------------------------------------------------------------ */

export const PAL = {
  grass: '#79b562', grassDark: '#68a453', grassLine: '#f4f7f1',
  path: '#ddd5c4', pathEdge: '#c9bfab', asphalt: '#7e858d',
  wall: '#ece6da', wallMid: '#d6cebf', wallDark: '#b9af9e',
  brick: '#c07a5a', glass: '#86b9d8', glassDark: '#5f93b5', lit: '#ffd98a',
  roof: '#5d6672', roofDark: '#4a525c', metal: '#9aa3ad',
  tree: '#4f8f46', treeDark: '#3d7637', trunk: '#7a5636',
  scaffold: '#d08b2c', tape: '#e0b12f', ink: '#2b2f36', shadow: 'rgba(30,35,40,0.18)',
  skyDay: ['#cfe6f5', '#eef6fb'], skyMorning: ['#f6d7b8', '#f3ece2'], skyEvening: ['#2b3a5c', '#7a6b8f'],
} as const;

/* ------------------------------------------------------------------ */
/* Couleurs                                                            */
/* ------------------------------------------------------------------ */

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const toHex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
/** f > 0 éclaircit, f < 0 assombrit (−1 à 1). */
export function shade(hex: string, f: number): string {
  const [r, g, b] = rgb(hex);
  return f >= 0 ? toHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f) : toHex(r * (1 + f), g * (1 + f), b * (1 + f));
}
/** Mélange vers le gris : l'usure ternit les couleurs. */
export function weather(hex: string, wear: number): string {
  const [r, g, b] = rgb(hex);
  const grey = (r + g + b) / 3;
  const k = Math.max(0, Math.min(0.6, wear));
  return toHex(r + (grey - r) * k, g + (grey - g) * k, b + (grey - b) * k - 6 * k);
}
export const isLight = (hex: string) => { const [r, g, b] = rgb(hex); return 0.299 * r + 0.587 * g + 0.114 * b > 186; };

/* ------------------------------------------------------------------ */
/* Projection isométrique                                              */
/* ------------------------------------------------------------------ */

export type Pt = [number, number];
/** Monde (x vers la droite-bas, y vers la gauche-bas, z vers le haut) → écran. */
export const iso = (x: number, y: number, z = 0): Pt => [x - y, (x + y) / 2 - z];
const pts = (ps: Pt[]) => ps.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
const poly = (ps: Pt[], fill: string, extra = '') => `<polygon points="${pts(ps)}" fill="${fill}"${extra}/>`;
const line = (a: Pt, b: Pt, stroke: string, w = 1, extra = '') => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${stroke}" stroke-width="${w}"${extra}/>`;

interface Box { x: number; y: number; z?: number; w: number; d: number; h: number }
const EDGE = ` stroke="${PAL.ink}" stroke-opacity="0.22" stroke-width="0.6" stroke-linejoin="round"`;

/** Un volume : dessus, face gauche (y + d), face droite (x + w). */
function box(b: Box, color: string, opts: { top?: string; wear?: number } = {}): string {
  const z = b.z ?? 0, wr = opts.wear ?? 0;
  const c = weather(color, wr);
  const top = weather(opts.top ?? shade(color, 0.18), wr);
  return [
    poly([iso(b.x, b.y + b.d, z), iso(b.x + b.w, b.y + b.d, z), iso(b.x + b.w, b.y + b.d, z + b.h), iso(b.x, b.y + b.d, z + b.h)], shade(c, -0.06), EDGE),
    poly([iso(b.x + b.w, b.y, z), iso(b.x + b.w, b.y + b.d, z), iso(b.x + b.w, b.y + b.d, z + b.h), iso(b.x + b.w, b.y, z + b.h)], shade(c, -0.24), EDGE),
    poly([iso(b.x, b.y, z + b.h), iso(b.x + b.w, b.y, z + b.h), iso(b.x + b.w, b.y + b.d, z + b.h), iso(b.x, b.y + b.d, z + b.h)], top, EDGE),
  ].join('');
}

/** Rangées de fenêtres sur une face visible. */
function windows(b: Box, face: 'left' | 'right', rows: number, cols: number, lit: boolean, colour: string = PAL.glass, seed = 0): string {
  const z = b.z ?? 0;
  const out: string[] = [];
  const span = face === 'left' ? b.w : b.d;
  const cw = span / cols, rh = b.h / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const u0 = k * cw + cw * 0.22, u1 = (k + 1) * cw - cw * 0.22;
    const z0 = z + r * rh + rh * 0.28, z1 = z + (r + 1) * rh - rh * 0.18;
    const on = lit && ((r * 7 + k * 3 + seed) % 5) !== 0;
    const fill = on ? PAL.lit : face === 'left' ? colour : shade(colour, -0.2);
    const P = face === 'left'
      ? [iso(b.x + u0, b.y + b.d, z0), iso(b.x + u1, b.y + b.d, z0), iso(b.x + u1, b.y + b.d, z1), iso(b.x + u0, b.y + b.d, z1)]
      : [iso(b.x + b.w, b.y + u0, z0), iso(b.x + b.w, b.y + u1, z0), iso(b.x + b.w, b.y + u1, z1), iso(b.x + b.w, b.y + u0, z1)];
    out.push(poly(P as Pt[], fill));
  }
  return out.join('');
}

/** Sol : un rectangle posé. */
const ground = (x: number, y: number, w: number, d: number, fill: string, extra = '') => poly([iso(x, y), iso(x + w, y), iso(x + w, y + d), iso(x, y + d)], fill, extra);

/** Terrain de football avec bandes de tonte et lignes. */
function pitch(x: number, y: number, w: number, d: number, wear = 0): string {
  const out = [ground(x, y, w, d, weather(PAL.grass, wear * 0.8))];
  const n = 8;
  for (let i = 0; i < n; i += 2) out.push(ground(x + (w / n) * i, y, w / n, d, weather(PAL.grassDark, wear * 0.8)));
  const m = 3, L = PAL.grassLine;
  const o = ` fill="none" stroke="${L}" stroke-width="0.8" stroke-opacity="0.9"`;
  out.push(`<polygon points="${pts([iso(x + m, y + m), iso(x + w - m, y + m), iso(x + w - m, y + d - m), iso(x + m, y + d - m)])}"${o}/>`);
  out.push(line(iso(x + w / 2, y + m), iso(x + w / 2, y + d - m), L, 0.8, ' stroke-opacity="0.9"'));
  // Rond central (ellipse projetée).
  const [cx, cy] = iso(x + w / 2, y + d / 2);
  const r = Math.min(w, d) * 0.14;
  out.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(r * 1.41).toFixed(1)}" ry="${(r * 0.71).toFixed(1)}"${o}/>`);
  const bw = d * 0.45, bd = w * 0.13;
  for (const left of [true, false]) {
    const x0 = left ? x + m : x + w - m - bd;
    out.push(`<polygon points="${pts([iso(x0, y + (d - bw) / 2), iso(x0 + bd, y + (d - bw) / 2), iso(x0 + bd, y + (d + bw) / 2), iso(x0, y + (d + bw) / 2)])}"${o}/>`);
  }
  return out.join('');
}

function tree(x: number, y: number, s = 1): string {
  const [cx, cy] = iso(x, y);
  return `<ellipse cx="${cx}" cy="${cy + 1}" rx="${7 * s}" ry="${3 * s}" fill="${PAL.shadow}"/>`
    + `<rect x="${cx - 1.2 * s}" y="${cy - 8 * s}" width="${2.4 * s}" height="${8 * s}" fill="${PAL.trunk}"/>`
    + `<circle cx="${cx}" cy="${cy - 13 * s}" r="${7 * s}" fill="${PAL.tree}"/>`
    + `<circle cx="${cx + 2.5 * s}" cy="${cy - 11 * s}" r="${4.5 * s}" fill="${PAL.treeDark}"/>`
    + `<circle cx="${cx - 2.5 * s}" cy="${cy - 15.5 * s}" r="${3 * s}" fill="${shade(PAL.tree, 0.18)}"/>`;
}

function floodlight(x: number, y: number, h: number, on: boolean): string {
  const a = iso(x, y), b = iso(x, y, h);
  return line(a, b, PAL.metal, 1.4) + `<rect x="${b[0] - 3}" y="${b[1] - 2.5}" width="6" height="3.5" rx="0.8" fill="${on ? PAL.lit : PAL.roof}"/>`
    + (on ? `<circle cx="${b[0]}" cy="${b[1]}" r="9" fill="${PAL.lit}" opacity="0.18"/>` : '');
}

function flag(x: number, y: number, z: number, colors: [string, string]): string {
  const a = iso(x, y, z), b = iso(x, y, z + 22);
  return line(a, b, PAL.metal, 1) + `<path d="M${b[0]},${b[1]} l11,2.5 l0,6 l-11,-2.5z" fill="${colors[0]}"/>` + `<path d="M${b[0]},${b[1] + 3} l11,2.5 l0,1.6 l-11,-2.5z" fill="${colors[1]}"/>`;
}

/** Échafaudage sur les deux faces visibles d'un volume (chantier en cours). */
function scaffold(b: Box, progress: number): string {
  const z = b.z ?? 0, out: string[] = [];
  const levels = Math.max(2, Math.round(b.h / 9));
  const st = PAL.scaffold;
  for (let i = 0; i <= levels; i++) {
    const zz = z + (b.h / levels) * i;
    out.push(line(iso(b.x - 2, b.y + b.d + 2, zz), iso(b.x + b.w + 2, b.y + b.d + 2, zz), st, 1.2));
    out.push(line(iso(b.x + b.w + 2, b.y - 2, zz), iso(b.x + b.w + 2, b.y + b.d + 2, zz), st, 0.9));
  }
  const cols = Math.max(3, Math.round(b.w / 10));
  for (let k = 0; k <= cols; k++) out.push(line(iso(b.x - 2 + ((b.w + 4) / cols) * k, b.y + b.d + 2, z), iso(b.x - 2 + ((b.w + 4) / cols) * k, b.y + b.d + 2, z + b.h + 3), st, 0.9));
  const cols2 = Math.max(2, Math.round(b.d / 10));
  for (let k = 0; k <= cols2; k++) out.push(line(iso(b.x + b.w + 2, b.y - 2 + ((b.d + 4) / cols2) * k, z), iso(b.x + b.w + 2, b.y - 2 + ((b.d + 4) / cols2) * k, z + b.h + 3), st, 0.9));
  // Bâche : la part déjà rénovée est claire, le reste reste sous filet.
  const done = Math.max(0, Math.min(1, progress));
  out.push(poly([iso(b.x + b.w * done, b.y + b.d + 2.2, z), iso(b.x + b.w, b.y + b.d + 2.2, z), iso(b.x + b.w, b.y + b.d + 2.2, z + b.h), iso(b.x + b.w * done, b.y + b.d + 2.2, z + b.h)], '#9fb7a0', ' opacity="0.45"'));
  // Plots et ruban.
  const [cx, cy] = iso(b.x + b.w + 6, b.y + b.d + 6);
  out.push(`<path d="M${cx - 2},${cy} l2,-6 l2,6z" fill="#e8742a"/><path d="M${cx + 5},${cy + 2} l2,-6 l2,6z" fill="#e8742a"/>`);
  out.push(line(iso(b.x - 4, b.y + b.d + 8, 3), iso(b.x + b.w + 8, b.y + b.d + 8, 3), PAL.tape, 1.1, ' stroke-dasharray="3 2"'));
  return out.join('');
}

/** Usure : coulures et fissures sur la face droite, plus marquées sous 45. */
function grime(b: Box, state: number): string {
  if (state >= 70) return '';
  const z = b.z ?? 0, k = (70 - state) / 70, out: string[] = [];
  const n = Math.round(2 + k * 5);
  for (let i = 0; i < n; i++) {
    const u = ((i * 37) % 100) / 100 * b.d, top = z + b.h * (0.5 + ((i * 53) % 50) / 100);
    out.push(poly([iso(b.x + b.w + 0.2, b.y + u, top), iso(b.x + b.w + 0.2, b.y + u + 2.2, top), iso(b.x + b.w + 0.2, b.y + u + 1.6, top - b.h * 0.35), iso(b.x + b.w + 0.2, b.y + u + 0.6, top - b.h * 0.3)], '#5a5245', ` opacity="${(0.12 + k * 0.2).toFixed(2)}"`));
  }
  if (state < 45) {
    const a = iso(b.x + b.w + 0.3, b.y + b.d * 0.3, z + b.h * 0.8);
    out.push(`<path d="M${a[0]},${a[1]} l2,4 l-1.5,3 l2.5,5 l-1,4" fill="none" stroke="${PAL.ink}" stroke-width="0.7" opacity="0.55"/>`);
    const c = iso(b.x + b.w * 0.6, b.y + b.d + 0.3, z + b.h * 0.7);
    out.push(`<path d="M${c[0]},${c[1]} l-2,4 l1.5,3 l-2,4" fill="none" stroke="${PAL.ink}" stroke-width="0.7" opacity="0.5"/>`);
  }
  return out.join('');
}

/* ------------------------------------------------------------------ */
/* Bâtiments du campus                                                 */
/* ------------------------------------------------------------------ */

export interface BuildingArt {
  id: BuildingId; level: number; state: number;
  works: { progress: number; kind: 'renovation' | 'extension' } | null;
}

/** Emprise au sol de chaque bâtiment dans le plan du campus (unités monde). Sert au dessin et aux zones tactiles. */
export const LOTS: Record<BuildingId, { x: number; y: number; w: number; d: number }> = {
  stade: { x: 0, y: 0, w: 120, d: 88 },
  entrainement: { x: 140, y: -6, w: 104, d: 76 },
  bureaux: { x: 18, y: 112, w: 52, d: 38 },
  academie: { x: 86, y: 110, w: 70, d: 52 },
  medical: { x: 172, y: 96, w: 34, d: 28 },
  boutique: { x: 172, y: 136, w: 32, d: 24 },
};

function drawStade(a: BuildingArt, colors: [string, string], light: DayLight): string {
  const L = LOTS.stade, wear = (100 - a.state) / 220;
  const t = 13 + a.level; // épaisseur des tribunes
  const hMain = 18 + a.level * 3.2, h = 12 + a.level * 2.4;
  const seat = weather(colors[0], wear), seat2 = weather(isLight(colors[0]) ? colors[1] : shade(colors[0], -0.25), wear);
  const out: string[] = [];
  out.push(ground(L.x - 6, L.y - 6, L.w + 12, L.d + 12, PAL.asphalt));
  // Tribunes du fond (dessinées d'abord).
  out.push(box({ x: L.x, y: L.y, w: L.w, d: t, h: hMain }, PAL.wallMid, { top: seat, wear }));
  out.push(box({ x: L.x, y: L.y + t, w: t, d: L.d - 2 * t, h }, PAL.wallMid, { top: seat2, wear }));
  out.push(pitch(L.x + t, L.y + t, L.w - 2 * t, L.d - 2 * t, wear));
  // Toit de la tribune principale.
  out.push(poly([iso(L.x, L.y, hMain + 6), iso(L.x + L.w, L.y, hMain + 6), iso(L.x + L.w, L.y + t + 4, hMain + 4), iso(L.x, L.y + t + 4, hMain + 4)], PAL.roof, ' opacity="0.92"'));
  // Tribunes avant.
  out.push(box({ x: L.x + L.w - t, y: L.y + t, w: t, d: L.d - 2 * t, h }, PAL.wallMid, { top: seat2, wear }));
  out.push(box({ x: L.x, y: L.y + L.d - t, w: L.w, d: t, h }, PAL.wallMid, { top: seat, wear }));
  out.push(windows({ x: L.x, y: L.y + L.d - t, w: L.w, d: t, h }, 'left', 1, 9, light === 'soir', PAL.glassDark));
  out.push(grime({ x: L.x + L.w - t, y: L.y + t, w: t, d: L.d - 2 * t, h }, a.state));
  for (const [x, y] of [[L.x - 4, L.y - 4], [L.x + L.w + 4, L.y - 4], [L.x - 4, L.y + L.d + 4], [L.x + L.w + 4, L.y + L.d + 4]] as Pt[]) out.push(floodlight(x, y, hMain + 22, light === 'soir'));
  if (a.works) out.push(scaffold({ x: L.x, y: L.y + L.d - t, w: L.w, d: t, h }, a.works.progress));
  return out.join('');
}

function drawEntrainement(a: BuildingArt, light: DayLight): string {
  const L = LOTS.entrainement, wear = (100 - a.state) / 220, out: string[] = [];
  out.push(ground(L.x, L.y, L.w, L.d, shade(PAL.grassDark, -0.05)));
  const n = Math.min(3, Math.max(1, Math.ceil((a.level + 1) / 2)));
  const pw = (L.w - 8) / 2, pd = (L.d - 26) / (n > 2 ? 2 : 1);
  out.push(pitch(L.x + 2, L.y + 2, pw, pd, wear));
  if (n >= 2) out.push(pitch(L.x + 6 + pw, L.y + 2, pw, pd, wear));
  if (n >= 3) out.push(pitch(L.x + 2, L.y + 4 + pd, pw, pd, wear));
  const pav: Box = { x: L.x + L.w - 40, y: L.y + L.d - 20, w: 36, d: 16, h: 10 + a.level * 2 };
  out.push(box(pav, PAL.wall, { top: PAL.roof, wear }));
  out.push(windows(pav, 'left', 1, 5, light === 'soir', PAL.glass, 1));
  out.push(grime(pav, a.state));
  out.push(floodlight(L.x + 1, L.y + 1, 30, light === 'soir'), floodlight(L.x + pw + 4, L.y + 1, 30, light === 'soir'));
  // Mannequins et cônes d'exercice.
  for (let i = 0; i < 4; i++) { const [cx, cy] = iso(L.x + 14 + i * 9, L.y + pd - 6); out.push(`<path d="M${cx - 1.6},${cy} l1.6,-4 l1.6,4z" fill="#f08a24"/>`); }
  if (a.works) out.push(scaffold(pav, a.works.progress));
  return out.join('');
}

function drawBureaux(a: BuildingArt, colors: [string, string], light: DayLight): string {
  const L = LOTS.bureaux, wear = (100 - a.state) / 220, out: string[] = [];
  const floors = 2 + Math.min(3, a.level - 1);
  const b: Box = { x: L.x, y: L.y, w: L.w, d: L.d, h: floors * 11 };
  out.push(ground(L.x - 5, L.y - 5, L.w + 10, L.d + 14, PAL.path));
  out.push(box(b, PAL.wall, { wear }));
  out.push(windows(b, 'left', floors, 6, light !== 'journee', PAL.glass, 2));
  out.push(windows(b, 'right', floors, 4, light !== 'journee', PAL.glass, 3));
  // Bandeau aux couleurs du club et auvent d'entrée.
  out.push(poly([iso(b.x, b.y + b.d, b.h - 3), iso(b.x + b.w, b.y + b.d, b.h - 3), iso(b.x + b.w, b.y + b.d, b.h), iso(b.x, b.y + b.d, b.h)], weather(colors[0], wear)));
  out.push(box({ x: L.x + L.w * 0.38, y: L.y + L.d, w: 12, d: 6, z: 9, h: 1.6 }, colors[0], { wear }));
  out.push(grime(b, a.state));
  out.push(flag(L.x + L.w + 3, L.y + L.d + 3, 0, colors));
  if (a.works) out.push(scaffold(b, a.works.progress));
  return out.join('');
}

function drawAcademie(a: BuildingArt, colors: [string, string], light: DayLight): string {
  const L = LOTS.academie, wear = (100 - a.state) / 220, out: string[] = [];
  out.push(pitch(L.x + 26, L.y + 2, L.w - 28, L.d - 6, wear));
  const b: Box = { x: L.x, y: L.y, w: 24, d: L.d - 4, h: 10 + a.level * 4 };
  out.push(box(b, PAL.brick, { top: PAL.roof, wear }));
  out.push(windows(b, 'right', Math.max(1, Math.round(b.h / 11)), 5, light !== 'journee', PAL.glass, 4));
  out.push(windows(b, 'left', Math.max(1, Math.round(b.h / 11)), 2, light !== 'journee', PAL.glass, 5));
  out.push(poly([iso(b.x + b.w, b.y + 4, b.h - 4), iso(b.x + b.w, b.y + 16, b.h - 4), iso(b.x + b.w, b.y + 16, b.h - 1), iso(b.x + b.w, b.y + 4, b.h - 1)], weather(colors[0], wear)));
  out.push(grime(b, a.state));
  if (a.works) out.push(scaffold(b, a.works.progress));
  return out.join('');
}

function drawPetit(id: 'medical' | 'boutique', a: BuildingArt, colors: [string, string], light: DayLight): string {
  const L = LOTS[id], wear = (100 - a.state) / 220, out: string[] = [];
  const b: Box = { x: L.x, y: L.y, w: L.w, d: L.d, h: id === 'medical' ? 10 + a.level * 2.5 : 8 + a.level * 1.6 };
  out.push(box(b, id === 'medical' ? '#f1f3f4' : PAL.wall, { top: id === 'medical' ? PAL.roof : weather(colors[0], wear), wear }));
  out.push(windows(b, 'left', 1, id === 'medical' ? 4 : 2, light !== 'journee', PAL.glass, 6));
  if (id === 'medical') {
    const [cx, cy] = iso(b.x + b.w + 0.1, b.y + b.d / 2, b.h * 0.6);
    out.push(`<path d="M${cx - 1.2},${cy - 4} h2.4 v2.8 h2.8 v2.4 h-2.8 v2.8 h-2.4 v-2.8 h-2.8 v-2.4 h2.8z" fill="#d64545"/>`);
  } else {
    // Vitrine éclairée et maillots exposés.
    out.push(poly([iso(b.x + b.w, b.y + 3, 1.5), iso(b.x + b.w, b.y + b.d - 3, 1.5), iso(b.x + b.w, b.y + b.d - 3, b.h - 3), iso(b.x + b.w, b.y + 3, b.h - 3)], light === 'journee' ? PAL.glassDark : PAL.lit));
    const [cx, cy] = iso(b.x + b.w + 0.2, b.y + b.d / 2, b.h * 0.45);
    out.push(`<path d="M${cx - 3},${cy - 3} l2,-1.5 h2 l2,1.5 l-1,1.5 h-0.8 v4 h-2.4 v-4 h-0.8z" fill="${colors[0]}" stroke="${colors[1]}" stroke-width="0.4"/>`);
  }
  out.push(grime(b, a.state));
  if (a.works) out.push(scaffold(b, a.works.progress));
  return out.join('');
}

export function buildingSvg(a: BuildingArt, colors: [string, string], light: DayLight): string {
  switch (a.id) {
    case 'stade': return drawStade(a, colors, light);
    case 'entrainement': return drawEntrainement(a, light);
    case 'bureaux': return drawBureaux(a, colors, light);
    case 'academie': return drawAcademie(a, colors, light);
    case 'medical': case 'boutique': return drawPetit(a.id, a, colors, light);
  }
}

/** Fond du campus : ciel, pelouses, allées, arbres. */
export function campusGround(light: DayLight): string {
  const out: string[] = [];
  out.push(ground(-20, -24, 280, 210, shade(PAL.grass, -0.08)));
  // Allées.
  out.push(ground(-20, 96, 280, 8, PAL.path, ` stroke="${PAL.pathEdge}" stroke-width="0.6"`));
  out.push(ground(128, -24, 8, 210, PAL.path, ` stroke="${PAL.pathEdge}" stroke-width="0.6"`));
  out.push(ground(162, 90, 6, 96, PAL.path));
  // Parking.
  out.push(ground(-20, 168, 80, 18, PAL.asphalt));
  for (let i = 0; i < 9; i++) out.push(line(iso(-16 + i * 9, 170), iso(-16 + i * 9, 184), '#c8ccd1', 0.6));
  for (const [x, y, s] of [[-14, 120, 1], [-12, 142, 0.9], [76, 176, 1], [214, 100, 1.1], [222, 170, 0.9], [248, 20, 1], [250, 60, 0.9], [118, 176, 0.8]] as [number, number, number][]) out.push(tree(x, y, s));
  if (light === 'soir') out.push(ground(-20, -24, 280, 210, '#1c2440', ' opacity="0.28"'));
  return out.join('');
}

/** Cadre du campus à l'écran (unités du viewBox). */
export const CAMPUS_VIEWBOX = { x: -215, y: -62, w: 490, h: 300 };

/* ------------------------------------------------------------------ */
/* Personnages en pied                                                 */
/* ------------------------------------------------------------------ */

export type Mood = 'content' | 'neutre' | 'inquiet' | 'contrarie';
export const moodOf = (m: number): Mood => (m >= 68 ? 'content' : m >= 45 ? 'neutre' : m >= 30 ? 'inquiet' : 'contrarie');

/** Personnage debout, vue de trois quarts (viewBox 0 0 32 72, pieds en 16,69). */
export function figureSvg(seed: string, age: number, role: StaffRole | 'player' | 'supporter', mood: Mood, colors: [string, string]): string {
  const p = portraitOf(seed, { age, kind: role === 'player' ? 'player' : role === 'supporter' ? 'supporter' : 'staff' });
  const [a, b] = colors;
  const out: string[] = [`<ellipse cx="16" cy="69" rx="9" ry="2.6" fill="${PAL.shadow}"/>`];
  const suit = role === 'DG' ? '#1f2733' : role === 'DAF' ? '#4a5160' : role === 'DS' ? '#26364f' : role === 'COM' ? '#3d4a5c' : role === 'SCOUT' ? '#55604a' : '#2c3440';
  const sport = role === 'COACH' || role === 'player';
  const legs = sport ? (role === 'player' ? '#f2f2f2' : shade(a, -0.35)) : role === 'supporter' ? '#3a4a66' : shade(suit, -0.1);
  // Jambes et chaussures.
  out.push(`<path d="M11.6 46h4v21h-4z" fill="${legs}"/><path d="M16.4 46h4v21h-4z" fill="${shade(legs, -0.12)}"/>`);
  if (role === 'player') out.push(`<path d="M11.6 58h4v9h-4zM16.4 58h4v9h-4z" fill="${a}"/>`);
  out.push(`<path d="M10.6 66.5h5.4v2.4h-6.2q0-1.6.8-2.4zM16.2 66.5h5.4q.8.8.8 2.4h-6.2z" fill="${sport ? '#f5f5f5' : '#1c1a18'}"/>`);
  // Buste.
  const top = sport ? a : role === 'supporter' ? '#2c3440' : suit;
  out.push(`<path d="M9 26q7-3.5 14 0l1.6 21H7.4z" fill="${top}"/>`);
  out.push(`<path d="M7.6 27.5q-2.6 8-1.8 17.5h3.2l1-15zM24.4 27.5q2.6 8 1.8 17.5h-3.2l-1-15z" fill="${shade(top, -0.12)}"/>`);
  out.push(`<circle cx="7.4" cy="45.6" r="1.6" fill="${p.skin}"/><circle cx="24.6" cy="45.6" r="1.6" fill="${p.skin}"/>`);
  if (sport) {
    out.push(`<path d="M9.4 27l1.2 19M22.6 27l-1.2 19" stroke="${b}" stroke-width="1.1"/>`);
    if (role === 'COACH') out.push(`<path d="M16 26.5l-2 6" stroke="#cfd6dc" stroke-width="0.5"/><circle cx="14" cy="33" r="0.9" fill="#cfd6dc"/>`);
  } else if (role === 'supporter') {
    out.push(`<path d="M10.6 25.6q5.4 3 10.8 0l.9 2.4q-6.3 3.4-12.6 0z" fill="${a}"/><path d="M18.6 27.6h2.6l.8 10h-2.6z" fill="${a}"/><path d="M18.9 30.5h2.6M19.1 33.4h2.6" stroke="${b}" stroke-width="0.8"/>`);
  } else {
    out.push(`<path d="M13.4 25.8L16 31l2.6-5.2z" fill="#eef1f4"/>`);
    out.push(`<path d="M15.2 27.6h1.6l.7 7-1.5 1.6-1.5-1.6z" fill="${role === 'DG' ? a : shade(a, -0.1)}"/>`);
    if (role === 'DAF') out.push(`<rect x="22.6" y="36" width="6.4" height="8.4" rx="0.6" fill="#c9a86a"/><path d="M23.6 38h4.4M23.6 40h4.4" stroke="#8e6f3b" stroke-width="0.5"/>`);
    if (role === 'DS') out.push(`<rect x="2.6" y="35.5" width="6" height="8" rx="0.8" fill="#1d2228"/><rect x="3.2" y="36.2" width="4.8" height="6.4" fill="#5fa3d0"/>`);
  }
  // Tête.
  out.push(`<rect x="14.2" y="21.6" width="3.6" height="4.6" fill="${p.shade}"/>`);
  out.push(`<ellipse cx="16" cy="15.6" rx="6" ry="6.6" fill="${p.skin}"/>`);
  const hc = p.hairColor;
  switch (p.hair) {
    case 'rase': out.push(`<path d="M10.2 14.2q.4-6.2 5.8-6.4 5.4.2 5.8 6.4-2.6-2-5.8-2t-5.8 2z" fill="${hc}" opacity="0.6"/>`); break;
    case 'court': case 'plat': out.push(`<path d="M9.8 14.8q-.2-7.4 6.2-7.6 6.4.2 6.2 7.6-1.4-3-6.2-3.2-4.8.2-6.2 3.2z" fill="${hc}"/>`); break;
    case 'boucle': out.push(`<g fill="${hc}"><circle cx="11.4" cy="11" r="2.6"/><circle cx="14" cy="9" r="2.7"/><circle cx="17" cy="8.6" r="2.8"/><circle cx="19.8" cy="9.8" r="2.6"/><circle cx="21.4" cy="12.4" r="2.1"/><circle cx="10.4" cy="13.6" r="1.8"/></g>`); break;
    case 'long': out.push(`<path d="M9.6 22q-1.6-14 6.4-14.4 8 .4 6.4 14.4l-1.6-.4q.4-6-1.8-8.4-1.6 1.2-3 1.2t-3-1.2q-2.2 2.4-1.8 8.4z" fill="${hc}"/>`); break;
    case 'chignon': out.push(`<circle cx="16" cy="7" r="2.3" fill="${hc}"/><path d="M9.8 14.8q-.2-7.4 6.2-7.6 6.4.2 6.2 7.6-1.4-3-6.2-3.2-4.8.2-6.2 3.2z" fill="${hc}"/>`); break;
    case 'degarni': out.push(`<path d="M10 16.6q-.4-2.6 1-4l.9 3zM22 16.6q.4-2.6-1-4l-.9 3z" fill="${hc}"/>`); break;
  }
  if (p.beard === 'pleine' || p.beard === 'courte') out.push(`<path d="M10.6 17q.8 4.6 5.4 5 4.6-.4 5.4-5-1.6 1.8-3 1.9-1.2-.8-2.4-.8t-2.4.8q-1.4-.1-3-1.9z" fill="${hc}" opacity="${p.beard === 'pleine' ? 0.9 : 0.35}"/>`);
  // Expression : sourcils et bouche selon l'humeur.
  const brows = mood === 'contrarie' ? 'M12.6 13.2l2.4.9M19.4 13.2l-2.4.9' : mood === 'inquiet' ? 'M12.6 13.8l2.4-.8M19.4 13.8l-2.4-.8' : 'M12.6 13.4q1.2-.6 2.4 0M17 13.4q1.2-.6 2.4 0';
  out.push(`<path d="${brows}" stroke="${hc === '#d3d7dc' ? '#8d939b' : hc}" stroke-width="0.7" fill="none" stroke-linecap="round"/>`);
  out.push(`<circle cx="13.8" cy="15.4" r="0.75" fill="#231f1d"/><circle cx="18.2" cy="15.4" r="0.75" fill="#231f1d"/>`);
  const mouth = mood === 'content' ? 'M14.2 18.6q1.8 1.4 3.6 0' : mood === 'neutre' ? 'M14.6 18.9h2.8' : mood === 'inquiet' ? 'M14.6 19.1q1.4-.5 2.8 0' : 'M14.2 19.5q1.8-1.3 3.6 0';
  out.push(`<path d="${mouth}" stroke="#7a3f33" stroke-width="0.7" fill="none" stroke-linecap="round"/>`);
  if (p.glasses) out.push(`<g stroke="#2a2a2a" stroke-width="0.45" fill="none"><rect x="12.2" y="14" width="3.3" height="2.6" rx="0.9"/><rect x="16.5" y="14" width="3.3" height="2.6" rx="0.9"/><path d="M15.5 15.2h1"/></g>`);
  if (role === 'COACH') out.push(`<path d="M9.8 11.6q6.2-5 12.4 0l.2 1.4H9.6z" fill="${a}"/><path d="M21 12.4l4 1" stroke="${a}" stroke-width="1.4" stroke-linecap="round"/>`);
  return out.join('');
}

/** Document SVG complet (pour une image, une texture ou une planche). */
export const svgDoc = (body: string, vb: { x: number; y: number; w: number; h: number }, w?: number, h?: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}"${w ? ` width="${w}"` : ''}${h ? ` height="${h}"` : ''}>${body}</svg>`;

export const skyOf = (light: DayLight) => (light === 'soir' ? PAL.skyEvening : light === 'matin' ? PAL.skyMorning : PAL.skyDay);

/** Cadre (unités du viewBox) qui contient le dessin d'un bâtiment, toits et projecteurs compris. */
export function buildingFrame(id: BuildingId): { x: number; y: number; w: number; h: number } {
  const L = LOTS[id];
  const c = [iso(L.x - 8, L.y - 8), iso(L.x + L.w + 8, L.y - 8), iso(L.x - 8, L.y + L.d + 8), iso(L.x + L.w + 8, L.y + L.d + 8)];
  const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
  return { x: Math.min(...xs) - 6, y: Math.min(...ys) - 72, w: Math.max(...xs) - Math.min(...xs) + 12, h: Math.max(...ys) - Math.min(...ys) + 80 };
}

/** Point du toit où se pose une alerte, et pied de façade où attendent les personnes. */
export function buildingAnchor(id: BuildingId): { top: Pt; door: Pt } {
  const L = LOTS[id];
  const h = id === 'stade' ? 44 : id === 'entrainement' ? 26 : id === 'bureaux' ? 40 : id === 'academie' ? 30 : 20;
  return { top: iso(L.x + L.w / 2, L.y + L.d / 2, h), door: iso(L.x + L.w * 0.5, L.y + L.d + 7) };
}

/** Ordre de dessin : du fond vers l'avant. */
export const depthOf = (id: BuildingId) => LOTS[id].x + LOTS[id].y + LOTS[id].w / 2 + LOTS[id].d / 2;

/** Voile du soir posé sur tout le campus (les fenêtres éclairées restent lisibles). */
export const duskVeil = (light: DayLight) =>
  light === 'soir' ? `<rect x="${CAMPUS_VIEWBOX.x}" y="${CAMPUS_VIEWBOX.y}" width="${CAMPUS_VIEWBOX.w}" height="${CAMPUS_VIEWBOX.h}" fill="#1a2240" opacity="0.16" pointer-events="none"/>` : '';
