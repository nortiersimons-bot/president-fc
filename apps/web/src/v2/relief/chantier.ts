/** Un samedi de chantier : le mur des bénévoles, brique après brique, la bétonnière et le barbecue. */
import { Builder, clamp, liberer, melange, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatChantier { graine: number; couleurs: [string, string]; panneau: string; moi: Pick<Quelquun, 'traits' | 'habit'> }
export const BRIQUES = 10;
export interface MondeChantier extends MondeSalle { vues: Record<string, Vue>; /** Écart de la brique tenue avec sa place (−1 à 1). */ ecart: () => number; regler: (x: { poses: number[]; phase: 'pret' | 'pose' | 'fini' }) => void }
const LB = 1.02, HB = .46, place = (i: number): V3 => { const l = Math.floor(i / 5), k = i % 5; return [(k - 2) * (LB + .04) + (l % 2 ? .26 : -.26), .96 + l * (HB + .03), 0]; };
export function creerChantier(e: EtatChantier): MondeChantier {
  const { scene, b, r } = plaine(e.graine), [c1, c2] = e.couleurs; haie(b, r, -11);
  b.block('#b79a6a', 0, .01, .6, 11, .05, 6.4).block('#9b9a94', 0, 0, 0, 6.4, .2, .9);
  for (let l = 0; l < 2; l++) for (let k = 0; k < 5; k++) b.block(melange('#b4573f', '#d07a55', r()), (k - 2) * (LB + .04) + (l ? -.26 : .26), .2 + l * .38, 0, LB, .35, .62);
  for (const s of [-1, 1]) { b.block('#c9a15a', s * 3.25, 0, -.1, .1, 3.2, .1).block('#c9a15a', s * 3.25, 0, -1.5, .1, 3.2, .1).block('#c9a15a', s * 3.25, 1.5, -.8, .1, .1, 1.5); } b.block('#a5783f', 0, 1.1, -1.2, 6.6, .08, .9).block('#f0c33c', 0, 3.05, -.1, 6.6, .05, .05);
  // La bétonnière, le tas de sable, les palettes et le barbecue
  b.block('#3f464b', -4.4, 0, -.9, .9, .7, .7).add('cone', '#f08a1c', -4.4, 1.2, -.9, 1.1, 1.1, 1.1, 0, .5).add('cone', '#d9bd7a', -4.6, .4, 1.1, 1.7, .9, 1.7); for (let i = 0; i < 9; i++) b.block(melange('#b4573f', '#d07a55', r()), 3.9 + (i % 3) * .36, .12 + Math.floor(i / 3) * .3, 1.7, .33, .28, .6); b.block('#a5783f', 4.25, 0, 1.7, 1.3, .12, .8);
  b.add('cyl', '#2b2f33', 4.6, .85, -1.4, .95, .3, .95).block('#2b2f33', 4.6, 0, -1.4, .1, .8, .1); for (let i = 0; i < 6; i++) b.add('cyl', '#a5502f', 4.35 + (i % 3) * .24, 1.05, -1.55 + Math.floor(i / 3) * .3, .09, .24, .09, 0, Math.PI / 2);
  scene.add(b.mesh()); poser(scene, textPlane(e.panneau.toUpperCase(), 4.4, .5, { bg: c1, fg: c2 }), 0, 2.62, -1.62);
  const teinte = Array.from({ length: BRIQUES }, () => melange('#b4573f', '#dc8a60', r())), briques = teinte.map((c, i) => { const m = new Builder().block(c, 0, -HB / 2, 0, LB, HB, .62).block('#d9d4c4', 0, -HB / 2 - .02, 0, LB, .04, .64).mesh(); m.visible = false; m.position.set(...place(i)); scene.add(m); return m; });
  const ombre = new T.Mesh(new T.BoxGeometry(LB, HB, .64), new T.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .32, depthWrite: false })); scene.add(ombre);
  const gens = new People(5, r, 1.15, true); scene.add(gens.g); const P: [number, number, number][] = [[-3.7, .1, -1.2], [-1.6, -2.2, 0], [1.5, -2.2, 0], [4.6, -2.1, 0], [3.9, .5, -1.4]]; gens.a.forEach((q, i) => { gens.dress(i, { shirt: i % 2 ? '#e8d23c' : c1, shorts: '#39424c' }); q.on = true; [q.x, q.z, q.h] = P[i]!; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.12); poser(scene, moi.g, -1.6, 0, 1.75, Math.PI - .5);
  const fumee = Array.from({ length: 5 }, () => { const m = new T.Mesh(new T.SphereGeometry(.16, 8, 6), new T.MeshBasicMaterial({ color: '#eef1ef', transparent: true, opacity: .4 })); scene.add(m); return m; });
  let R: { poses: number[]; phase: 'pret' | 'pose' | 'fini' } = { poses: [], phase: 'pret' }, tn = 9, s = 0;
  return {
    scene, at: {}, vues: { mur: { t: [0, 1.15, 0], az: .08, el: .24, p: 5.9, l: 11 } }, ecart: () => s,
    regler(x) { if (x.poses.length !== R.poses.length) tn = 0; R = x; },
    update(dt, t) {
      tn += dt; const n = R.poses.length, tenue = R.phase === 'pose' && n < BRIQUES; s = Math.sin(t * (1.9 + n * .16)); ombre.visible = tenue; if (tenue) ombre.position.set(...place(n));
      briques.forEach((m, i) => { const [x, y] = place(i); if (i < n) { const d = R.poses[i]!, a = Math.abs(d); m.visible = true; m.position.set(x + d * .3, y + (i === n - 1 ? Math.max(0, .28 - tn * 1.8) : 0), a > .35 ? .07 : 0); m.rotation.set(0, d * .14, a > .35 ? -d * .09 : 0); } else if (i === n && tenue) { m.visible = true; m.position.set(x + s * .85, y + .5, .1); m.rotation.set(0, 0, 0); } else m.visible = false; });
      const but = tenue ? place(n)[0] - .35 : -1.6; moi.g.position.x += (clamp(but, -2.6, 2.2) - moi.g.position.x) * Math.min(1, dt * 5); moi.g.rotation.y = R.phase === 'fini' ? .1 : Math.PI - .15; const h = R.phase === 'fini' ? -.3 : -1.45 + (tn < .3 ? .4 : 0); moi.bras[0].rotation.set(h, 0, .1); moi.bras[1].rotation.set(h, 0, -.1);
      gens.a.forEach((q, i) => { q.up = R.phase === 'fini' ? (Math.sin(t * 6 + i) > 0 ? 1 : 0) : Math.sin(t * 2.2 + i * 2) > .7 ? 1 : 0; }); gens.update(t);
      fumee.forEach((m, i) => { const k = (t * .35 + i / 5) % 1; m.position.set(4.6 + Math.sin(t + i) * .12, 1.15 + k * 1.7, -1.4); m.scale.setScalar(.5 + k * 1.6); (m.material as T.MeshBasicMaterial).opacity = .42 * (1 - k); });
    },
    liberer() { liberer(scene); },
  };
}
