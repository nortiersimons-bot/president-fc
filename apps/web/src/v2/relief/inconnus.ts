/** La journée de détection : trente inconnus en chasuble courent, jonglent, puis jouent. Leur niveau se voit à leur façon de faire. */
import type { Exo } from '@president-fc/engine';
import { Builder, C, goTo, hasard, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { poser } from './salles.ts';

export interface EtatInconnus { graine: number; couleurs: [string, string]; club: string; joueurs: { peau: string; cheveux: string; vu: Record<Exo, number> }[] }
export interface MondeInconnus { scene: T.Scene; vues: Record<string, Vue>; tete: (n: number) => V3 | null; regler: (exo: Exo | 'fin', choisis: number[]) => void; update: (dt: number, t: number) => void; liberer: () => void }
const S = 1.3, CHASUBLES = ['#f2a01f', '#e6e94a', '#58b6e8'];

export function creerInconnus(e: EtatInconnus): MondeInconnus {
  const scene = new T.Scene(), r = hasard(e.graine), b = new Builder(), ciel = '#bcd9e6', n = e.joueurs.length;
  scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 60, 130); scene.add(new T.HemisphereLight('#f2f7f9', '#5c7a44', 1.5));
  const s = new T.DirectionalLight('#fff1d2', 2.6); s.position.set(-14, 24, 14); s.castShadow = true; s.shadow.mapSize.set(1536, 1536); Object.assign(s.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 1, far: 70 }); s.shadow.bias = -.0008; s.shadow.normalBias = .04; scene.add(s);
  b.block('#6ea24e', 0, -.2, 0, 140, .2, 110); for (let i = -7; i < 7; i++) b.block(i % 2 ? '#66a04b' : '#5c9643', i * 4 + 2, -.005, 0, 4, .01, 36);
  for (const z of [-17, 17]) b.block('#f0f1e8', 0, .008, z, 52, .008, .14); for (const x of [-26, 26, 0]) b.block('#f0f1e8', x, .008, 0, .14, .008, 34);
  for (let i = 0; i < 24; i++) b.add('ball', C.leaf[Math.floor(r() * 4)]!, -42 + i * 3.6, 2.2, -25 - r() * 4, 4, 4.4 + r() * 2, 3.4);
  // La table des inscriptions, les sacs, les parents
  b.block('#8a6240', -6, .85, -19, 3.4, .1, 1).block(e.couleurs[0], -6, .2, -18.48, 3.4, .65, .03); for (const x of [-7.5, -4.5]) b.block('#5b4630', x, 0, -19, .1, .85, .8); for (let i = 0; i < 4; i++) b.add('box', '#f7f4ea', -7 + i * .7, .92, -19, .3, .02, .42, r());
  for (let i = 0; i < 14; i++) b.add('box', ['#2c3440', '#7c2d33', '#355e4b', '#c9a44c'][i % 4]!, 1 + i * .95, .25, -18.6 + r() * .5, .7, .45, .4, r());
  scene.add(b.mesh()); poser(scene, textPlane(`${e.club.toUpperCase()} CHERCHE DES JOUEURS`, 11, 1.1, { bg: e.couleurs[0], fg: '#fff' }), 6, 1.7, -20.4);
  const gens = new People(n + 7, r, S, true); scene.add(gens.g);
  e.joueurs.forEach((j, i) => gens.dress(i, { shirt: CHASUBLES[i % 3]!, shorts: '#2b333c', skin: j.peau, hair: j.cheveux }));
  for (let i = n; i < n + 7; i++) { const q = gens.dress(i, i === n ? { shirt: e.couleurs[0], shorts: '#20262e' } : { shirt: ['#3a4550', '#8c5b3a', '#7c2d33', '#c9a44c'][i % 4]!, shorts: '#2c3440' }); Object.assign(q, i === n ? { on: true, x: 0, z: 14, h: Math.PI } : { on: true, x: -20 + (i - n) * 2.6 + (i > n + 3 ? 24 : 0), z: -20 + r(), h: 0 }); }
  const decor = new Map<Exo, T.Mesh>(), d1 = new Builder(), d3 = new Builder();
  for (let i = 0; i < 6; i++) for (const x of [-13, 13]) d1.add('cone', '#f08a1c', x, .25, -11 + i * 4.6 + 1.6, .5, .5, .5); d1.block('#f0f1e8', 13, .01, .5, .16, .01, 27);
  for (const z of [-11, 0, 11]) { for (const x of [-12, 12]) { d3.block('#fff', x, 0, z - 1.4, .12, 1.2, .12).block('#fff', x, 0, z + 1.4, .12, 1.2, .12).block('#fff', x, 1.2, z, .12, .12, 2.9); for (const q of [-4.8, 4.8]) d3.add('cone', '#f08a1c', x, .2, z + q, .4, .4, .4); } }
  decor.set('course', d1.mesh()); decor.set('match', d3.mesh()); for (const m of decor.values()) { m.visible = false; scene.add(m); }
  const gBalle = new T.IcosahedronGeometry(.2, 1), mBalle = new T.MeshStandardMaterial({ color: '#fbfaf3', roughness: .5 }), balles = Array.from({ length: n }, () => { const m = new T.Mesh(gBalle, mBalle); m.castShadow = true; m.visible = false; scene.add(m); return m; });
  const anneaux = Array.from({ length: 5 }, () => { const m = new T.Mesh(new T.RingGeometry(.85, 1.1, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffd23f' })); m.visible = false; scene.add(m); return m; });
  let exo: Exo | 'fin' | null = null, choisis: number[] = [], t0 = 0; const porteur = [0, 0, 0], passe = [0, 0, 0], loin = new Float32Array(n);
  const place = (i: number): [number, number] => [-13.5 + (i % 6) * 5.4, -11 + Math.floor(i / 6) * 5.5];
  return {
    scene, vues: { course: { t: [0, .4, 1.5], az: .12, el: .62, p: 31, l: 52 }, ballon: { t: [0, .4, .4], az: .1, el: .66, p: 31, l: 50 }, match: { t: [0, .4, 0], az: .1, el: .72, p: 30, l: 52 }, fin: { t: [0, .6, 0], az: 0, el: .42, p: 27, l: 42 } },
    tete: (k) => { const q = k <= n ? gens.a[k - 1] : undefined; return q ? [q.x, 3, q.z] : null; },
    regler(x, c) { choisis = c; if (x === exo) return; exo = x; t0 = -1; for (const [k, m] of decor) m.visible = k === x; balles.forEach((m, i) => { m.visible = x === 'ballon' || (x === 'match' && i < 3); }); },
    update(dt, t) {
      if (t0 < 0) t0 = t; const u = t - t0, A = gens.a;
      e.joueurs.forEach((j, i) => {
        const q = A[i]!, v = j.vu; q.on = true; q.y = 0; q.up = 0;
        if (exo === 'course') {
          const vague = Math.floor(i / 6), voie = i % 6, z = -11 + voie * 4.6 + 1.6, P = 17, w = (((u - vague * 2.6) % P) + P) % P, vit = 4.6 + v.course * 6.4, T1 = 27 / vit; if (u < vague * 2.6) { goTo(q, -14.4 - vague * 1.5, z, 7, dt); if (!q.v) q.h = Math.PI / 2; return; }
          if (w < T1) { q.x = -13.5 + vit * w; q.z = z; q.v = vit; q.h = Math.PI / 2; } else if (w < P - 5.2) { const k = (w - T1) / Math.max(.1, P - 5.2 - T1), bord = z < .5 ? -14.6 - voie * .2 : 15 + voie * .2; if (k < .16) { q.x = 13.6 + k * 8; q.z = z + (bord - z) * (k / .16); } else { q.x = 14.9 - (k - .16) / .84 * 30; q.z = bord; } q.v = 2.4; q.h = k < .16 ? (bord < 0 ? Math.PI : 0) : -Math.PI / 2; } else { if (goTo(q, -14.4 - vague * 1.1, z, 9, dt)) q.h = Math.PI / 2; }
        } else if (exo === 'ballon') {
          const [x, z] = place(i), touches = 1 + Math.round(v.ballon * 10), rythme = .62, dur = touches * rythme, P = dur + 2.2, w = (u * 1 + i * .37) % P, m = balles[i]!;
          if (u < 1.2) { goTo(q, x, z, 12, dt); m.position.set(q.x, .2, q.z + .5); return; }
          if (w < dur) { goTo(q, x, z, 3, dt); if (!q.v) q.h = 0; const h = (w % rythme) / rythme; m.position.set(q.x + Math.sin(w * 5 + i) * (1 - v.ballon) * .3, .75 + Math.sin(h * Math.PI) * .95, q.z + .55); loin[i] = i * 2.4; }
          else { const k = Math.min(1, (w - dur) / .5), dx = Math.sin(loin[i]!) * 1.9, dz = Math.cos(loin[i]!) * 1.6; if (w - dur < 1.3) { m.position.set(x + dx * k, .2 + Math.max(0, .55 - k * .8), z + .55 + dz * k); goTo(q, x + dx * .8, z + dz * .8, 3.4, dt); } else { goTo(q, x, z, 4, dt); m.position.set(q.x, .2, q.z + .55); } }
        } else if (exo === 'match') {
          const T3 = Math.floor(i / 10), k = i % 10, eq = k < 5 ? 1 : -1, z0 = (T3 - 1) * 11, L = [[-10.6, 0], [-5, -2.8], [-5, 2.8], [1, -2], [4, 1.8]] as const, base = L[k % 5]!, m = balles[T3]!;
          if (porteur[T3] === k) { goTo(q, eq * 9, z0 + Math.sin(t * .8 + i) * 3, 2.4 + v.match * 3.4, dt); }
          else { const suit = .3 + v.match * .45; goTo(q, base[0] * eq + (m.position.x - base[0] * eq) * suit * .5, z0 + base[1] + (m.position.z - z0) * suit * .55, 1.6 + v.match * 3, dt); }
        } else { const rang = Math.floor(i / 10), k = i % 10; if (goTo(q, -11.2 + k * 2.5, 2 - rang * 3, 7, dt)) q.h = 0; if (choisis.includes(i + 1)) { q.up = 1; } }
      });
      if (exo === 'match') for (let T3 = 0; T3 < 3; T3++) {
        const p = A[T3 * 10 + porteur[T3]!]!, m = balles[T3]!, tx = p.x + Math.sin(p.h) * .8, tz = p.z + Math.cos(p.h) * .8, dx = tx - m.position.x, dz = tz - m.position.z, d = Math.hypot(dx, dz), pas = Math.min(d, 15 * dt); if (d > .01) { m.position.x += dx / d * pas; m.position.z += dz / d * pas; } m.position.y = .2;
        if ((passe[T3]! -= dt) < 0) { const moi = e.joueurs[T3 * 10 + porteur[T3]!]!, bon = r() < .35 + moi.vu.match * .6, eq = porteur[T3]! < 5 ? 0 : 5, l = Array.from({ length: 5 }, (_, k) => (bon ? eq : 5 - eq) + k).filter((k) => k !== porteur[T3]); let somme = l.reduce((a, k) => a + .12 + e.joueurs[T3 * 10 + k]!.vu.match ** 2, 0) * r(), c = l[0]!; for (const k of l) { somme -= .12 + e.joueurs[T3 * 10 + k]!.vu.match ** 2; if (somme <= 0) { c = k; break; } } porteur[T3] = c; passe[T3] = .8 + e.joueurs[T3 * 10 + c]!.vu.match * 2.4 * r() + .3; }
      }
      anneaux.forEach((m, i) => { const k = choisis[i]; m.visible = !!k; if (k) m.position.set(A[k - 1]!.x, .03, A[k - 1]!.z); });
      gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
