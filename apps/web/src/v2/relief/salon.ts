/** Un après-midi à la maison de repos : trois fauteuils, la pluie à la fenêtre, et une chaise libre pour vous. */
import type { Resident } from '@president-fc/engine';
import { Builder, hasard, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatSalon { graine: number; couleurs: [string, string]; boite: boolean; moi: Pick<Quelquun, 'traits' | 'habit'>; gens: Pick<Quelquun, 'traits' | 'habit'>[] }
export interface MondeSalon extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => Resident | null; regler: (r: { choisi: Resident | null; vus: Resident[]; humeur: number }) => void }
const G: Resident[] = ['gardien', 'cuisiniere', 'delegue'], P: [number, number, number][] = [[-1.75, -.7, .4], [0, -1.35, 0], [1.75, -.7, -.4]];
export function creerSalon(e: EtatSalon): MondeSalon {
  const { scene, b } = depart(e.couleurs, '#26231f', 8), r = hasard(e.graine), [c1, c2] = e.couleurs; piece(b, 7.6, 7.4, ['#8fb0a0', '#e9e2cf'], '#e8ddc4', ['#b08d66', '#a8855f']);
  b.block('#fbf8ef', 1.35, 1.35, -3.62, 2.5, 1.75, .1).block('#b9cfd8', 1.35, 1.45, -3.56, 2.3, 1.55, .04).block('#fbf8ef', 1.35, 1.45, -3.52, .07, 1.55, .05).block('#a9564a', -.02, 1.1, -3.5, .34, 2.3, .12).block('#a9564a', 2.72, 1.1, -3.5, .34, 2.3, .12); for (const [x, y, c] of [[-1.3, 2.5, '#6b5a3c'], [-2.1, 2.2, '#8a6240'], [-1.95, 2.95, '#5a3d26']] as const) b.block(c, x, y, -3.6, .56, .42, .06).block('#efe6d0', x, y + .05, -3.56, .46, .32, .03);
  b.block('#5a3d26', -2.95, 0, -3.1, 1.2, .8, .6).block('#22282b', -2.95, .8, -3.1, .95, .62, .3).block('#7fa6b8', -2.95, .86, -2.94, .82, .5, .02).add('ball', '#5f8a3c', 3.2, 1.05, -3, .9, 1, .9).block('#c8794a', 3.2, 0, -3, .5, .55, .5);
  b.add('cyl', '#c9b79a', 0, .02, .45, 3.6, .03, 2.6).add('cyl', '#b5604a', 0, .03, .45, 3, .03, 2.1).add('cyl', '#8a6240', 0, .46, .4, 1.3, .06, 1).block('#6d4c33', 0, 0, .4, .14, .46, .14).add('cyl', '#fbfaf4', -.2, .51, .35, .55, .04, .55).add('cyl', '#d99a4a', -.2, .56, .35, .46, .08, .46); for (const x of [.3, .42]) b.add('cyl', '#fbfaf4', x, .56, .3 + x * .4, .13, .12, .13);
  P.forEach(([x, z, ry], i) => { const c = ['#4b6a7d', '#8a4c5a', '#5e6b4a'][i]!; b.at(x, 0, z, ry).block(c, 0, .18, 0, 1.05, .38, .95).block(c, 0, .18, -.42, 1.05, 1.35, .26).block(c, -.55, .18, 0, .2, .62, .95).block(c, .55, .18, 0, .2, .62, .95).block('#fbf8ef', 0, 1.2, -.27, .6, .34, .04); b.at(); }); scene.add(b.mesh());
  const pluie = Array.from({ length: 22 }, () => { const m = new T.Mesh(new T.BoxGeometry(.015, .16, .01), new T.MeshBasicMaterial({ color: '#f4fbff', transparent: true, opacity: .75 })); m.position.set(.3 + r() * 2.1, 1.5 + r() * 1.4, -3.5); scene.add(m); return { m, v: 1.6 + r() * 1.4 }; });
  const gens = e.gens.map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs, true), H = new T.Group(); q.g.scale.setScalar(1.12); H.add(q.g); const z = new T.Mesh(new T.BoxGeometry(1.2, 1.9, 1.1), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = 1; z.userData.resident = G[i]; H.add(z); const [x, y, ry] = P[i]!; poser(scene, H, x, .02, y + .1, ry); const s = new Builder().add('sph', '#f5b81f', 0, 2.35, 0, .2, .2, .2).mesh(); H.add(s); return { q, H, s }; });
  const journal = new Builder().add('box', '#f1ede0', 0, .92, .72, .62, .02, .4, 0, .5).add('box', '#8d959b', 0, .935, .72, .5, .02, .07, 0, .5).mesh(); gens[0]!.H.add(journal); const tablier = new Builder().add('box', '#fbfaf4', 0, 1.12, .21, .4, .5, .03).block(c1, 0, 1.3, .22, .41, .05, .03).mesh(); gens[1]!.H.add(tablier);
  const boite = new Builder().block('#8a6240', 0, 0, 0, .62, .34, .44).block('#a87b4f', 0, .34, 0, .66, .06, .48).block(c1, 0, .1, .23, .3, .14, .02).block(c2, 0, .14, .245, .22, .04, .02).mesh(); boite.visible = e.boite; poser(scene, boite, 2.35, 0, .55, -.4);
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs, true); moi.g.scale.setScalar(1.08); const chaise = new Builder().block('#6d4c33', 0, .5, -.02, .62, .07, .58).block('#6d4c33', 0, .55, -.3, .62, .75, .06); for (const x of [-1, 1]) for (const z of [-1, 1]) chaise.block('#5a3d26', x * .27, 0, z * .24, .06, .5, .06); const M = new T.Group(); M.add(moi.g, chaise.mesh()); poser(scene, M, -.6, 0, 2.3, 2.9);
  const l = new T.PointLight('#ffeccb', 20, 11, 1.5); l.position.set(0, 4, 1.6); scene.add(l); let R = { choisi: null as Resident | null, vus: [] as Resident[], humeur: 0 };
  return {
    scene, at: {}, vues: { salon: { t: [0, 1.35, -.4], az: 0, el: .27, p: 5.1, l: 10 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.resident); return h ? (h.object.userData.resident as Resident) : null; }, regler(q) { R = q; },
    update(dt, t) {
      for (const x of pluie) { x.m.position.y -= x.v * dt; if (x.m.position.y < 1.5) x.m.position.y = 2.95; }
      gens.forEach((g, i) => { const k = G[i]!, on = R.choisi === k, vu = R.vus.includes(k), gai = on && R.humeur > 0, froid = on && R.humeur < 0; g.s.visible = !vu && !R.choisi; g.s.position.y = Math.sin(t * 2.6 + i) * .06; g.q.tete.rotation.set(froid ? .25 : gai ? -.08 : .1 + Math.sin(t * .5 + i) * .05, on ? 0 : Math.sin(t * .35 + i * 2) * .35, froid ? Math.sin(t * 7) * .07 : 0); g.q.bras.forEach((a, s) => { a.rotation.x = gai ? -.5 + Math.sin(t * 9 + s * 2) * .3 : -.05; }); g.q.g.position.y = gai ? Math.abs(Math.sin(t * 8)) * .02 : 0; });
      const c = R.choisi ? P[G.indexOf(R.choisi)]! : null, bx = c ? c[0] * .62 + (c[0] === 0 ? -1 : 0) : -.6, bz = c ? c[1] + 1.75 : 2.3; M.position.x += (bx - M.position.x) * Math.min(1, dt * 4); M.position.z += (bz - M.position.z) * Math.min(1, dt * 4); M.rotation.y = c ? Math.atan2(c[0] - M.position.x, c[1] - M.position.z) : 2.9; moi.tete.rotation.x = Math.sin(t * 1.2) * .06; boite.rotation.y = -.4; boite.position.y = R.choisi === 'delegue' ? Math.abs(Math.sin(t * 2)) * .03 : 0;
    },
    liberer() { liberer(scene); },
  };
}
