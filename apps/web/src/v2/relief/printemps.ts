/** Le grand nettoyage : six coins du club fatigués par l'hiver, une équipe qui y va, et ce qui en sort propre. */
import type { Corvee } from '@president-fc/engine';
import { Builder, liberer, melange, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatPrintemps { graine: number; couleurs: [string, string]; gens: Pick<Quelquun, 'traits' | 'habit'>[] }
export interface MondePrintemps extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => Corvee | null; regler: (r: { faites: Corvee[]; ici: Corvee | null; fini: boolean; verres: boolean }) => void }
/** Où l'on travaille : centre du coin, taille de la zone à toucher, place de l'équipe. */
const COINS: Record<Corvee, { c: [number, number, number]; t: [number, number, number]; e: [number, number] }> = {
  tribune: { c: [0, 1.5, -6.6], t: [4.4, 3, 3], e: [0, -4.3] }, buvette: { c: [-3.35, 1.3, -3], t: [2.6, 2.8, 2.4], e: [-2.7, -1.2] }, vestiaires: { c: [3.35, 1.3, -3], t: [2.6, 2.8, 2.4], e: [2.7, -1.2] },
  cloture: { c: [0, .6, .2], t: [9, 1.1, .7], e: [0, 1] }, fleurs: { c: [-2.1, .3, 3], t: [3.4, .9, 1.8], e: [-2.1, 1.75] }, terrain: { c: [2.1, .3, 3], t: [3.4, .9, 1.8], e: [2.1, 1.75] },
};
const L = Object.keys(COINS) as Corvee[];
export function creerPrintemps(e: EtatPrintemps): MondePrintemps {
  const { scene, b, r } = plaine(e.graine, { portee: 10 }), [c1, c2] = e.couleurs; haie(b, r, -11, 18);
  // Ce qui ne bouge pas : la carcasse des bâtiments, le chemin.
  b.block('#c4b48f', 0, 0, -1.1, 16, .04, 1.9); for (let i = 0; i < 4; i++) b.block('#a8a294', 0, 0, -5.4 - i * .7, 4.4, .45 + i * .42, .7); for (const s of [-1, 1]) b.block('#8b949c', s * 2.15, 0, -7.7, .14, 3.7, .14); b.add('box', '#454b57', 0, 3.7, -6.5, 4.8, .14, 3.3, 0, -.08);
  for (const [s, mur] of [[-1, '#c9b79a'], [1, '#b98a6e']] as const) b.block(mur, s * 3.6, 0, -3.4, 2.4, 2.1, 2).add('prism', '#5b4a44', s * 3.6, 2.1, -3.4, 2.7, .8, 2.4);
  b.block('#3a2b20', -3.6, .95, -2.38, 1.7, .8, .06).block('#8a6240', -3.6, .85, -2.25, 1.9, .1, .4).block('#4a3528', 3.35, 0, -2.38, .75, 1.65, .06).block('#9fc3d2', 4.25, 1, -2.38, .5, .45, .06); for (let i = 0; i < 10; i++) b.block('#d9d4c4', -4.5 + i, 0, .2, .09, .82, .09); scene.add(b.mesh());
  const sale = {} as Record<Corvee, Builder>, net = {} as Record<Corvee, Builder>; for (const k of L) { sale[k] = new Builder(); net[k] = new Builder(); }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 7; k++) { const x = -1.8 + k * .6, y = .45 + i * .42, z = -5.5 - i * .7; sale.tribune.block(melange(c1, '#6f7a58', .65), x, y, z, .42, .2, .3); if ((i * 3 + k) % 3) sale.tribune.add('rock', '#6b8248', x + .1, y + .2, z, .4, .14, .34, k); net.tribune.block(k % 3 === 1 ? c2 : c1, x, y, z, .44, .24, .32); }
  for (let i = 0; i < 9; i++) { sale.buvette.block('#7d7152', -4.65 + (i % 5) * .5, (i % 3) * .55, -2.37, .34, .3, .03); sale.vestiaires.block('#6e5a48', 2.5 + (i % 5) * .5, (i % 3) * .55, -2.37, .3, .34, .03); } sale.buvette.block('#6b5a44', -3.6, 1.95, -2.05, 2.1, .06, .8).block('#3c4348', -2.55, 0, -2, .4, .5, .4).add('ball', '#3c4348', -2.5, .35, -1.7, .5, .6, .5);
  for (let i = 0; i < 7; i++) net.buvette.block(i % 2 ? '#fbfaf4' : c1, -4.5 + i * .3, 1.95, -2, .3, .08, .95); net.buvette.block('#f4efe2', -3.6, 0, -2.375, 2.42, .3, .03); for (let i = 0; i < 3; i++) net.buvette.add('cyl', '#fbfaf4', -4.1 + i * .4, 1.03, -2.2, .13, .16, .13);
  sale.vestiaires.add('ball', '#3c4348', 2.65, .3, -1.95, .6, .6, .5).add('ball', '#4a5157', 4.25, .28, -1.95, .5, .55, .5).block('#e9e3d2', 3.3, .03, -1.7, .3, .07, .14).block(c1, 3.75, .03, -1.55, .28, .07, .13, .6).block('#8a6240', 3, 0, -1.6, .5, .05, .1, .8); net.vestiaires.block(c1, 3.35, 0, -2.36, .78, 1.68, .05).block('#f4efe2', 3.6, 0, -2.375, 2.42, .3, .03).block('#8a5a3a', 2.75, 0, -2.1, .4, .4, .4).add('ball', '#5f8a3c', 2.75, .65, -2.1, .55, .6, .55).block('#c4a24a', 3.35, .01, -2.05, .8, .03, .45);
  for (let i = 0; i < 18; i++) { const x = -4.5 + i * .53; sale.cloture.block(i % 4 === 1 ? '#8a5a3a' : i % 3 ? '#cfc8b4' : '#b5a88c', x, .8, .2, .53, .11, .11); net.cloture.block(i % 2 ? c2 : c1, x, .8, .2, .53, .13, .13); }
  for (const s of [sale.fleurs, net.fleurs]) s.block('#5a4331', -2.1, 0, 3, 3, .12, 1.2); for (let i = 0; i < 20; i++) { const x = -3.4 + (i % 7) * .43 + r() * .15, z = 2.6 + Math.floor(i / 7) * .38 + r() * .1; if (i < 14) sale.fleurs.add('cone', i % 3 ? '#7f8a4a' : '#a39a5a', x, .32, z, .16, .5 + r() * .3, .16, r() * 3, (r() - .5) * .5); net.fleurs.block('#4f7a35', x, .1, z, .05, .28, .05).add('ball', ['#f0c42c', c1, '#ef9cb8', '#ffffff'][i % 4]!, x, .46, z, .24, .2, .24); } for (let i = 0; i < 8; i++) net.fleurs.block('#f4efe2', -3.55 + i * .42, 0, 3.66, .36, .2, .1);
  for (const [x, z, k] of [[1, 2.6, 1], [1.8, 3.3, 1.2], [2.6, 2.5, .9], [3.3, 3.2, 1.1], [2.3, 3.75, .8]] as const) { sale.terrain.add('cone', '#6b4a33', x, .2 * k, z, .8 * k, .42 * k, .8 * k, .6).add('rock', '#7a563c', x + .2, .12, z + .15, .3, .2, .3); net.terrain.add('cyl', '#7cba5a', x, .012, z, .7 * k, .02, .7 * k); } net.terrain.block('#fbfbf6', 2.1, .012, 2.2, 3.6, .012, .1);
  const G = {} as Record<Corvee, { s: T.Mesh; n: T.Mesh; k: number; m: T.Mesh }>;
  for (const k of L) { const s = sale[k].mesh(), n = net[k].mesh(), z = new T.Mesh(new T.BoxGeometry(...COINS[k].t), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })), m = new T.Mesh(new T.OctahedronGeometry(.17), new T.MeshBasicMaterial({ color: '#f5b81f' })); z.position.set(...COINS[k].c); z.userData.corvee = k; scene.add(s, n, z); n.visible = false; poser(scene, m, COINS[k].c[0], COINS[k].c[1] + COINS[k].t[1] / 2 + .3, COINS[k].c[2] + COINS[k].t[2] * .3); G[k] = { s, n, k: 0, m }; }
  const outils = ['#c98d3a', '#8a6240', '#c98d3a', '#8a6240'], gens = e.gens.map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs); q.g.scale.setScalar(.92); const o = new Builder().block(outils[i % 4]!, 0, -1.25, .06, .05, 1.35, .05); if (i % 2) o.block('#c4a24a', 0, -1.45, .06, .34, .24, .12); else o.block('#8b949c', 0, -1.5, .06, .24, .3, .05); const O = o.mesh(); q.bras[1].add(O); const v = new Builder().add('cyl', '#e2a93b', 0, -.68, .1, .13, .2, .13).add('cyl', '#fbfaf4', 0, -.57, .1, .14, .05, .14).mesh(); v.visible = false; q.bras[1].add(v); poser(scene, q.g, -1.5 + i, 0, 1.5, 0); return { q, O, v }; });
  const poussiere = Array.from({ length: 7 }, () => { const m = new T.Mesh(new T.SphereGeometry(.16, 6, 6), new T.MeshBasicMaterial({ color: '#e9e0c8', transparent: true, opacity: 0 })); scene.add(m); return m; }); let R = { faites: [] as Corvee[], ici: null as Corvee | null, fini: false, verres: false };
  return {
    scene, at: {}, vues: { club: { t: [0, 1, -2.3], az: 0, el: .44, p: 8.9, l: 17 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.corvee && !R.faites.includes(x.object.userData.corvee as Corvee)); return h ? (h.object.userData.corvee as Corvee) : null; }, regler(q) { R = q; },
    update(dt, t) {
      for (const k of L) { const g = G[k], on = R.faites.includes(k); g.s.visible = !on; g.n.visible = on; g.k = on ? Math.min(1, g.k + dt * 2.4) : 0; g.n.scale.y = on ? .6 + .4 * (1 + Math.sin(g.k * Math.PI) * .25) * Math.min(1, g.k * 1.6) : 1; g.m.visible = !on && !R.fini && R.ici === null; g.m.position.y = COINS[k].c[1] + COINS[k].t[1] / 2 + .3 + Math.sin(t * 3 + g.m.position.x) * .07; g.m.rotation.y = t * 1.5; }
      const c = R.ici ? COINS[R.ici].e : null; gens.forEach((g, i) => { const large = R.ici === 'cloture' ? 1.9 : .62, but: [number, number] = c ? [c[0] + (i - 1.5) * large, c[1] + (i % 2) * .22] : R.fini ? [(i - 1.5) * 1.05, 1.5 + (i % 2) * .3] : [(i - 1.5) * .9, 1.45], p = g.q.g.position, dx = but[0] - p.x, dz = but[1] - p.z, d = Math.hypot(dx, dz), v = Math.min(d, dt * 6.5); if (d > .06) { p.x += (dx / d) * v; p.z += (dz / d) * v; g.q.g.rotation.y = Math.atan2(dx, dz); p.y = Math.abs(Math.sin(t * 11 + i)) * .07; } else { p.y = 0; g.q.g.rotation.y = c ? (R.ici === 'fleurs' || R.ici === 'terrain' ? 0 : Math.PI) : 0; } const travail = c && d < .1; g.q.bras[1].rotation.x = R.verres ? -1.75 + Math.sin(t * 2 + i) * .3 : travail ? -.9 + Math.sin(t * 9 + i) * .55 : -.2; g.q.bras[0].rotation.x = travail ? -.8 + Math.sin(t * 9 + i) * .4 : -.05; g.O.visible = !R.verres; g.v.visible = R.verres; });
      poussiere.forEach((m, i) => { const k = (t * .9 + i / 7) % 1, mat = m.material as T.MeshBasicMaterial; mat.opacity = c ? (1 - k) * .5 : 0; if (c) m.position.set(c[0] + Math.sin(i * 2.3) * 1.2, .2 + k * 1.1, c[1] + (R.ici === 'fleurs' || R.ici === 'terrain' ? .8 : -.7)); m.scale.setScalar(.6 + k * 1.6); });
    },
    liberer() { liberer(scene); },
  };
}
