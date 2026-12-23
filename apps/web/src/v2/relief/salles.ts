/** Les pièces du club en relief : la buvette, la salle du comité, la boutique, le local des partenaires et la salle de presse. */
import { Builder, C, choix, clair, clamp, crowd, hasard, liberer, melange, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { lumieres, maillot } from './lieux.ts';
import type { EndroitSalle, MeubleSalle, ClientBar, FileBar, PhotoEquipe, PosteBar } from '@president-fc/engine';
import { cadrePhoto } from './bureau.ts';
import { personnage, type Habit, type Traits } from './personnage.ts';

export interface MondeSalle {
  scene: T.Scene; at: Record<string, V3>; vues: Record<string, Vue>;
  /** Couleur des pastilles devant chaque siège (salle du comité). */
  voix?: (l: (string | null)[]) => void;
  /** La file de la mi-temps, suivie de seconde en seconde (buvette). */
  suivreFile?: (f: FileBar | null) => void;
  update: (dt: number, t: number) => void; liberer: () => void;
}
type Deux = [string, string];
const TAILLE = 1.32;

/** Une pièce ouverte vers la caméra : deux murs, un sol, une frise aux couleurs du club. */
export function piece(b: Builder, l: number, p: number, [c1, c2]: Deux, mur: string, sol: [string, string], h = 4.6): void {
  const pas = 1.2, nx = Math.round(l / pas), nz = Math.round(p / pas);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.block(sol[(i + j) % 2]!, -l / 2 + (i + .5) * (l / nx), -.12, -p / 2 + (j + .5) * (p / nz), l / nx - .02, .12, p / nz - .02);
  b.block(mur, 0, -.12, -p / 2 - .15, l + .3, h, .3).block(mur, -l / 2 - .15, -.12, 0, .3, h, p + .3);
  b.block(c1, 0, h - .75, -p / 2 + .02, l, .3, .05).block(c2, 0, h - .87, -p / 2 + .02, l, .1, .05);
  b.block(c1, -l / 2 + .02, h - .75, 0, .05, .3, p).block(c2, -l / 2 + .02, h - .87, 0, .05, .1, p);
}
export function depart(couleurs: Deux, fond = '#2a2622', portee = 11) {
  const scene = new T.Scene();
  lumieres(scene, fond, 2.1, portee);
  return { scene, b: new Builder(), couleurs };
}
/** Une ardoise : quelques lignes, un prix à droite. */
function ardoise(titre: string, lignes: [string, string][], w: number, h: number): T.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w);
  const x = c.getContext('2d')!, pas = Math.min(62, (c.height - 92) / Math.max(1, lignes.length));
  x.fillStyle = '#1f2a25'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#8a6240'; x.lineWidth = 16; x.strokeRect(0, 0, c.width, c.height);
  x.fillStyle = '#ffc72c'; x.textAlign = 'center'; x.font = "700 54px 'Barlow Condensed',sans-serif"; x.fillText(titre, 256, 66, 450);
  x.font = `600 ${Math.min(46, pas * .8)}px 'Barlow Condensed',sans-serif`;
  lignes.forEach(([a, v], i) => { const y = 92 + pas * (i + .7); x.fillStyle = '#f7f3e8'; x.textAlign = 'left'; x.fillText(a, 34, y, 320); x.textAlign = 'right'; x.fillText(v, 480, y, 120); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .9, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .25 }));
}
export const poser = (scene: T.Scene, m: T.Object3D, x: number, y: number, z: number, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
/** Les flâneurs : chacun va d'un point à l'autre et s'arrête un moment. */
function flaner(g: People, points: [number, number][], r: () => number, dt: number, de: number): void {
  for (let i = de; i < g.a.length; i++) {
    const q = g.a[i]!; if (!q.on) continue;
    if (q.wait > 0) { q.wait -= dt; q.v = 0; continue; }
    if (q.tx === undefined) { const [x, z] = choix(points, r); q.tx = x + (r() - .5) * .8; q.tz = z + (r() - .5) * .5; }
    const dx = q.tx - q.x, dz = q.tz! - q.z, d = Math.hypot(dx, dz), pas = Math.min(d, dt * 1.1);
    if (d < .1) { delete q.tx; q.wait = 5 + r() * 9; q.v = 0; q.h = Math.PI * (r() < .6 ? 1 : r() * 2); continue; }
    q.x += (dx / d) * pas; q.z += (dz / d) * pas; q.h = Math.atan2(dx, dz); q.v = 1.6;
  }
}

/* ---------- La buvette ---------- */
export interface EtatBuvette {
  graine: number; couleurs: Deux; niveau: number; propre: number;
  /** Part du stock visé, de 0 à 1 ; null si le produit n'est pas vendu ici. */
  stock: Record<string, number | null>;
  carte: [string, string][];
  clients: number; enseigne: string; brasseur: string | null;
  /** Ce que le président a promis, écrit à la craie. */ promesses?: [string, string][];
  /** La dernière photo d'équipe, au mur. */ photo?: PhotoEquipe | null;
  /** Ce que le président a fait installer, et les coupes à mettre en vitrine. */ salle?: Partial<Record<EndroitSalle, MeubleSalle>>; coupes?: number;
  /** La mi-temps : trois postes, une file devant chacun, pas de tables. */ postes?: PosteBar[];
}
const X_POSTE: Record<PosteBar, number> = { pompe: -3.6, caisse: .1, cafe: 3.9, frites: 3.9 }, COIN = 5;
/** Les meubles choisis : au mur, au-dessus du frigo, dans le coin et au milieu de la salle. */
function meubler(scene: T.Scene, b: Builder, e: EtatBuvette) {
  const [c1, c2] = e.couleurs, bois = '#7a5133', q = hasard(e.graine + 77);
  const mural = (m: MeubleSalle, x: number, y: number, z: number, ry: number, k: number) => {
    b.at(x, y, z, ry);
    if (m === 'ecran') { b.block('#15191c', 0, -.62 * k, 0, 2.2 * k, 1.24 * k, .1).at(); const g = new T.Mesh(new T.PlaneGeometry(2.06 * k, 1.1 * k), new T.MeshBasicMaterial({ color: '#4f9a4a' })); g.position.set(0, 0, .06); const G = new T.Group(); G.add(g); for (const s of [-1, 0, 1]) { const l = new T.Mesh(new T.PlaneGeometry(.02, 1.1 * k), new T.MeshBasicMaterial({ color: '#dff0d8' })); l.position.set(s * .9 * k, 0, .065); G.add(l); } for (let i = 0; i < 9; i++) { const p0 = new T.Mesh(new T.PlaneGeometry(.06, .1), new T.MeshBasicMaterial({ color: i % 2 ? c1 : '#f4f1e6' })); p0.position.set((q() - .5) * 1.7 * k, (q() - .5) * .8 * k, .07); G.add(p0); } poser(scene, G, x, y, z, ry); }
    else if (m === 'maillot') { b.block(bois, 0, -.68 * k, 0, 1.36 * k, 1.42 * k, .07).block('#efe9da', 0, -.6 * k, .03, 1.2 * k, 1.26 * k, .04).at(); const j = maillot(10, 'MARCEL', e.couleurs); j.scale.setScalar(1.02 * k / 1); const G = new T.Group(); j.position.set(0, 0, .09); G.add(j); poser(scene, G, x, y, z, ry); }
    else { for (let i = 0; i < 4; i++) { const px = (i % 2 - .5) * 1.12 * k, py = (Math.floor(i / 2) - .5) * .8 * k; b.block(i % 3 ? bois : '#1f2a25', px, py - .34 * k, 0, 1.02 * k, .68 * k, .06).block(i % 2 ? '#d9cfae' : '#cfc3a2', px, py - .28 * k, .03, .9 * k, .56 * k, .04).block('#7f9a5a', px, py - .28 * k, .055, .9 * k, .2 * k, .03); for (let j = 0; j < 7; j++) b.block(j % 3 ? c1 : '#5b4a3a', px + (j - 3) * .115 * k, py - .16 * k, .07, .085 * k, .17 * k, .03).add('sph', C.skin[j % C.skin.length]!, px + (j - 3) * .115 * k, py + .06 * k, .08, .075 * k, .08 * k, .04); } b.at(); }
  };
  const sol = (m: MeubleSalle, x: number, z: number, ry: number) => {
    b.at(x, 0, z, ry);
    if (m === 'kicker') { for (const s of [-1, 1]) for (const t of [-1, 1]) b.block('#2b2f33', s * .85, 0, t * .42, .12, .8, .12); b.block(bois, 0, .8, 0, 2.1, .42, 1.15).block('#3f8f4a', 0, 1.2, 0, 1.86, .03, .92); for (let i = 0; i < 6; i++) { const px = -.78 + i * .31; b.add('cyl', '#d5dade', px, 1.36, 0, .04, 1.9, .04, 0, Math.PI / 2); for (let j = 0; j < 3; j++) b.block(i % 2 ? '#f4f1e6' : c1, px, 1.2, (j - 1) * .28, .08, .24, .09); b.add('cyl', '#1c2024', px, 1.36, i % 2 ? .95 : -.95, .1, .24, .1, 0, Math.PI / 2); } }
    else if (m === 'billard') { for (const s of [-1, 1]) for (const t of [-1, 1]) b.block('#4a2f1c', s * 1.05, 0, t * .5, .2, .85, .2); b.block('#5b3a22', 0, .85, 0, 2.7, .26, 1.5).block('#1f7a4a', 0, 1.1, 0, 2.4, .03, 1.2); const co = ['#f4f1e6', '#d8482f', '#ffc72c', '#2f5fa8', '#1c2024', '#e98a1f', '#6d3f8f']; co.forEach((c, i) => b.add('sph', c, (i ? .35 + (i % 3) * .14 : -.75), 1.18, i ? (Math.floor(i / 3) - 1) * .15 : .1, .13, .13, .13)); b.add('cyl', '#d9b26a', -.3, 1.2, .35, .05, 1.7, .05, 0, 0, Math.PI / 2 - .05); }
    else if (m === 'canape') { b.block('#7c4a3a', 0, .15, 0, 2.5, .5, 1.05).block('#8b5545', 0, .5, -.42, 2.5, .85, .3); for (const s of [-1, 1]) b.block('#6b3f31', s * 1.2, .15, 0, .26, .8, 1.1).block('#935d4b', s * .56, .62, .06, 1.05, .16, .78); b.block(c1, -.7, .75, -.12, .5, .44, .16).block('#cbb58a', .45, .79, .12, .42, .02, .36); }
    else if (m === 'jukebox') { b.block('#8a2f2a', 0, 0, 0, 1.15, 1.35, .75).add('cyl', '#c9483a', 0, 1.35, 0, 1.15, .75, 1.15, 0, Math.PI / 2).block('#ffd98a', 0, .95, .36, .84, .5, .06).block('#2b1c18', 0, .2, .36, .84, .6, .06); for (let i = 0; i < 5; i++) b.block(['#ffc72c', '#5fd0c0', '#ff7a5c', '#8fd16a', '#ffc72c'][i]!, -.34 + i * .17, .25, .4, .07, .5, .03); for (const s of [-1, 1]) b.block('#ffe08a', s * .52, .1, .38, .06, 1.3, .04); const l = new T.PointLight('#ff9a5c', 7, 5, 1.8); l.position.set(x, 1.4, z + .8); scene.add(l); }
    else { b.block('#4a2f1c', 0, 0, 0, 2.1, .3, .7).block('#4a2f1c', 0, 2.3, 0, 2.1, .12, .7).block('#e9dfc8', 0, .3, -.3, 2, 2, .06); for (const s of [-1, 1]) b.block('#4a2f1c', s * 1.01, .3, 0, .08, 2, .7); for (const y of [.95, 1.62]) b.block('#b9cdd3', 0, y, 0, 1.95, .05, .6); const n = Math.min(9, e.coupes ?? 0); for (let i = 0; i < n; i++) { const px = -.65 + (i % 3) * .65, py = 1.67 - Math.floor(i / 3) * .67; b.add('cyl', '#8a5f2a', px, py + .05, .02, .26, .1, .26).add('cyl', '#e6c25a', px, py + .16, .02, .08, .16, .08).add('cone', '#f0cf62', px, py + .34, .02, .3, .3, .3, 0, Math.PI); } if (!n) b.block('#f4f1e6', 0, 1.67, .1, .5, .26, .03); }
    b.at();
  };
  const s = e.salle!; if (s.mur) mural(s.mur, -7.82, 2.5, 4.35, Math.PI / 2, 1); if (s.fond) mural(s.fond, 3.3, 3.75, -5.2, 0, .72); if (s.coin) sol(s.coin, -5.4, 1.6, .5); if (s.milieu) sol(s.milieu, 3, 1.9, -.2);
}
export function creerBuvette(e: EtatBuvette): MondeSalle {
  const { scene, b } = depart(e.couleurs, '#241c16'), [c1, c2] = e.couleurs, r = hasard(e.graine), sale = 1 - e.propre;
  const bois = e.niveau === 0 ? '#8f6a45' : e.niveau === 1 ? '#a5794e' : '#6b4630', mur = melange(e.niveau === 0 ? '#d8c7a0' : e.niveau === 1 ? '#e8dcc2' : '#efe9dc', '#7e7150', sale * .45);
  piece(b, 16, 10.8, e.couleurs, mur, e.niveau === 2 ? ['#7a5a3e', '#866548'] : [melange('#b9a98a', '#6b6048', sale * .5), melange('#a99a7c', '#6b6048', sale * .5)]);
  // Comptoir, rayons, frigo
  b.block(bois, .3, 0, -1.9, 11.4, 1.42, 1).block(melange(bois, '#1c120a', .35), .3, 1.42, -1.85, 11.7, .14, 1.25).block(c1, .3, .5, -1.38, 11.4, .4, .04);
  for (const y of [2.2, 3.05]) b.block(bois, -.9, y, -5.1, 5.2, .1, .6);
  const S = (k: string) => clamp(e.stock[k] ?? 0), n = (k: string, max: number) => (e.stock[k] == null ? 0 : Math.ceil(S(k) * max));
  // Pils : pompe et fûts
  b.block('#c9ced2', -3.6, 1.56, -1.9, .9, .12, .45).add('cyl', '#c9ced2', -3.6, 2.05, -2, .2, 1, .2).block('#c9ced2', -3.6, 2.45, -1.9, .8, .16, .22);
  for (const x of [-3.9, -3.6, -3.3]) b.block(c1, x, 2.6, -1.85, .1, .42, .1);
  for (let i = 0; i < n('pils', 9); i++) { const x = -7.2 + (i % 3) * .95, y = Math.floor(i / 3) * 1.02; b.add('cyl', '#aeb6bb', x, y + .5, -4.7, .84, .95, .84).add('cyl', '#7d868c', x, y + .78, -4.7, .88, .07, .88).add('cyl', '#7d868c', x, y + .24, -4.7, .88, .07, .88); }
  // Spéciales et bière du club, sur les rayons
  const bouteille = (x: number, y: number, z: number, corps: string, et: string) => b.add('cyl', corps, x, y + .27, z, .2, .54, .2).add('cyl', corps, x, y + .62, z, .09, .22, .09).add('cyl', et, x, y + .27, z, .21, .2, .21);
  for (let i = 0; i < n('speciale', 14); i++) bouteille(-3.2 + i * .345, 2.3, -5, choix(['#5b3417', '#3f2a14', '#274a2c'], r), choix(['#e8d9a8', '#c94b3a', '#e6b93d'], r));
  for (let i = 0; i < n('cuvee', 14); i++) bouteille(-3.2 + i * .345, 3.15, -5, '#4a2b13', i % 2 ? c1 : c2);
  // Softs dans le frigo
  b.block('#e9ecee', 3.3, 0, -4.95, 1.9, 3.1, .8).block('#22313a', 3.3, .25, -4.56, 1.65, 2.6, .06);
  for (let i = 0; i < n('soft', 20); i++) bouteille(2.65 + (i % 5) * .32, .3 + Math.floor(i / 5) * .64, -4.45, ['#c62f2f', '#e98a1f', '#4b9ad1', '#5fae4b'][i % 4]!, '#f4f1e6');
  // Café
  b.block('#30363b', 2.2, 1.56, -2, 1, .85, .6).block('#c9ced2', 2.2, 2.41, -2, 1.05, .1, .65).block('#c62f2f', 2.5, 2, -1.68, .1, .1, .04);
  for (let i = 0; i < n('cafe', 12); i++) b.add('cyl', '#f7f3e8', 3.05 + (i % 4) * .26, 1.66 + Math.floor(i / 4) * .17, -1.9, .2, .15, .2);
  // Cuisine
  if (e.stock.snack != null) {
    b.block('#b7bfc4', 6.4, 0, -4.7, 1.9, 1.35, 1.2).block('#3a3f43', 6.4, 1.35, -4.7, 1.5, .08, .8).block('#8b949c', 6.4, 3, -4.9, 2, .6, 1).block('#8b949c', 6.4, 3.6, -5, .6, 1, .5);
    for (let i = 0; i < n('snack', 8); i++) { const x = 4.4 + (i % 4) * .38, y = 1.56, z = -2.1 + Math.floor(i / 4) * .4; b.add('cone', '#e8e2cf', x, y + .2, z, .32, .4, .32, 0, Math.PI).block('#eec04a', x, y + .38, z, .2, .22, .16); }
  } else b.block('#8a8172', 6.4, 0, -4.8, 1.5, .8, .9).block('#a39a88', 6.2, .8, -4.8, .9, .55, .7);
  // Tables, tabourets, verres
  const tables: [number, number][] = e.postes ? [] : ([[-5.2, 1.6], [-1.2, 2.6], [3, 1.9], [6.4, 3.4]] as [number, number][]).filter((_, i) => !(i === 0 && e.salle?.coin) && !(i === 2 && e.salle?.milieu));
  if (e.postes) {
    b.block('#30363b', .1, 1.56, -1.9, .95, .1, .7).block('#4b5359', .1, 1.66, -2.05, .8, .45, .1).block('#9fe0a8', .1, 1.75, -1.99, .6, .26, .02).block('#c62f2f', .1, 1.66, -1.7, .7, .06, .3);
    for (const [x, t] of e.postes.map((k): [number, string] => [X_POSTE[k], { caisse: 'CAISSE', pompe: 'BOISSONS', frites: 'FRITES', cafe: 'CAFÉ' }[k]])) poser(scene, textPlane(t, 2.1, .46, { bg: '#ffc72c', fg: '#16201a' }), x, .7, -1.33);
  }
  tables.forEach(([x, z], i) => {
    b.add('cyl', melange(bois, '#fff', .12), x, 1.4, z, 1.5, .12, 1.5).add('cyl', '#3f4346', x, .7, z, .16, 1.4, .16).add('cyl', '#3f4346', x, .05, z, .8, .1, .8);
    for (let k = 0; k < 2 + (i % 2); k++) b.add('cyl', '#e8b23a', x - .35 + k * .35, 1.66, z + (k % 2) * .25, .17, .34, .17).add('cyl', '#fffdf4', x - .35 + k * .35, 1.86, z + (k % 2) * .25, .18, .08, .18);
  });
  // Trophées, écharpe et télé
  const ey = e.photo ? 1.35 : 2.2; b.block(c1, -7.85, ey, 2.4, .05, .55, 2.6).block(c2, -7.82, ey + .2, 2.4, .05, .16, 2.6);
  if (e.photo) poser(scene, cadrePhoto(e.photo, 2.3), -7.84, 3, 2.4, Math.PI / 2);
  for (let i = 0; i < 9; i++) b.add('ball', '#ffdf9a', -7 + i * 1.75, 4.15 + Math.sin(i * 1.7) * .1, -4.4, .2, .2, .2);
  if (!e.postes && e.salle) meubler(scene, b, e);
  scene.add(b.mesh());
  poser(scene, ardoise('LA CARTE', e.carte, 2.9, 2.7), -7.8, 2.15, -1.7, Math.PI / 2);
  poser(scene, textPlane(e.enseigne.toUpperCase(), 5.2, .62, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), -.9, 4.25, -5.2);
  if (e.promesses?.length) poser(scene, ardoise('PROMIS', e.promesses, 1.4, 1.75), -7.8, 2.5, .55, Math.PI / 2);
  if (e.brasseur) poser(scene, textPlane(e.brasseur, 2.4, .42, { bg: '#1f2a25', fg: '#ffc72c' }), 5.1, 4.25, -5.2);
  const lampe = new T.PointLight('#ffcf87', 26, 14, 1.8); lampe.position.set(0, 4.4, -.6); scene.add(lampe);
  if (e.postes) return service(e, scene, r);
  const N = clamp(e.clients, 0, 12), gens = new People(2 + N, r, TAILLE);
  for (let i = 0; i < 2; i++) { const q = gens.dress(i, { shirt: i ? '#2d3438' : c1, shorts: '#22282b' }); q.on = i === 0 || N > 4; q.x = i ? 1.4 : -2.3; q.z = -3.2; q.wait = 1 + i * 2; }
  const coins: [number, number][] = [[-4.4, -.7], [-2.6, -.6], [-.4, -.7], [1.8, -.6], [4, -.7], ...tables.flatMap(([x, z]): [number, number][] => [[x - 1.2, z], [x + 1.2, z + .2], [x, z + 1.1]])];
  for (let i = 0; i < N; i++) { const q = gens.dress(2 + i, { shirt: i % 3 === 0 ? c1 : i % 5 === 0 ? c2 : choix(['#4c5a68', '#7a5648', '#3d5a45', '#8a7a5c', '#5a4a6b'], r), shorts: '#2c333b' }), [x, z] = coins[(i * 3) % coins.length]!; q.on = true; q.x = x; q.z = z; q.h = i % 3 ? Math.PI : r() * 6; q.wait = 2 + r() * 8; }
  scene.add(gens.g);
  return {
    scene,
    at: { pils: [-3.6, 3.3, -1.9], speciale: [-.8, 2.95, -4.8], cuvee: [.9, 4, -4.9], soft: [3.3, 3.5, -4.6], cafe: [2.3, 2.85, -1.8], snack: [5.2, 2.6, -1.9], 's-mur': [-7.6, 3.6, 4.5], 's-fond': [3.3, 4.6, -5], 's-coin': [-5.2, 2.2, 1.6], 's-milieu': [3, 2.2, 1.9], brasseur: [-6.2, 3.7, -4.6], hygiene: [6.5, 4.1, -4.6] },
    vues: { 's-mur': { t: [-7.4, 2.3, 4], az: 1, el: .2, p: 6.4, l: 13 }, 's-fond': { t: [3.2, 3.2, -4.6], az: .15, el: .16, p: 6, l: 12 }, 's-coin': { t: [-5, 1, 1.6], az: .4, el: .42, p: 6.6, l: 13 }, 's-milieu': { t: [3, 1, 1.9], az: .3, el: .42, p: 6.6, l: 13 }, salle: { t: [-.4, 1.4, -1.5], az: .42, el: .5, p: 16.4, l: 24 }, pils: { t: [-3.6, 1.8, -2.6], az: .3, el: .3, p: 7, l: 13 }, speciale: { t: [-.9, 2.6, -4.4], az: .2, el: .22, p: 7, l: 13 }, cuvee: { t: [-.9, 3, -4.4], az: .2, el: .22, p: 7, l: 13 }, soft: { t: [3.3, 1.9, -4.2], az: .25, el: .3, p: 7, l: 13 }, cafe: { t: [2.4, 1.9, -2], az: .3, el: .3, p: 6, l: 12 }, snack: { t: [5.2, 1.9, -2.6], az: .3, el: .3, p: 7, l: 13 } },
    update(dt, t) {
      gens.a.slice(0, 2).forEach((q, i) => { if (!q.on) return; if (q.wait > 0) { q.wait -= dt; q.v = 0; q.h = Math.sin(t * .5 + i) * .4; return; } const but = i ? 1 + Math.sin(t) * 2 : -2.6 + Math.sin(t * .7) * 1.6; if (Math.abs(but - q.x) < .1) { q.wait = 2; return; } const s = Math.sign(but - q.x); q.x += s * dt; q.h = s * 1.57; q.v = 1.4; });
      flaner(gens, coins, r, dt, 2); gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}

/** La même salle à la mi-temps : chacun à son poste, et les clients qui avancent dans les files. */
function service(e: EtatBuvette, scene: T.Scene, r: () => number): MondeSalle {
  const [c1, c2] = e.couleurs, S = 6, N = 46, gens = new People(S + N, r, TAILLE, true); scene.add(gens.g);
  for (let i = 0; i < S; i++) gens.dress(i, { shirt: c1, shorts: '#22282b' });
  for (let i = 0; i < N; i++) gens.dress(S + i, { shirt: i % 3 === 0 ? c1 : i % 7 === 0 ? c2 : choix(['#4c5a68', '#7a5648', '#3d5a45', '#8a7a5c', '#5a4a6b', '#b0583f'], r), shorts: '#2c333b' });
  const verres = Array.from({ length: N }, () => { const o = new Builder().add('cyl', '#e8b23a', 0, 0, 0, .2, .32, .2).add('cyl', '#fffdf4', 0, .19, 0, .21, .08, .21).mesh(); o.visible = false; scene.add(o); return o; });
  const cornets = Array.from({ length: N }, () => { const o = new Builder().add('cone', '#f7f3e8', 0, 0, 0, .3, .4, .3, 0, Math.PI).block('#eec04a', 0, .18, 0, .24, .2, .2).mesh(); o.visible = false; scene.add(o); return o; });
  let f: FileBar | null = null, moi = -1;
  const at: Record<string, V3> = {}; for (const k of e.postes!) at[k] = [X_POSTE[k], 4.05, -3.2];
  /** Une file serrée devant le comptoir, qui tourne vers la porte quand elle s'allonge. */
  const rang = (x: number, i: number): [number, number] => i < 5 ? [x, -.55 + i * .98] : [x + .95 * (i < 10 ? 1 : -1), -.55 + (4 - ((i - 5) % 5)) * .98];
  const marche = (q: People['a'][number], x: number, z: number, v: number, dt: number) => { const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz); if (d < .06) { q.v = 0; return true; } const k = Math.min(d, v * dt); q.x += (dx / d) * k; q.z += (dz / d) * k; q.h = Math.atan2(dx, dz); q.v = v; return false; };
  return {
    scene, at,
    vues: { salle: { t: [.1, 1.5, -.3], az: .12, el: .62, p: 12.6, l: 21 } },
    suivreFile(n) {
      if (n === f) return;
      f = n; gens.a.forEach((q) => { q.on = false; }); if (!n) return;
      n.serveurs.forEach((s, i) => { if (s.genre === 'moi' && moi !== i) { moi = i; gens.dress(i, { shirt: '#f4f1e6', shorts: '#28303d' }); } const q = gens.a[i]!; q.on = true; q.x = X_POSTE[s.poste]; q.z = -3.1; });
    },
    update(dt, t) {
      if (f) {
        const n = f, vus: Partial<Record<PosteBar, number>> = {};
        n.serveurs.forEach((s, i) => {
          const q = gens.a[i]; if (!q) return;
          const k = (vus[s.poste] = (vus[s.poste] ?? -1) + 1), nb = n.serveurs.filter((y) => y.poste === s.poste).length;
          if (marche(q, X_POSTE[s.poste] + (k - (nb - 1) / 2) * .86, -3.1, 8, dt)) { q.h = s.fait > 0 ? Math.sin(t * 6 + i) * .5 : 0; }
          at[`s${i}`] = [q.x, 3.05, q.z];
        });
        const place = new Map<ClientBar, number>(); for (const k of n.postes) n.clients.filter((c) => c.etat === 'file' && c.ou === k).sort((a, z) => z.attente - a.attente || a.id - z.id).forEach((c, i) => place.set(c, i));
        n.clients.forEach((c, i) => {
          const q = gens.a[S + i], verre = verres[i], cornet = cornets[i]; if (!q || !verre || !cornet) return;
          verre.visible = cornet.visible = false;
          if (c.etat === 'dehors') { q.on = false; return; }
          if (c.etat === 'file') {
            if (!q.on) { q.on = true; q.x = 6.8 - (i % 3) * .8; q.z = COIN + .8; }
            const [x, z] = rang(X_POSTE[c.ou!], place.get(c) ?? 0); if (marche(q, x, z, 3.6, dt)) q.h = Math.PI + Math.sin(t * .8 + i) * .18;
          } else if (q.on) {
            const sorti = marche(q, (i % 2 ? -7.2 : 7.2), COIN + .9, c.etat === 'servi' ? 3 : 4.6, dt);
            if (c.etat === 'servi') { const o = c.veut === 'pompe' || c.veut === 'cafe' ? verre : cornet; o.visible = !sorti; o.position.set(q.x + Math.sin(q.h) * .5, 1.75, q.z + Math.cos(q.h) * .5); }
            if (sorti) q.on = false;
          }
        });
      }
      gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}

/* ---------- La salle du comité ---------- */
export interface EtatConseil { moi: { traits: Traits; habit: Habit }; graine: number; couleurs: Deux; /** 0 : arrière-salle, 1 : bureau, 2 : salle de conseil d'un club pro. */ rang: number; membres: { peau: string; cheveux: string; veste: string; humeur: number }[]; trophees: number }
export function creerConseil(e: EtatConseil): MondeSalle {
  const { scene, b } = depart(e.couleurs, '#231f1c'), [c1, c2] = e.couleurs, r = hasard(e.graine), pro = e.rang === 2;
  const bois = ['#a57a4c', '#8a5f3a', '#4a3226'][e.rang]!;
  piece(b, 15, 10.8, e.couleurs, ['#dccfae', '#e6e0d0', '#d9dcdc'][e.rang]!, pro ? ['#4d5560', '#485059'] : ['#b59a72', '#a98e67']);
  if (pro) b.block('#c7c0b0', .4, 0, 0, 10.6, .02, 5.6);
  b.block(bois, .4, 1.24, 0, 8.6, .16, 2.6).block(melange(bois, '#000', .25), .4, 0, 0, 7.2, 1.24, pro ? 1.4 : .2);
  const sieges: { x: number; z: number; ry: number }[] = [], n = Math.min(e.membres.length, 8), fond = Math.min(5, Math.max(1, n - 2));
  for (let i = 0; i < fond; i++) sieges.push({ x: .4 + (i - (fond - 1) / 2) * 1.75, z: -2.1, ry: 0 });
  if (n > fond) sieges.push({ x: -4.9, z: 0, ry: Math.PI / 2 });
  if (n > fond + 1) sieges.push({ x: 5.7, z: 0, ry: -Math.PI / 2 });
  if (n > fond + 2) sieges.push({ x: 3.6, z: 2.1, ry: Math.PI });
  const chaise = (f: Builder) => f.block(pro ? '#23272b' : '#6b4f36', 0, .72, 0, .95, .12, .9).block(pro ? '#23272b' : '#6b4f36', 0, .84, -.42, .95, 1.25, .1).block('#3b3f42', 0, 0, 0, pro ? .16 : .7, .72, pro ? .16 : .6);
  const corps: T.Mesh[] = [], at: Record<string, V3> = {}, ronds: T.Mesh[] = [];
  const assis = (veste: string, peau: string, cheveux: string, humeur: number, dos = false) => {
    const f = new Builder(), k = humeur < 40 ? .2 : humeur > 65 ? -.04 : .06; chaise(f);
    f.add('box', veste, 0, 1.52, .02, .82, 1.05, .46, 0, k).add('sph', peau, 0, 2.38, .06 + k * .7, .54, .58, .54).add('sph', cheveux, 0, 2.53, -.02 + k * .7, .58, .44, .56);
    if (!dos) { f.block('#f4f1e6', 0, 1.35, .25 + k * .3, .2, .6, .04); for (const s of [-1, 1]) f.add('box', '#1c1512', s * .1, 2.4, .33 + k * .7, .06, .07, .03); }
    for (const s of [-1, 1]) f.add('box', veste, s * .48, 1.45, .34, .2, .22, .82).add('ball', peau, s * .4, 1.47, .82, .2, .2, .2).add('box', '#2a2f36', s * .2, .88, .4, .26, .24, .85);
    return f.mesh();
  };
  sieges.forEach((s, i) => {
    const m = e.membres[i]!, g = assis(m.veste, m.peau, m.cheveux, m.humeur); poser(scene, g, s.x, 0, s.z, s.ry); corps.push(g);
    const dx = Math.sin(s.ry), dz = Math.cos(s.ry); at[i] = [s.x, 3, s.z];
    b.add('box', '#f8f6ee', s.x + dx * 1.15, 1.42, s.z + dz * 1.15, .5, .02, .66, s.ry + (r() - .5) * .3);
    if (pro) b.add('box', '#2b3035', s.x + dx * 1.3 + dz * .55, 1.43, s.z + dz * 1.3 + dx * .55, .5, .03, .4, s.ry); else b.add('cyl', e.rang ? '#f4f1e6' : '#e8b23a', s.x + dx * 1.05 + dz * .5, 1.52, s.z + dz * 1.05 - dx * .5, .17, .26, .17);
    const o = new T.Mesh(new T.RingGeometry(.2, .3, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffc72c', toneMapped: false })); o.visible = false; poser(scene, o, s.x + dx * 1.62, 1.425, s.z + dz * 1.62); ronds.push(o);
  });
  const moi = new T.Group(), fauteuil = new Builder(); chaise(fauteuil); const corpsMoi = personnage(e.moi.traits, e.moi.habit, e.couleurs, true).g; corpsMoi.scale.setScalar(1.42); moi.add(fauteuil.mesh(), corpsMoi); poser(scene, moi, .4, 0, 2.15, Math.PI); at.moi = [.4, 3, 2.15];
  // Murs : fenêtre, vitrine à trophées, fanion
  b.block('#f4f1e6', 4.2, 1.7, -5.36, 2.9, 1.9, .08).block('#9fc4d6', 4.2, 1.82, -5.31, 2.65, 1.65, .06).block('#f4f1e6', 4.2, 1.8, -5.27, .08, 1.7, .06);
  b.block(bois, -4.2, 0, -5, 3.4, 1.1, .7).block(bois, -4.2, 1.95, -5.1, 3.4, .1, .5);
  for (let i = 0; i < Math.min(8, e.trophees); i++) { const x = -5.5 + (i % 4) * .85, y = i < 4 ? 1.1 : 2.05; b.block('#3b2a1c', x, y, -5, .3, .14, .3).add('cyl', '#e6b93d', x, y + .26, -5, .1, .26, .1).add('cone', '#e6b93d', x, y + .52, -5, .42, .4, .42, .78, Math.PI); }
  if (!e.trophees) for (let i = 0; i < 6; i++) b.block(['#7d3a34', '#3d5a45', '#4c5a68'][i % 3]!, -5.4 + i * .24, 1.1, -5, .18, .62, .45);
  b.block(c1, 0, 2.1, -5.3, 1.5, 1.1, .05).add('cone', c1, 0, 1.75, -5.3, 2.1, .7, .04, .785, Math.PI).block(c2, 0, 2.5, -5.26, 1.5, .25, .04);
  scene.add(b.mesh());
  const lampe = new T.PointLight('#ffdca6', pro ? 12 : 20, 13, 1.8); lampe.position.set(.4, 4.2, .2); scene.add(lampe);
  return {
    scene, at, vues: { salle: { t: [.3, 1.35, -.9], az: .34, el: .47, p: 14.5, l: 22 } },
    voix(l) { ronds.forEach((o, i) => { const c = l[i]; o.visible = !!c; if (c) (o.material as T.MeshBasicMaterial).color.set(c); }); },
    update(_d, t) { corps.forEach((m, i) => { m.scale.y = 1 + Math.sin(t * 1.6 + i * 1.3) * .007; m.rotation.y = sieges[i]!.ry + Math.sin(t * .35 + i * 2.1) * .12; }); ronds.forEach((o) => o.scale.setScalar(1 + Math.sin(t * 3) * .06)); },
    liberer() { liberer(scene); },
  };
}

/* ---------- La boutique ---------- */
export interface EtatBoutique { graine: number; couleurs: Deux; pro: boolean; stock: Record<'echarpe' | 'bonnet' | 'maillot' | 'mug', number>; prix: Record<string, string>; clients: number }
export function creerBoutique(e: EtatBoutique): MondeSalle {
  const { scene, b } = depart(e.couleurs, '#221f22'), [c1, c2] = e.couleurs, r = hasard(e.graine), bois = e.pro ? '#e2e0da' : '#a5794e';
  piece(b, 14.4, 9.6, e.couleurs, e.pro ? '#3a4048' : '#e6dcc4', e.pro ? ['#c9c7c1', '#bfbdb6'] : ['#b59a72', '#a98e67']);
  const n = (k: keyof EtatBoutique['stock'], max: number) => Math.ceil(clamp(e.stock[k]) * max);
  // Écharpes sur une tringle
  b.block('#8b949c', -4.7, 3.25, -4.45, 3.8, .08, .08).block('#8b949c', -6.5, 0, -4.45, .08, 3.3, .08).block('#8b949c', -2.9, 0, -4.45, .08, 3.3, .08);
  for (let i = 0; i < n('echarpe', 11); i++) { const x = -6.3 + i * .32; for (let k = 0; k < 6; k++) b.block(k % 2 ? c2 : c1, x, 1.5 + k * .3, -4.45, .24, .3, .12); }
  // Maillots
  for (let i = 0; i < n('maillot', 6); i++) poser(scene, maillot([10, 9, 7, 1, 4, 8][i]!, '', e.couleurs), -1.5 + (i % 3) * 1.35, 3 - Math.floor(i / 3) * 1.4, -4.6);
  b.block(bois, -.15, 3.7, -4.7, 4.1, .08, .14).block(bois, -.15, 2.32, -4.7, 4.1, .08, .14);
  // Bonnets et mugs, sur des rayons
  for (const y of [.9, 1.9, 2.9]) b.block(bois, 5, y, -4.45, 3.4, .1, .8);
  b.block(bois, 3.3, 0, -4.45, .1, 3.7, .8).block(bois, 6.7, 0, -4.45, .1, 3.7, .8);
  for (let i = 0; i < n('bonnet', 8); i++) { const x = 3.75 + (i % 4) * .82, y = i < 4 ? 3 : 2; b.add('sph', i % 2 ? c2 : c1, x, y + .16, -4.35, .52, .56, .52).add('cyl', i % 2 ? c1 : c2, x, y + .06, -4.35, .56, .14, .56).add('ball', '#f7f3e8', x, y + .5, -4.35, .2, .2, .2); }
  for (let i = 0; i < n('mug', 10); i++) { const x = 3.7 + (i % 5) * .64; b.add('cyl', '#f7f3e8', x, 1.02 + .18, -4.5 + Math.floor(i / 5) * .4, .3, .36, .3).add('cyl', c1, x, 1.2, -4.5 + Math.floor(i / 5) * .4, .31, .14, .31); }
  // Comptoir et présentoir
  b.block(e.pro ? c1 : bois, -4.6, 0, -.2, 3.2, 1.35, 1).block('#efece2', -4.6, 1.35, -.2, 3.4, .1, 1.15).block('#30363b', -5.2, 1.45, -.2, .6, .4, .45);
  b.block(bois, 2.2, 0, .4, 2.6, .95, 1.3); for (let i = 0; i < Math.max(1, n('maillot', 4)); i++) b.block(i % 2 ? c2 : c1, 1.3 + i * .6, .95, .4, .5, .16 + i * .03, .7);
  scene.add(b.mesh());
  poser(scene, textPlane('BOUTIQUE DU CLUB', 4.6, .6, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), -.1, 4.15, -4.6);
  const lampe = new T.PointLight('#fff0cf', 22, 14, 1.8); lampe.position.set(0, 4.3, -1.2); scene.add(lampe);
  const N = clamp(e.clients, 1, 8), gens = new People(1 + N, r, TAILLE), v = gens.dress(0, { shirt: c1, shorts: '#22282b' });
  v.on = true; v.x = -4.6; v.z = -1.5; v.h = .2;
  const coins: [number, number][] = [[-4.6, -3.4], [-.6, -3.2], [1, -3.2], [4.4, -3.2], [5.6, -3.1], [-4.2, 1.2], [2.2, 1.9], [.2, .2]];
  for (let i = 0; i < N; i++) { const q = gens.dress(1 + i, { shirt: i % 2 ? c1 : choix(['#4c5a68', '#7a5648', '#3d5a45', '#8a7a5c'], r), shorts: '#2c333b' }), [x, z] = coins[(i * 3) % 8]!; q.on = true; q.x = x; q.z = z; q.h = Math.PI; q.wait = r() * 7; }
  scene.add(gens.g);
  return {
    scene, at: { echarpe: [-4.7, 3.8, -4.4], maillot: [-.1, 2.6, -4.3], bonnet: [5, 3.9, -4.3], mug: [5, 1.75, -3.9] },
    vues: { salle: { t: [-.1, 1.5, -1.8], az: .34, el: .45, p: 16, l: 23 }, echarpe: { t: [-4.7, 2.2, -4.2], az: .15, el: .2, p: 6, l: 12 }, maillot: { t: [-.1, 2.3, -4.2], az: .1, el: .18, p: 6, l: 12 }, bonnet: { t: [5, 2.4, -4.2], az: .1, el: .18, p: 5.4, l: 11 }, mug: { t: [5, 1.5, -4.2], az: .1, el: .22, p: 5, l: 10 } },
    update(dt, t) { flaner(gens, coins, r, dt, 1); gens.update(t); },
    liberer() { liberer(scene); },
  };
}

/* ---------- Le local des partenaires : ce qui se vend sur le maillot et autour du terrain ---------- */
export interface EtatPartenaires { couleurs: Deux; noms: Record<string, string | null>; /** Emplacements vendables à ce niveau. */ ouverts: string[]; panneaux: string[]; places: number }
export function creerPartenaires(e: EtatPartenaires): MondeSalle {
  const { scene, b } = depart(e.couleurs, '#1d2225', 13), [c1, c2] = e.couleurs, encre = clair(c1) ? '#16201a' : '#ffffff';
  piece(b, 18, 11, e.couleurs, '#dfe2df', ['#8d959a', '#868e93'], 5);
  const plaque = (nom: string | null | undefined, w: number, h: number, fond = '#f7f3e8', texte = '#16201a') => textPlane(nom ?? 'À LOUER', w, h, nom ? { bg: fond, fg: texte } : { bg: '#aab1b0', fg: '#5c6664' });
  const buste = (x: number, dos: boolean) => {
    b.add('cyl', '#3b4146', x, .12, -2.2, 1.7, .24, 1.7).add('cyl', '#8b949c', x, .8, -2.2, .14, 1.4, .14);
    b.block(c1, x, 1.5, -2.2, 1.7, 2.1, .8).add('box', c1, x - 1.05, 3.05, -2.2, .62, 1.05, .7, 0, 0, -.45).add('box', c1, x + 1.05, 3.05, -2.2, .62, 1.05, .7, 0, 0, .45).block(c2, x, 1.5, -2.2, 1.74, .16, .84).add('cyl', c2, x, 3.66, -2.2, .6, .16, .55).add('cyl', '#e8e0d2', x, 3.85, -2.2, .4, .35, .4);
    if (dos) { const num = textPlane('10', 1, 1.05, { bg: c1, fg: encre }); poser(scene, num, x, 3, -1.78); }
  };
  buste(-6.2, false); buste(-2.9, true);
  poser(scene, plaque(e.noms.poitrine, 1.62, .5), -6.2, 2.75, -1.77); poser(scene, plaque(e.noms.dos, 1.5, .34), -2.9, 2.15, -1.77);
  // Short
  b.add('cyl', '#3b4146', .1, .12, -2.2, 1.5, .24, 1.5).add('cyl', '#8b949c', .1, .9, -2.2, .14, 1.6, .14).block(c2, .1, 2.35, -2.2, 1.4, .35, .75).block(c2, -.27, 1.5, -2.2, .66, .9, .75).block(c2, .47, 1.5, -2.2, .66, .9, .75).block(c1, .1, 2.6, -2.2, 1.44, .12, .8);
  poser(scene, plaque(e.noms.short, .62, .28), .47, 1.85, -1.8);
  // Tribune, buvette et tableau d'affichage, en maquette sur une table
  b.block('#6b4630', 5.4, .95, -2.6, 6.2, .14, 2.6); for (const [x, z] of [[2.6, -3.6], [8.2, -3.6], [2.6, -1.6], [8.2, -1.6]] as const) b.block('#4a3226', x, 0, z, .16, .95, .16);
  b.block('#6b8f4b', 5.4, 1.09, -2.6, 6, .05, 2.4);
  if (e.ouverts.includes('tribune')) { for (let i = 0; i < 4; i++) b.block('#b9b4a6', 3.8, 1.12, -2.5 - i * .24, 2.4, .2 + i * .2, .24); b.block('#454b57', 3.8, 2.3, -2.9, 2.5, .08, 1.3).block('#8b949c', 2.7, 1.1, -3.4, .08, 1.2, .08).block('#8b949c', 4.9, 1.1, -3.4, .08, 1.2, .08); poser(scene, plaque(e.noms.tribune, 2.4, .4, c1, encre), 3.8, 2.55, -2.24); }
  b.block('#a4573f', 6, 1.12, -2.9, 1.1, .8, .8).add('prism', '#454b57', 6, 1.92, -2.9, 1.3, .4, 1).block('#f7f3e8', 6, 1.3, -2.49, .7, .3, .04); poser(scene, plaque(e.noms.buvette, 1.2, .26), 6, 1.98, -2.36);
  b.block('#23282b', 7.6, 1.75, -2.9, 1.3, .8, .12).block('#8b949c', 7.2, 1.1, -2.9, .08, .7, .08).block('#8b949c', 8, 1.1, -2.9, .08, .7, .08); poser(scene, textPlane('2 - 1', 1, .42, { bg: '#23282b', fg: '#ffc72c' }), 7.6, 2.05, -2.82); poser(scene, plaque(e.noms.tableau, 1.3, .24), 7.6, 2.68, -2.82);
  // Panneaux du bord de terrain
  const vus = Math.min(8, Math.max(e.panneaux.length + 1, 6), Math.max(1, e.places));
  for (let i = 0; i < vus; i++) { const x = -6.9 + (i % 4) * 4, z = i < 4 ? 1.5 : 3.5; b.block('#4a5055', x, 0, z, 3.7, 1.02, .1); poser(scene, plaque(e.panneaux[i], 3.6, .86, i % 2 ? '#f7f3e8' : c1, i % 2 ? '#16201a' : encre), x, .54, z + .07); }
  scene.add(b.mesh());
  poser(scene, textPlane('NOS PARTENAIRES', 5.4, .66, { bg: c1, fg: encre }), -2.4, 4.5, -5.35);
  return {
    scene, at: { poitrine: [-6.2, 4.3, -2.2], dos: [-2.9, 4.3, -2.2], short: [.1, 3.1, -2.2], tribune: [3.8, 3.2, -2.6], buvette: [6, 2.75, -1.7], tableau: [7.8, 3.3, -3], panneau: [-.9, 1.3, 3.5] },
    vues: { salle: { t: [.5, 1.4, -.6], az: .26, el: .44, p: 20, l: 27 }, poitrine: { t: [-6.2, 2.4, -2.2], az: .2, el: .2, p: 5.6, l: 11 }, dos: { t: [-2.9, 2.4, -2.2], az: .2, el: .2, p: 5.6, l: 11 }, short: { t: [.1, 1.9, -2.2], az: .2, el: .2, p: 5, l: 10 }, tribune: { t: [3.8, 1.9, -2.6], az: .2, el: .3, p: 5, l: 10 }, buvette: { t: [6, 1.7, -2.6], az: .2, el: .3, p: 4, l: 9 }, tableau: { t: [7.6, 2, -2.8], az: .15, el: .25, p: 4, l: 9 }, panneau: { t: [-.9, .7, 2], az: .15, el: .36, p: 15, l: 22 } },
    update() { /* rien ne bouge ici */ },
    liberer() { liberer(scene); },
  };
}

/* ---------- La salle de presse : présentation d'une recrue ---------- */
export interface EtatPresse { moi: { traits: Traits; habit: Habit }; graine: number; couleurs: Deux; nom: string; numero: number; peau: string; cheveux: string; sponsors: string[]; photographes: number }
export function creerPresse(e: EtatPresse): MondeSalle {
  const { scene, b } = depart(e.couleurs, '#23292f', 9), [c1, c2] = e.couleurs, r = hasard(e.graine);
  piece(b, 13, 10, e.couleurs, '#7d868d', ['#59626a', '#535c64']);
  b.block('#565e66', 0, 0, -2.6, 7, .35, 2.6).block(c1, 0, .35, -4.2, 7.4, 3.5, .15).block(c2, 0, .35, -4.1, 7.4, .2, .1);
  const logos = e.sponsors.length ? e.sponsors : [e.nom];
  for (let i = 0; i < 12; i++) poser(scene, textPlane(logos[i % logos.length]!, 1.55, .42, i % 2 ? { bg: '#f7f3e8', fg: '#16201a' } : { bg: c2, fg: clair(c2) ? '#16201a' : '#fff' }), -2.7 + (i % 4) * 1.8, 1.2 + Math.floor(i / 4) * .95, -4.1);
  scene.add(b.mesh());
  const gens = new People(2 + e.photographes, r, 1.45), j = gens.dress(0, { shirt: c1, shorts: c2, skin: e.peau, hair: e.cheveux, socks: c1 }), moi = gens.a[1]!, vrai = personnage(e.moi.traits, e.moi.habit, e.couleurs);
  Object.assign(j, { on: true, x: -.75, y: .35, z: -2.3 }); moi.on = false; vrai.g.scale.setScalar(1.45); poser(scene, vrai.g, .95, .35, -2.4, -.15);
  for (let i = 0; i < e.photographes; i++) { const q = gens.dress(2 + i, { shirt: choix(['#4c5a68', '#5a4a3b', '#3a4a40', '#2c333b'], r) }); /* De part et d'autre, l'allée du milieu reste libre. */ const k = Math.floor(i / 2); Object.assign(q, { on: true, x: (i % 2 ? 1 : -1) * (3 + (k % 2) * 1.1), z: -1.6 + k * 1.05 }); q.h = Math.atan2(-.2 - q.x, -2.4 - q.z); }
  scene.add(gens.g);
  const m = maillot(e.numero, e.nom, e.couleurs); m.scale.setScalar(1.25); poser(scene, m, -.72, 2.05, -1.72);
  const face = new T.PointLight('#fff3dc', 34, 16, 1.5); face.position.set(0, 4.2, 1.6); scene.add(face);
  const eclair = new T.PointLight('#ffffff', 0, 16, 1.4); scene.add(eclair);
  let prochain = .5, vif = 0;
  return {
    scene, at: { joueur: [-.75, 3.4, -2.3] }, vues: { salle: { t: [0, 1.7, -2.4], az: .16, el: .2, p: 7.4, l: 14 }, large: { t: [0, 1.4, -1.6], az: .42, el: .34, p: 12, l: 19 } },
    update(dt, t) {
      gens.update(t); m.rotation.z = Math.sin(t * 1.5) * .03;
      prochain -= dt; vif = Math.max(0, vif - dt * 7);
      if (prochain <= 0) { prochain = .35 + r() * 1.3; vif = 1; eclair.position.set(-3 + r() * 6, 2.6, .8); }
      eclair.intensity = vif * 42;
    },
    liberer() { liberer(scene); },
  };
}

/* ---------- La fête : titre ou montée ---------- */
export interface EtatFete { graine: number; couleurs: Deux; bandeau: string; joueurs: { peau: string; cheveux: string }[]; public: number }
export function creerFete(e: EtatFete): MondeSalle {
  const scene = new T.Scene(), b = new Builder(), [c1, c2] = e.couleurs, r = hasard(e.graine);
  lumieres(scene, '#1c2a3a', 2.2, 17);
  for (let i = 0; i < 9; i++) b.block(i % 2 ? '#5f9447' : '#6aa04f', -18 + i * 4.5, -.2, 1, 4.5, .2, 22);
  // La tribune derrière, pleine
  const places: T.Vector3[] = [];
  for (let k = 0; k < 6; k++) { b.block(k % 2 ? '#a9a59a' : '#b9b4a6', 0, 0, -7.5 - k * 1.2, 34, .7 + k * .8, 1.2); for (let i = 0; i < 38; i++) places.push(new T.Vector3(-16.4 + i * .89 + (r() - .5) * .2, .7 + k * .8, -7.5 - k * 1.2)); }
  b.block(c1, 0, 0, -6.6, 34, .9, .12).block(c2, 0, .9, -6.6, 34, .12, .12);
  b.block(c1, 0, 0, -1.8, 9, .55, 3.2).block(c2, 0, .55, -1.8, 9, .06, 3.2);
  // La coupe
  b.block('#3b2a1c', 0, 0, 1.4, .9, 1, .9).add('cyl', '#e6b93d', 0, 1.35, 1.4, .18, .7, .18).add('cone', '#e6b93d', 0, 1.98, 1.4, 1, .9, 1, .78, Math.PI).add('ball', '#fff3c4', 0, 2.35, 1.4, .55, .2, .55);
  scene.add(b.mesh());
  poser(scene, textPlane(e.bandeau.toUpperCase(), 12, 1.15, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), 0, 5.5, -5.4);
  const foule = crowd(places, e.couleurs, r, 1.3); foule.fill(places.length * clamp(e.public, .25, 1)); scene.add(foule.g);
  const gens = new People(e.joueurs.length, r, 1.55);
  e.joueurs.forEach((j, i) => { const q = gens.dress(i, { shirt: c1, shorts: c2, skin: j.peau, hair: j.cheveux, socks: c1 }), rang = i < 6 ? 0 : 1; Object.assign(q, { on: true, x: (rang ? -3.6 : -4) + (i - rang * 6) * 1.55, y: rang ? 0 : .6, z: rang ? .1 : -2, up: r() < .75 ? 1 : 0, h: (r() - .5) * .5 }); });
  scene.add(gens.g);
  const N = 260, conf = new T.InstancedMesh(new T.PlaneGeometry(.2, .13), new T.MeshBasicMaterial({ side: T.DoubleSide }), N), o = new T.Object3D(), col = new T.Color();
  const pluie = Array.from({ length: N }, (_, i) => { conf.setColorAt(i, col.set([c1, c2, '#ffc72c', '#ffffff'][i % 4]!)); return { x: -10 + r() * 20, y: r() * 11, z: -5 + r() * 9, v: .9 + r() * 1.1, p: r() * 6 }; });
  conf.frustumCulled = false; scene.add(conf);
  return {
    scene, at: {}, vues: { salle: { t: [0, 1.9, -1.4], az: .3, el: .22, p: 11, l: 21 }, large: { t: [0, 2, -3], az: -.35, el: .34, p: 20, l: 32 } },
    update(dt, t) {
      gens.update(t);
      pluie.forEach((q, i) => { q.y -= q.v * dt; if (q.y < 0) q.y = 11; o.position.set(q.x + Math.sin(t + q.p) * .5, q.y, q.z); o.rotation.set(t * 2 + q.p, t + q.p, q.p); o.updateMatrix(); conf.setMatrixAt(i, o.matrix); });
      conf.instanceMatrix.needsUpdate = true;
    },
    liberer() { liberer(scene); },
  };
}
