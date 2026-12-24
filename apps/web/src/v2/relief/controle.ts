/** La petite salle du contrôle : un médecin, trois joueurs sur un banc, beaucoup d'eau, et trois flacons qui attendent. */
import { Builder, clamp, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatControle { couleurs: [string, string]; joueurs: Quelquun[]; medecin: Quelquun; moi: Quelquun }
export type EtatBuveur = 'soif' | 'boit' | 'attend' | 'pret' | 'fait';
export interface MondeControle extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { etats: EtatBuveur[]; murmure: number | null }) => void }
const X = [-1.35, 0, 1.35];
export function creerControle(e: EtatControle): MondeControle {
  const { scene, b } = depart(e.couleurs, '#1d2426', 9); piece(b, 7.4, 5.6, e.couleurs, '#dfe8e6', ['#c3ccc9', '#b9c3c0']); b.block('#8a6240', 0, .42, -1.35, 4.4, .12, .62).block('#6b4a30', -2, 0, -1.35, .12, .42, .5).block('#6b4a30', 2, 0, -1.35, .12, .42, .5); b.block('#f3f6f4', 0, .78, .95, 2.7, .07, .75); for (const s of [-1, 1]) b.block('#aab4b6', s * 1.25, 0, .95, .07, .78, .6); for (let i = 0; i < 6; i++) b.add('cyl', '#7fc0dc', 2.6 + (i % 3) * .2, .16, -2.2 + Math.floor(i / 3) * .22, .16, .34, .16).add('cyl', '#2f7fae', 2.6 + (i % 3) * .2, .36, -2.2 + Math.floor(i / 3) * .22, .07, .06, .07); b.block('#c9d4d1', -2.75, 0, -2.45, 1.15, 2.4, .1).block('#5d6b70', -2.32, 1.1, -2.38, .08, .12, .06); scene.add(b.mesh()); poser(scene, textPlane('CONTRÔLE', 2.1, .46, { bg: '#2c5f7a', fg: '#fff' }), .3, 2.75, -2.72);
  const eux = e.joueurs.map((x, i) => { const m = personnage(x.traits, x.habit, e.couleurs, true); m.g.scale.setScalar(1.12); poser(scene, m.g, X[i]!, -.1, -1.3, 0); const verre = new T.Mesh(new T.CylinderGeometry(.075, .06, .2, 12), new T.MeshStandardMaterial({ color: '#a9dcf0', transparent: true, opacity: .75 })); scene.add(verre); const z = new T.Mesh(new T.BoxGeometry(1.25, 2.3, .9), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.set(X[i]!, 1.1, -1.1); z.userData.i = i; scene.add(z);
    const g = new T.Group(), v = new T.Mesh(new T.CylinderGeometry(.13, .13, .42, 16), new T.MeshStandardMaterial({ color: '#e8f3f5', transparent: true, opacity: .4 })), l = new Builder().add('cyl', '#e9c13a', 0, .5, 0, .23, 1, .23).mesh(), cap = new Builder().add('cyl', '#d23c32', 0, .24, 0, .28, .08, .28).mesh(); l.position.y = -.2; g.add(v, l, cap); g.position.set((i - 1) * .62, 1.04, .95); scene.add(g); return { m, verre, l, cap, k: 0 }; });
  const doc = personnage(e.medecin.traits, e.medecin.habit, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); doc.g.scale.setScalar(1.12); moi.g.scale.setScalar(1.12); poser(scene, doc.g, -2.15, 0, .35, 1.1); poser(scene, moi.g, 2.2, 0, .1, -1.35); doc.bras[0].add(new Builder().add('box', '#8a6240', .06, -.62, .1, .34, .03, .44).add('box', '#fff', .06, -.6, .1, .28, .02, .36).mesh()); const l = new T.PointLight('#f4fbff', 22, 12, 1.6); l.position.set(0, 3.4, 1.8); scene.add(l);
  let R = { etats: [] as EtatBuveur[], murmure: null as number | null };
  return {
    scene, at: {}, vues: { salle: { t: [0, 1.25, -.3], az: 0, el: .2, p: 5.2, l: 10 } }, viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.i !== undefined); return h ? h.object.userData.i as number : null; }, regler(x) { R = x; },
    update(dt, t) {
      eux.forEach(({ m, verre, l: f, cap, ...q }, i) => { const s = R.etats[i] ?? 'soif', boit = s === 'boit', att = s === 'attend', pret = s === 'pret', moiQui = R.murmure === i; m.bras[1].rotation.x = boit ? -2.05 : pret ? -2.9 + Math.sin(t * 9) * .15 : -.3; m.bras[0].rotation.x = -.3; m.g.position.x = X[i]! + (att ? Math.sin(t * 7) * .02 : pret ? Math.sin(t * 16) * .03 : 0); m.g.rotation.y = moiQui ? .7 : 0; m.tete.rotation.set(boit ? -.35 : s === 'soif' ? .18 : 0, moiQui ? .5 : s === 'soif' ? Math.sin(t * .6 + i) * .35 : 0, att ? Math.sin(t * 3.4) * .08 : 0); verre.visible = boit; verre.position.set(X[i]! + .3, 1.62, -.95); void q; const cible = s === 'fait' ? .38 : .001; f.scale.y += (cible - f.scale.y) * Math.min(1, dt * 2.5); f.visible = f.scale.y > .01; cap.visible = f.scale.y > .34; });
      doc.tete.rotation.set(.12, .25 + Math.sin(t * .5) * .2, 0); doc.bras[0].rotation.x = -1.15; doc.bras[1].rotation.x = -.9 + Math.sin(t * 6) * .06; moi.tete.rotation.y = R.murmure !== null ? .3 : Math.sin(t * .7) * .3; moi.bras[1].rotation.x = clamp(R.etats.filter((x) => x === 'boit').length, 0, 1) * -1; moi.bras[0].rotation.x = -.1;
    },
    liberer() { liberer(scene); },
  };
}
