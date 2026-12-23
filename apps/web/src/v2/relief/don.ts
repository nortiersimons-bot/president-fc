/** La collecte de sang : trois lits au fond, quatre chaises devant, des gaufres, et des gens solides qui pâlissent. */
import { Builder, hasard, liberer, melange, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatDon { graine: number; couleurs: [string, string]; moitie: boolean; gens: Pick<Quelquun, 'traits' | 'habit'>[]; lits: Pick<Quelquun, 'traits' | 'habit'>[] }
/** Par chaise : 0 tout va bien, vers 1 il glisse, 2 par terre, -1 servi, -2 chaise vide. */
export interface MondeDon extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { chaises: number[]; qui: number[] }) => void }
const X = [-1.75, -.6, .6, 1.75];
export function creerDon(e: EtatDon): MondeDon {
  const { scene, b } = depart(e.couleurs, '#231f1c', 8), r = hasard(e.graine), [c1, c2] = e.couleurs; piece(b, 8, 8, e.couleurs, '#e6dcc4', ['#a98762', '#a07e5a']);
  b.block('#fbfaf4', 0, 2.35, -3.84, 1.5, 1.3, .05).add('cyl', '#c8322b', 0, 2.86, -3.8, .62, .05, .62, 0, Math.PI / 2).add('cone', '#c8322b', 0, 3.2, -3.8, .6, .56, .05).add('ball', '#f0a09a', -.13, 2.9, -3.77, .12, .2, .03);
  for (let i = 0; i < 3; i++) { const x = -2.4 + i * 2.4; b.block('#dfe6ea', x, .5, -2.5, .95, .16, 1.9).block('#ffffff', x, .66, -3.2, .8, .14, .42).block('#8b949c', x, 0, -2.5, .1, .5, 1.5).block('#8b949c', x + .7, 0, -2.9, .05, 1.7, .05).block('#b3262a', x + .7, 1.4, -2.9, .2, .3, .09); }
  if (e.moitie) { b.block('#8b949c', 3.35, 0, -1.2, .06, 2.4, .06); for (let i = 0; i < 6; i++) b.block(i % 2 ? c1 : c2, 3.4, .1, -1 + i * .42, .05, 2.2, .4); } const T0 = textPlane('MERCI', 1.1, .3, { bg: '#fbfaf4', fg: '#c8322b' }); poser(scene, T0, 0, 2.47, -3.79);
  for (const x of X) { b.block('#8a6240', x, .5, .45, .62, .07, .56).block('#8a6240', x, .57, .2, .62, .72, .06); for (const s of [-1, 1]) for (const z of [.23, .67]) b.block('#6d4c33', x + s * .26, 0, z, .06, .5, .06); }
  b.block('#fbf8ef', 0, .72, 2.35, 4.4, .08, .8).block(c1, 0, .5, 2.74, 4.4, .22, .03).block('#6d4c33', -1.9, 0, 2.35, .1, .72, .6).block('#6d4c33', 1.9, 0, 2.35, .1, .72, .6); for (let i = 0; i < 5; i++) b.block('#d99a4a', -1.5 + (i % 3) * .34, .8 + Math.floor(i / 3) * .08, 2.3, .28, .07, .28); for (let i = 0; i < 6; i++) b.add('cyl', '#dfe9ee', .5 + i * .24, .91, 2.3 + (i % 2) * .16, .15, .22, .15).add('cyl', '#f0932b', .5 + i * .24, .88, 2.3 + (i % 2) * .16, .13, .15, .13); scene.add(b.mesh());
  const couches = e.lits.slice(0, 3).map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs), H = new T.Group(); q.g.scale.setScalar(.92); q.g.rotation.x = -Math.PI / 2; q.g.position.set(0, .82, .85); H.add(q.g); poser(scene, H, -2.4 + i * 2.4, 0, -2.5); return q; });
  const verte = new T.MeshBasicMaterial({ color: '#cfe0c0', transparent: true, opacity: 0, depthWrite: false }), gens = e.gens.map((g) => { const q = personnage(g.traits, g.habit, e.couleurs, true), H = new T.Group(); q.g.scale.setScalar(1.02); H.add(q.g); const pale = new T.Mesh(new T.SphereGeometry(.232, 12, 10), verte.clone()); pale.position.set(0, .2, .02); pale.scale.y = 1.07; q.tete.add(pale); const gaufre = new Builder().block('#d99a4a', 0, -.4, .6, .22, .05, .22).mesh(); gaufre.visible = false; q.bras[1].add(gaufre); H.visible = false; scene.add(H); return { q, H, pale, gaufre }; });
  const etoiles = X.map(() => { const g = new T.Group(); for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.OctahedronGeometry(.065), new T.MeshBasicMaterial({ color: '#f5b81f' })); const a = (i / 4) * Math.PI * 2; m.position.set(Math.cos(a) * .34, 0, Math.sin(a) * .34); g.add(m); } g.visible = false; scene.add(g); return g; });
  X.forEach((x, i) => { const z = new T.Mesh(new T.BoxGeometry(1.12, 2.2, 1.2), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.userData.chaise = i; poser(scene, z, x, 1, .5); });
  const infirmiere = personnage({ peau: '#e0ab7e', cheveux: '#7b5a34', coiffure: 'chignon', barbe: 'aucune', lunettes: false }, { type: 'pull', haut: '#ffffff', bas: '#dfe6ea' }, e.couleurs); infirmiere.g.scale.setScalar(1); poser(scene, infirmiere.g, -1.2, 0, -1.5, .4); const l = new T.PointLight('#fff4e0', 24, 11, 1.5); l.position.set(0, 4.2, 1.8); scene.add(l); void r; void melange;
  let R = { chaises: [-2, -2, -2, -2], qui: [0, 1, 2, 3] }; const chute = [0, 0, 0, 0];
  return {
    scene, at: {}, vues: { salle: { t: [0, 1.35, -.15], az: 0, el: .28, p: 5, l: 10 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.chaise !== undefined); return h ? (h.object.userData.chaise as number) : null; }, regler(q) { R = q; },
    update(dt, t) {
      gens.forEach((g, n) => { const i = R.qui.indexOf(n), v = i < 0 ? -2 : R.chaises[i]!; g.H.visible = v > -2; if (i < 0 || v <= -2) return; const x = X[i]!, p = Math.max(0, Math.min(1, v)), tombe = v >= 2; chute[i]! += ((tombe ? 1 : 0) - chute[i]!) * Math.min(1, dt * 9); const k = chute[i]!; g.H.position.set(x, .02 - k * .42, .5 + k * .75); g.H.rotation.set(-k * 1.45, 0, p * .16 * Math.sin(t * 5) * (1 - k) + p * .3 * (i % 2 ? 1 : -1) * (1 - k)); (g.pale.material as T.MeshBasicMaterial).opacity = tombe ? .85 : v < 0 ? 0 : p * .85; g.q.tete.rotation.set(p * .55 * (1 - k), Math.sin(t * .8 + n) * .2 * (1 - p), p * .3 * (i % 2 ? 1 : -1)); g.gaufre.visible = v === -1; g.q.bras[1].rotation.x = v === -1 ? -.7 + Math.sin(t * 7) * .25 : -.05; });
      etoiles.forEach((s, i) => { const v = R.chaises[i]!; s.visible = v > .3; s.position.set(X[i]!, v >= 2 ? .75 : 2, v >= 2 ? 1.9 : .6); s.rotation.y = t * 4; });
      couches.forEach((q, i) => { q.tete.rotation.z = Math.sin(t * .7 + i * 2) * .25; }); infirmiere.g.position.x = Math.sin(t * .32) * 2.2; infirmiere.g.rotation.y = Math.cos(t * .32) > 0 ? 1.4 : -1.4; infirmiere.g.position.y = Math.abs(Math.sin(t * 5)) * .03;
    },
    liberer() { liberer(scene); },
  };
}
