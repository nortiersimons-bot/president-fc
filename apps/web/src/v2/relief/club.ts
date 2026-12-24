/** Le club en relief : terrain, tribunes, bâtiments, chantiers et gens qui vivent, selon l'état réel de la partie. */
import { dessinerChien } from './chien.ts';
import { Builder, C, choix, clair, clamp, crowd, crowdU, glow, goTo, hasard, lamp, lerp, liberer, melange, People, smooth, T, textPlane, type Foule, type Perso, type V3, type Vue } from './kit.ts';
import { creerBalade, type Balade, type Obstacle } from './balade.ts';
import { fete as feteVillage, fresque, plaineDeJeux, sieges, terrasse } from './decor.ts';
import type { PlaceMatch } from '@president-fc/engine';
import type { EtatClub } from './etat.ts';
import { creerSeance, type SeanceRelief } from './seance.ts';
import { creerMatch, type MatchRelief } from './match.ts';

export const L = 50, Wd = 32; // demi-longueur et demi-largeur du terrain
type Hasard = () => number;

/* ---------- Pelouse ---------- */
interface Pelouse { mesh: T.Mesh; peindre: (o: { niveau: number; etat: number; neige: boolean; tonte: number; lignes?: number[] | null; mains?: HTMLCanvasElement | null }) => void }
function pelouse(r: Hasard): Pelouse {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 720;
  const x = c.getContext('2d')!, k = 10;
  const bruit = Array.from({ length: 4200 }, () => [r() * 1080, r() * 720, 1 + r() * 3, r()] as const);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new T.Mesh(new T.PlaneGeometry(108, 72).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: tex, roughness: .95 }));
  mesh.position.y = .2; mesh.receiveShadow = true;
  const peindre: Pelouse['peindre'] = ({ niveau, etat, neige, tonte, lignes, mains }) => {
    const synthe = niveau === 2, u = synthe ? 0 : 1 - etat / 100;
    const fond = synthe ? '#3f9a55' : melange(niveau ? '#5c9b43' : '#6f9a48', '#93925a', u * .8);
    const [b1, b2] = synthe ? ['#46a55d', '#3a9050'] : [melange('#5c9b43', '#8a9550', u), melange('#4a8638', '#7a8a44', u)];
    x.fillStyle = fond; x.fillRect(0, 0, 1080, 720);
    if (!synthe) for (const [a, b, q, d] of bruit) { if (d > u * 1.3 + .12) continue; x.fillStyle = d < .3 ? '#6c8a3c' : d < .6 ? '#8a9c50' : '#93925a'; x.fillRect(a, b, q * 2.2, q); }
    const n = 18, fait = tonte * n;
    x.globalAlpha = synthe ? 1 : 1 - u * .75;
    for (let i = 0; i < n; i++) { const p = clamp(fait - i); if (p <= 0) break; x.fillStyle = i % 2 ? b1 : b2; const h = 720 * p; x.fillRect(i * 60, i % 2 ? 720 - h : 0, 60.5, h); }
    if (mains) x.drawImage(mains, 0, 0, 1080, 720);
    if (!synthe && u > .22) { // devant les buts et au milieu, la terre
      x.globalAlpha = Math.min(.85, u * 1.1);
      for (const [a, b, q, s] of [[95, 360, 46, 1.2], [985, 360, 46, 1.2], [540, 360, 60, .7], [300, 520, 26, .8], [760, 210, 24, .8]] as const)
        for (let i = 0; i < 60 * u; i++) { const an = i * 2.4, d = q * Math.sqrt(i / 60); x.fillStyle = i % 3 ? '#8f7747' : '#7d673c'; x.beginPath(); x.ellipse(a + Math.cos(an) * d, b + Math.sin(an) * d * s, 7, 4, an, 0, 7); x.fill(); }
    }
    if (neige) { x.globalAlpha = .72; x.fillStyle = '#eef3f6'; x.fillRect(0, 0, 1080, 720); }
    x.globalAlpha = 1;
    x.strokeStyle = neige ? '#c2453b' : '#f6f3e6'; x.lineWidth = 3.4;
    const R = (a: number, b: number, w: number, h: number) => x.strokeRect(540 + a * k, 360 + b * k, w * k, h * k);
    const A = (a: number, b: number, q: number, s = 0, e = 7) => { x.beginPath(); x.arc(540 + a * k, 360 + b * k, q * k, s, e); x.stroke(); };
    if (lignes) { // tracées à la main par le président : les deux touches et la médiane
      const n = lignes.length / 3, trait = (i: number) => { x.beginPath(); for (let j = 0; j < n; j++) { const d = lignes[i * n + j]!, u = j / (n - 1), a = i === 1 ? d : -L + u * 2 * L, b = i === 1 ? -Wd + u * 2 * Wd : (i ? Wd : -Wd) + d; if (j) x.lineTo(540 + a * k, 360 + b * k); else x.moveTo(540 + a * k, 360 + b * k); } x.stroke(); };
      for (let i = 0; i < 3; i++) trait(i); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(540 + s * L * k, 360 - Wd * k); x.lineTo(540 + s * L * k, 360 + Wd * k); x.stroke(); }
    } else { R(-L, -Wd, 2 * L, 2 * Wd); x.beginPath(); x.moveTo(540, 360 - Wd * k); x.lineTo(540, 360 + Wd * k); x.stroke(); } A(0, 0, 9.15);
    for (const s of [-1, 1]) {
      R(s < 0 ? -L : L - 16.5, -20, 16.5, 40); R(s < 0 ? -L : L - 5.5, -9, 5.5, 18); A(s * (L - 11), 0, .3);
      if (s < 0) A(-L + 11, 0, 9.15, -.93, .93); else A(L - 11, 0, 9.15, Math.PI - .93, Math.PI + .93);
    }
    tex.needsUpdate = true;
  };
  return { mesh, peindre };
}
function buts(): T.Group {
  const b = new Builder(), g = new T.Group();
  const net = new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .28, side: T.DoubleSide, wireframe: true });
  for (const s of [-1, 1]) {
    const X = s * L;
    b.block('#fff', X, 0, -4.6, .28, 3.4, .28).block('#fff', X, 0, 4.6, .28, 3.4, .28).add('box', '#fff', X, 3.4, 0, .28, .28, 9.5);
    const back = new T.Mesh(new T.PlaneGeometry(9.2, 3.4, 18, 7), net);
    back.position.set(X + s * 2.6, 1.7, 0); back.rotation.y = Math.PI / 2;
    const top = new T.Mesh(new T.PlaneGeometry(2.6, 9.2, 5, 18).rotateX(-Math.PI / 2), net);
    top.position.set(X + s * 1.3, 3.4, 0);
    g.add(back, top);
  }
  g.add(b.mesh());
  return g;
}

/* ---------- Tribunes ---------- */
type Cote = 'N' | 'O' | 'E' | 'S';
const COTES: Record<Cote, { x: number; z: number; ry: number; long: number; rangs: number }> = {
  N: { x: 0, z: -41, ry: 0, long: 112, rangs: 24 }, O: { x: -61, z: 0, ry: Math.PI / 2, long: 74, rangs: 22 },
  E: { x: 61, z: 0, ry: -Math.PI / 2, long: 74, rangs: 22 }, S: { x: 0, z: 41, ry: Math.PI, long: 112, rangs: 15 },
};
interface Bloc { cote: Cote; long: number; rangs: number; toit: boolean; assis: boolean }
function dimension(cote: Cote, places: number, toit: boolean, assis: boolean): Bloc {
  const { long: lm, rangs: rm } = COTES[cote];
  let long = clamp(Math.sqrt(places / .83) * 2.6, 22, lm);
  let rangs = Math.ceil(places / (.83 * (long - 2)));
  if (rangs > rm) { rangs = rm; long = Math.min(lm, places / (.83 * rm) + 2); }
  return { cote, long: Math.round(long), rangs: Math.max(3, rangs), toit, assis };
}
/** Répartit les places autour du terrain : d'abord la tribune principale, puis les autres côtés. */
export function planTribunes(assises: number, debout: number): { blocs: Bloc[]; rail: number } {
  const blocs: Bloc[] = [];
  if (assises > 2200) {
    const t = assises + debout;
    blocs.push(dimension('N', t * .34, true, true), dimension('O', t * .22, true, true), dimension('E', t * .22, true, true), dimension('S', t * .22, true, true));
    return { blocs, rail: 0 };
  }
  if (assises > 900) blocs.push(dimension('N', assises * .72, true, true), dimension('O', assises * .28, true, true));
  else if (assises > 0) blocs.push(dimension('N', assises, true, true));
  if (debout > 350) blocs.push(dimension(assises > 900 ? 'S' : 'O', Math.min(800, debout * .6), false, false));
  return { blocs, rail: Math.min(150, debout) };
}
function tribune(b: Bloc, club: [string, string], r: Hasard, usure = 0, t: EtatClub['decor']['tribunes'] | null = null, nom: string | null = null): { g: T.Group; foule: Foule; haut: number; fond: number } {
  const { x: cx, z: cz, ry } = COTES[b.cote], len = b.long, rows = b.rangs;
  const B = new Builder().at(cx, 0, cz, ry), spots: T.Vector3[] = [], M = B.m.clone(), rise = b.assis ? .62 : .42, run = 1.15, first = b.assis ? 1 : .5;
  const beton = melange(C.concrete, '#7d7768', usure), pas = 1.05, ns = Math.floor((len - 1.2) / pas);
  const plan = b.assis && t && (t.sieges !== 'rangs' || t.nom) ? sieges(t.sieges, t.nom ? nom : null, rows, ns) : null;
  for (let i = 0; i < rows; i++) {
    const h = first + i * rise;
    B.block(i % 2 ? beton : melange(beton, '#8b8678', .4), 0, 0, -(i * run), len, h, run);
    if (plan) { const l = plan[i]!; for (let k = 0; k < ns;) { let f = k; while (f < ns && l[f] === l[k]) f++; B.block(melange(club[l[k]!]!, '#8b8678', usure * .5), (-ns / 2 + (k + f) / 2) * pas, h, -(i * run) - .2, (f - k) * pas, .28, .5); k = f; } }
    else if (b.assis) B.block(melange(i % 5 === 4 ? club[1] : club[0], '#8b8678', usure * .5), 0, h, -(i * run) - .2, len - 1.2, .28, .5);
    else if (i % 4 === 3) B.add('box', '#d9d4c4', 0, h + 1, -(i * run) + .4, len - 1, .1, .1);
    for (let x = -len / 2 + 1.2; x < len / 2 - .8; x += 1.05) if (Math.abs(((x + 240) % 12) - 6) > .8) spots.push(new T.Vector3(x, h + .15, -i * run - .1).applyMatrix4(M));
  }
  const H = first + rows * rise, D = rows * run;
  B.block(C.concrete2, 0, 0, -D - .1, len, H + 1.4, .6);
  for (const s of [-1, 1]) B.block(t?.murs ? club[0] : C.brick, s * (len / 2 + .2), 0, -D / 2, .5, H * .75, D);
  let haut = H + 2;
  if (b.toit) {
    const rh = H + 5.2;
    for (let x = -len / 2 + 1; x <= len / 2; x += Math.max(6, len / 6)) B.block(C.steel, x, 0, -D + .3, .4, rh, .4);
    B.add('box', t?.toit === 'club' ? club[0] : t?.toit === 'second' ? club[1] : C.roof, 0, rh + .5, -D / 2 + 1.2, len + 2, .5, D + 3.5, 0, -.1);
    B.add('box', club[0], 0, rh + .7, 3.1, len + 2, 1.5, .3).block('#8d959b', 0, H, -D - .15, len, rh - H, .25);
    haut = rh + 2;
  }
  const g = new T.Group(), foule = crowd(spots, club, r);
  g.add(B.mesh(), foule.g);
  return { g, foule, haut, fond: D };
}

/* ---------- Bâtiments ---------- */
const MURS = [C.brick, C.brick2, '#c9b79a', '#d8d2c2', '#9d5b45'], TOITS = [C.roof2, C.roof, '#5b3a33', '#6b4a3a'];
function maison(b: Builder, w: Builder, r: Hasard, x: number, z: number, ry: number, s = 1) {
  const mur = choix(MURS, r), W = 9 * s, D = 8 * s, H = 5.4 * s;
  b.at(x, 0, z, ry); w.at(x, 0, z, ry);
  b.block(mur, 0, 0, 0, W, H, D).add('prism', choix(TOITS, r), 0, H, 0, W + .8, 3.6 * s, D + 1.2).block(mur, W * .28, H, 0, 1, 4.4 * s, 1).block('#4a3528', -W * .1, 0, D / 2 + .05, 1.3, 2.5, .15);
  for (const [px, py] of [[-.32, 1.3], [.2, 1.3], [-.32, 3.6], [.02, 3.6], [.34, 3.6]] as const) w.block('#fff', px * W, py * s, D / 2 + .06, 1.2 * s, 1.3 * s, .14);
  for (const pz of [-.2, .22]) w.block('#fff', W / 2 + .06, 2.6 * s, pz * D, .14, 1.4 * s, 1.2 * s);
  b.at(); w.at();
}
/** La maison du président : on la reconnaît à sa porte aux couleurs du club et à ses fenêtres allumées. */
function maisonPresident(b: Builder, w: Builder, rang: number, x: number, z: number, [c1, c2]: [string, string]) {
  b.at(x, 0, z); w.at(x, 0, z);
  const fen = (px: number, py: number, pz: number, l: number, h: number) => { b.block('#f6f2e8', px, py - .15, pz, l + .35, h + .3, .16); w.block('#fff', px, py, pz + .08, l, h, .12); }, porte = (px: number, pz: number, k = 1) => b.block('#f6f2e8', px, 0, pz, 1.9 * k, 3.1 * k, .16).block(c1, px, 0, pz + .1, 1.45 * k, 2.8 * k, .14).add('ball', '#e6c25a', px + .5 * k, 1.35 * k, pz + .22, .18, .18, .18);
  const buis = (px: number, pz: number, k = 1) => b.add('ball', '#4f7a3a', px, .9 * k, pz, 1.9 * k, 1.9 * k, 1.9 * k);
  if (rang === 0) {
    b.block('#a9523c', 0, 0, 0, 6.6, 9.6, 8).add('prism', '#4a4f57', 0, 9.6, 0, 7, 3.4, 8.8).block('#a9523c', 2, 10.4, -1, 1, 3.4, 1); for (const s of [-1, 1]) b.block(s < 0 ? '#c9b79a' : '#d8d2c2', s * 6.5, 0, -.3, 6.2, 8.2, 7.4).add('prism', '#6b4a3a', s * 6.5, 8.2, -.3, 6.4, 3, 8);
    porte(-1.8, 4.05); fen(1.3, 1.2, 4.05, 2.2, 1.9); fen(-1.6, 5, 4.05, 1.5, 2); fen(1.5, 5, 4.05, 1.5, 2); for (const s of [-1, 1]) fen(s * 6.5, 1.2, 3.45, 2, 1.8);
  } else if (rang === 1) {
    b.block('#e6dcc6', 0, 0, 0, 12, 6.4, 9).add('prism', '#8a4a38', 0, 6.4, 0, 13, 4.6, 10.2).block('#a9523c', 3.6, 8, -1, 1.2, 4.4, 1.2).block('#e6dcc6', 9, 0, .6, 6, 3.6, 7.4).block('#5b5f63', 9, 3.6, .6, 6.5, .4, 7.9).block('#c9ced2', 9, .1, 4.35, 4.2, 2.9, .14);
    porte(0, 4.55); fen(-3.8, 1.3, 4.55, 2.6, 2); fen(3.6, 1.3, 4.55, 2.4, 2); fen(-3.8, 4.4, 4.55, 1.6, 1.5); fen(3.8, 4.4, 4.55, 1.6, 1.5); buis(-6.6, 5.2); buis(-2, 5.4, .7); buis(2, 5.4, .7);
  } else if (rang === 2) {
    b.block('#f1ede3', -2, 0, 0, 15, 4.6, 10).block('#3f4447', -2, 4.6, 0, 16.4, .6, 11.4).block('#f1ede3', 1.6, 5.2, -.8, 9, 4, 8).block('#3f4447', 1.6, 9.2, -.8, 10.4, .6, 9.4).block('#8a5f3a', 7.6, 0, 1, 5, 3.8, 8).block('#3f4447', 7.6, 3.8, 1, 5.8, .5, 9).block('#c9ced2', 7.8, .1, 5.05, 3.8, 3, .14);
    porte(3.6, 5.05, 1.1); fen(-5, .4, 5.05, 7, 3.3); fen(1.6, 6, 3.25, 6, 2.3); b.block('#5fb4cf', -11.5, .05, 2, 5, .2, 8).block('#f1ede3', -11.5, .02, 2, 6, .12, 9); buis(-9, 6.8); buis(1.6, 6.4, .8);
  } else {
    b.block('#e9dfc8', 0, 0, 0, 19, 8.6, 10).add('prism', '#3f4653', 0, 8.6, 0, 20.4, 5.2, 11.4); for (const s of [-1, 1]) b.block('#e9dfc8', s * 11.5, 0, .8, 6.4, 6.4, 10.6).add('prism', '#3f4653', s * 11.5, 6.4, .8, 7.4, 3.8, 11.8).block('#a9523c', s * 6, 11, -1, 1.2, 4.6, 1.2);
    for (let i = 0; i < 4; i++) b.add('cyl', '#fbf8ef', -3 + i * 2, 2.7, 6.6, .55, 5.4, .55); b.block('#fbf8ef', 0, 5.4, 5.9, 8, .5, 2.4).add('prism', '#fbf8ef', 0, 5.9, 5.9, 8.4, 1.7, 2.6); porte(0, 5.05, 1.25);
    for (const x of [-7.2, -4.6, 4.6, 7.2]) { fen(x, 1.3, 5.05, 1.5, 2.3); fen(x, 5.4, 5.05, 1.5, 2); } for (const s of [-1, 1]) fen(s * 11.5, 1.4, 6.15, 3, 2.4); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) buis(s * (4 + i * 3.4), 9.6, .9);
  }
  b.block('#9aa0a2', rang === 0 ? -1.8 : rang === 2 ? 3.6 : 0, .02, 7.4, 2, .1, 6.4).block('#3b3f42', 2.6, 0, 9.4, .14, 1.2, .14).block(c1, 2.6, 1.2, 9.4, .8, .5, .4).block(c2, 2.6, 1.7, 9.4, .8, .1, .4); b.at(); w.at();
}
function immeuble(b: Builder, w: Builder, r: Hasard, x: number, z: number, s = 1) {
  const W = 13 * s, D = 11 * s, n = 4 + Math.floor(r() * 5), H = n * 3.1;
  b.block(choix(['#c9c4b8', '#b9a48f', '#a7adb0', '#d8d2c2', C.brick], r), x, 0, z, W, H, D).block(C.roof, x, H, z, W + .6, .6, D + .6);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (r() < .85) w.block('#fff', x - W / 2 + (k + .5) * (W / 4), 1.1 + i * 3.1, z + D / 2 + .06, 1.7 * s, 1.5, .14);
}
function batiment(b: Builder, w: Builder, x: number, z: number, W: number, D: number, H: number, mur: string) {
  b.at(x, 0, z); w.at(x, 0, z);
  b.block(mur, 0, 0, 0, W, H, D).block(C.roof, 0, H, 0, W + 1.4, .7, D + 1.4).block('#e7e0cf', 0, 0, 0, W + .1, .9, D + .1);
  const n = Math.round(W / 3.4);
  for (let y = 1.5; y < H - 1.6; y += 4) {
    for (let i = 0; i < n; i++) w.block('#fff', -W / 2 + ((i + .5) * W) / n, y, D / 2 + .06, (W / n) * .62, Math.min(2.4, H * .42), .16);
    for (let i = 0; i < 3; i++) w.block('#fff', -W / 2 - .06, y, -D / 2 + ((i + .5) * D) / 3, .16, Math.min(2.4, H * .42), (D / 3) * .6);
  }
  b.at(); w.at();
}
function projecteur(b: Builder, l: Builder, x: number, z: number, h: number, n: number) {
  b.block(C.steel, x, 0, z, n > 3 ? .9 : .5, h, n > 3 ? .9 : .5);
  const rangs = n > 3 ? [0, 1.4] : [0];
  for (const y of rangs) {
    b.block('#6d757c', x, h + y, z, n + .4, .4, .5);
    for (let i = 0; i < n; i++) l.add('box', '#fff', x + (i - (n - 1) / 2) * 1.05, h + .55 + y, z - Math.sign(z) * .4, .85, .8, .5);
  }
}

export type Endroit = 'pelouse' | 'buvette' | 'vestiaire' | 'bureau' | 'tribune' | 'eclairage' | 'jeunes' | 'parking' | 'panneaux' | 'village' | 'jeux' | 'terrasse' | 'fresque' | 'fete' | 'maison';
export interface ArriveeVue { voitures: number; venus: number; dedans: number; caisses: number; plein: number }
export interface MondeClub {
  scene: T.Scene;
  match: MatchRelief;
  /** Le président à pied dans son club. */
  balade: Balade;
  /** L'entraînement du soir, avec les vrais joueurs. */
  seance: SeanceRelief;
  /** Points des repères (m). */
  at: Record<Endroit, V3>;
  vues: Record<string, Vue>;
  regler: (e: EtatClub) => void;
  heure: number;
  /** Fait passer une journée en accéléré (retour à l'heure normale ensuite). */
  passerJour: () => void;
  remplir: (f: number) => void;
  jourDeMatch: (v: boolean) => void;
  /** Efface (ou remet) la tribune qui cacherait le terrain à la caméra du match. */
  ouvrir: (v: boolean) => void;
  /** D'où l'on peut regarder le match : l'œil du président. */
  places: Record<PlaceMatch, V3>;
  /** Ce qu'on a sous le nez à cette place (comptoir, rebord de la loge). */
  asseoir: (id: PlaceMatch | null) => void;
  tondre: () => void;
  /** Le président au travail sur sa pelouse : au volant de la tondeuse, puis derrière la traceuse. */
  jardin: { regler: (mode: 'tonte' | 'lignes' | null) => void; aller: (x: number, z: number, debut: boolean) => void; part: () => number; ligne: () => { i: number; part: number }; ecarts: () => number[]; repere: () => V3 | null; update: (dt: number) => void };
  /** La foule qui arrive avant un grand match (parts de 0 à 1) ; null pour revenir à la vie ordinaire. */
  arrivee: (x: ArriveeVue | null) => void;
  update: (dt: number, t: number) => void;
  liberer: () => void;
}

/** La tonte et les lignes au doigt : la machine suit, à son allure ; ce qui est fait reste fait. */
function creerJardin(scene: T.Scene, e: EtatClub, herbe: Pelouse) {
  const [c1] = e.couleurs, tond = new Builder(), craie = new Builder(), N = 24, NX = 20, NZ = 13, cases = new Uint8Array(NX * NZ);
  tond.block(c1, 0, .9, -.4, 4.4, 1.7, 5.4).block('#22282b', 0, .1, 2.6, 7.4, .9, 2).block('#22282b', 0, 0, -2.4, 4.8, 1.6, 1.8).block('#2a3138', 0, 2.6, -1.4, 2.4, .5, 2.2).block('#2b333d', 0, 3.1, -1.3, 1.9, 2.1, 1.3).add('ball', C.skin[1]!, 0, 5.9, -1.3, 1.5, 1.6, 1.5).add('ball', '#3a2b20', 0, 6.4, -1.4, 1.6, 1, 1.6).add('cyl', '#1c2024', 0, 3.6, .3, 1.5, .16, 1.5, 0, .7);
  craie.block('#e9e6dc', 0, .7, 0, 1.6, 1.4, 2.2).add('cyl', '#22282b', 0, .55, 1.2, 1.1, .5, 1.1, 0, 0, Math.PI / 2).block('#8d959b', 0, 1.9, -1.5, .2, .2, 2.4).block('#2b333d', 0, 0, -2.9, 1.5, 3.4, .9).add('ball', C.skin[1]!, 0, 4.2, -2.9, 1.3, 1.4, 1.3).add('ball', '#3a2b20', 0, 4.6, -3, 1.4, .9, 1.4);
  const engins = { tonte: tond.mesh(), lignes: craie.mesh() }; for (const m of Object.values(engins)) { m.visible = false; scene.add(m); }
  const corde = new T.Mesh(new T.BoxGeometry(1, .12, .22), new T.MeshBasicMaterial({ color: '#ffd23f' })); corde.visible = false; scene.add(corde);
  const cv = document.createElement('canvas'); cv.width = 540; cv.height = 360; const q = cv.getContext('2d')!;
  let mode: 'tonte' | 'lignes' | null = null, but: [number, number] | null = null, pos: [number, number] = [-46, -30], cap = 0, fait = 0, sale = false, ecoule = 0, ligne = 0, avance = 0, ecarts: number[] = [];
  /** De quoi part et vers où va chaque ligne : touche du haut, médiane, touche du bas. */
  const point = (i: number, u: number): [number, number] => (i === 1 ? [0, -Wd + u * 2 * Wd] : [-L + u * 2 * L, i ? Wd : -Wd]);
  const trace = () => { const l = [...ecarts]; while (l.length < N * 3) l.push(NaN); return l; };
  const peindre = () => herbe.peindre({ ...e.inst.terrain, neige: false, tonte: 0, lignes: mode === 'lignes' || ecarts.length ? trace().map((x) => (Number.isNaN(x) ? 0 : x)) : e.lignes, mains: cv });
  const cordeAu = () => { const v = ligne === 1; corde.visible = mode === 'lignes' && ligne < 3; corde.position.set(v ? 0 : 0, .3, v ? 0 : ligne ? Wd : -Wd); corde.scale.x = v ? 2 * Wd : 2 * L; corde.rotation.y = v ? Math.PI / 2 : 0; };
  return {
    regler(m: 'tonte' | 'lignes' | null) {
      if (m === mode) return; mode = m; engins.tonte.visible = m === 'tonte'; engins.lignes.visible = m === 'lignes'; but = null;
      if (m === 'tonte') { q.clearRect(0, 0, 540, 360); cases.fill(0); fait = 0; ecarts = []; pos = [-46, -30]; cap = 0; peindre(); }
      if (m === 'lignes') { ligne = 0; avance = 0; ecarts = []; pos = [-L, -Wd]; peindre(); }
      cordeAu(); if (!m) herbe.peindre({ ...e.inst.terrain, neige: e.meteo === 'neige', tonte: 1, lignes: e.lignes });
    },
    aller(x: number, z: number, _debut: boolean) { but = [clamp(x, -53, 53), clamp(z, -35, 35)]; },
    part: () => fait / (NX * NZ), ligne: () => ({ i: ligne, part: avance }), ecarts: () => ecarts.slice(0, N * 3),
    repere: (): V3 | null => (mode === 'lignes' && ligne < 3 ? [point(ligne, 1)[0], 1, point(ligne, 1)[1]] : null),
    update(dt: number) {
      if (!mode) return; ecoule += dt;
      if (mode === 'tonte' && but) {
        const dx = but[0] - pos[0], dz = but[1] - pos[1], d = Math.hypot(dx, dz);
        if (d > .8) {
          const v = Math.min(d, 78 * dt), a: [number, number] = [...pos]; pos = [pos[0] + (dx / d) * v, pos[1] + (dz / d) * v]; cap = Math.atan2(dx, dz);
          q.strokeStyle = Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? '#63a548' : '#437d33') : dx > 0 ? '#5b9b42' : '#4a8639'; q.lineWidth = 42; q.lineCap = 'round'; q.beginPath(); q.moveTo(270 + a[0] * 5, 180 + a[1] * 5); q.lineTo(270 + pos[0] * 5, 180 + pos[1] * 5); q.stroke(); sale = true;
          for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) if (!cases[i + j * NX]) { const x = -L + ((i + .5) * 2 * L) / NX, z = -Wd + ((j + .5) * 2 * Wd) / NZ; if (Math.hypot(x - pos[0], z - pos[1]) < 5.2) { cases[i + j * NX] = 1; fait++; } }
        }
      }
      if (mode === 'lignes' && but && ligne < 3) {
        const v = ligne === 1, long = v ? 2 * Wd : 2 * L, u = clamp((v ? but[1] + Wd : but[0] + L) / long), lat = clamp(v ? but[0] : but[1] - (ligne ? Wd : -Wd), -2.5, 2.5);
        if (u > avance && u - avance < .22) { // il faut accompagner la machine : elle ne finit pas la ligne toute seule
          avance = Math.min(u, avance + dt * .62); const n = Math.floor(avance * (N - 1) + 1e-6) + 1; while (ecarts.length < ligne * N + n) { ecarts.push(lat); sale = true; } }
        const p = point(ligne, avance); pos = v ? [p[0] + lat, p[1]] : [p[0], p[1] + lat]; cap = v ? 0 : Math.PI / 2;
        if (avance >= .955) { while (ecarts.length < (ligne + 1) * N) ecarts.push(lat); ligne++; avance = 0; but = null; sale = true; if (ligne < 3) pos = point(ligne, 0); cordeAu(); }
      }
      const m = engins[mode]; m.position.set(pos[0], Math.sin(ecoule * 30) * .04 + .2, pos[1]); m.rotation.y = cap;
      if (sale && ecoule > .07) { sale = false; ecoule = 0; peindre(); }
    },
  };
}

export function creerClub(e0: EtatClub): MondeClub {
  let e = e0;
  const r = hasard(e.graine), [c1, c2] = e.couleurs, scene = new T.Scene();
  const { blocs, rail } = planTribunes(e.assises, e.debout), grand = blocs.some((b) => b.cote === 'E'), BX = grand ? 124 : 79;
  const prendre = new Set(blocs.map((b) => b.cote));
  // Le plan choisi : décalage de la buvette (OB), des vestiaires (OV), du secrétariat (OS), du parking (PX) ; second terrain en (TX, TZ).
  const OB = ({ coin: 0, milieu: 27, entree: 44 } as const)[e.plan.buvette], OV = OB ? -36 : 0, OS = OB === 44 ? (grand ? -39 : -35) : 0, OF = OB === 27 ? OB - 7 : OB, PX = e.plan.parking === 'ecart' ? -44 : 0;

  /* Lumières */
  const hemi = new T.HemisphereLight('#dfeaf2', '#7a7a4e', 1.1), sun = new T.DirectionalLight('#fff1d6', 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 112, bottom: -112, near: 10, far: 420 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .25;
  const flood = new T.SpotLight('#f4f7ff', 0, 210, 1, .75, 0);
  flood.position.set(0, 105, 20);
  scene.add(hemi, sun, sun.target, flood, flood.target);
  const brume = scene.fog = new T.Fog('#cfdbe0', 250, 700);

  /* Paysage */
  const sol = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, emissive: '#dfe7ec', emissiveIntensity: 0 });
  const gnd = new Builder();
  gnd.add('box', e.village ? '#86a052' : '#8f9a72', 0, -.5, 0, 900, 1, 900);
  if (e.village) for (const [x, z, w, d, c] of [[-190, -190, 150, 120, '#c4ad5c'], [-20, -210, 170, 110, '#93a94f'], [180, -190, 170, 130, '#a08a52'], [-230, -20, 130, 160, '#a9b25a'], [240, 0, 150, 170, '#bfae62'], [-200, 170, 160, 140, '#7d984a'], [0, 190, 190, 120, '#b8a758'], [210, 190, 160, 150, '#8aa552']] as const) gnd.block(c, x, -.4, z, w, .45, d, .04);
  gnd.block(C.road, 0, 0, -72 - (grand ? 12 : 0), 900, .1, 9).block(C.road, grand ? 150 : 104, 0, 60, 8, .12, 264);
  for (let x = -440; x < 440; x += 12) gnd.block('#e8e2cd', x, .1, -72 - (grand ? 12 : 0), 4, .04, .35);
  const parc = e.equipements.includes('parking') ? '#74777a' : '#a08c66';
  gnd.block(C.path, BX - 1, 0, 0, 30, .09, 118).block(parc, 40 + PX, 0, prendre.has('S') ? 74 : 55, 116, .1, 26).block(C.path, 0, 0, -40, 130, .07, 8);
  const PZ = prendre.has('S') ? 74 : 55;
  if (parc === '#74777a') for (let x = -14; x < 96; x += 4.6) gnd.block('#e8e2cd', x + PX, .1, PZ + 5, .2, .03, 9).block('#e8e2cd', x + PX, .1, PZ - 7, .2, .03, 8);
  if (PX) gnd.block(C.path, 74, 0, PZ - 1, 60, .08, 8);
  gnd.block('#6f9a48', 0, 0, 0, 118, .05, 80);
  const loin = e.plan.annexe === 'parking', TX = loin ? 26 : grand ? -128 : -98, TZ = loin ? PZ + 58 : 4;
  if (e.crue) { gnd.block('#7f7a62', 0, .1, -101, 900, .55, 66).block('#8d8870', -60, .1, -101, 90, .6, 30).block('#8d8870', 70, .1, -112, 120, .6, 22); for (let i = 0; i < 14; i++) gnd.block('#a39e86', -150 + i * 23, .66, -76 - (i * 13) % 26, 9, .03, .5); }
  scene.add(gnd.mesh(sol, false));

  /* Main courante */
  const rl = new Builder();
  for (const s of [-1, 1]) {
    if (e.propre.includes('cloture')) for (let i = 0; i < 30; i++) rl.add('box', i % 2 ? c2 : c1, -55.1 + i * 3.8, 1.5, s * 37, 3.8, .34, .3); else rl.add('box', '#f1ede0', 0, 1.5, s * 37, 114, .18, .18);
    if (e.fanions) for (let i = 0; i < 38; i++) rl.add('cone', [c1, c2, '#f5b81f'][i % 3]!, -55.5 + i * 3, 5.2 - Math.sin(((i % 9.5) / 9.5) * Math.PI) * 1.1, s * 37.6, 2.3, 2.2, .1, 0, Math.PI);
    if (e.fanions) for (let x = -57; x <= 57; x += 28.5) rl.block(C.steel, x, 0, s * 37.6, .25, 5.6, .25);
    // Côté bâtiments, un passage vers la pelouse.
    if (s < 0) rl.add('box', '#f1ede0', -57, 1.5, 0, .18, .18, 74); else rl.add('box', '#f1ede0', 57, 1.5, -17.2, .18, .18, 39.6).add('box', '#f1ede0', 57, 1.5, 24.2, .18, .18, 25.6);
    for (let x = -57; x <= 57; x += 4.75) rl.block('#d9d4c4', x, 0, s * 37, .16, 1.5, .16);
    for (let z = -37; z <= 37; z += 4.6) if (s < 0 || z < 3 || z > 11) rl.block('#d9d4c4', s * 57, 0, z, .16, 1.5, .16);
  }
  if (e.equipements.includes('filets')) for (const s of [-1, 1]) { for (let z = -24; z <= 24; z += 8) rl.block(C.steel, s * 58.6, 0, z, .3, 9, .3); }
  if (e.equipements.includes('abris')) for (const s of [-1, 1]) rl.block('#7fa6b8', s * 13, 0, 35.2, 9, 2.4, .2).block('#5d7f93', s * 13, 2.4, 34.4, 9.4, .2, 2).block(c1, s * 13, .5, 34.6, 8.4, .4, .7);
  scene.add(rl.mesh());
  if (e.equipements.includes('filets')) {
    const net = new T.MeshBasicMaterial({ color: '#e8ecee', transparent: true, opacity: .22, wireframe: true, side: T.DoubleSide });
    for (const s of [-1, 1]) { const f = new T.Mesh(new T.PlaneGeometry(48, 8.6, 40, 8), net); f.position.set(s * 58.6, 4.6, 0); f.rotation.y = Math.PI / 2; scene.add(f); }
  }
  const herbe = pelouse(r);
  scene.add(herbe.mesh, buts());

  /* Panneaux des vrais partenaires, le long de la touche */
  e.panneaux.forEach((n, i) => {
    const l = 14, k = i % 7, p = textPlane(n.toUpperCase(), l, 1.5, i % 2 ? { bg: '#f0ead8', fg: '#1d2a22' } : { bg: c1, fg: clair(c1) ? '#1d2a22' : '#fff' });
    p.position.set(-48 + k * 16, .95, i < 7 ? -36.2 : 36.2);
    if (i >= 7) p.rotation.y = Math.PI;
    scene.add(p);
  });

  /* Arbres */
  const tr = new Builder();
  const arbre = (x: number, z: number, s0 = 1) => {
    const s = s0 * (.8 + r() * .6), c = choix(C.leaf, r);
    if (loin && Math.abs(x - TX) < 38 && Math.abs(z - TZ) < 46) { r(); r(); return; }
    tr.block('#6a4c33', x, 0, z, .8 * s, 3 * s, .8 * s);
    if (r() < .25) tr.add('cone', '#3c5f38', x, 6.4 * s, z, 6 * s, 11 * s, 6 * s, r() * 3);
    else tr.add('ball', c, x, 5.6 * s, z, 6.4 * s, 6.4 * s, 6.4 * s, r() * 3).add('rock', choix(C.leaf, r), x + 1.8 * s, 4.4 * s, z + 1 * s, 4 * s, 4 * s, 4 * s, r() * 3);
  };
  if (!grand) for (let i = 0; i < 26; i++) arbre(-160 + i * 9 + r() * 4, -60 + r() * 3 + (Math.abs(-160 + i * 9) < 60 ? -4 : 0), .75);
  for (let i = 0; i < 18; i++) arbre((grand ? -176 : -142) + r() * 6, -46 + i * 8);
  if (!grand) for (let i = 0; i < 16; i++) arbre(118 + r() * 8, -50 + i * 11);
  for (let i = 0; i < 26; i++) arbre(-130 + i * 10 + r() * 4, (grand ? 104 : 84) + r() * 10, .8);
  for (let i = 0; i < (e.village ? 70 : 24); i++) { const a = r() * 6.28, d = 190 + r() * 190; arbre(Math.cos(a) * d, Math.sin(a) * d * .9, 1.3); }
  scene.add(tr.mesh(sol));

  /* Village ou ville derrière la route */
  const vb = new Builder(), vw = new Builder(), VZ = grand ? -14 : 0;
  const MX = grand ? 92 : 62, MZ = -91 + VZ, ML = [11, 14, 16, 17][e.maison]!;
  maisonPresident(vb, vw, e.maison, MX, MZ, e.couleurs);
  for (let i = 0; i < 17; i++) {
    const x = -165 + i * 21 + r() * 5;
    if (Math.abs(x - 18) > 17 && Math.abs(x - MX) > ML + 5) { if (e.village) maison(vb, vw, r, x, -88 - r() * 4 + VZ, (r() - .5) * .16, 1 + r() * .3); else immeuble(vb, vw, r, x, -92 + VZ, .95 + r() * .3); }
    if (e.village) maison(vb, vw, r, x + 9, -116 - r() * 9 + VZ, (r() - .5) * .5, .95 + r() * .3); else immeuble(vb, vw, r, x + 9, -120 + VZ, 1.1 + r() * .4);
  }
  vb.at(0, 0, VZ).block('#b9ad98', 18, 0, -96, 14, 13, 26).add('prism', C.roof, 18, 13, -96, 27, 9, 15, Math.PI / 2).block('#b9ad98', 18, 0, -80, 9, 25, 9).add('cone', '#3f4653', 18, 34, -80, 14, 18, 14, Math.PI / 4).add('box', '#e9d9a0', 18, 20, -75.3, 3.4, 3.4, .3).at();
  if (!grand) for (let i = 0; i < 5; i++) maison(vb, vw, r, 134, -20 + i * 24, -Math.PI / 2, 1.05);
  scene.add(vb.mesh(), vw.mesh(glow, false));

  /* Terrain d'entraînement */
  const tg = new Builder();
  tg.block('#7f9b4a', TX, .02, TZ, 62, .1, 78);
  for (const s of [-1, 1]) tg.block('#eee9d8', TX, .1, TZ + s * 36, 56, .04, .4).block('#eee9d8', TX + s * 28, .1, TZ, .4, .04, 72.4).block('#fff', TX - 3.6, 0, TZ + s * 36, .25, 2.6, .25).block('#fff', TX + 3.6, 0, TZ + s * 36, .25, 2.6, .25).add('box', '#fff', TX, 2.6, TZ + s * 36, 7.4, .25, .25);
  tg.block('#eee9d8', TX, .1, TZ, 56, .04, .4);
  const tgm = tg.mesh(sol); tgm.castShadow = false; scene.add(tgm);

  /* Tribunes et public debout */
  const foules: Foule[] = [];
  /** La tribune côté caméra : on l'efface quand on regarde le match de près. */
  const devant: T.Object3D[] = [];
  let hautN = 4, fondN = 0;
  const uT = 1 - e.inst.tribune.etat / 100;
  for (const b of blocs) {
    const t = tribune(b, e.couleurs, r, uT * .6, e.decor.tribunes, b.cote === (blocs.length ? blocs[0]!.cote : 'N') ? e.nomClub.toUpperCase() : null);
    scene.add(t.g); foules.push(t.foule);
    if (b.cote === 'S') devant.push(t.g);
    if (b.cote === 'N') { hautN = t.haut; fondN = t.fond; }
  }
  if (e.arene) {
    const q = new Builder(), X = grand ? 80 : 66, Z = 42 + (fondN || 12), y = hautN + 2;
    if (e.arene === 'anneau') for (let i = 0; i < 56; i++) { const a = (i / 56) * Math.PI * 2, n = .6, x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** n * X, z = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** n * Z; if (!grand && z > 0) continue; q.block(i % 2 ? '#f4f5f2' : c1, x, y, z, 7.4, 1.6, 2.6, -a + Math.PI / 2); if (i % 7 === 0) q.block('#e9ebe6', x, 0, z, 1, y, 1); }
    else if (e.arene === 'chaudron') for (const s of [-1, 1]) for (const k of [-1, 1]) q.block('#33383f', s * X, 0, k * Z, 9, y + 7, 9).block('#e2622c', s * X, y + 7, k * Z, 9.6, 1.2, 9.6).block(c1, s * X, y + 2, k * Z + 4.6, 6, 3, .2);
    else { const F = fondN || 10, zc = -39 - F * .55; q.block('#a5713f', 0, y - 1, zc, 116, 1, F + 5).block('#6aa54f', 0, y, zc, 114, .8, F + 3); for (let i = 0; i < 11; i++) { const x = -56 + i * 11.2; q.add('box', '#a5713f', x, y / 2, zc - F / 2 - 3, 1.6, y + 3, 1.6, 0, -.12).add('ball', i % 2 ? '#4f8a45' : '#7dbb55', x, y + 1.6, zc + (i % 3) * 2.4 - 2, 6, 3.4, 5); } }
    scene.add(q.mesh());
  }
  if (rail) {
    const sp: T.Vector3[] = [];
    if (!prendre.has('S')) for (let x = -52; x < 52; x += 1.15) sp.push(new T.Vector3(x, .4, 38.6 + r() * 1.4));
    for (let z = -34; z < 34; z += 1.4) sp.push(new T.Vector3(58.8 + r(), .4, z));
    if (!prendre.has('N')) for (let x = -52; x < 52; x += 1.4) sp.push(new T.Vector3(x, .4, -38.6 - r() * 1.4));
    sp.sort(() => r() - .5);
    const f = crowd(sp.slice(0, rail), e.couleurs, r, 1.6);
    scene.add(f.g); foules.push(f);
  }
  if (e.nomTribune && blocs.length) {
    const n = textPlane(e.nomTribune.toUpperCase(), 24, 2.2, { bg: '#f5b81f', fg: '#1b2a22' });
    n.position.set(0, hautN - .9, -37.5); scene.add(n);
  }

  if (e.drap) { const g = grand ? 1.7 : 1, d = textPlane(e.drap.texte, 27 * g, 3.4 * g, { bg: '#f6f2e6', fg: e.drap.contre ? '#a8261f' : clair(c1) ? '#1d2a33' : c1 }); d.position.set(grand ? 0 : -31, 2.1 + 1.7 * g, -37.6); d.rotation.x = -.06; scene.add(d); const q = new Builder(); for (const s of [-1, 1]) q.block('#6d4c33', d.position.x + s * 13.6 * g, 0, -37.7, .35, 2.4 + 3.5 * g, .35); scene.add(q.mesh()); }

  /* Buvette, vestiaires, secrétariat, éclairage */
  const b = new Builder(), w = new Builder(), l = new Builder(), sale = (c: string, i: keyof EtatClub['inst']) => melange(c, '#857d6c', (1 - e.inst[i].etat / 100) * .6);
  const nb = e.inst.buvette.niveau, nv = e.inst.vestiaires.niveau;
  let hb = 5;
  if (nb === 0) { b.block(sale('#a5865a', 'buvette'), BX, 0, -26.5 + OB, 11, 3.4, 6).add('prism', '#6f7378', BX, 3.4, -26.5 + OB, 12.4, 1.8, 7.4); w.block('#fff', BX, 1.3, -23.44 + OB, 7, 1.4, .12); }
  else if (nb === 1) batiment(b, w, BX, -30 + OB, 22, 13, 5, sale(C.brick, 'buvette'));
  else { hb = 9; batiment(b, w, BX, -31.5 + OB, 27, 16, 9, sale('#e4ddcc', 'buvette')); b.block(c1, BX, 4.6, -23.3 + OB, 27.2, .8, .3).block(C.wood, BX, 4.4, -21.8 + OB, 27, .3, 3.6); for (let x = -13; x <= 13; x += 2.6) b.block('#e9e6dc', BX + x, 4.7, -20.1 + OB, .14, 1.2, .14); b.add('box', '#e9e6dc', BX, 5.9, -20.1 + OB, 27, .14, .14); }
  if (nb < 2) { const lw = nb ? 15 : 9; b.block('#c98d3a', BX, 3.4, -22.2 + OB, lw, .3, 3.4); for (const s of [-1, 1]) b.block(C.steel, BX + s * (lw / 2 - .3), 0, -20.8 + OB, .22, 3.5, .22); }
  b.block(C.wood, BX, 0, -21.6 + OB, nb ? 13 : 8, 1.5, .8);
  const ens = textPlane((e.nomBuvette ?? (nb === 2 ? 'Club-house' : 'Buvette')).toUpperCase(), nb ? 11 : 7, 1.7, { bg: c1, fg: clair(c1) ? '#1d2a22' : '#fff' });
  ens.position.set(BX, nb === 2 ? 8 : 4.7, (nb === 2 ? -23.2 : -20.4) + OB); scene.add(ens);
  if (e.poses.solaire) { const n = nb ? 5 : 4, lp = nb ? 3.3 : 2.5; for (let i = 0; i < n; i++) for (let j = 0; j < (nb ? 2 : 1); j++) { const x = BX + (i - (n - 1) / 2) * (lp + .3), y = nb ? hb + 1.4 : 4.55, z = (nb ? -28 - j * 4.4 : -24.5) + OB; b.add('box', '#dfe6e8', x, y, z, lp + .14, .12, 3.3, 0, nb ? .5 : .46).add('box', '#1c3c70', x, y + .1, z + .04, lp, .12, 3.1, 0, nb ? .5 : .46).add('box', '#6f92c4', x, y + .17, z + .07, .07, .1, 3.1, 0, nb ? .5 : .46); } }
  if (e.poses.local) { const X = -66, Z = 24; for (let i = 0; i < 6; i++) b.block(i % 2 ? c2 : c1, X, 0, Z - 5 + i * 2, 5, 4.6, 2); b.block('#2c3440', X, 4.6, Z, 5.2, .25, 12.2).block('#22282f', X + 2.55, 0, Z - 2, .1, 3.4, 1.8).block('#dfe9ee', X + 2.55, 1.8, Z + 2.5, .1, 1.4, 3).block('#6d4c33', X + 5, 0, Z + 3, 1, .9, 4); }
  if (e.propre.includes('fleurs')) for (const [x, z, n] of [[BX - 9, -17 + OB, 9], [BX + 7, -17 + OB, 7], [40 + PX, PZ - 14.4, 26]] as const) { b.block('#5a4331', x, 0, z, n * 1.3, .5, 2.2); for (let i = 0; i < n * 2; i++) b.add('ball', ['#f0c42c', c1, '#ef9cb8', '#ffffff'][i % 4]!, x - n * .62 + i * .64, 1.05, z + (i % 2 ? .5 : -.5), 1.15, 1.1, 1.15); }
  if (e.banc) { const x = -12, z = 38.6; b.block(e.banc[0], x, 1.1, z, 7, .3, 1.5).block(e.banc[1], x, 1.7, z + .7, 7, 1.1, .2).block('#6d4c33', x - 3, 0, z, .3, 1.2, 1.3).block('#6d4c33', x + 3, 0, z, .3, 1.2, 1.3); }
  for (let i = 0; i < e.bornes; i++) { const x = BX + 16 + (i % 5) * 3.2, z = -17 + OB + Math.floor(i / 5) * 3; b.block('#f4efe2', x, 0, z, 1.1, 1.5, .8).add('cyl', c1, x, 1.5, z, 1.1, .8, 1.1, 0, Math.PI / 2).block(c2, x, 1.15, z, 1.14, .18, .84); }
  if (e.poses.concert) { const x = -46; b.block('#2b2f36', x, 0, 0, 10, 2.4, 26).block(e.couleurs[0], x + 5.05, .6, 0, .1, 1.3, 26).block('#191c22', x - 4.6, 2.4, 0, .6, 11, 26).block('#8b949c', x, 13, 0, 10.5, .5, 27); for (const s of [-1, 1]) { b.block('#8b949c', x + 4.6, 0, s * 13.2, .5, 13, .5).block('#8b949c', x - 4.6, 0, s * 13.2, .5, 13, .5); for (let i = 0; i < 4; i++) b.block('#15181c', x + 4, .2 + i * 2.6, s * 16, 2.6, 2.5, 3.4); } }
  if (e.poses.fils) { const X = 55.6, Z = 37.6; for (let x = -X; x <= X; x += X / 6) for (const z of [-Z, Z]) b.block('#f1f3ee', x, 0, z, .3, 2.2, .3).block('#e0503f', x, 2, z, .4, .4, .4); for (let z = -Z + 9.4; z < Z; z += 9.4) for (const x of [-X, X]) b.block('#f1f3ee', x, 0, z, .3, 2.2, .3); for (const y of [.8, 1.5]) for (const s of [-1, 1]) b.block('#f7e38a', 0, y, s * Z, X * 2, .09, .09).block('#f7e38a', s * X, y, 0, .09, .09, Z * 2); }
  if (e.poses.cameras) for (const s of [-1, 1]) { const x = BX + s * (nb ? 13.4 : 7.4), z = -20.6 + OB; b.block(C.steel, x, 0, z, .3, 7.4, .3).block('#f4f6f2', x - s * .6, 7, z + .4, 1.6, .7, .8).block('#1a1e22', x - s * 1.5, 7.15, z + .4, .3, .45, .5).block('#e8c42e', x, 2.4, z + .2, 1.2, 1, .1); }
  const tr3 = e.decor.terrasse, mursDecor: Obstacle[] = tr3 ? terrasse(b, BX + 6, -15.5 + OB, tr3, e.couleurs) : [];
  if (nb >= 1 && !tr3) for (let i = 0; i < nb * 2; i++) { const x = BX + 9.5, z = -15 + OB + i * 5.6; b.block(C.wood, x, 0, z, 2.6, 1, 1.4).block('#444', x, 0, z, .16, 3.8, .16).add('cone', i % 2 ? c2 : c1, x, 4.2, z, 5, 1.3, 5, .78); }
  if (e.friteuse) { const x = BX - 16, zf = -25 + OF, f = textPlane('FRITES', 5, 1.1, { bg: '#c92b2b', fg: '#ffe28a' }); b.block('#f0d65a', x, .8, zf, 7.5, 3.4, 4).block('#fff', x, 4.2, zf + 2.4, 7.5, .2, 2).block('#222', x - 2.4, 0, zf, 1, 1, 4.2).block('#222', x + 2.4, 0, zf, 1, 1, 4.2); w.block('#fff', x, 2, zf + 2.04, 5.6, 1.3, .1); f.position.set(x, 4.9, zf + 2.3); scene.add(f); }
  const dv: [number, number, number, string] = nv === 0 ? [17, 9, 3.6, '#b9b2a0'] : nv === 1 ? [18, 10, 4.6, '#d5b996'] : [23, 14, 7, '#ece8dc'];
  batiment(b, w, BX + 1, 8 + OV, dv[0], dv[1], dv[2], sale(dv[3], 'vestiaires'));
  if (nv === 2) b.block(c1, BX + 1, 6, 15.1 + OV, 23.2, .8, .2);
  const hv = dv[2], accent = e.decor.tribunes.murs && nv < 2;
  if (accent) b.block(c1, BX + 1, dv[2] - .9, 8 + OV, dv[0] + .3, .8, dv[1] + .3);
  // Secrétariat et bureau du président.
  if (grand) batiment(b, w, BX - 2, 34 + OS, 24, 18, 13, '#cfd3d3'); else batiment(b, w, BX - 1, 27 + OS, 10, 7, 3.8, '#d8d2c2');
  const mx = BX + (grand ? 14 : 7); b.block('#e9e6dc', mx, 0, 32 + OS, .25, 11, .25).block(c1, mx + 1.8, 9.2, 32 + OS, 3.4, 1.8, .12).block(c2, mx + 1.8, 8.4, 32 + OS, 3.4, .8, .12);
  const ne = e.inst.eclairage.niveau;
  if (grand) for (const x of [-72, 72]) for (const z of [-62, 62]) { b.block(C.steel, x, 0, z, 1.6, 40, 1.6); l.block('#fff', x, 38, z - Math.sign(z), 9, 6, 1.2); }
  else if (ne === 0) for (const s of [-1, 1]) projecteur(b, l, s * 34, 41, 10, 1);
  else { const zN = prendre.has('N') ? -Math.min(41 + fondN + 2, 56) : -41, zS = prendre.has('S') ? 58 : 42; for (const [x, z] of [[-58, zN], [58, zN], [-58, zS], [58, zS]] as const) projecteur(b, l, x, z, ne === 1 ? 17 : 27, ne === 1 ? 3 : 5); }
  if (e.equipements.includes('tableau')) { const z = 30, x = prendre.has('E') ? 59 : 62; b.block('#1d2a22', x, 4, z, 1, 6, 11).block(C.steel, x, 0, z - 4, .5, 4, .5).block(C.steel, x, 0, z + 4, .5, 4, .5); }
  scene.add(b.mesh(), w.mesh(glow, false), l.mesh(lamp, false));

  /* Le chien du club, devant la buvette */
  const chien = e.poses.chien ? dessinerChien(e.poses.chien, c1) : null; if (chien) { chien.g.scale.setScalar(2.6); chien.g.position.set(BX - (nb ? 9 : 5), 0, -17 + OB); chien.g.rotation.y = .5; scene.add(chien.g); }
  /* Le padel et la citerne, posés par le président */
  if (e.poses.padel || e.poses.citerne) {
    const q = new Builder(), rue = e.poses.padel === 'maisons', X = rue ? -88 : -78, Z = rue ? -48 : 60;
    if (e.poses.citerne) q.add('cyl', '#3f7a5a', -64, 2.4, -34, 5.4, 4.8, 5.4).add('cyl', '#2f5a43', -64, 4.9, -34, 2, .5, 2).block(C.steel, -61, 0, -34, .3, 3, .3);
    if (e.poses.padel) { q.block('#b9b4a6', X, .02, Z, 27, .16, 15); if (e.poses.ouvert) { q.block('#2f6fa8', X, .18, Z, 24, .05, 12).block('#fff', X, .24, Z, 17, .03, .25).block('#f4f6f2', X, .2, Z, .2, 1.3, 12); for (const s of [-1, 1]) { q.block('#1f2a30', X + s * 12, 0, Z, .3, 4.6, 12).block('#1f2a30', X, 3.6, Z + s * 6, 24, .25, .25); for (let i = -2; i <= 2; i++) q.block('#1f2a30', X + i * 6, 0, Z + s * 6, .25, 3.8, .25); for (const k of [-7, 7]) q.block('#8d979b', X + k, 0, Z + s * 7, .3, 8, .3).block('#f3efda', X + k, 7.8, Z + s * 6.4, 1.6, .4, 1); } } else q.add('cyl', '#d98a2b', X - 6, 1.2, Z, 2.4, 2.4, 2.4).block('#d9cfb8', X + 5, 0, Z - 2, 6, 1.6, 3).block('#e2a93b', X + 1, 0, Z + 5, 5, 2.6, 2.4); if (e.poses.mur) q.block('#6f8f63', X, 0, Z - 9, 27, 5, .7); }
    scene.add(q.mesh(sol));
  }

  /* Aménagements et fêtes */
  const PJ: [number, number] = [PX ? (grand ? 88 : 80) : -37, PZ - (prendre.has('S') ? 0 : 3)], FX: [number, number] = grand ? [BX - 6, -66] : [BX, -55];
  const jeux = e.decor.jeux ? plaineDeJeux(scene, PJ[0], PJ[1], e.couleurs, hasard(e.graine + 21)) : null; if (jeux) mursDecor.push(...jeux.murs);
  const bn = blocs.find((x) => x.cote === 'N'), pignon = bn && bn.rangs >= 9 && bn.long < 105;
  const FR = pignon ? { x: bn.long / 2 + .5, y: (1 + bn.rangs * .62) * .375, z: -41 - (bn.rangs * 1.15) / 2, ry: Math.PI / 2, l: bn.rangs * 1.15, h: (1 + bn.rangs * .62) * .75 } : grand ? { x: BX - 26, y: 3.6, z: -34, ry: 0, l: 24, h: 6.4 } : { x: BX - 31, y: 3.1, z: -43.6, ry: 0, l: 22, h: 5.6 };
  if (e.decor.fresque) {
    if (!pignon) { const m = new Builder(); m.block(C.concrete, FR.x, 0, FR.z - .35, FR.l + .8, FR.h + .7, .6); scene.add(m.mesh()); mursDecor.push({ x: FR.x, z: FR.z - .35, w: FR.l + 1, d: 1, h: FR.h }); }
    fresque(scene, e.decor.fresque, e.nomClub, e.couleurs, e.graine, FR);
  }
  const fete = e.fete ? feteVillage(scene, e.fete.id, FX[0], FX[1], e.couleurs, e.nomClub, e.fete.stand, hasard(e.graine + 22)) : null;

  /* Chantiers */
  const Y = '#f08a1c';
  const echafaud = (x: number, z: number, W0: number, D0: number, h: number) => {
    const s = new Builder(), W = W0 + 2.4, D = D0 + 2.4;
    for (let y = 0; y <= h; y += 2.6) for (const k of [-1, 1]) s.add('box', Y, x, y, z + (k * D) / 2, W, .34, .34).add('box', Y, x + (k * W) / 2, y, z, .34, .34, D);
    for (let a = -W / 2; a <= W / 2 + .1; a += W / Math.max(2, Math.round(W / 5))) for (const k of [-1, 1]) s.block(Y, x + a, 0, z + (k * D) / 2, .34, h + 1.5, .34);
    for (let a = -D / 2; a <= D / 2 + .1; a += D / Math.max(2, Math.round(D / 5))) for (const k of [-1, 1]) s.block(Y, x + (k * W) / 2, 0, z + a, .34, h + 1.5, .34);
    const cr = h + 14, X = x + W / 2 + 3, Z = z - D / 2 - 2;
    s.block('#e6b62e', X, 0, Z, 1, cr, 1).add('box', '#e6b62e', X - 9, cr, Z, 30, .9, .9).block('#6b7077', X + 4, cr - 2.4, Z, 3, 2.4, 1.6).block('#333', X - 16, cr - 9, Z, .1, 9, .1).block(C.wood, X - 16, cr - 10, Z, 2.4, 1, 1.6);
    scene.add(s.mesh());
  };
  const lot = (x: number, z: number, W: number, D: number) => {
    const m = new T.Mesh(new T.PlaneGeometry(W + 3, D + 3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .5, depthWrite: false }));
    m.position.set(x, .26, z); m.renderOrder = 2; scene.add(m);
    const p = textPlane('PROJET', 7, 1.8, { bg: '#ffd23f', fg: '#1b2a22' }); p.position.set(x, 3, z + D / 2 + 1.8); scene.add(p);
    const q = new Builder(); for (const s of [-1, 1]) q.block(C.wood, x + s * 3, 0, z + D / 2 + 1.7, .3, 3.6, .2); scene.add(q.mesh());
  };
  for (const ch of e.chantiers) {
    const zone: [number, number, number, number, number] = ch.ou === 'buvette' ? [BX, -30 + OB, 23, 14, 7] : ch.ou === 'vestiaires' ? [BX + 1, 8 + OV, 20, 12, 6]
      : ch.ou === 'eclairage' ? [58, 43, 4, 4, 18] : ch.ou === 'terrain' ? [0, 0, 100, 66, 0]
        : prendre.has('N') ? [-66, 0, 10, 40, 7] : [0, -45, 40, 9, 7];
    if (ch.etape === 'dossier') { lot(zone[0], zone[1], zone[2], zone[3]); continue; }
    if (ch.ou === 'terrain') {
      const k = new Builder(), fait = ch.part * 100;
      k.block('#8a6f48', -50 + (100 - fait) / 2 + fait, .1, 0, 100 - fait, .16, 66).block('#e6b62e', -50 + fait, 1, 10, 5, 2.6, 3.4).block('#333', -50 + fait, .2, 10, 6, 1.2, 4).block('#2b3640', -50 + fait + .6, 3.6, 10, 2.6, 2, 2.8).add('box', '#e6b62e', -44 + fait, 3.4, 10, 7, .6, .6, 0, 0, .4);
      for (let i = 0; i < 7; i++) k.add('rock', '#7a5f3a', -40 + r() * 80, .8, -28 + r() * 56, 5, 2.4, 4, r() * 3);
      scene.add(k.mesh());
      continue;
    }
    echafaud(zone[0], zone[1], zone[2], zone[3], zone[4]);
    if (ch.ou === 'tribune' || ch.ou === 'places') {
      const t = tribune({ cote: prendre.has('N') ? 'O' : 'N', long: 38, rangs: 6, toit: ch.part > .6, assis: true }, e.couleurs, r);
      t.g.scale.y = Math.max(.12, smooth(ch.part)); scene.add(t.g);
    }
  }

  /* Un déménagement : les barrières et l'échafaudage là où ce sera, une tente pour servir en attendant */
  if (e.demenage) {
    const zb = ({ coin: -30, milieu: -4, entree: 14 } as Record<string, number>)[e.demenage.vers] ?? -30, m = new Builder();
    const [x, z, w0, d0] = e.demenage.quoi === 'buvette' ? [BX, zb, 14, 8] : e.demenage.quoi === 'parking' ? [e.demenage.vers === 'ecart' ? -30 : 84, PZ, 40, 18] : e.demenage.vers === 'parking' ? [26, PZ + 58, 56, 70] : [grand ? -128 : -98, 4, 56, 70];
    for (let i = 0; i < 14; i++) { const u = i / 13; for (const q of [-1, 1]) m.block(i % 2 ? '#d8482f' : '#f6f3e6', x + (u - .5) * w0, .6, z + (q * d0) / 2, w0 / 14, .5, .2).block(i % 2 ? '#d8482f' : '#f6f3e6', x + (q * w0) / 2, .6, z + (u - .5) * d0, .2, .5, d0 / 14); }
    for (let i = 0; i < 5; i++) m.add('cone', '#a5865a', x + (i - 2) * w0 * .16, 1, z + ((i * 7) % 5 - 2) * d0 * .12, 4, 2.2, 4); m.block('#e6b62e', x + w0 * .2, 1, z, 4.6, 2.4, 3).block('#333', x + w0 * .2, .1, z, 5.4, 1, 3.6).add('box', '#e6b62e', x + w0 * .2 - 4, 3.4, z, 6, .5, .5, 0, 0, .4);
    if (e.demenage.quoi === 'buvette') { const t = [BX - 14, -8 + OB] as const; for (const q of [-1, 1]) for (const k of [-1, 1]) m.block('#d9d4c4', t[0] + q * 3.4, 0, t[1] + k * 2.6, .2, 3.4, .2); m.add('prism', c1, t[0], 3.4, t[1], 8, 2, 6.4).block(C.wood, t[0], 0, t[1] + 2, 6, 1.4, .8); }
    scene.add(m.mesh());
  }

  /* Voitures */
  const auto = (q: Builder, x: number, z: number, ry: number, c: string) => q.at(x, 0, z, ry).block(c, 0, .5, 0, 2.6, 1.3, 5.4).block('#2b3640', 0, 1.8, -.2, 2.2, 1, 2.8).block('#222', 0, 0, 1.7, 2.7, .8, 1).block('#222', 0, 0, -1.7, 2.7, .8, 1).at();
  const TEINTES = ['#b9c0c6', '#2f4866', '#8e2a2a', '#e9e6dc', '#3c4147', '#5c7a4c', '#c98d3a'], peu = new Builder(), plein = new Builder();
  for (let i = 0; i < 24; i++) for (const z of [PZ + 5, PZ - 7.2]) if (r() < .82) auto(r() < .16 ? peu : plein, PX - 11.7 + i * 4.6, z, 0, choix(TEINTES, r));
  const pleinM = plein.mesh(); pleinM.visible = false; scene.add(peu.mesh(), pleinM);
  const roule: { m: T.Mesh; sens: number }[] = [];
  for (let i = 0; i < 5; i++) { const q = new Builder(); auto(q, 0, 0, Math.PI / 2, choix(TEINTES, r)); const m = q.mesh(); m.position.set(-200 + i * 90, 0, (i % 2 ? -70 : -74.2) - (grand ? 12 : 0)); scene.add(m); roule.push({ m, sens: i % 2 ? 1 : -1 }); }

  /* Tondeuse */
  const mb = new Builder();
  mb.block(c1, 0, .7, 0, 2.6, 1.4, 4).block('#222', 0, 0, 1.4, 3.2, 1.3, 1.3).block('#222', 0, 0, -1.4, 3, .9, 1).block('#3d4a55', 0, 2.1, .5, 1.6, 1.4, 1.2).add('ball', C.skin[0]!, 0, 4.1, .5, 1, 1, 1);
  const tondeuse = mb.mesh(); tondeuse.visible = false; scene.add(tondeuse);
  let tonte: number | null = null, dernierePeinture = 0;
  const peindre = (k = 1) => herbe.peindre({ ...e.inst.terrain, neige: e.meteo === 'neige', tonte: k, lignes: e.lignes });
  const jardin = creerJardin(scene, e, herbe);

  /* Pluie et neige */
  const N = 900, pos = new Float32Array(N * 6);
  for (let i = 0; i < N; i++) { const x = (r() - .5) * 260, y = r() * 90, z = (r() - .5) * 220; pos.set([x, y, z, x + .4, y + 2.4, z], i * 6); }
  const gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(pos, 3));
  const pluie = new T.Group(), mp = new T.LineBasicMaterial({ color: '#dfe8f0', transparent: true, opacity: .5 });
  const p1 = new T.LineSegments(gp, mp), p2 = new T.LineSegments(gp, mp); p2.position.y = 90; pluie.add(p1, p2); p1.frustumCulled = p2.frustumCulled = false; scene.add(pluie);

  /* ---------- Gens ---------- */
  const NG = 74, gens = new People(NG, r); scene.add(gens.g);
  for (let i = 0; i < NG; i++) gens.dress(i, i < 14 ? { shirt: i < 7 ? c1 : '#e8d23c', shorts: '#fff' } : { shirt: r() < .4 ? c1 : choix(['#e8e2d0', '#41566b', '#5a6b4a', '#8a6b45', '#2c343c'], r), shorts: choix(['#2c3440', '#4a4338', '#39424c'], r) });
  const jeunes = gens.a.slice(0, 14), file = gens.a.slice(14, 36), flaneurs = gens.a.slice(36, 46), arrivants = gens.a.slice(46);
  const chemins: [number, number][] = [[BX - 1, -14 + OB], [BX - 9, 0], [66, 22], [64, 44], [40, 43], [0, 43], [-30, 43], [BX + 11, 26], [BX + 11, -10], [62, -39], [-60, 43]];
  jeunes.forEach((p) => { p.x = TX + (r() - .5) * 48; p.z = TZ + (r() - .5) * 64; });
  file.forEach((p, i) => { p.x = BX + (i % 2 - .5) * 2.4; p.z = -16 + OB + i; });
  flaneurs.forEach((p, i) => { [p.x, p.z] = chemins[i % chemins.length]!; });
  let enMatch = false, attente = 3;
  const errer = (p: Perso, dt: number, lieu: () => [number, number], v: number, pause: number) => {
    if (p.wait > 0) { p.wait -= dt; p.v = 0; return; }
    if (p.tx === undefined || goTo(p, p.tx, p.tz!, v, dt)) { if (p.tx !== undefined && pause) p.wait = 1 + r() * pause; [p.tx, p.tz] = lieu(); }
  };
  const vie = (dt: number, h: number) => {
    const jour = h > 7.5 && h < 23, soir = !enMatch && !seance3.actif && e.entrainement && h > 17 && h < 21, ecole = !seance3.actif && balade.actif && balade.ecole && h > 13.3 && h < 16.8, seance = soir || ecole;
    jeunes.forEach((p, i) => { p.on = seance; p.taille = ecole ? .66 : 1; if (seance) errer(p, dt, () => [TX + (r() - .5) * 48, TZ + (r() - .5) * 64], 6 + (i % 3), 0); });
    file.forEach((p, i) => { p.on = jour && i < attente; if (!p.on) return; const k = Math.floor(i / 2); goTo(p, BX + (i % 2 - .5) * 2.4 + k * .7, -18.6 + OB + k * 1.8, 5, dt); if (!p.v) p.h = Math.PI; });
    flaneurs.forEach((p, i) => { p.on = jour && (enMatch || i < 6); if (p.on) errer(p, dt, () => { const w = choix(chemins, r); return [w[0] + r() * 3, w[1] + r() * 3]; }, 4, 5); });
    arrivants.forEach((p) => {
      p.on = enMatch && !grand; if (!p.on) return;
      if (!p.leg) { p.x = PX + 6 + r() * 80; p.z = PZ; p.leg = 1; p.path = r() < .5 ? [[64, 43], [63, 36], [63, -34], [26 - r() * 40, -39]] : [[64, 43], [30 - r() * 70, 42.6]]; p.wait = r() * 10; }
      if (p.wait > 0) { p.wait -= dt; p.v = 0; return; }
      const q = p.path[p.leg - 1]; if (!q) { p.leg = 0; return; }
      if (goTo(p, q[0], q[1], 6.5, dt)) p.leg++;
    });
    for (const x of roule) { x.m.position.x += x.sens * 22 * dt; if (Math.abs(x.m.position.x) > 230) x.m.position.x = -230 * x.sens; }
  };

  /* ---------- Heure et météo ---------- */
  const K: [number, string, number, number, string][] = [[5, '#26344c', .7, .15, '#8fa3d0'], [7.5, '#e3c7a8', .9, 1.7, '#ffc58a'], [11, '#cfe0e8', 1.15, 2.7, '#fff3dc'], [16, '#d4e0df', 1.1, 2.6, '#ffedc8'], [19, '#e8b98a', .85, 1.8, '#ff9f55'], [20.4, '#46527a', .85, .4, '#9fb0e2'], [24, '#26345a', .72, .32, '#8fa3d8'], [29, '#26344c', .7, .15, '#8fa3d0']];
  const ca = new T.Color(), cb = new T.Color(), gris = new T.Color('#aeb8be'), fond = new T.Color(); scene.background = fond;
  const lumiere = (h0: number) => {
    let h = ((h0 % 24) + 24) % 24; if (h < 5) h += 24;
    let i = 0; while (K[i + 1]![0] < h) i++;
    const a = K[i]!, z = K[i + 1]!, k = (h - a[0]) / (z[0] - a[0]);
    const couvert = e.meteo === 'pluie' || e.meteo === 'neige' ? .75 : e.meteo === 'nuages' || e.meteo === 'froid' ? .4 : 0;
    const soleil = lerp(a[3], z[3], k);
    fond.copy(ca.set(a[1]).lerp(cb.set(z[1]), k)).lerp(gris, couvert * clamp(soleil / 2));
    brume.color.copy(fond);
    hemi.color.set('#e6eef4').lerp(ca.set(a[1]), .25); hemi.intensity = lerp(a[2], z[2], k) * (1.5 + couvert * .35);
    sun.intensity = soleil * (1 - couvert * .7); sun.color.copy(ca.set(a[4]).lerp(cb.set(z[4]), k));
    const an = clamp((h - 6) / 14) * Math.PI;
    sun.position.set(Math.cos(an) * 140, 50 + Math.sin(an) * 130, 70 + Math.sin(an) * 40);
    const nuit = clamp(1.25 - soleil / 1.5 + couvert * .15);
    glow.emissiveIntensity = nuit * 1.7; lamp.emissiveIntensity = nuit * 2.6; glow.color.set(nuit > .5 ? '#c99a58' : '#6d8796');
    flood.intensity = nuit * (e.inst.eclairage.niveau || grand ? 3.4 : 1.1);
  };

  /* À pied : ce qu'on contourne, et où se tiennent les gens */
  const murs: Obstacle[] = [
    ...mursDecor,
    { x: 0, z: -37, w: 114, d: .4, h: 1 }, { x: 0, z: 37, w: 114, d: .4, h: 1 }, { x: -57, z: 0, w: .4, d: 74, h: 1 }, { x: 57, z: -17.2, w: .4, d: 39.6, h: 1 }, { x: 57, z: 24.2, w: .4, d: 25.6, h: 1 },
    { x: BX, z: (nb === 2 ? -31.5 : -30) + OB, w: nb === 2 ? 27 : nb ? 22 : 11, d: nb === 2 ? 16 : 13, h: hb }, { x: BX + 1, z: 8 + OV, w: dv[0], d: dv[1], h: hv },
    grand ? { x: BX - 2, z: 34 + OS, w: 24, d: 18, h: 13 } : { x: BX - 1, z: 27 + OS, w: 10, d: 7, h: 4 },
    { x: 42 + PX, z: PZ + 5, w: 112, d: 5.6, h: 2 }, { x: 42 + PX, z: PZ - 7.2, w: 112, d: 5.6, h: 2 },
    ...(e.friteuse ? [{ x: BX - 16, z: -25 + OF, w: 8, d: 5, h: 4 }] : []),
    ...(e.equipements.includes('abris') ? [-13, 13].map((x) => ({ x, z: 34.8, w: 9.4, d: 2.4, h: 2.6 })) : []),
    ...blocs.map((x): Obstacle => { const c = COTES[x.cote], f = x.rangs * 1.15 + 1, long = x.long + 1, h = x.rangs * .62 + (x.toit ? 7 : 1); return x.cote === 'N' ? { x: 0, z: c.z - f / 2 + .6, w: long, d: f, h } : x.cote === 'S' ? { x: 0, z: c.z + f / 2 - .6, w: long, d: f, h } : x.cote === 'O' ? { x: c.x - f / 2 + .6, z: 0, w: f, d: long, h } : { x: c.x + f / 2 - .6, z: 0, w: f, d: long, h }; }),
  ];
  const balade = creerBalade(scene, murs, {
    pelouse: grand ? [[BX - 15, 21]] : [[47, 9]], buvette: [[BX - 8, -16 + OB], [BX - 11, -13 + OB]], vestiaire: ([[BX - 14, 3], [BX - 14.5, 7], [BX - 13.5, 11], [BX - 17, 5]] as [number, number][]).map(([x, z]): [number, number] => [x, z + OV]),
    bureau: [grand ? [BX - 2, 46 + OS] : [BX - 2, 33.5 + OS]], tribune: [grand ? [BX - 20, -6] : [60.5, -9]], jeunes: [[TX + 25, TZ + 26], [TX + 22, TZ - 24]], parking: [[BX - 14, PZ - 13], [BX - 20, PZ - 12]], village: [[BX - 34, -65 - (grand ? 12 : 0)], [BX - 26, -65 - (grand ? 12 : 0)]],
  }, [BX - 8, PZ - 14], [Math.min(TX - 32, PX - 24, -60), BX + 22, -68 - (grand ? 12 : 0), loin ? TZ + 42 : PZ + 16], hasard(e.graine + 9));

  const seance3 = creerSeance(scene, TX, TZ, hasard(e.graine + 23));
  const match = creerMatch(scene, hasard(e.graine + 5));
  const nez = grand ? 1.32 : 1;
  /* Les places du président les jours de match */
  const coin = grand ? 55.2 : 62, places: Record<PlaceMatch, V3> = {
    barriere: [-14, 5.4, 43], banc: [-3, 3.9, 36.6], buvette: grand ? [coin, 5.6, -20] : [BX - 11, 5.2, -12 + OB], loge: [4, prendre.has('N') ? Math.max(9, hautN * .8) : 6.4, prendre.has('N') ? -39.4 : -42.5],
    kop: [coin, grand ? 5.6 : 6, 13], hote: [-7, prendre.has('N') ? Math.max(9, hautN * .8) : 6.4, prendre.has('N') ? -39.4 : -42.5],
  };
  const devants = Object.fromEntries((['buvette', 'loge', 'hote', 'banc'] as const).map((id) => {
    const [x, y, z] = places[id], d = new Builder(), [vx, vz] = id === 'buvette' ? [-1, grand ? .4 : .25] : [0, id === 'banc' ? -1 : 1];
    d.at(x + vx * 2.6, y - 1.75, z + vz * 2.6, Math.atan2(vx, vz));
    if (id === 'banc') { // l'entraîneur, debout devant vous, et la glacière
      d.block('#1d2430', -1.35, -y + 1.75, 1.5, .55, 1.5, .5).block(c1, -1.35, -y + 3.25, 1.5, .95, 1.3, .55).add('sph', C.skin[1]!, -1.35, -y + 4.95, 1.5, .62, .66, .62).add('sph', '#3a2b20', -1.35, -y + 5.1, 1.4, .66, .52, .66).block('#e8ecee', 1.5, -y + 1.75, 1, 1.3, .9, .8).block('#2f6fb0', 1.5, -y + 2.65, 1, 1.34, .2, .84);
    } else if (id === 'buvette') {
      d.block(C.wood, 0, 0, 0, 5.4, .14, 1).block('#6b4630', 0, -1.3, .1, 5.4, 1.3, .1);
      for (const [gx, gz, n] of [[-1.05, .05, .5], [-.62, -.18, .34], [1.02, 0, .42]] as const) d.add('cyl', '#e2a63a', gx, .14 + n / 2, gz, .27, n, .27).add('cyl', '#fbf6e6', gx, .14 + n + .05, gz, .29, .1, .29);
    } else {
      d.block('#e9e4d6', 0, 0, 0, 6.4, .12, .7);
      for (const gx of [-.95, .9]) d.add('cyl', '#ffffff', gx, .24, -.05, .24, .22, .24).add('cyl', '#5a3a22', gx, .35, -.05, .19, .02, .19).add('cyl', '#ffffff', gx, .135, -.05, .42, .03, .42);
    }
    const g = d.mesh(); g.visible = false; g.castShadow = false; scene.add(g);
    return [id, g];
  })) as Partial<Record<PlaceMatch, T.Object3D>>;

  const api: MondeClub = {
    jardin,
    places, asseoir(id) { for (const [k, g] of Object.entries(devants)) g.visible = k === id; },
    scene, match, balade, seance: seance3, heure: e.heure,
    at: {
      pelouse: [0, 3, 6], buvette: [BX, hb + 5, -26 + OB], vestiaire: [BX + 1, hv + 4, 8 + OV], bureau: [BX - 1, grand ? 17 : 8, 27 + OS], tribune: prendre.has('N') ? [-6, hautN + 3, -42] : [0, 5, -39],
      eclairage: [-58, grand ? 48 : ne === 0 ? 14 : ne === 1 ? 22 : 33, 43], jeunes: [TX, 4, TZ], parking: [36 + PX, 4, PZ], panneaux: [-32, 4, -36], village: [18, 46, -80 + VZ], maison: [MX, [16, 14, 13, 18][e.maison]!, MZ + 5],
      jeux: [PJ[0], 10, PJ[1]], terrasse: [BX + 10, 6.5, -8 + OB], fresque: [FR.x, FR.y + FR.h / 2 + 2, FR.z], fete: [FX[0], 16, FX[1]],
    },
    vues: {
      maison: { t: [MX, 4, MZ], az: -.25, el: .3, p: 44, l: 78 }, club: { t: [grand ? 14 : 8, 0, -6], az: .5, el: .6, p: 168 * nez, l: 250 * nez }, batir: { t: [2, 0, -4], az: .42, el: .78, p: 205 * nez, l: 290 * nez },
      pelouse: { t: [0, 0, 0], az: .3, el: .66, p: 120, l: 170 }, buvette: { t: [BX, 3, -15 + OB], az: .38, el: .42, p: 46, l: 78 }, vestiaires: { t: [BX, 3, 10 + OV], az: .5, el: .42, p: 48, l: 80 },
      tribune: { t: [0, 4, -36], az: .3, el: .42, p: grand ? 130 : 78, l: grand ? 190 : 120 }, eclairage: { t: [-30, 6, 10], az: .5, el: .4, p: 110, l: 170 },
      jeux: { t: [PJ[0], 2, PJ[1]], az: .3, el: .5, p: 40, l: 70 }, terrasse: { t: [BX + 9, 2, -8 + OB], az: grand ? 1.15 : .7, el: .56, p: 36, l: 62 }, fresque: { t: [FR.x, FR.y, FR.z], az: FR.ry ? 1.15 : .25, el: .24, p: FR.l * 1.5, l: 62 }, fete: { t: [FX[0], 5, FX[1]], az: .3, el: .36, p: 52, l: 86 },
      seance: { t: [TX, 0, TZ], az: .42, el: .8, p: 80, l: 128 }, plan: { t: [10, 0, 26], az: .3, el: 1, p: 190 * nez, l: 300 * nez }, tonte: { t: [0, 0, 0], az: Math.PI / 2, el: 1.2, p: 86, l: 190 },
      arrivee: { t: [grand ? 98 : 67, 1, PZ - 9], az: .3, el: .5, p: 40, l: 76 },
      match: { t: [0, 0, 0], az: 0, el: .56, p: 56, l: 112 }, but: { t: [40, 2, 0], az: -.35, el: .3, p: 40, l: 70 }, pied: { t: [BX - 8, 2, PZ - 14], az: .5, el: .27, p: 19, l: 40, f: 50 },
    },
    regler(n) { const peinture = n.meteo !== e.meteo || JSON.stringify(n.lignes) !== JSON.stringify(e.lignes); e = n; attente = clamp(Math.round(e.affluence / 60), 2, 8); if (!enMatch && !balade.actif) api.heure = seance3.actif ? 18.6 : e.heure; if (peinture) peindre(); mp.color.set(e.meteo === 'neige' ? '#ffffff' : '#dfe8f0'); pluie.visible = e.meteo === 'pluie' || e.meteo === 'neige'; sol.emissiveIntensity = e.meteo === 'neige' ? .42 : 0; api.jourDeMatch(e.match || enMatch); },
    passerJour() { saut = 24; },
    remplir(f) { for (const x of foules) x.fill(x.total * f); },
    jourDeMatch(v) { pleinM.visible = v && !arr; },
    arrivee(x) {
      if (!x) { if (arr) { arr = null; if (venue) venue.g.visible = false; pleinM.visible = e.match; api.remplir(0); } return; }
      const neuf = !arr; arr = x; venue ??= creerVenue(); venue.g.visible = true; pleinM.visible = false; if (neuf) venue.vider(); api.remplir(x.dedans * x.plein);
    },
    ouvrir(v) { for (const x of devant) x.visible = !v; },
    tondre() { if (e.inst.terrain.niveau < 2 && e.meteo !== 'neige') tonte = 0; },
    update(dt, t) {
      jardin.update(dt);
      if (saut > 0) { const d = Math.min(saut, dt * 17); saut -= d; }
      crowdU.uT.value = t;
      const h = api.heure + 24 - saut;
      lumiere(h); vie(dt, ((h % 24) + 24) % 24); seance3.update(dt, t);
      { const k = ((h % 24) + 24) % 24, sec = e.meteo !== 'pluie' && e.meteo !== 'neige'; jeux?.update(dt, t, sec && (enMatch || (k > 12 && k < 19))); fete?.update(dt, t, k > 10 && k < 23.5); } balade.update(dt, t, api.heure);
      if (tonte !== null) {
        tonte = Math.min(1, tonte + dt / 9);
        const s = tonte * 18, i = Math.min(17, Math.floor(s)), haut = i % 2 === 1;
        tondeuse.visible = tonte < 1; tondeuse.position.set(-51 + i * 6, 0, lerp(haut ? 36 : -36, haut ? -36 : 36, s - i)); tondeuse.rotation.y = haut ? Math.PI : 0;
        if ((dernierePeinture += dt) > .09 || tonte >= 1) { dernierePeinture = 0; peindre(tonte); }
        if (tonte >= 1) tonte = null;
      }
      if (pluie.visible) { const v = e.meteo === 'neige' ? 9 : 70; pluie.position.y = -((t * v) % 90); pluie.scale.y = 1; }
      if (match.actif !== enMatch) { enMatch = match.actif; pleinM.visible = enMatch || e.match; attente = enMatch ? 14 : clamp(Math.round(e.affluence / 60), 2, 8); }
      if (arr) venue?.avancer(arr, dt, t);
      chien?.bouge(t, 0, 1); if (match.actif) match.update(dt, t);
      crowdU.uJump.value = lerp(crowdU.uJump.value, match.actif ? match.ambiance : 0, Math.min(1, dt * 5));
      gens.update(t);
    },
    liberer() { liberer(scene); },
  };
  let saut = 0, arr: ArriveeVue | null = null, venue: ReturnType<typeof creerVenue> | null = null;
  /** Les voitures qui se garent, les gens qui font la file aux caisses. */
  function creerVenue() {
    const g = new T.Group(), V = 84, GX = grand ? 107 : 75, GZ = PZ - 17, RX = grand ? 150 : 104, q = hasard(e.graine + 31), monde = new People(V, q, 1.9);
    g.add(monde.g); scene.add(g);
    for (let i = 0; i < V; i++) monde.dress(i, { shirt: q() < .5 ? c1 : choix([c2, '#e8e2d0', '#41566b', '#5a6b4a', '#8a6b45', '#7a3f3a'], q), shorts: choix(['#2c3440', '#4a4338', '#39424c'], q) });
    const places: [number, number][] = []; for (let i = 0; i < 24; i++) for (const z of [PZ - 7.2, PZ + 5]) if (PX - 11.7 + i * 4.6 < GX - 9) places.push([PX - 11.7 + i * 4.6, z]);
    places.sort((a, b) => b[0] - a[0] + (q() - .5) * 14);
    const autos = places.slice(0, 40).map(([x, z]) => { const b = new Builder(); auto(b, 0, 0, 0, choix(TEINTES, q)); const m = b.mesh(); m.visible = false; g.add(m); return { m, x, z, k: 0 }; });
    const caisses = Array.from({ length: 6 }, () => { const m = new Builder().block('#efe9dc', 0, 0, 0, 1.5, 2.5, 1.3).block('#22313a', 0, 1.2, .67, .9, .8, .06).block(c1, 0, 2.5, 0, 1.9, .25, 1.7).block('#d9d4c4', 1, 0, 2.6, .12, 1, 3.6).mesh(); g.add(m); return m; });
    const file: number[] = [];
    return {
      g,
      vider() { monde.a.forEach((p) => { p.on = false; p.leg = 0; }); autos.forEach((a) => { a.k = 0; a.m.visible = false; }); file.length = 0; },
      avancer(x: ArriveeVue, dt: number, t: number) {
        const n = Math.min(6, x.caisses), couloir = (j: number) => GX + (j - (n - 1) / 2) * 2.3; caisses.forEach((m, i) => { m.visible = i < n; m.position.set(couloir(i), 0, GZ); });
        autos.forEach((a, i) => {
          if (i >= x.voitures * autos.length && !a.k) return;
          a.m.visible = true; a.k = Math.min(1, a.k + dt / 2.2);
          // Par la route, puis l'allée du milieu, puis la place.
          const k = a.k, d1 = RX - a.x + 34, d2 = Math.abs(a.z - (PZ - 1)), s = k * (d1 + d2);
          if (s < 34) { a.m.position.set(RX, 0, PZ - 1 + 34 - s); a.m.rotation.y = Math.PI; } else if (s < d1) { a.m.position.set(RX - (s - 34), 0, PZ - 1); a.m.rotation.y = -Math.PI / 2; } else { a.m.position.set(a.x, 0, lerp(PZ - 1, a.z, (s - d1) / d2)); a.m.rotation.y = a.z > PZ ? 0 : Math.PI; }
        });
        const venus = Math.floor(x.venus * V), entres = Math.floor(x.dedans * V); let sortis = 0; monde.a.forEach((p) => { if (p.leg === 3) sortis++; });
        for (let i = 0; i < venus; i++) { const p = monde.a[i]!; if (p.leg) continue; const d = autos[i % autos.length]!; p.on = true; p.leg = 1; if (i % 3 === 2) { p.x = GX + 18; p.z = PZ + 14 + q() * 6; } else { p.x = d.x + 1.8; p.z = PZ - 2; } file.push(i); }
        while (sortis < entres && file.length) { monde.a[file.shift()!]!.leg = 3; sortis++; }
        file.forEach((id, i) => { const p = monde.a[id]!; if (goTo(p, couloir(i % n) + .1, GZ + 1.7 + Math.floor(i / n) * 1.45, 11, dt)) p.h = Math.PI; });
        monde.a.forEach((p) => { if (p.leg === 3 && p.on && goTo(p, GX - (grand ? 0 : 4), GZ - 15, 9, dt)) p.on = false; });
        monde.update(t);
      },
    };
  }
  peindre();
  api.regler(e);
  return api;
}
