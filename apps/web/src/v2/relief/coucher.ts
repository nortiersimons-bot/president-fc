/** Une longue table au bord du terrain, et tout le monde qui regarde le soleil descendre. */
import { Builder, clamp, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export type Plat = 'dattes' | 'soupe' | 'eau' | 'pain' | 'oranges';
export const PLATS: Plat[] = ['dattes', 'soupe', 'eau', 'pain', 'oranges'];
export interface EtatCoucher { graine: number; couleurs: [string, string]; gens: Quelquun[]; moi: Quelquun }
export interface MondeCoucher extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { poses: number[]; soleil: number; mange: boolean }) => void }
const X = [-1.72, -.86, 0, .86, 1.72], CIEL = ['#f3c886', '#f0995e', '#b9606a', '#39406b'];
export function creerCoucher(e: EtatCoucher): MondeCoucher {
  const { scene, b, r } = plaine(e.graine, { ciel: CIEL[0]!, portee: 9 }), [c1, c2] = e.couleurs; scene.fog = null; haie(b, r, -17, 26); but(b, 3.6, -11, 0, 4.4, 2); b.block('#f4f7f2', 0, .01, -5.5, 40, .01, .14);
  for (const x of [-5.4, 5.4]) b.block('#6b7479', x, 0, -7.5, .16, 6.4, .16).block('#39424a', x, 6.3, -7.4, 1.4, .5, .22);
  b.block('#8a6240', 0, .8, .3, 4.7, .08, 1.15).block('#fbf8ef', 0, .87, .3, 4.5, .025, 1.0).block(c1, 0, .885, .3, 4.5, .012, .2).block(c2, 0, .89, .3, 4.5, .012, .07); for (const s of [-1, 1]) b.block('#6d4c33', s * 2, 0, .3, .1, .8, .9); b.block('#8a6240', 0, .4, -.75, 4.6, .1, .5).block('#6d4c33', -2, 0, -.75, .1, .4, .4).block('#6d4c33', 2, 0, -.75, .1, .4, .4); scene.add(b.mesh());
  const soleil = new T.Mesh(new T.SphereGeometry(1.5, 24, 16), new T.MeshBasicMaterial({ color: '#fff0b0', fog: false })), halo = new T.Mesh(new T.CircleGeometry(3.6, 32), new T.MeshBasicMaterial({ color: '#ffd88a', transparent: true, opacity: .35, fog: false, depthWrite: false })); scene.add(halo, soleil); const chaud = new T.PointLight('#ffb46b', 0, 9, 1.4); chaud.position.set(0, 2.6, 1.6); scene.add(chaud); const jour = scene.children.filter((x): x is T.Light => (x as T.Light).isLight && x !== chaud), base = jour.map((x) => x.intensity);
  const guirlande = Array.from({ length: 11 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(.07, 8, 8), new T.MeshStandardMaterial({ color: '#fff2cf', emissive: '#ffcf6b', emissiveIntensity: 0 })); m.position.set(-2.6 + i * .52, 2.95 - Math.sin((i / 10) * Math.PI) * .32, -1.2); scene.add(m); return m; });
  const gens = e.gens.map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs, true); q.g.scale.setScalar(1.12); poser(scene, q.g, X[i]!, -.12, -.72, 0); return q; }), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.12); poser(scene, moi.g, 2.62, 0, .1, -.9);
  const plats = PLATS.map((n, i) => { const q = new Builder(); if (n === 'dattes') { q.add('cyl', '#d8b78a', 0, .05, 0, .46, .08, .46); for (let k = 0; k < 9; k++) q.add('ball', '#5b2f1c', Math.cos(k * 2.4) * .13, .12 + (k % 2) * .05, Math.sin(k * 2.4) * .13, .11, .08, .08); } if (n === 'soupe') q.add('cyl', '#c8503c', 0, .15, 0, .46, .28, .46).add('cyl', '#e08a3a', 0, .295, 0, .4, .02, .4).block('#8b9499', .16, .2, .06, .04, .4, .04); if (n === 'eau') for (const s of [-1, 1]) q.add('cyl', '#7fc0dc', s * .13, .2, 0, .18, .38, .18).add('cyl', '#2f7fae', s * .13, .42, 0, .08, .07, .08); if (n === 'pain') for (let k = 0; k < 3; k++) q.add('cyl', k % 2 ? '#d79a4e' : '#c98740', 0, .05 + k * .06, 0, .5 - k * .04, .055, .5 - k * .04); if (n === 'oranges') { q.add('cyl', '#efe7d6', 0, .05, 0, .5, .08, .5); for (let k = 0; k < 6; k++) q.add('ball', '#f0922e', Math.cos(k * 1.26) * (k < 5 ? .14 : 0), k < 5 ? .16 : .3, Math.sin(k * 1.26) * (k < 5 ? .14 : 0), .17, .17, .17); } const m = q.mesh(); m.scale.setScalar(1.15); m.position.set(X[i]!, .9, .32); scene.add(m); return { m, y: 2 }; });
  const zones = X.map((x, i) => { const z = new T.Mesh(new T.BoxGeometry(.86, 2.3, 1.7), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.set(x, 1.3, 0); z.userData.i = i; scene.add(z); return z; }), ronds = X.map((x) => { const m = new T.Mesh(new T.RingGeometry(.2, .26, 24), new T.MeshBasicMaterial({ color: c1, transparent: true, opacity: .8, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.set(x, .9, .32); scene.add(m); return m; });
  let R = { poses: [] as number[], soleil: 0, mange: false }, s = 0; const A = new T.Color(), B = new T.Color();
  return {
    scene, at: {}, vues: { table: { t: [.15, 1.55, 0], az: 0, el: .1, p: 5.5, l: 10 } }, viser(ray) { const h = ray.intersectObjects(zones)[0]; return h ? h.object.userData.i as number : null; }, regler(x) { R = x; },
    update(dt, t) {
      s += (R.soleil - s) * Math.min(1, dt * 3); const y = 7.6 - s * 7.9; soleil.position.set(-2.2, y, -34); halo.position.set(-2.2, y, -34.6); soleil.scale.setScalar(1 + s * .35); (soleil.material as T.MeshBasicMaterial).color.set('#fff0b0').lerp(A.set('#ff5f2e'), clamp(s * 1.1)); soleil.visible = halo.visible = s < .995;
      const k = clamp(s) * (CIEL.length - 1), i = Math.min(CIEL.length - 2, Math.floor(k)); (scene.background as T.Color).copy(A.set(CIEL[i]!)).lerp(B.set(CIEL[i + 1]!), k - i); jour.forEach((l, j) => { l.intensity = base[j]! * (1 - clamp(s - .15) * .62); }); const soir = clamp((s - .7) / .3); chaud.intensity = soir * 26; guirlande.forEach((m, j) => { (m.material as T.MeshStandardMaterial).emissiveIntensity = soir * (2 + Math.sin(t * 3 + j) * .3); });
      plats.forEach((q, j) => { const on = R.poses.includes(j); q.m.visible = on; q.y = on ? Math.max(.9, q.y - dt * 4.5) : 2; q.m.position.y = q.y; ronds[j]!.visible = !on; (ronds[j]!.material as T.MeshBasicMaterial).opacity = .55 + Math.sin(t * 5 + j) * .35; });
      gens.forEach((q, j) => { const m = R.mange ? (t * 1.1 + j * .7) % 2 : 0; q.bras[0].rotation.x = R.mange ? (m < 1 ? -1.2 - Math.sin(m * Math.PI) * 1.1 : -1.1) : -.35; q.bras[1].rotation.x = -.35 - (R.mange ? .5 : 0); q.tete.rotation.set(R.mange ? (m < 1 ? -.05 : .2) : R.poses.includes(j) ? .28 : 0, R.mange ? Math.sin(t * .9 + j * 2) * .5 : Math.sin(t * .5 + j) * .25, 0); q.g.position.y = -.12 + (!R.mange && s > .85 ? Math.abs(Math.sin(t * 5 + j)) * .015 : 0); });
      moi.bras[1].rotation.x = R.mange ? -1.5 + Math.sin(t * 2.2) * .4 : -.9; moi.bras[0].rotation.x = -.2; moi.tete.rotation.y = R.mange ? Math.sin(t) * .3 : .2;
    },
    liberer() { liberer(scene); },
  };
}
