/** Un collectionneur de stades, son sac et son carnet. On touche ce qu'on veut lui montrer, il y court et photographie. */
import type { Curiosite } from '@president-fc/engine';
import { Builder, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'>;
export interface EtatCurieux { graine: number; couleurs: [string, string]; moi: Qui; lui: Qui; choses: Curiosite[]; banc: [string, string] | null }
export interface MondeCurieux extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => Curiosite | null; regler: (r: { choix: Curiosite | null }) => void }
const CHOSES: Record<Curiosite, (b: Builder, c: [string, string], banc: [string, string] | null) => void> = {
  buvette: (b, [c1]) => { b.block('#b98a56', 0, 0, 0, 1.7, 1.5, .9).block('#5b3f28', 0, .75, .46, 1.3, .6, .04).block('#8a6240', 0, .68, .55, 1.5, .08, .3); for (let i = 0; i < 6; i++) b.block(i % 2 ? '#fbf6e6' : c1, -.75 + i * .3, 1.42, .55, .3, .07, .6, 0); b.add('cyl', '#c9ced0', -.4, .86, .55, .12, .24, .12).add('cyl', '#e2ac2c', .2, .84, .58, .12, .18, .12).add('prism', '#7a3f2c', 0, 1.5, -.05, 1.9, .45, 1.1); },
  tribune: (b, [c1, c2]) => { for (let i = 0; i < 3; i++) b.block('#a07a50', 0, .2 + i * .3, .3 - i * .35, 1.9, .08, .36).block('#7b5a3a', 0, 0, .2 - i * .35, 1.8, .2 + i * .3, .06); for (const x of [-.92, .92]) b.block('#6a4a2e', x, 0, -.6, .08, 2, .08); b.block(c1, 0, 1.95, -.3, 2.1, .08, 1.2).block(c2, 0, 1.86, .3, 2.1, .1, .05); },
  fresque: (b, [c1, c2]) => { b.block('#d9cdb4', 0, 0, 0, 1.9, 1.7, .16).block(c1, 0, .12, .09, 1.7, 1.45, .02).add('cyl', '#fbfbf6', .3, .85, .11, .7, .03, .7, 0, Math.PI / 2).add('cyl', '#22282b', .3, .85, .13, .22, .03, .22, 0, Math.PI / 2).block(c2, -.5, .3, .11, .3, .9, .03, 0).block('#f0c9a4', -.5, 1.2, .11, .22, .22, .03); },
  banc: (b, _, k) => { const [a, z] = k ?? ['#8a6240', '#6a4a2e']; b.block(a, 0, .42, 0, 1.7, .1, .42).block(z, 0, .62, -.2, 1.7, .5, .07).block('#5f666a', -.65, 0, 0, .1, .42, .4).block('#5f666a', .65, 0, 0, .1, .42, .4); },
  musee: (b, [c1, c2]) => { b.block('#6d4c33', 0, 0, 0, 1.5, .7, .6).block('#bfe0ee', 0, .7, -.28, 1.5, 1, .03).block('#8a6240', 0, 1.7, 0, 1.6, .08, .66); for (const x of [-.74, .74]) b.block('#8a6240', x, .7, .28, .06, 1, .06).block('#8a6240', x, .7, -.28, .06, 1, .06); b.add('cyl', '#e2ac2c', -.4, .78, 0, .2, .14, .2).add('cone', '#e2ac2c', -.4, 1.02, 0, .28, .36, .28, 0, Math.PI).block(c1, .2, .72, 0, .34, .5, .06).block(c2, .2, .92, .03, .34, .1, .04).add('ball', '#a0764a', .56, .84, .05, .26, .26, .26); },
  kop: (b, [c1, c2]) => { b.add('cyl', c1, 0, .55, 0, .95, .75, .95).add('cyl', '#fbf6e6', 0, .94, 0, .9, .05, .9).add('cyl', c2, 0, .22, 0, 1, .08, 1).add('cyl', c2, 0, .88, 0, 1, .08, 1).block('#8a6240', .3, 1, .1, .6, .05, .05, .6).block('#8a6240', -.8, 0, -.3, .06, 2, .06).block(c1, -.4, 1.45, -.3, .8, .5, .03).block(c2, -.4, 1.65, -.28, .8, .12, .03); },
  plaine: b => { b.block('#fbf6ee', 0, .5, 0, 1.15, .6, .5).block('#3a302a', .15, .62, .02, .4, .4, .52).block('#3a302a', -.4, .8, 0, .3, .32, .53).block('#fbf6ee', .78, .8, 0, .36, .38, .34).block('#e8b8a8', .98, .78, 0, .1, .22, .3).block('#3a302a', .72, 1.14, .16, .1, .12, .06).block('#3a302a', .72, 1.14, -.16, .1, .12, .06); for (const x of [-.42, .42]) for (const z of [-.16, .16]) b.block('#e8e2d6', x, 0, z, .13, .52, .13); b.block('#e8b8a8', -.3, .42, 0, .26, .12, .24).add('cyl', '#e2ac2c', .72, .62, .2, .12, .14, .12); },
};
export function creerCurieux(e: EtatCurieux): MondeCurieux {
  const { scene, b, r } = plaine(e.graine, { portee: 10 }), [c1, c2] = e.couleurs; haie(b, r, -9, 18); b.block('#fbfbf6', 0, .012, -4.4, 18, .012, .1); for (let i = 0; i < 14; i++) b.block('#c9ced0', -7.8 + i * 1.2, 0, -4.1, .06, .85, .06).block(i % 2 ? c1 : c2, -7.2 + i * 1.2, .78, -4.1, 1.2, .1, .07); b.block('#c4b48f', 0, 0, 2.6, 18, .02, 2.6); scene.add(b.mesh());
  const n = e.choses.length, X = (i: number): [number, number] => (n <= 2 ? [[-1.35, -.4], [1.35, -.4]] : n === 3 ? [[-1.5, .5], [1.5, .5], [0, -2.1]] : [[-1.5, .6], [1.5, .6], [-1.4, -2.4], [1.4, -2.4]])[i] as [number, number];
  const choses = e.choses.map((id, i) => { const g = new T.Group(), k = new Builder(); CHOSES[id](k, e.couleurs, e.banc); g.add(k.mesh()); const z = new T.Mesh(new T.BoxGeometry(2.3, 2.1, 1.6), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = 1; z.userData.chose = id; g.add(z); const rond = new T.Mesh(new T.RingGeometry(1.12, 1.24, 36), new T.MeshBasicMaterial({ color: '#fbf6e6', side: T.DoubleSide })); rond.rotation.x = -Math.PI / 2; rond.position.y = .03; g.add(rond); const [x, zz] = X(i); poser(scene, g, x, 0, zz, x < 0 ? .22 : -.22); return { id, g, rond, x, z: zz }; });
  const lui = personnage(e.lui.traits, e.lui.habit, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(1.12); moi.g.scale.setScalar(1.1); poser(scene, lui.g, .42, 0, 2.2, Math.PI); poser(scene, moi.g, -.5, 0, 2.3, Math.PI - .3);
  lui.g.add(new Builder().block('#3f6b4e', 0, .72, -.34, .56, .7, .32).add('cyl', '#c98a3a', 0, 1.52, -.34, .2, .62, .2, 0, 0, Math.PI / 2).block('#2c4a38', 0, .82, -.52, .36, .3, .08).block('#e2ac2c', .16, 1.2, -.51, .1, .1, .02).block('#d42f27', -.14, 1.2, -.51, .12, .08, .02).block('#2f5fa8', 0, 1.3, -.51, .1, .1, .02).mesh());
  const app = new Builder().block('#22282b', 0, -.72, .14, .3, .2, .14).add('cyl', '#5f666a', 0, -.62, .25, .13, .12, .13, 0, Math.PI / 2).mesh(); lui.bras[1].add(app);
  const flash = new T.Mesh(new T.CircleGeometry(.5, 20), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); scene.add(flash); const cliches = [0, 1, 2].map((i) => { const g = new Builder().block('#fbfaf4', 0, 0, 0, .34, .4, .02).block(i % 2 ? c1 : '#6fae4f', 0, .1, .012, .27, .24, .015).mesh(); g.visible = false; scene.add(g); return g; });
  let choix: Curiosite | null = null, depuis = 0;
  return {
    scene, at: {}, vues: { pre: { t: [0, .95, -.1], az: 0, el: .46, p: 5.7, l: 12 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.chose); return h ? (h.object.userData.chose as Curiosite) : null; }, regler(q) { if (q.choix !== choix) depuis = 0; choix = q.choix; },
    update(dt, t) {
      depuis += dt; const c = choses.find((x) => x.id === choix), P = lui.g.position; flash.visible = false; cliches.forEach((g) => { g.visible = false; });
      for (const x of choses) { const on = x.id === choix; (x.rond.material as T.MeshBasicMaterial).color.set(on ? '#f5b81f' : '#fbf6e6'); x.rond.visible = !choix || on; x.g.scale.setScalar(on ? 1.04 + Math.sin(t * 4) * .015 : 1); }
      if (!c) { lui.tete.rotation.y = Math.sin(t * 1.4) * .7; lui.bras[1].rotation.x = -.9 + Math.sin(t * 2) * .1; moi.bras[0].rotation.x = -1.2 + Math.sin(t * 1.6) * .15; moi.tete.rotation.y = Math.sin(t * .8) * .3; return; }
      const ou = c.x > .2 ? -1.55 : 1.55, me = moi.g.position; me.x += (ou - me.x) * Math.min(1, dt * 2.5); moi.g.rotation.y = Math.PI + (ou > 0 ? .55 : -.55);
      const X = c.x * .62, Z = c.z + 1.6, dx = X - P.x, dz = Z - P.z, d = Math.hypot(dx, dz), arrive = d < .08; if (!arrive) { const v = Math.min(d, dt * 2.6); P.x += dx / d * v; P.z += dz / d * v; lui.g.rotation.y = Math.atan2(dx, dz); P.y = Math.abs(Math.sin(t * 11)) * .06; lui.bras[0].rotation.x = Math.sin(t * 11) * .7; lui.bras[1].rotation.x = -.6; return; }
      P.y = 0; const vers = Math.atan2(c.x - P.x, c.z - P.z); lui.g.rotation.y += (vers - lui.g.rotation.y) * Math.min(1, dt * 6); lui.bras[0].rotation.x = lui.bras[1].rotation.x = -1.7; lui.tete.rotation.y = 0; const k = (depuis * .7) % 1; flash.visible = true; flash.position.set(P.x + Math.sin(vers) * .5, 1.35, P.z + Math.cos(vers) * .5 + .3); (flash.material as T.MeshBasicMaterial).opacity = Math.max(0, 1 - k * 5) * .9; flash.scale.setScalar(.6 + k); moi.bras[0].rotation.x = -.1; moi.bras[1].rotation.x = -2.7;
      const nb = Math.min(3, Math.floor(depuis * .7)); for (let i = 0; i < nb; i++) { const g = cliches[i]!; g.visible = true; g.position.set(P.x + (P.x < 0 ? 1 : -1) * (.75 + i * .42), 1.7 + Math.sin(t * 2 + i) * .05 + i * .16, P.z + .1); g.rotation.set(0, 0, (i - 1) * .14); }
    },
    liberer() { liberer(scene); },
  };
}
