/** Le samedi des voitures sales : cinq taches, de la mousse partout, et la file qui s'allonge. */
import { Builder, clamp, hasard, liberer, People, smooth, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatLavage { graine: number; couleurs: [string, string]; taille: number; ou: string; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeLavage extends MondeSalle { vues: Record<string, Vue>; tachesA: V3[]; regler: (r: { n: number; faites: boolean[]; phase: 'pret' | 'lave' | 'fini' }) => void }
const TACHES: V3[] = [[-1.45, .78, .98], [-.2, .72, .98], [1.35, .8, .98], [-.55, 1.62, .1], [.95, 1.1, .5]], TEINTES = ['#b8574a', '#4f8f86', '#d8b04a', '#52688a', '#8f9aa6', '#6d7f52', '#a56aa0'];
export function creerLavage(e: EtatLavage): MondeLavage {
  const { scene, b, r } = plaine(e.graine, { sol: false }), g = hasard(e.graine + 3), [c1, c2] = e.couleurs; b.block('#868c8a', 0, -.12, 9, 60, .12, 29).block('#76a354', 0, -.14, -13, 80, .12, 15).block('#d9d4c4', 0, 0, -5.4, 60, .14, .4); haie(b, r, -10);
  for (const s of [-1, 1]) b.block('#d7dbd6', s * 2.9, 0, -2.3, .08, 2.9, .08); for (let i = 0; i < 12; i++) b.add('cone', i % 2 ? c1 : c2, -2.7 + i * .49, 2.72, -2.3, .3, .34, .06, 0, Math.PI); for (const x of [-2.5, 2.6]) b.add('cyl', '#3f8fc4', x, .2, 1.7, .5, .4, .5).add('cyl', '#eaf6fb', x, .41, 1.7, .44, .04, .44); b.block('#8a6440', 3.5, 0, 1, 1, .8, .6).block('#c79a4e', 3.5, .8, 1, .42, .26, .34); // la boîte à biscuits
  scene.add(b.mesh()); const mot = textPlane(e.ou, 3.4, .5, { bg: c1, fg: c2 }); mot.position.set(0, 2.25, -2.28); scene.add(mot);
  const faire = (coul: string) => { const G = new T.Group(), q = new Builder(); q.block(coul, 0, .34, 0, 3.9, .66, 1.86).block('#a9c6d2', -.15, 1, 0, 2.1, .56, 1.62).block(coul, -.15, 1.52, 0, 1.95, .1, 1.6).block(coul, -.15, 1, 0, .1, .56, 1.66).block('#22282b', 0, .28, 0, 3.96, .16, 1.8); for (const x of [-1.2, 1.2]) for (const z of [-.86, .86]) q.add('cyl', '#1c2024', x, .34, z, .68, .2, .68, 0, Math.PI / 2).add('cyl', '#cfd4d2', x, .34, z * 1.02, .34, .2, .34, 0, Math.PI / 2); q.block('#fff3c4', 1.95, .62, .6, .06, .18, .34).block('#fff3c4', 1.95, .62, -.6, .06, .18, .34); G.add(q.mesh()); return G; };
  const autos = Array.from({ length: 7 }, (_, i) => { const G = faire(TEINTES[i]!); scene.add(G); return G; }), sale = TACHES.map(([x, y, z], i) => { const q = new Builder(); for (let k = 0; k < 6; k++) q.add('ball', k % 2 ? '#5e4a30' : '#6f5838', (g() - .5) * .5, i === 3 || i === 4 ? 0 : (g() - .5) * .36, i === 3 || i === 4 ? (g() - .5) * .5 : 0, .26 + g() * .16, i > 2 ? .07 : .22, i > 2 ? .24 : .07); const m = q.mesh(); poser(scene, m, x, y, z); return m; });
  const mousse = TACHES.map(([x, y, z]) => { const q = new Builder(); for (let k = 0; k < 9; k++) q.add('ball', '#ffffff', (g() - .5) * .62, (g() - .5) * .32, .04 + g() * .1, .2 + g() * .14, .2, .16); const m = q.mesh(); m.visible = false; poser(scene, m, x, y, z); return m; });
  const gens = new People(7, r, 1.15, true); scene.add(gens.g); const P: [number, number, number][] = [[-2.45, .7, 1.4], [2.45, .5, -1.5], [-1.5, -1.6, 0], [.4, -1.7, 0], [1.6, -1.6, 0], [-3.4, 1.8, 1], [3.5, .2, -.2]]; gens.a.forEach((q, i) => { gens.dress(i, { shirt: i % 3 === 2 ? '#e8e4da' : c1, shorts: '#2b333a', socks: c2 }); q.on = true; q.taille = e.taille; [q.x, q.z, q.h] = P[i]!; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.18); poser(scene, moi.g, -.75, 0, 2.6, Math.PI - .1); const eponge = new Builder().block('#f0c33c', 0, -.72, .06, .24, .14, .18).mesh(); moi.bras[1].add(eponge);
  let R = { n: 0, faites: [] as boolean[], phase: 'pret' as 'pret' | 'lave' | 'fini' }, tn = 9, prec = 0; const tf = TACHES.map(() => 9);
  return {
    scene, at: {}, tachesA: TACHES.map(([x, y, z]) => [x, y + .1, z + .05] as V3), vues: { file: { t: [.05, .85, .1], az: .06, el: .36, p: 6.4, l: 6 } },
    regler(q) { if (q.n !== R.n) { tn = 0; prec = R.n; tf.fill(9); } q.faites.forEach((x, i) => { if (x && !R.faites[i]) tf[i] = 0; }); R = q; },
    update(dt, t) {
      tn += dt; const s = smooth(clamp(tn / .55)), la = R.n % 7; autos.forEach((G, i) => { const d = (i - la + 7) % 7; G.visible = false; if (d === 0) { G.visible = true; G.position.set(-6.4 * (1 - s), Math.abs(Math.sin(t * 9)) * .02 * (1 - s), 0); } else if (d === 6 && tn < .9 && R.n > prec) { G.visible = true; G.position.set(8 * smooth(clamp(tn / .8)), 0, 0); } else if (d <= 2) { G.visible = true; G.position.set(-6.4 - (d - 1) * 4.4 - (1 - s) * 4.4, 0, 0); } });
      sale.forEach((m, i) => { tf[i]! += dt; const x = TACHES[i]!; m.visible = tn > .3 && !(R.faites[i] && tf[i]! > .22); m.position.x = x[0] - 6.4 * (1 - s); mousse[i]!.visible = !!R.faites[i] && tn > .3; mousse[i]!.scale.setScalar(Math.min(1.15, tf[i]! * 7)); mousse[i]!.position.set(x[0], x[1] - Math.max(0, tf[i]! - .4) * .12, x[2]); });
      const frappe = tf.findIndex((v) => v < .35), but = frappe >= 0 ? TACHES[frappe]![0] - .2 : -.75; moi.g.position.x += (but - moi.g.position.x) * Math.min(1, dt * 9); moi.g.position.z = frappe >= 0 ? 1.75 : 2.6; moi.bras[1].rotation.set(frappe >= 0 ? -1.5 + Math.sin(t * 40) * .2 : -.35, 0, .05); moi.bras[0].rotation.set(-.1, 0, 0); moi.g.rotation.y = R.phase === 'fini' ? .2 : Math.PI - .1;
      gens.a.forEach((q, i) => { q.up = R.phase === 'fini' ? (Math.sin(t * 7 + i) > 0 ? 1 : 0) : Math.sin(t * (6 + i) + i * 2) > .45 ? 1 : 0; q.h = P[i]![2] + Math.sin(t * 2 + i) * .2; }); gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
