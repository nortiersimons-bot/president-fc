/** Un but revu au ralenti, d'avant en arrière avec le doigt : six façons de marquer, un gardien qui n'y peut rien. */
import type { GenreBut } from '@president-fc/engine';
import { Builder, clamp, crowd, hasard, lerp, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatBeauBut { graine: number; genre: GenreBut; couleurs: [string, string]; eux: [string, string]; lui: Quelquun; autres: Quelquun[] }
export interface MondeBeauBut extends MondeSalle { vues: Record<string, Vue>; regler: (r: { k: number; trophee: boolean }) => void }
type P3 = [number, number, number];
/** Où part le ballon, où il est frappé, où il finit ; `fl` : hauteur de la cloche. */
const JEU: Record<GenreBut, { de: P3; pied: P3; fin: P3; fl: number; avant: number; gardien: [number, number]; qui: [P3, P3]; def: P3[] }> = {
  lointain: { de: [-.4, .14, 3.4], pied: [-.5, .16, 1.6], fin: [1.9, 2.05, -10.2], fl: .9, avant: 0, gardien: [0, -9.2], qui: [[-.9, 0, 4.2], [-.75, 0, 1.9]], def: [[.9, 0, -2.4], [-2, 0, -4], [2.4, 0, -5]] },
  volee: { de: [4.6, 1.6, -3.6], pied: [.35, 1, -2.5], fin: [-1.9, 1.7, -10.2], fl: .35, avant: 1.8, gardien: [.3, -9.2], qui: [[-1.4, 0, .4], [-.15, 0, -2.2]], def: [[1.6, 0, -4.4], [-2, 0, -4.8], [2.8, 0, -6]] },
  tete: { de: [-4.8, .2, -5.2], pied: [1.35, 2.35, -5.8], fin: [1.9, .5, -10.2], fl: .1, avant: 2.4, gardien: [-.7, -9.2], qui: [[2.4, 0, -2.4], [1.3, 0, -5.5]], def: [[.2, 0, -6.4], [2.2, 0, -7], [-1.6, 0, -6.6]] },
  lob: { de: [.2, .14, .6], pied: [.1, .18, -1.6], fin: [-.4, 1.1, -10.2], fl: 3.4, avant: 0, gardien: [.1, -5.2], qui: [[0, 0, 1.6], [-.1, 0, -1.3]], def: [[2, 0, -.4], [-2, 0, 0], [2.8, 0, -4]] },
  solo: { de: [-1.4, .14, 3.6], pied: [.9, .14, -5.4], fin: [-1.7, .3, -10.2], fl: .15, avant: 0, gardien: [.6, -8.6], qui: [[-1.6, 0, 4], [.75, 0, -5.1]], def: [[-2.3, 0, 1], [2.3, 0, -1.4], [-1.9, 0, -3.8]] },
  coupfranc: { de: [-.6, .14, 1.4], pied: [-.6, .16, 1.4], fin: [1.95, 1.95, -10.2], fl: 2, avant: 0, gardien: [-.6, -9.2], qui: [[-1.5, 0, 4], [-.85, 0, 1.75]], def: [[-.55, 0, -3], [.1, 0, -3], [.75, 0, -3]] },
};
const C0 = .42;
export function creerBeauBut(e: EtatBeauBut): MondeBeauBut {
  const { scene, b } = plaine(e.graine, { portee: 11 }), J = JEU[e.genre], h = hasard(e.graine); but(b, 0, -10, 0, 5.4, 2.35); for (const s of [-1, 1]) b.block('#f4f7f2', s * 4.4, .012, -8, .1, .012, 4.4); b.block('#f4f7f2', 0, .012, -5.9, 8.9, .012, .1).block('#f4f7f2', 0, .012, -10, 30, .012, .1).block('#8b949c', 0, 0, -13.5, 26, .9, .2).block(e.couleurs[0], 0, .2, -13.38, 26, .5, .03); for (let i = 0; i < 3; i++) b.block('#a39d90', 0, 0, -15 - i * 1.1, 26, .5 + i * .55, 1.1); scene.add(b.mesh());
  const places: T.Vector3[] = []; for (let i = 0; i < 3; i++) for (let x = -10; x <= 10; x += .95) places.push(new T.Vector3(x + h() * .3, .5 + i * .55, -15 - i * 1.1)); const F = crowd(places, e.couleurs, h, 1.25); F.fill(46); scene.add(F.g);
  const lui = personnage(e.lui.traits, e.lui.habit, e.couleurs), autres = e.autres.slice(0, 4).map((x) => personnage(x.traits, x.habit, e.eux)); for (const x of [lui, ...autres]) { x.g.scale.setScalar(1.12); scene.add(x.g); } const gardien = autres[0]!, defs = autres.slice(1);
  const ballon = new T.Mesh(new T.IcosahedronGeometry(.21, 1), new T.MeshStandardMaterial({ color: '#ffffff', flatShading: true })); ballon.castShadow = true; scene.add(ballon); const trace = Array.from({ length: 16 }, () => { const m = new T.Mesh(new T.SphereGeometry(.075, 6, 6), new T.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: .8 })); scene.add(m); return m; });
  const prix = new Builder().add('cyl', '#5b3a22', 0, .06, 0, .4, .12, .4).block('#e6c25a', 0, .12, 0, .14, .5, .07).add('cyl', '#e6c25a', 0, .74, 0, .34, .08, .34, 0, Math.PI / 2).mesh(); prix.visible = false; scene.add(prix);
  const pos = (k: number, v: T.Vector3) => { if (k < C0) { const q = k / C0; if (e.genre === 'solo') return v.set(lerp(J.de[0], J.pied[0], q) + Math.sin(q * Math.PI * 3) * .75, .15, lerp(J.de[2], J.pied[2], q)); return v.set(lerp(J.de[0], J.pied[0], q), lerp(J.de[1], J.pied[1], q) + Math.sin(q * Math.PI) * J.avant, lerp(J.de[2], J.pied[2], q)); } const q = Math.min(1, (k - C0) / .34), bond = Math.max(0, (k - C0 - .34) / .24); v.set(lerp(J.pied[0], J.fin[0], q) + (e.genre === 'coupfranc' ? -Math.sin(q * Math.PI) * .8 : 0), lerp(J.pied[1], J.fin[1], q) + Math.sin(q * Math.PI) * J.fl, lerp(J.pied[2], J.fin[2], q)); if (bond) { v.y = Math.max(.16, v.y * (1 - bond * 1.6)); v.z += bond * .3; } return v; };
  let R = { k: 0, trophee: false }; const V = new T.Vector3(), W = new T.Vector3();
  const u = { scene, at: {}, vues: { but: { t: [0, 1.5, -4.6], az: .08, el: .17, p: 8.9, l: 14 }, lui: { t: [0, 1.5, 1.4], az: 0, el: .1, p: 4.6, l: 9 } } as Record<string, Vue>, regler(x: typeof R) { R = x; },
    update(_dt: number, t: number) {
      const k = R.trophee ? 1 : clamp(R.k), q = clamp(k / C0), ap = clamp((k - C0) / .34), fete = clamp((k - .8) / .1); ballon.position.copy(pos(k, V)); ballon.rotation.set(k * 30, 0, k * 12); trace.forEach((m, i) => { const kk = C0 + (i / 15) * .34; m.visible = kk < k && k < .97 && !R.trophee; m.position.copy(pos(kk, W)); });
      const saut = e.genre === 'tete' ? Math.sin(clamp((k - C0 + .14) / .28) * Math.PI) * .75 : e.genre === 'volee' ? Math.sin(clamp((k - C0 + .08) / .2) * Math.PI) * .22 : 0, ox = e.genre === 'solo' && k < C0 ? Math.sin(q * Math.PI * 3) * .75 : 0; lui.g.position.set(lerp(J.qui[0][0], J.qui[1][0], q) + ox, saut + Math.abs(Math.sin(q * 16)) * .06 * (k < C0 ? 1 : 0) + fete * Math.abs(Math.sin(t * 7)) * .2, lerp(J.qui[0][2], J.qui[1][2], q)); lui.g.rotation.set(e.genre === 'tete' ? lerp(0, .35, ap) * (1 - fete) : e.genre === 'volee' ? -.28 * Math.sin(clamp((k - C0 + .1) / .25) * Math.PI) : .08, fete ? lerp(Math.PI, .2, fete) : Math.PI, 0); const c = Math.sin(q * 18); lui.bras[0].rotation.x = fete ? -2.8 : k < C0 ? c * .9 : -.8; lui.bras[1].rotation.x = fete ? -2.8 : k < C0 ? -c * .9 : .7;
      if (R.trophee) { lui.g.position.set(0, 0, 1.4); lui.g.rotation.set(0, 0, 0); lui.bras[0].rotation.x = lui.bras[1].rotation.x = -2.6 + Math.sin(t * 3) * .08; } prix.visible = R.trophee; prix.position.set(0, 2.55, 1.75); prix.rotation.y = t; ballon.visible = !R.trophee; for (const x of autres) x.g.visible = !R.trophee;
      const plonge = clamp((k - C0 - .1) / .24), s = Math.sign(J.fin[0] - J.gardien[0]) || 1; gardien.g.position.set(J.gardien[0] + s * plonge * (e.genre === 'lob' ? .1 : 1), e.genre === 'lob' ? Math.sin(plonge * Math.PI) * .5 : Math.sin(plonge * Math.PI * .6) * .55 * (1 - clamp((k - .8) / .1)), J.gardien[1]); gardien.g.rotation.z = e.genre === 'lob' ? 0 : -s * plonge * 1.15; gardien.bras[0].rotation.x = gardien.bras[1].rotation.x = -.5 - plonge * 2.3; gardien.g.rotation.x = k > .85 && e.genre !== 'lob' ? .1 : 0;
      defs.forEach((x, i) => { const d = J.def[i]!, passe = e.genre === 'solo' ? clamp((k - .08 - i * .1) / .12) : 0, mur = e.genre === 'coupfranc' ? Math.sin(clamp((k - C0) / .2) * Math.PI) * .4 : 0; poser(scene, x.g, d[0] + passe * (i % 2 ? -.5 : .5), mur, d[2] + (e.genre === 'coupfranc' ? 0 : Math.sin(k * 5 + i) * .3), Math.atan2(V.x - d[0], V.z - d[2])); x.g.rotation.z = passe * (i % 2 ? 1 : -1) * 1.25; x.bras[0].rotation.x = e.genre === 'coupfranc' ? -.5 : Math.sin(k * 14 + i) * .5; x.bras[1].rotation.x = k > .82 ? -2.7 : -.3; });
    }, liberer() { liberer(scene); } }; return u;
}
