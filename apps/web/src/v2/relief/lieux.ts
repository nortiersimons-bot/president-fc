/** Deux autres lieux en relief : le vestiaire et la région. */
import { Builder, C, choix, clair, clamp, hasard, liberer, melange, solid, T, type V3, type Vue } from './kit.ts';

export function lumieres(scene: T.Scene, fond: string, force: number, portee: number): void {
  scene.background = new T.Color(fond);
  const h = new T.HemisphereLight('#f2eee2', '#6b6250', 1.5), s = new T.DirectionalLight('#fff0d4', force);
  s.position.set(12, 26, 16); s.castShadow = true; s.shadow.mapSize.set(1536, 1536);
  Object.assign(s.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 1, far: 80 });
  s.shadow.bias = -.0005; s.shadow.normalBias = .03;
  scene.add(h, s);
}
export function maillot(n: number, nom: string, [c1, c2]: [string, string]): T.Mesh {
  const c = document.createElement('canvas'); c.width = 128; c.height = 140;
  const x = c.getContext('2d')!;
  x.fillStyle = c1; x.beginPath(); x.moveTo(38, 8); x.quadraticCurveTo(64, 26, 90, 8);
  for (const [a, b] of [[126, 34], [110, 62], [98, 54], [98, 136], [30, 136], [30, 54], [18, 62], [2, 34]] as const) x.lineTo(a, b);
  x.closePath(); x.fill(); x.strokeStyle = c2; x.lineWidth = 4; x.stroke();
  x.fillStyle = clair(c1) ? '#16201a' : '#fff'; x.textAlign = 'center';
  x.font = "700 62px 'Barlow Condensed',sans-serif"; x.fillText(String(n), 64, 112);
  x.font = "600 17px 'Barlow Condensed',sans-serif"; x.fillText(nom.toUpperCase().slice(0, 10), 64, 50, 66);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return new T.Mesh(new T.PlaneGeometry(1.15, 1.26), new T.MeshStandardMaterial({ map: t, alphaTest: .4, roughness: .9 }));
}

export interface JoueurVestiaire { id: string; nom: string; num: number; moral: number; peau: string; cheveux: string; blesse: boolean }
export interface MondeVestiaire { scene: T.Scene; at: V3[]; vues: Record<string, Vue>; vueDe: (i: number) => Vue; choisir: (i: number) => void; lier: (l: [number, number, 1 | -1][]) => void; update: (dt: number, t: number) => void; liberer: () => void }
export const PLACES_VESTIAIRE = 18;
const NORD = 11;

export function creerVestiaire(joueurs: JoueurVestiaire[], couleurs: [string, string], niveau: number, etat: number): MondeVestiaire {
  const scene = new T.Scene(), [c1, c2] = couleurs, u = (1 - etat / 100) * .55;
  lumieres(scene, '#2a2622', 2.1, 13);
  const mur = melange(niveau === 0 ? '#cfc6ae' : niveau === 1 ? '#e9e3d2' : '#f3f1ea', '#8d8468', u), bois = niveau === 2 ? '#c69a66' : '#a87b4f', b = new Builder();
  const [d1, d2] = niveau === 2 ? ['#d8d6cf', '#cbc9c2'] : ['#b8b2a2', '#aaa493'];
  for (let i = 0; i < 18; i++) for (let j = 0; j < 14; j++) b.block(melange((i + j) % 2 ? d1 : d2, '#7d745c', u * .7), -8.5 + i, -.1, -6.5 + j, .98, .1, .98);
  b.block(mur, 0, 0, -7.2, 18, 5, .3).block(mur, -9.2, 0, 0, .3, 5, 14.6).block(c1, 0, 1.9, -7.02, 18, .35, .06).block(c1, -9.02, 1.9, 0, .06, .35, 14.4).block(c2, 0, 2.3, -7.02, 18, .1, .06).block(c2, -9.02, 2.3, 0, .06, .1, 14.4);
  b.block(bois, 0, .75, -6.2, 16.8, .16, 1.1).block(bois, -8.2, .75, .9, 1.1, .16, 12);
  for (let x = -7.8; x <= 8.2; x += 2.6) b.block('#555', x, 0, -6.2, .12, .75, .8);
  for (let z = -4; z <= 6.6; z += 2.4) b.block('#555', -8.2, 0, z, .8, .75, .12);
  b.block(C.wood, 0, 3.5, -7, 16.8, .2, .12).block(C.wood, -9, 3.5, .9, .12, .2, 12);
  // tableau tactique, table de soins, ballons
  b.block('#54606a', 6.4, 0, 4.2, .1, 2.8, .1).block('#54606a', 8.4, 0, 3.2, .1, 2.8, .1).block('#3b7a45', 7.4, 1.2, 3.7, 2.7, 1.8, .12, .46).block('#c7d2cc', 1.6, 1, 1.4, 3.4, .22, 1.4).block('#6b757c', .3, 0, 1.4, .14, 1, 1.1).block('#6b757c', 2.9, 0, 1.4, .14, 1, 1.1);
  for (const [x, z] of [[4.6, -1.6], [5.3, -1.2], [4.9, -.8]] as const) b.add('ball', '#f4f1e6', x, .3, z, .6, .6, .6);
  scene.add(b.mesh());
  const gens: T.Mesh[] = [], at: V3[] = [], sol: { x: number; z: number; n: boolean }[] = [];
  joueurs.slice(0, PLACES_VESTIAIRE).forEach((p, i) => {
    const n = i < NORD, x = n ? -7.5 + i * 1.5 : -8, z = n ? -6 : -3.9 + (i - NORD) * 1.6, ry = n ? 0 : Math.PI / 2, f = new Builder(), sk = p.peau;
    const sl = p.moral < 45 ? .5 : p.moral > 75 ? -.08 : .15;
    f.block('#fff', 0, .9, .1, .62, .32, .5).add('box', p.blesse ? '#5d6872' : c1, 0, 1.62, .04 + sl * .3, .72, .95, .4, 0, sl).add('sph', sk, 0, 2.38 - sl * .1, .1 + sl * .75, .5, .54, .5).add('sph', p.cheveux, 0, 2.53 - sl * .1, .03 + sl * .75, .54, .4, .54);
    for (const s of [-1, 1]) f.add('box', '#1c1512', s * .1, 2.38 - sl * .12, .36 + sl * .75, .06, .07, .03).add('box', sk, s * .17, .98, .55, .22, .22, .85).add('box', c1, s * .17, .45, .95, .2, .85, .22).add('box', '#1d1f22', s * .17, .08, 1.06, .22, .16, .46).add('box', sk, s * .44, 1.45, .28 + sl * .4, .17, .75, .2, 0, -.75);
    if (p.blesse) f.add('box', '#f4f4f0', .17, .62, .97, .27, .3, .3);
    const m = f.mesh(); m.position.set(x, 0, z); m.rotation.y = ry; scene.add(m); gens.push(m);
    const t = maillot(p.num, p.nom, couleurs); t.position.set(n ? x : -8.95, 3.05, n ? -6.93 : z); t.rotation.y = ry; scene.add(t);
    at.push([x, 3.9, z]); sol.push({ x, z, n });
  });
  const anneau = new T.Mesh(new T.RingGeometry(.78, .98, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd23f' }));
  anneau.visible = false; scene.add(anneau);
  const liens = new T.Group(); scene.add(liens);
  return {
    scene, at, vues: { equipe: { t: [-1.4, 1.5, -1.8], az: .74, el: .8, p: 21, l: 32 } },
    vueDe: (i) => ({ t: [sol[i]!.x + (sol[i]!.n ? 0 : .6), 1.9, sol[i]!.z + (sol[i]!.n ? .4 : 0)], az: sol[i]!.n ? .35 : 1.15, el: .24, p: 5.6, l: 10 }),
    choisir(i) { anneau.visible = i >= 0 && i < sol.length; const s = sol[i]; if (s) anneau.position.set(s.x + (s.n ? 0 : .6), .03, s.z + (s.n ? .6 : 0)); },
    lier(l) {
      liberer(liens); liens.clear();
      for (const [a, c, k] of l) {
        if (!at[a] || !at[c]) continue;
        const A = new T.Vector3(...at[a]!).setY(1.9), B = new T.Vector3(...at[c]!).setY(1.9), mid = A.clone().lerp(B, .5).lerp(new T.Vector3(2, 1.6, 3), .25 + A.distanceTo(B) * .045);
        liens.add(new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(A, mid, B), 28, .075, 6), new T.MeshBasicMaterial({ color: k > 0 ? '#5fe06a' : '#ff4b3a', depthTest: false, toneMapped: false })));
      }
    },
    update(_dt, t) { gens.forEach((m, i) => { m.position.y = Math.sin(t * 1.7 + i) * .012; m.scale.y = 1 + Math.sin(t * 1.7 + i) * .008; }); anneau.scale.setScalar(1 + Math.sin(t * 4) * .05); },
    liberer() { liberer(scene); },
  };
}

/* ---------- La région : cases d'influence ---------- */
export interface ClubRegion { id: string; nom: string; q: number; r: number; force: number; couleur: string; moi: boolean; grand: boolean }
interface Case { q: number; r: number; x: number; z: number; h: number; col: T.Color; cur: T.Color; init: boolean; lift: number; wait: number; club: ClubRegion | null; village: string | null; a: ClubRegion | null; f: number }
export interface MondeRegion {
  scene: T.Scene; vues: Record<string, Vue>;
  at: (q: number, r: number) => V3;
  /** Cases et villages où notre club compte le plus. */
  bilan: () => { cases: number; villages: string[] };
  forces: (l: ClubRegion[]) => void;
  /** Une onde part de notre club après une action. */
  onde: () => void;
  update: (dt: number, t: number) => void; liberer: () => void;
}
export const RAYON = 9;

export function creerRegion(clubs0: ClubRegion[], villages: { q: number; r: number; nom: string }[], graine: number): MondeRegion {
  let clubs = clubs0;
  const scene = new T.Scene(), r = hasard(graine), cases: Case[] = [];
  lumieres(scene, '#9fb7bd', 2.6, 26);
  const base = ['#8ba458', '#97ab5c', '#b7ad62', '#7f9a4e', '#a3b265'];
  for (let q = -RAYON; q <= RAYON; q++) for (let s = Math.max(-RAYON, -q - RAYON); s <= Math.min(RAYON, -q + RAYON); s++) {
    const x = (q + s / 2) * 1.76, z = s * 1.525;
    cases.push({ q, r: s, x, z, h: .5 + (Math.sin(x * .5 + 1) + Math.cos(z * .6)) * .14 + r() * .12, col: new T.Color(choix(base, r)), cur: new T.Color(), init: false, lift: 0, wait: 0, club: null, village: null, a: null, f: 0 });
  }
  const trouver = (q: number, s: number) => cases.find((c) => c.q === q && c.r === s);
  for (const c of clubs) { const k = trouver(c.q, c.r); if (k) k.club = c; }
  for (const v of villages) { const k = trouver(v.q, v.r); if (k && !k.village) k.village = v.nom; }
  const mesh = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6).translate(0, .5, 0), new T.MeshStandardMaterial({ roughness: .9, flatShading: true }), cases.length);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  const dessous = new Builder();
  dessous.add('hex', '#6d5a41', 0, -.9, 0, 35, 1.7, 35, Math.PI / 2).add('box', '#8aa5ac', 0, -2.4, 0, 400, 1, 400);
  scene.add(dessous.mesh(solid, false));
  const b = new Builder();
  for (const c of cases) {
    const y = c.h, n = c.club ? (c.club.grand || c.club.moi ? 9 : 6) : c.village ? 4 : 0;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + c.q, d = .22 + i * .075, h = .16 + r() * .14 + (c.club?.grand ? .14 : 0), X = c.x + Math.cos(a) * d, Z = c.z + Math.sin(a) * d;
      b.block(['#a4573f', '#d8d2c2', '#8d4a38'][i % 3]!, X, y, Z, .22, h, .2, a).add('prism', '#5b3a33', X, y + h, Z, .26, .13, .25, a);
    }
    if (n >= 4) b.block('#b9ad98', c.x + .1, y, c.z + .05, .14, .5, .14).add('cone', '#3f4653', c.x + .1, y + .68, c.z + .05, .2, .36, .2, .78);
    if (c.club) b.block('#e8e2cf', c.x + .1, y, c.z - .55, .07, 1.7, .07).block(c.club.couleur, c.x + .45, y + 1.25, c.z - .55, .65, .42, .04);
    else if (!c.village && r() < .34) for (let i = 0; i < 4; i++) { const s = .24 + r() * .2; b.add('rock', choix(C.leaf, r), c.x + (r() - .5) * 1.1, y + s * .5, c.z + (r() - .5) * 1.1, s, s * 1.3, s); }
  }
  scene.add(b.mesh());
  const m = new T.Matrix4(), teinte = new T.Color(), tc = new T.Color();
  const calculer = () => {
    for (const c of cases) {
      let best: ClubRegion | null = null, bv = 0, second = 0;
      for (const k of clubs) {
        const o = trouver(k.q, k.r); if (!o) continue;
        const d = Math.hypot(o.x - c.x, o.z - c.z) / 1.76, v = k.force / (1 + d * d * .32);
        if (v > bv) { second = bv; bv = v; best = k; } else second = Math.max(second, v);
      }
      c.a = bv > .9 ? best : null; c.f = clamp(((bv - second) / bv) * 1.6 + .25);
    }
  };
  calculer();
  return {
    scene, vues: { region: { t: [.6, 0, .4], az: .3, el: .86, p: 25, l: 40 } },
    at: (q, s) => { const c = trouver(q, s); return c ? [c.x + .1, c.h + 2.1, c.z - .3] : [0, 0, 0]; },
    bilan: () => { const l = cases.filter((c) => c.a?.moi); return { cases: l.length, villages: l.flatMap((c) => (c.village ? [c.village] : [])) }; },
    forces(l) { clubs = l; calculer(); },
    onde() { const o = clubs.find((c) => c.moi), k = o && trouver(o.q, o.r); if (k) for (const c of cases) { const d = Math.hypot(k.x - c.x, k.z - c.z) / 1.76; if (d < 4) { c.lift = 1.1; c.wait = d * .16; } } },
    update(dt) {
      cases.forEach((c, i) => {
        if (c.wait > 0) c.wait -= dt; else c.lift = Math.max(0, c.lift - dt * 1.3);
        const l = c.wait > 0 ? 0 : Math.sin((c.lift / 1.1) * Math.PI) * .8;
        teinte.copy(c.col); if (c.a) teinte.lerp(tc.set(c.a.couleur), c.f * .72);
        if (!c.init) { c.cur.copy(teinte); c.init = true; } else if (!(c.wait > 0)) c.cur.lerp(teinte, Math.min(1, dt * 4));
        m.makeScale(.985, c.h + l * .6, .985).setPosition(c.x, 0, c.z); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.cur);
      });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    liberer() { liberer(scene); },
  };
}
