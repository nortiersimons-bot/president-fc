/** Chez le courtier : quatre petits malheurs sur la table, et une cloche de verre pour chacun. */
import { Builder, liberer, T, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export type Malheur = 'vol' | 'tempete' | 'blessures' | 'annulation';
export interface EtatCourtier { graine: number; couleurs: [string, string]; offertes: Malheur[]; courtier: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeCourtier extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => Malheur | null; regler: (r: { choix: Malheur[]; fini: boolean }) => void }
export function creerCourtier(e: EtatCourtier): MondeCourtier {
  const { scene, b } = depart(e.couleurs, '#231f1c', 8), [c1, c2] = e.couleurs, H = 1; piece(b, 9, 8, e.couleurs, '#d9d3c2', ['#8f7355', '#876b4e']);
  b.block('#8a6240', 0, H - .1, .1, 3.7, .1, 3.4).block('#75522f', 0, 0, .1, 3.3, H - .1, 2.9); for (let i = 0; i < 3; i++) for (let j = 0; j < 9; j++) b.block(['#7a4c5e', '#4b6a7d', '#8a7a4a', '#5e7a5a'][(i * 3 + j) % 4]!, -1.5 + j * .36, 1.5 + i * .72, -3.7, .28, .56, .4); for (let i = 0; i < 3; i++) b.block('#6d4c33', 0, 1.42 + i * .72, -3.7, 3.6, .07, .5);
  b.block('#f7f4ea', 0, H, 1.5, .75, .02, .32).block('#20242a', .2, H + .02, 1.5, .28, .025, .03); scene.add(b.mesh());
  const lui = personnage(e.courtier.traits, e.courtier.habit, e.couleurs); lui.g.scale.setScalar(1.12); poser(scene, lui.g, 0, 0, -2, 0);
  const PLACES: V3[] = e.offertes.length === 4 ? [[-.82, H, -.62], [.82, H, -.62], [-.82, H, .72], [.82, H, .72]] : [[-.95, H, -.2], [.95, H, -.2], [0, H, .55]], verre = new T.MeshStandardMaterial({ color: '#cfeaf2', transparent: true, opacity: .3, roughness: .05, depthWrite: false }), GV = new T.SphereGeometry(.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), vifs: ((t: number, ok: boolean) => void)[] = [];
  const choses = e.offertes.map((k, i) => {
    const G = new T.Group(), q = new Builder(); q.add('cyl', '#5d8f45', 0, .02, 0, 1.02, .04, 1.02);
    if (k === 'vol') {
      q.block('#a5623f', -.08, .04, -.08, .56, .3, .38).add('prism', '#4c5257', -.08, .34, -.08, .66, .18, .48).block('#2a201a', -.02, .04, .115, .13, .22, .02).block(c1, -.08, .28, .12, .4, .05, .02); G.add(q.mesh()); const v = new Builder(); v.block('#22282d', 0, 0, 0, .1, .2, .08).add('ball', '#e6b894', 0, .25, 0, .1, .1, .1).block('#1a1e22', 0, .245, .04, .11, .03, .03).add('ball', '#e9dcb8', .1, .1, .02, .16, .18, .14).block('#c8453a', .1, .1, .09, .05, .05, .01); const m = v.mesh(); G.add(m); vifs.push((t, ok) => { const u = (t * .35) % 1; m.position.set(ok ? .22 : -.02 + u * .4, .04 + (ok ? 0 : Math.abs(Math.sin(t * 9)) * .02), .22 + (ok ? 0 : u * .08)); m.rotation.y = ok ? 0 : 1.2; });
    } else if (k === 'tempete') {
      q.block('#c9b79a', 0, .04, 0, .54, .28, .36); for (const x of [-1, 1]) q.block('#6d8796', x * .13, .13, .185, .12, .11, .01); G.add(q.mesh()); const toit = new Builder().add('box', '#7d3a30', 0, 0, 0, .62, .035, .46).mesh(), arbre = new Builder().block('#6d4c33', 0, 0, 0, .04, .2, .04).add('ball', '#4d7a3a', 0, .28, 0, .2, .24, .2).mesh(), vent = new Builder(); for (let j = 0; j < 4; j++) vent.block('#ffffff', -.1 + (j % 2) * .22, .3 + j * .11, .18 - j * .1, .28, .012, .012); const mv = vent.mesh(new T.MeshBasicMaterial({ color: '#dff0f5', transparent: true, opacity: .8 }), false); arbre.position.set(-.36, .04, .16); G.add(toit, arbre, mv);
      vifs.push((t, ok) => { const u = ok ? 0 : .5 + Math.sin(t * 2.2) * .5; toit.position.set(u * .16, .34 + u * .17, 0); toit.rotation.z = u * .5; arbre.rotation.z = ok ? 0 : -.35 + Math.sin(t * 9) * .1; mv.visible = !ok; mv.position.x = ((t * .9) % .5) - .25; });
    } else if (k === 'blessures') {
      G.add(q.mesh()); const j = personnage({ peau: '#e6b894', cheveux: '#4a3a2c', coiffure: 'plat', barbe: 'aucune', lunettes: false } as Quelquun['traits'], { type: 'joueur', haut: c1, bas: c2 }, e.couleurs), pl = new Builder(); pl.block('#fbfbf6', .13, .06, .02, .26, .62, .3); for (const s of [-1, 1]) pl.add('box', '#a5794c', s * .52, .62, .06, .05, 1.28, .05).block('#a5794c', s * .52, 1.24, .06, .1, .06, .26); j.g.add(pl.mesh()); j.g.scale.setScalar(.36); j.g.position.y = .04; G.add(j.g); vifs.push((t, ok) => { j.g.rotation.set(0, Math.sin(t * .8) * .2, ok ? 0 : Math.sin(t * 2.4) * .09); j.tete.rotation.x = ok ? -.1 : .3; for (const [n, s] of [[0, -1], [1, 1]] as const) j.bras[n].rotation.z = s * .35; });
    } else {
      for (const s of [-1, 1]) q.block('#fbfbf6', s * .27, .04, -.12, .035, .36, .035); q.block('#fbfbf6', 0, .38, -.12, .57, .035, .035).add('ball', '#f4f6f2', .02, .1, .18, .12, .12, .12); G.add(q.mesh()); const n = new Builder(); for (const [x, y, s] of [[-.14, .72, .3], [.08, .76, .36], [.22, .7, .24]] as const) n.add('ball', '#8d979b', x, y, 0, s, s * .7, s); const nu = n.mesh(), g = new Builder(); for (let j = 0; j < 14; j++) g.block('#bfe0ee', -.28 + (j % 7) * .1, .1 + ((j * 5) % 9) * .06, -.12 + (j % 3) * .12, .012, .07, .012); const gt = g.mesh(new T.MeshBasicMaterial({ color: '#bfe0ee' }), false); G.add(nu, gt);
      vifs.push((t, ok) => { gt.visible = !ok; gt.position.y = -((t * .8) % .12); nu.position.x = Math.sin(t * .6) * .04; });
    }
    const cloche = new T.Mesh(GV, verre), pied = new Builder().add('ball', '#e6d08a', 0, .98, 0, .1, .1, .1).mesh(); cloche.scale.set(1.04, 1.9, 1.04); cloche.add(pied); pied.scale.set(1 / 1.04, 1 / 1.9, 1 / 1.04); cloche.position.y = 2.6; G.add(cloche); const z = new T.Mesh(new T.CylinderGeometry(.62, .62, 1, 10), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = .5; G.add(z); G.userData.coin = k; poser(scene, G, ...PLACES[i]!); return { k, G, cloche };
  });
  let choix: Malheur[] = [], fini = false;
  return {
    scene, at: {}, vues: { table: { t: [0, 1.1, -.55], az: 0, el: .88, p: 3.75, l: 7.8 } },
    viser(ray) { const h = ray.intersectObjects(choses.map((z) => z.G), true)[0]; let o: T.Object3D | null = h?.object ?? null; while (o && !o.userData.coin) o = o.parent; return (o?.userData.coin as Malheur | undefined) ?? null; },
    regler(q) { choix = q.choix; fini = q.fini; },
    update(dt, t) {
      choses.forEach((c, i) => { const ok = choix.includes(c.k), y = ok ? .04 : 2.4; c.cloche.position.y += (y - c.cloche.position.y) * Math.min(1, dt * (ok ? 9 : 4)); c.cloche.visible = c.cloche.position.y < 2.2; vifs[i]!(t, ok); });
      lui.bras[0].rotation.x = fini ? -1.4 : -.55; lui.bras[1].rotation.x = -.55 + Math.sin(t * 1.4) * .12; lui.tete.rotation.set(.22, Math.sin(t * .6) * .25, 0);
    },
    liberer() { liberer(scene); },
  };
}
