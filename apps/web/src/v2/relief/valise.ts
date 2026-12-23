/** Le vestiaire vide, une valise ouverte sur le banc, et trois objets : un seul rentre encore. */
import type { ObjetValise } from '@president-fc/engine';
import { Builder, clair, clamp, liberer, smooth, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'>;
export interface EtatValise { graine: number; couleurs: [string, string]; numero: string; nom: string; lui: Qui; moi: Qui; equipe: Qui[] }
export interface MondeValise extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => ObjetValise | null; regler: (r: { objet: ObjetValise | null; fermee: boolean }) => void }
export function creerValise(e: EtatValise): MondeValise {
  const { scene, b } = depart(e.couleurs, '#2d3338', 9), [c1, c2] = e.couleurs; piece(b, 9, 6, e.couleurs, '#e6ebe8', ['#b9c4c4', '#aebaba'], 4);
  for (let i = 0; i < 6; i++) { const x = -3.4 + i * 1.36; b.block('#8a6240', x, 0, -2.72, 1.28, 2.6, .5).block('#6a4a2e', x, .45, -2.45, 1.14, 2, .06).block('#a07a50', x, .45, -2.2, 1.28, .1, .7); if (i % 2) b.block(c1, x, 1.25, -2.38, .62, .78, .07).block(c2, x, 1.6, -2.35, .62, .14, .06); }
  // La valise est sur une table basse, au premier plan.
  b.block('#8a6240', 0, .62, .35, 3.1, .1, 1.25); for (const x of [-1.4, 1.4]) for (const z of [-.12, .82]) b.block('#6a4a2e', x, 0, z, .1, .62, .1); scene.add(b.mesh()); const maillot = textPlane(e.numero, .5, .5, { bg: c1, fg: clair(c1) ? '#22282b' : '#ffffff' }); poser(scene, maillot, -.68, 1.62, -2.3);
  const V = new T.Group(); V.add(new Builder().block('#27497d', 0, 0, 0, 1.36, .3, .92).block('#e8e2d2', 0, .28, 0, 1.24, .035, .8).block(c1, -.32, .3, -.12, .5, .1, .42).block(c2, -.32, .4, -.12, .5, .025, .12).block('#fbfbf6', .28, .3, -.18, .42, .08, .34).block('#d9c7a2', .3, .3, .22, .4, .07, .24).block('#c9ced0', 0, .08, .47, .34, .06, .04).mesh()); const couv = new T.Group(); couv.add(new Builder().block('#2f5590', 0, 0, .46, 1.36, .12, .92).block('#e2ac2c', .34, .125, .3, .2, .012, .26).block(c1, -.36, .125, .6, .24, .012, .16).mesh()); couv.position.set(0, .32, -.46); V.add(couv); poser(scene, V, 0, .72, .25);
  const o: Record<ObjetValise, T.Group> = { crampons: new T.Group(), glace: new T.Group(), photo: new T.Group() };
  { const k = new Builder(); for (const s of [-1, 1]) { k.block('#e8772e', s * .14, .06, 0, .18, .13, .5).block('#e8772e', s * .14, .16, -.13, .18, .13, .24).block('#fbfbf6', s * .14, .12, .06, .185, .04, .2); for (const z of [-.18, 0, .18]) k.block('#22282b', s * .14, 0, z, .12, .07, .05); } o.crampons.add(k.mesh()); }
  o.glace.add(new Builder().block('#8fcbe6', 0, .02, 0, .5, .2, .4).add('ball', '#b9e2f2', -.1, .22, .02, .3, .16, .28).add('ball', '#b9e2f2', .12, .2, -.04, .26, .16, .24).add('cyl', '#fbfbf6', 0, .34, 0, .16, .1, .16).mesh());
  { const k = new Builder().block('#8a6240', 0, .02, 0, .66, .5, .05).block('#bfe0ee', 0, .07, .03, .56, .4, .02).block('#6fae4f', 0, .07, .045, .56, .12, .01); e.equipe.slice(0, 5).forEach((q, i) => k.block(i % 2 ? c2 : c1, -.2 + i * .1, .12, .055, .08, .16, .01).block(q.traits.peau, -.2 + i * .1, .28, .055, .065, .07, .01)); o.photo.add(k.mesh()); o.photo.rotation.x = -.2; }
  const PL: Record<ObjetValise, [number, number]> = { crampons: [-1.14, .72], glace: [0, 1.06], photo: [1.12, .72] }, clefs = Object.keys(o) as ObjetValise[]; for (const k of clefs) { const z = new T.Mesh(new T.BoxGeometry(.85, .75, .7), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = .25; z.userData.objet = k; o[k].add(z); o[k].scale.setScalar(1.05); poser(scene, o[k], PL[k][0], .73, PL[k][1]); } PL.glace = [0, 1.06];
  const socle = new Builder().block('#8a6240', 0, .62, 1.06, .8, .1, .46).mesh(); scene.add(socle);
  const lui = personnage(e.lui.traits, e.lui.habit, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(1.12); moi.g.scale.setScalar(1.1); poser(scene, lui.g, -.62, 0, -.95, .25); poser(scene, moi.g, .95, 0, -1, -.25); const eux = e.equipe.slice(0, 2).map((q, i) => { const m = personnage(q.traits, q.habit, e.couleurs, true); poser(scene, m.g, 2.1 + i * .95, 0, -2.05, -.3); return m; });
  let R = { objet: null as ObjetValise | null, fermee: false }, f = 0; const dans: Record<ObjetValise, number> = { crampons: 0, glace: 0, photo: 0 };
  return {
    scene, at: {}, vues: { banc: { t: [0, 1.15, -.1], az: 0, el: .3, p: 3.7, l: 8.5 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.objet); return h ? (h.object.userData.objet as ObjetValise) : null; }, regler(q) { R = q; },
    update(dt, t) {
      for (const k of clefs) { dans[k] += clamp((R.objet === k ? 1 : 0) - dans[k], -dt * 2, dt * 1.6); const u = smooth(dans[k]), [x, z] = PL[k], g = o[k]; g.position.set(x + (.26 - x) * u, .73 + Math.sin(dans[k] * Math.PI) * .75 + u * .36, z + (.28 - z) * u); g.rotation.y = R.objet === k ? u * .3 : Math.sin(t * 1.4 + x) * .08; g.scale.setScalar(1.05 - u * .22); if (k === 'photo') g.rotation.x = -.2 - u * 1.3; g.visible = !(R.fermee && f > .85 && R.objet === k); }
      f += clamp((R.fermee && R.objet && dans[R.objet] >= .98 ? 1 : 0) - f, -dt * 2, dt * 1.7); couv.rotation.x = -1.75 * (1 - smooth(f)); V.position.y = .72 + (f > .98 ? Math.abs(Math.sin(t * 3)) * .008 : 0);
      const pousse = f > .3 && f < .98; lui.bras[0].rotation.x = lui.bras[1].rotation.x = pousse ? -1.3 : f >= .98 ? -.1 : -.75; if (f >= .98) lui.bras[1].rotation.x = -2.7 + Math.sin(t * 7) * .25; lui.tete.rotation.x = f >= .98 ? 0 : .3; lui.g.position.y = pousse ? Math.abs(Math.sin(t * 9)) * .07 : 0; moi.bras[0].rotation.x = R.objet && !R.fermee ? -1.2 : -.1; moi.bras[1].rotation.x = -.1; moi.tete.rotation.x = R.fermee ? 0 : .28; eux.forEach((m, i) => { m.tete.rotation.y = -.4 + Math.sin(t * .7 + i * 2) * .3; if (R.objet === 'photo') m.bras[0].rotation.x = -.8 + Math.sin(t * 5 + i) * .2; });
    },
    liberer() { liberer(scene); },
  };
}
