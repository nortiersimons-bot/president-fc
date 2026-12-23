/** Trois actions filmées du bord du terrain : ce que le recruteur a ramené sur son téléphone, ou les images de la télévision. */
import type { Geste } from '@president-fc/engine';
import { Builder, C, hasard, lerp, liberer, People, T, type Perso, type V3, type Vue } from './kit.ts';
import type { Traits } from './personnage.ts';

export interface EtatExtrait { graine: number; /** Un grand stade, ou un terrain de village. */ grand: boolean; tenue: [string, string]; autre: [string, string]; lui: Traits; geste: Geste; ok: boolean }
export interface MondeExtrait { scene: T.Scene; vues: Record<string, Vue>; update: (dt: number, t: number) => void; liberer: () => void }
type P2 = [number, number];
const BUT = 16.5;
const borne = (k: number) => Math.max(0, Math.min(1, k));

export function creerExtrait(e: EtatExtrait): MondeExtrait {
  const scene = new T.Scene(), r = hasard(e.graine), b = new Builder(), ciel = e.grand ? '#1f2c38' : '#b9d3df';
  scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 38, 90); scene.add(new T.HemisphereLight('#eef4f8', '#56713f', e.grand ? 1.3 : 1.55));
  const s = new T.DirectionalLight('#fff4dc', 2.5); s.position.set(-10, 17, 13); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -22, right: 22, top: 18, bottom: -18, near: 1, far: 50 }); s.shadow.bias = -.0008; s.shadow.normalBias = .04; scene.add(s);
  b.block('#5c9446', 0, -.2, 0, 100, .2, 70); for (let i = -6; i < 5; i++) b.block(i % 2 ? '#5f9a49' : '#558f3f', i * 4 + 2.5, -.005, 0, 4, .01, 44);
  const trait = (x: number, z: number, w: number, d: number) => b.block('#eef0e6', x, .008, z, w, .008, d);
  trait(BUT, 0, .12, 44); trait(0, 0, .12, 40.3); trait(BUT / 2, -20.15, BUT, .12); trait(BUT / 2, 20.15, BUT, .12); trait(11, 0, .12, 18.3); trait(13.75, -9.16, 5.5, .12); trait(13.75, 9.16, 5.5, .12);
  for (const q of [-3.66, 3.66]) b.add('cyl', '#fff', BUT, 1.22, q, .13, 2.44, .13); b.add('box', '#fff', BUT, 2.44, 0, .13, .13, 7.45);
  for (let i = -9; i < 10; i++) b.block('#dfe5e6', BUT + 1.5, 0, i * .4, .03, 2.1, .03); for (let i = 0; i < 6; i++) b.block('#dfe5e6', BUT + 1.5, i * .4, 0, .03, .03, 7.3);
  if (e.grand) { for (let i = 0; i < 10; i++) b.block(i % 2 ? e.tenue[0] : '#1f262c', -19 + i * 4, 0, -23, 3.9, 1, .2); for (let i = 0; i < 6; i++) for (let k = 0; k < 46; k++) if (r() < .86) b.add('ball', r() < .5 ? e.tenue[0] : ['#3a4550', '#c9b28b', '#7c2d33', '#e9e2d0'][Math.floor(r() * 4)]!, -24 + k * 1.05, 1.4 + i * .8, -25 - i * 1.2, .55, .7, .5); for (let i = 0; i < 6; i++) b.block('#4b545c', 0, 0, -25.4 - i * 1.2, 52, 1 + i * .8, 1.2); }
  else { b.block('#e6e2d6', 0, .9, -21.6, 60, .07, .07); for (let i = -14; i < 15; i++) b.block('#e6e2d6', i * 2.1, 0, -21.6, .09, .95, .09); for (let i = 0; i < 26; i++) b.add('ball', C.leaf[Math.floor(r() * 4)]!, -30 + i * 2.5, 2.4, -28 - r() * 3, 3.6, 4 + r() * 2, 3); for (let i = 0; i < 13; i++) { const x = -15 + i * 2.6 + r(), c = ['#3a4550', '#8c5b3a', '#7c2d33', '#c9a44c', '#4b6b55'][Math.floor(r() * 5)]!; b.block('#2c3440', x, 0, -22.3, .34, .8, .3).block(c, x, .8, -22.3, .5, .7, .34).add('ball', C.skin[Math.floor(r() * C.skin.length)]!, x, 1.75, -22.3, .34, .38, .34); } }
  scene.add(b.mesh());
  const gens = new People(6, r, 1.02, true); scene.add(gens.g);
  const [L, D, G, M, D2, A] = [[e.tenue, 1], [e.autre, 0], [['#ffcf3a', '#20262e'], 0], [e.tenue, 0], [e.autre, 0], [['#17191c', '#17191c'], 0]].map(([c, moi], i) => { const q = c as [string, string]; return gens.dress(i, { shirt: q[0], shorts: q[1], socks: q[0], ...(moi ? { skin: e.lui.peau, hair: e.lui.cheveux } : {}) }); }) as [Perso, Perso, Perso, Perso, Perso, Perso];
  if (e.geste === 'arret') gens.dress(0, { shirt: '#ffcf3a', shorts: '#20262e', socks: '#20262e', skin: e.lui.peau, hair: e.lui.cheveux });
  const anneau = new T.Mesh(new T.RingGeometry(.62, .78, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd23f' })); anneau.position.y = .03; scene.add(anneau);
  const balle = new T.Mesh(new T.IcosahedronGeometry(.17, 2), new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .1 })); balle.castShadow = true; scene.add(balle);
  const va = (q: Perso, a: P2, z: P2, k: number, v: number, face?: number) => { const u = borne(k); q.x = lerp(a[0], z[0], u); q.z = lerp(a[1], z[1], u); if (u > 0 && u < 1) { q.v = v; q.h = Math.atan2(z[0] - a[0], z[1] - a[1]); } else { q.v = 0; if (face !== undefined) q.h = face; } };
  const vole = (a: V3, z: V3, haut: number, k: number) => { const u = borne(k); balle.position.set(lerp(a[0], z[0], u), Math.max(.17, lerp(a[1], z[1], u) + Math.sin(u * Math.PI) * haut), lerp(a[2], z[2], u)); };
  const pied = (q: Perso, d = .55) => balle.position.set(q.x + Math.sin(q.h) * d, .17, q.z + Math.cos(q.h) * d);
  const E = Math.PI / 2, ok = e.ok;
  const joue = (t: number) => {
    for (const q of [L, D, G, M, D2, A]) { q.on = true; q.y = 0; q.up = 0; }
    va(G, [15.4, 0], [15.4, .3], t / 2, .5, -E); va(M, [-1, 9], [6, 8], t / 3, 4, E); va(D2, [3, 6.4], [9, 5.6], t / 3, 4, E); va(A, [-3, -8], [2, -7.5], t / 3, 3, E);
    if (e.geste === 'tir') {
      va(L, [1, -3.4], [7.6, -2.2], t / 1.35, 6, E); va(D, [4, 1.2], [8.6, -.5], t / 1.5, 5, -E); const but: V3 = ok ? [BUT + .5, .7, 3] : [BUT + 2, 4.6, -5.5];
      if (t < 1.35) pied(L); else { vole([8.1, .17, -2.2], but, .5, (t - 1.35) / .6); if (ok) { va(G, [15.4, .3], [15.4, 2], (t - 1.6) / .4, 4, -E); if (t > 2.1) { L.up = 1; } } }
    } else if (e.geste === 'tete') {
      va(L, [6, -4], [11.3, -.7], t / 1.45, 5, E); va(D, [8, -3.4], [11.6, .3], t / 1.5, 4, E); M.x = 11; M.z = 13; M.h = Math.PI; M.v = 0; const saut = borne(1 - Math.abs(t - 1.6) / .36), but: V3 = ok ? [BUT + .5, 1.2, -2.7] : [BUT + 2, 2.8, 4.6]; L.y = saut * (ok ? .62 : .12); D.y = saut * (ok ? .2 : .6);
      if (t < 1.6) vole([11, .17, 12.4], ok ? [11.6, 2.5, -.6] : [11.7, 2.7, .3], 2.6, (t - .3) / 1.3); else if (ok) vole([11.6, 2.5, -.6], but, .1, (t - 1.6) / .45); else vole([11.7, 2.7, .3], [5, .17, 5], 1.2, (t - 1.6) / .9); if (ok && t > 2.1) L.up = 1;
    } else if (e.geste === 'course') {
      const v = ok ? 1.7 : 2.7; va(D, [-1.2, -5.6], [ok ? 6.8 : 9.6, -5], t / 2.2, 6, E); va(L, [-3.6, -7], [ok ? 12 : 7.2, -7], t / (ok ? 2.2 : 2.6), 8, E);
      if (ok) { if (t < 2.2) balle.position.set(L.x + 1.1, .17, -7); else vole([13, .17, -7], [12.4, .8, 1.2], 1.4, (t - 2.2) / .8); } else { vole([2, .17, -7.2], [10.6, .17, -5], .1, t / v); if (t > 1.9) pied(D); }
    } else if (e.geste === 'dribble') {
      va(D, [6.6, -1], ok ? [5.4, .6] : [4.7, -1], t / 1.1, 3, -E);
      if (t < 1.1) { va(L, [-1, -1], [4, -1], t / 1.1, 5, E); pied(L); } else if (ok) { va(L, [4, -1], [6.2, -3], (t - 1.1) / .42, 6, E); if (t > 1.52) va(L, [6.2, -3], [11, -2], (t - 1.52) / 1, 7, E); pied(L); va(D, [5.4, .6], [6.6, .2], (t - 1.5) / 1.2, 2, 0); }
      else { va(L, [4, -1], [5.4, -.4], (t - 1.1) / .5, 3, E); va(D, [4.7, -1], [-1.5, -2.4], (t - 1.15) / 1.6, 6, -E); pied(D); }
    } else if (e.geste === 'passe') {
      va(L, [0, -3], [2.4, -2.6], t / .95, 3, E); va(M, [2, 7.5], [ok ? 11.4 : 9, 4.4], t / 2.1, 7, E); va(D, [6, 1.6], ok ? [7.8, 2.4] : [6.6, .4], (t - .6) / .9, 4, -E); if (t < .95) pied(L); else if (ok) { vole([2.9, .17, -2.6], [11.4, .17, 4.2], .25, (t - .95) / 1.1); if (t > 2.05) { M.x = lerp(11.4, 13.2, borne((t - 2.05) / .7)); M.v = 5; pied(M); } } else { vole([2.9, .17, -2.6], [6.4, .17, .3], .1, (t - .95) / .5); if (t > 1.5) { va(D, [6.6, .4], [0, 2.5], (t - 1.5) / 1.4, 6, -E); pied(D); } }
    } else if (e.geste === 'tacle') {
      va(L, [8.5, .4], [ok ? 5 : 6.2, ok ? -.8 : .8], t / 1.25, 5, -E); if (t < 1.25) { va(D, [-1, -1], [4.2, -.9], t / 1.25, 5, E); pied(D); }
      else if (ok) { va(L, [5, -.8], [1, 2.4], (t - 1.35) / 1.2, 5, -E); pied(L); va(D, [4.2, -.9], [6.4, -1.2], (t - 1.25) / .7, 2, -E); } else { va(D, [4.2, -.9], [11.6, -2.2], (t - 1.25) / 1.4, 7, E); pied(D); va(L, [6.2, .8], [7, .9], (t - 1.25) / .5, 1, E); }
    } else {
      // Le gardien, vu de derrière le tireur
      G.on = false; va(D, [2, -1], [7.4, -.6], t / 1.25, 6, E); const z = ok ? 2.2 : 2.9; L.h = -E; L.v = 0; const k = borne((t - (ok ? 1.4 : 1.6)) / .35); L.x = 15.4; L.z = k * (ok ? 1.9 : 1.5); L.y = Math.sin(k * Math.PI * .7) * .35; L.up = k > 0 && k < 1 ? 1 : 0; if (k > 0 && k < 1) L.v = 5;
      if (t < 1.25) pied(D); else if (t < 1.8) vole([7.9, .17, -.6], [ok ? 15.1 : BUT + .4, 1.4, z], .3, (t - 1.25) / .55); else if (ok) vole([15.1, 1.4, z], [12.4, .17, 8.4], .8, (t - 1.8) / .8);
    }
    anneau.position.x = L.x; anneau.position.z = L.z;
  };
  const vues: Record<Geste, Vue> = { tir: { t: [9.6, 1.1, -.4], az: .16, el: .2, p: 14, l: 22 }, tete: { t: [10.6, 1.3, 1.2], az: .12, el: .18, p: 13, l: 22 }, course: { t: [5.4, 1, -5.4], az: .1, el: .2, p: 15.5, l: 24 }, dribble: { t: [5.2, .9, -1.2], az: .3, el: .2, p: 9.8, l: 18 }, passe: { t: [6.4, .9, .8], az: .14, el: .3, p: 14, l: 22 }, tacle: { t: [5.2, .9, -.2], az: -.25, el: .2, p: 10.5, l: 18 }, arret: { t: [12, 1.1, 1], az: -.5, el: .16, p: 11.5, l: 20 } };
  let t = 0;
  return { scene, vues: { action: vues[e.geste] }, update(dt, tt) { t = (t + Math.min(dt, .1)) % 3.6; joue(Math.max(0, t - .25)); gens.update(tt); }, liberer() { liberer(scene); } };
}
