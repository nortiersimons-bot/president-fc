/** La journée des sponsors : un patron en costume, un ballon, et le président dans le but. */
import { Builder, clair, hasard, liberer, People, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, haie, MANTEAUX, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatPelouse { graine: number; couleurs: [string, string]; club: string; tireurs: Pick<Quelquun, 'traits' | 'habit'>[]; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondePelouse extends MondeSalle { vues: Record<string, Vue>; regler: (r: { qui: number; tir: { cote: -1 | 1; duree: number } | null; plonge: -1 | 0 | 1; issue: 'but' | 'arret' | null; joie: boolean | null }) => void }
const ZB = -4.6;
export function creerPelouse(e: EtatPelouse): MondePelouse {
  const { scene, b, r } = plaine(e.graine, { portee: 11 }), h = hasard(e.graine), [c1, c2] = e.couleurs; haie(b, r, -11, 18); but(b, 0, ZB, 0, 5.2, 2.15); b.block('#fbfbf6', 0, .001, ZB, 14, .012, .1).block('#fbfbf6', 0, .001, 1.2, 11, .012, .1).add('cyl', '#fbfbf6', 0, .008, .9, .22, .012, .22); for (const s of [-1, 1]) b.block('#fbfbf6', s * 5.5, .001, -1.7, .1, .012, 5.8);
  b.block('#8a6240', 4.6, .8, -3.4, 1.9, .08, .8).block('#6d4c33', 3.8, 0, -3.4, .1, .8, .6).block('#6d4c33', 5.4, 0, -3.4, .1, .8, .6).block('#22272b', -4.7, .55, -3.5, 1, .4, .6).add('cyl', '#22272b', -4.7, .28, -3.5, .1, .56, .1); for (let i = 0; i < 4; i++) b.add('ball', '#a5402c', -4.98 + i * .18, 1, -3.45, .12, .1, .26); const ban = textPlane(`MERCI — ${e.club.toUpperCase()}`, 6.4, .7, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); ban.position.set(0, 3.1, ZB - 1.4); scene.add(ban); for (const s of [-1, 1]) b.block('#6d4c33', s * 3.25, 0, ZB - 1.45, .1, 3.5, .1); scene.add(b.mesh());
  const public_ = new People(8, h, 1.15, true); public_.a.forEach((q, i) => { public_.dress(i, { shirt: MANTEAUX[i % 6]!, hair: i % 2 ? '#d9d5cc' : '#4a3a2c' }); const s = i % 2 ? 1 : -1; q.x = s * (3.5 + (i >> 1) * .55); q.z = ZB + .7 + (i >> 1) * .5; q.h = -s * .7; }); scene.add(public_.g);
  const gardien = personnage(e.moi.traits, { ...e.moi.habit, type: 'training', haut: c2 }, e.couleurs); gardien.g.scale.setScalar(1.3); for (const m of gardien.bras) m.add(new Builder().block('#e8c42e', 0, -.72, .02, .22, .24, .2).mesh()); const G = new T.Group(); G.add(gardien.g); poser(scene, G, 0, 0, ZB + .35, 0);
  const eux = e.tireurs.map((t, i) => { const q = personnage(t.traits, t.habit, e.couleurs); q.g.scale.setScalar(1.3); poser(scene, q.g, -2.6 - i * .7, 0, 2.6, .8); return q; }), balle = new Builder().add('sph', '#fbfbf6', 0, 0, 0, .3, .3, .3).add('box', '#22272b', 0, .1, .1, .1, .1, .1).mesh(); scene.add(balle);
  let R = { qui: 0, tir: null as { cote: -1 | 1; duree: number } | null, plonge: 0 as -1 | 0 | 1, issue: null as 'but' | 'arret' | null, joie: null as boolean | null }, u = 0, tp = 0, tj = 0, gx = 0;
  return {
    scene, at: {}, vues: { but: { t: [0, 1.35, -2.1], az: .1, el: .2, p: 6.7, l: 14 } },
    regler(q) { if (q.tir && !R.tir) u = 0; if (q.plonge && !R.plonge) tp = 0; if (q.joie !== R.joie) tj = 0; R = q; },
    update(dt, t) {
      u += dt; tp += dt; tj += dt; const v = R.tir ? Math.min(1, u / R.tir.duree) : 0, c = R.tir?.cote ?? 0, pris = R.issue === 'arret'; balle.position.set(c * 1.75 * v, .17 + Math.sin(v * Math.PI * .55) * 1.15 * (R.tir ? 1 : 0), .9 + (ZB + (R.issue === 'but' ? -.4 : pris ? .55 : .1) - .9) * v); if (R.issue === 'but' && v >= 1) balle.position.y = .2; balle.rotation.x = R.tir ? -u * 9 : 0;
      const w = R.plonge ? Math.min(1, tp / .42) : 0; gx += ((R.plonge ? R.plonge * 1.35 : 0) - gx) * Math.min(1, dt * (R.plonge ? 7 : 5)); G.position.x = gx; G.position.y = R.plonge ? Math.sin(w * Math.PI) * .55 + .1 : Math.abs(Math.sin(t * 3)) * .04; G.rotation.z = -R.plonge * w * 1.25; gardien.bras.forEach((q, i) => q.rotation.set(R.plonge ? -.3 : -.7, 0, R.plonge ? (i ? 1 : -1) * 2.7 : (i ? 1 : -1) * (.7 + Math.sin(t * 4) * .12)));
      eux.forEach((q, i) => { const moi = i === R.qui, x = moi ? -.35 : -2.4 - ((i - R.qui + eux.length) % eux.length) * .75, z = moi ? (R.tir ? 1.35 : 2.1) : 2.5; q.g.position.x += (x - q.g.position.x) * Math.min(1, dt * 4); q.g.position.z += (z - q.g.position.z) * Math.min(1, dt * (moi && R.tir ? 9 : 4)); q.g.rotation.y = Math.PI + (moi ? 0 : -.6); const fete = moi && R.joie === true, triste = moi && R.joie === false; q.g.position.y = fete ? Math.abs(Math.sin(tj * 8)) * .35 : 0; q.bras.forEach((a, k) => a.rotation.set(fete ? -2.8 : 0, 0, triste ? (k ? -.5 : .5) : (k ? 1 : -1) * .1)); q.tete.rotation.x = triste ? .4 : 0; });
      public_.a.forEach((q, i) => { q.up = R.joie === true && Math.sin(tj * 7 + i) > 0 ? 1 : 0; q.y = q.up * .12; }); public_.update(t);
    },
    liberer() { liberer(scene); },
  };
}
