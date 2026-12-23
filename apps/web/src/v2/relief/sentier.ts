/** Le cap : un sentier qui monte par cinq bornes, et au départ quatre panneaux. On touche celui que l'on suivra. */
import type { Cap } from '@president-fc/engine';
import { Builder, C, clair, hasard, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatSentier { graine: number; couleurs: [string, string]; moi: Pick<Quelquun, 'traits' | 'habit'>; annees: number[]; noms: Record<Cap, string> }
export interface MondeSentier extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => Cap | null; regler: (r: { cap: Cap | null; choisi: Cap | null; etapes: boolean[] }) => void }
const L: Cap[] = ['monter', 'ecole', 'stade', 'village'], P: [number, number, number][] = [[-1.5, .35, 1.1], [1.1, .9, -1.6], [-1.2, 1.7, -4.4], [1.5, 2.6, -7.2], [-.1, 3.7, -10.2]], SOMMET: [number, number, number] = [.1, 4.55, -12.6];
export function creerSentier(e: EtatSentier): MondeSentier {
  const { scene, b } = plaine(e.graine, { portee: 26 }), r = hasard(e.graine), [c1, c2] = e.couleurs, encre = clair(c1) ? '#22282b' : '#ffffff';
  // La colline, en marches d'herbe qui se resserrent
  for (let i = 0; i < 12; i++) { const z = 2.6 - i * 1.32, h = .02 + i * i * .021 + i * .13; b.block(i % 2 ? '#8cbf5b' : '#83b653', 0, -.4, z - 1.1, 15 - i * .55, .4 + h, 2.6); } b.add('rock', '#8f9a86', -6.4, 1, -7, 3.4, 3.4, 3.2).add('rock', '#9aa592', 6.6, .9, -8.5, 3.8, 3.6, 3.4);
  const haut = (z: number) => { const i = Math.max(0, Math.min(11, Math.floor((2.6 - z + .2) / 1.32))); return .02 + i * i * .021 + i * .13; };
  const pts: [number, number][] = [[0, 4.2], ...P.map(([x, , z]) => [x, z] as [number, number]), [SOMMET[0], SOMMET[2]]]; for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < 7; s++) { const t = s / 7, x = pts[k]![0] + (pts[k + 1]![0] - pts[k]![0]) * t, z = pts[k]![1] + (pts[k + 1]![1] - pts[k]![1]) * t; b.block(s % 2 ? '#d9c79c' : '#cdb98b', x + (r() - .5) * .1, haut(z) - .02, z, .72, .05, .46, (r() - .5) * .3); }
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, z = 2 - i * .62, x = s * (3.4 + r() * 2.4), y = haut(z); if (i % 3) b.block('#6d4c33', x, y - .1, z, .16, .6, .16).add('ball', C.leaf[i % 4]!, x, y + 1.05, z, 1.2 + r() * .5, 1.5 + r() * .5, 1.2); else b.add('ball', ['#f0c42c', '#ffffff', c1][i % 9 / 3 | 0]!, x * .8, y + .08, z, .14, .14, .14); }
  b.block('#e9e5da', SOMMET[0], haut(SOMMET[2]) - .05, SOMMET[2], 1.1, .3, .9).block('#d9dde0', SOMMET[0], haut(SOMMET[2]) + .2, SOMMET[2], .09, 2.7, .09); scene.add(b.mesh());
  const drapeau = new T.Mesh(new T.PlaneGeometry(1.3, .8, 10, 1), new T.MeshStandardMaterial({ color: c1, side: T.DoubleSide, roughness: .8 })); poser(scene, drapeau, SOMMET[0] + .7, haut(SOMMET[2]) + 2.45, SOMMET[2]); const bande = new T.Mesh(new T.PlaneGeometry(1.3, .24, 10, 1), new T.MeshStandardMaterial({ color: c2, side: T.DoubleSide, roughness: .8 })); poser(scene, bande, SOMMET[0] + .7, haut(SOMMET[2]) + 2.45, SOMMET[2] + .012);
  const bornes = P.map(([x, , z], i) => { const y = haut(z), g = new T.Group(), gris = new Builder().block('#c9c4b6', 0, 0, 0, .5, .62, .34).add('cyl', '#c9c4b6', 0, .62, 0, .5, .34, .5, 0, Math.PI / 2).mesh(), tenue = new Builder().block('#f4efe2', 0, 0, 0, .52, .62, .36).add('cyl', c1, 0, .62, 0, .52, .36, .52, 0, Math.PI / 2).block(c2, 0, .5, 0, .53, .07, .37).mesh(), rate = new Builder().block('#8d8878', 0, 0, 0, .5, .4, .34, .12).add('rock', '#9a9484', .3, .1, .22, .3, .22, .26).mesh(), n = textPlane(String(e.annees[i]), .46, .24, { bg: '#f4efe2', fg: '#22282b' }); n.position.set(0, .3, .2); g.add(gris, tenue, rate, n); poser(scene, g, x + (i % 2 ? .75 : -.75), y, z, 0); g.scale.setScalar(1.25 + i * .12); return { gris, tenue, rate, n }; });
  const panneaux = L.map((k, i) => { const g = new T.Group(), y = 2.62 - i * .56, s = i % 2 ? 1 : -1, planche = new Builder().block(i % 2 ? '#c99a5e' : '#b98a4e', 0, -.21, 0, 1.9, .42, .08).add('cone', i % 2 ? '#c99a5e' : '#b98a4e', s * 1.06, 0, 0, .42, .26, .08, 0, 0, -s * Math.PI / 2).mesh(), t = textPlane(e.noms[k], 1.72, .32, { bg: i % 2 ? '#c99a5e' : '#b98a4e', fg: '#2a1d12' }); t.position.set(0, 0, .046); const z = new T.Mesh(new T.BoxGeometry(2.4, .54, .5), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.userData.cap = k; g.add(planche, t, z); g.position.set(-.95 + s * .12, y, 2.75); g.rotation.y = .12; scene.add(g); return { g, k, x: g.position.x }; });
  const mat = new Builder().block('#6d4c33', -.95, 0, 2.66, .14, 3, .14).add('cone', '#6d4c33', -.95, 3.08, 2.66, .2, .18, .2).mesh(); scene.add(mat); const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.12); poser(scene, moi.g, 1.05, 0, 3.05, -2.7); void encre;
  let R = { cap: null as Cap | null, choisi: null as Cap | null, etapes: [] as boolean[] };
  return {
    scene, at: {}, vues: { depart: { t: [0, 1.55, 2.4], az: 0, el: .13, p: 4.1, l: 9 }, route: { t: [0, 2.5, -4.6], az: 0, el: .34, p: 7.4, l: 16 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.cap); return h ? (h.object.userData.cap as Cap) : null; }, regler(q) { R = q; },
    update(dt, t) {
      for (const q of panneaux) { const on = R.choisi === q.k || (!R.choisi && R.cap === q.k); q.g.position.z += ((on ? 3.05 : 2.75) - q.g.position.z) * Math.min(1, dt * 7); q.g.rotation.z = on ? Math.sin(t * 3) * .02 : 0; q.g.scale.setScalar(on ? 1.08 : 1); q.g.visible = !R.cap || !R.etapes.length; }
      mat.visible = !R.cap || !R.etapes.length;
      bornes.forEach((q, i) => { const x = R.etapes[i]; q.gris.visible = x === undefined; q.tenue.visible = x === true; q.rate.visible = x === false; q.n.visible = x !== false; });
      const n = R.cap ? R.etapes.length : -1, but = n < 0 ? [1.05, 3.05] : n === 0 ? [.55, 2.6] : [P[Math.min(4, n - 1)]![0], P[Math.min(4, n - 1)]![2] + .5], g = moi.g.position, dx = but[0]! - g.x, dz = but[1]! - g.z, d = Math.hypot(dx, dz); if (d > .06) { const v = Math.min(d, dt * 4.2); g.x += dx / d * v; g.z += dz / d * v; moi.g.rotation.y = Math.atan2(dx, dz); } else moi.g.rotation.y += ((n < 0 ? -2.7 : Math.PI) - moi.g.rotation.y) * Math.min(1, dt * 4); g.y = haut(g.z) + (d > .06 ? Math.abs(Math.sin(t * 10)) * .07 : 0);
      for (const f of [drapeau, bande]) { const q = f.geometry.getAttribute('position'); for (let i = 0; i < q.count; i++) { const x = q.getX(i) + .65; q.setZ(i, Math.sin(x * 4 - t * 6) * .1 * x); } q.needsUpdate = true; }
    },
    liberer() { liberer(scene); },
  };
}
