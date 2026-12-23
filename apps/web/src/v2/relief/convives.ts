/** La table du cercle, vue d'en haut : six chaises, six patrons, et des fils entre ceux qui se cherchent. */
import { Builder, hasard, liberer, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatConvives { graine: number; couleurs: [string, string]; gens: (Pick<Quelquun, 'traits' | 'habit'> & { nom: string })[] }
export interface MondeConvives extends MondeSalle { vues: Record<string, Vue>; atM: V3[]; viser: (r: T.Raycaster) => number | null; regler: (r: { places: number[]; pris: number | null; fini: boolean; affaires: number[]; froids: number[] }) => void }
const N = 6, R = 1.72, A = (i: number) => -Math.PI / 2 + (i * Math.PI * 2) / N + Math.PI / 6, P = (i: number): [number, number] => [Math.cos(A(i)) * R, Math.sin(A(i)) * R * 1.05];
export function creerConvives(e: EtatConvives): MondeConvives {
  const { scene, b } = depart(e.couleurs, '#231d19', 8), r = hasard(e.graine), H = .98; piece(b, 9.4, 9.4, e.couleurs, '#e0d2b2', ['#8f6f50', '#876849']);
  b.add('cyl', '#fdfbf4', 0, H - .03, 0, 2.5, .07, 2.6).add('cyl', '#f1ecdf', 0, H - .28, 0, 2.52, .45, 2.62).add('cyl', '#6d4c33', 0, .35, 0, .5, .7, .5).add('cyl', '#5b9a5a', 0, H + .12, 0, .22, .24, .22); for (let i = 0; i < 7; i++) b.add('ball', ['#e07ab0', '#f0c33c', '#ffffff'][i % 3]!, Math.cos(i * .9) * .13, H + .32 + (i % 2) * .06, Math.sin(i * .9) * .13, .13, .13, .13);
  for (let i = 0; i < N; i++) { const [x, z] = P(i), k = .6; b.add('cyl', '#ffffff', x * k, H + .02, z * k, .46, .03, .46).add('cyl', ['#c9854a', '#a5402c', '#d9b24a'][i % 3]!, x * k, H + .05, z * k, .28, .06, .28).add('ball', '#5b9a4a', x * k + .08, H + .08, z * k + .05, .12, .08, .12).add('cyl', '#8c2f3a', x * k * .72 + z * .1, H + .14, z * k * .72 - x * .1, .1, .22, .1); b.at(x * 1.1, 0, z * 1.1, Math.atan2(-x, -z)).block('#5b3d2a', 0, .5, 0, .72, .08, .68).block('#5b3d2a', 0, .58, -.34, .72, .7, .07); for (const s of [-1, 1]) for (const q of [-1, 1]) b.block('#4a3020', s * .3, 0, q * .28, .06, .5, .06); b.at(); } scene.add(b.mesh());
  const gens = e.gens.map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs, true), G = new T.Group(); q.g.scale.setScalar(1.12); G.add(q.g); const c = textPlane(g.nom, .95, .23, { bg: '#fffdf6', fg: '#24303a' }); c.rotation.x = -.9; c.position.set(0, H + .1, 1.02); G.add(c); const z = new T.Mesh(new T.CylinderGeometry(.62, .62, 2.2, 8), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = 1.1; G.add(z); G.userData.coin = i + 1; scene.add(G); return { q, G, ph: r() * 6 }; });
  const anneau = new T.Mesh(new T.TorusGeometry(.62, .05, 8, 28), new T.MeshBasicMaterial({ color: '#ffc72c' })); anneau.rotation.x = Math.PI / 2; anneau.visible = false; scene.add(anneau); const l = new T.PointLight('#ffe6bc', 30, 12, 1.6); l.position.set(0, 4, .5); scene.add(l);
  const atM: V3[] = e.gens.map(() => [0, 2, 0]); let q = { places: e.gens.map((_, i) => i), pris: null as number | null, fini: false, affaires: [] as number[], froids: [] as number[] }, tf = 0, neuf = true;
  return {
    scene, at: {}, atM, vues: { table: { t: [0, .95, .1], az: 0, el: .98, p: 5, l: 10.4 } },
    viser(ray) { const h = ray.intersectObjects(gens.map((g) => g.G), true)[0]; let o: T.Object3D | null = h?.object ?? null; while (o && !o.userData.coin) o = o.parent; return o ? (o.userData.coin as number) - 1 : null; },
    regler(z) { if (z.fini && !q.fini) tf = 0; q = z; z.places.forEach((g, i) => { const [x, zz] = P(i); atM[g] = [x * 1.02, 2.05, zz * 1.02]; }); },
    update(dt, t) {
      tf += dt; q.places.forEach((g, i) => { const o = gens[g]!, [x, z] = P(i), k = neuf ? 1 : Math.min(1, dt * 7), d = Math.hypot(x - o.G.position.x, z - o.G.position.z); o.G.position.x += (x - o.G.position.x) * k; o.G.position.z += (z - o.G.position.z) * k; o.G.position.y = d > .05 ? Math.min(.5, d * .4) : q.pris === g ? .12 + Math.sin(t * 5) * .04 : 0; const a = Math.atan2(-o.G.position.x, -o.G.position.z), de = Math.atan2(Math.sin(a - o.G.rotation.y), Math.cos(a - o.G.rotation.y)); o.G.rotation.y += de * k; if (q.pris === g) { anneau.position.set(o.G.position.x, .72, o.G.position.z); } const bien = q.fini && q.affaires.includes(g), froid = q.fini && q.froids.includes(g); o.q.bras[1].rotation.x = bien ? -1.5 + Math.sin(tf * 8 + o.ph) * .3 : -.35 + Math.sin(t * 1.6 + o.ph) * .15; o.q.bras[0].rotation.x = -.35; o.q.tete.rotation.set(froid ? .35 : 0, froid ? .9 : Math.sin(t * .8 + o.ph) * .4, 0); }); neuf = false; anneau.visible = q.pris !== null;
    },
    liberer() { liberer(scene); },
  };
}
