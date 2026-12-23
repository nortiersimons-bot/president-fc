/** Derrière les vestiaires : une pile de cartons par joueur, et le coffre ouvert du président. */
import { Builder, clamp, liberer, smooth, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatCartons { graine: number; couleurs: [string, string]; club: string; joueurs: Quelquun['traits'][]; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface ReglageCartons { produit: 'gaufres' | 'lasagnes' | 'vin'; piles: number[]; reponses: ('reprendre' | 'insister' | 'dispenser' | null)[]; qui: number | null }
export interface MondeCartons extends MondeSalle { vues: Record<string, Vue>; regler: (r: ReglageCartons) => void }
const X = [-2.5, 0, 2.5], TEINTE = { gaufres: ['#d9a45a', '#8a4a24'], lasagnes: ['#d8d4c8', '#b33f27'], vin: ['#b08a5e', '#6d2038'] } as const, MAX = 6;
export function creerCartons(e: EtatCartons): MondeCartons {
  const { scene, b, r } = plaine(e.graine, { sol: false, ciel: '#f2cfa6' }), [c1, c2] = e.couleurs; b.block('#868c8a', 0, -.12, 4, 60, .12, 22).block('#76a354', 0, -.14, -14, 80, .12, 16); haie(b, r, -9);
  b.block('#e8dfcb', 0, 0, -4.6, 15, 3.1, 2.4).block(c1, 0, 2.55, -3.37, 15, .3, .05).block('#5c6468', 0, 3.1, -4.6, 15.6, .2, 3).block('#4d6a55', -4.6, 0, -3.36, 1.1, 2.1, .08); for (const x of [-1.8, 1.4, 4.6]) b.block('#fbfaf4', x, 1.2, -3.36, 1.5, .9, .06).block('#ffd98a', x, 1.27, -3.32, 1.35, .76, .04);
  // La voiture du président, coffre vers nous
  b.at(4.75, 0, .6, -.5); b.block('#3e5a78', 0, .34, -.6, 1.8, .66, 3.7).block('#a9c6d2', 0, 1, -.9, 1.6, .56, 2).block('#3e5a78', 0, 1.5, -.9, 1.62, .09, 1.9).block('#1f2c3a', 0, .7, 1.12, 1.5, .34, .3).add('box', '#3e5a78', 0, 2.02, .5, 1.62, .08, 1.2, 0, -.5); for (const x of [-.85, .85]) for (const z of [-1.8, .6]) b.add('cyl', '#1c2024', x, .34, z, .68, .2, .68, 0, 0, Math.PI / 2); for (const x of [-.7, .7]) b.block('#d9443a', x, .66, 1.26, .26, .16, .04); b.at();
  scene.add(b.mesh()); const mot = textPlane(e.club.toUpperCase(), 3.4, .5, { bg: c1, fg: c2 }); mot.position.set(1.4, 2.7, -3.33); scene.add(mot);
  const joueurs = e.joueurs.slice(0, 3).map((q, i) => { const g = personnage(q, { type: 'training', haut: c1, bas: '#2b333a' }, e.couleurs); g.g.scale.setScalar(1.22); poser(scene, g.g, X[i]! - .35, 0, -.6, .15); return g; });
  const boites = X.map((x, i) => Array.from({ length: MAX }, (_, k) => { const mats = (['gaufres', 'lasagnes', 'vin'] as const).map((p) => { const [t, m] = TEINTE[p], q = new Builder(); q.block(t, 0, 0, 0, .74, .3, .56).block(m, 0, .09, .285, .5, .13, .01).block('#efe3c8', 0, .3, 0, .1, .006, .56); const o = q.mesh(); o.visible = false; scene.add(o); return [p, o] as const; }); return { mats, x: x + .42 + ((k * 7 + i) % 3 - 1) * .03, y: k * .31, k }; }));
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.24); poser(scene, moi.g, 1.5, 0, 1.6, Math.PI);
  const at: Record<string, V3> = {}; X.forEach((x, i) => { at[`j${i}`] = [x - .35, 2.6, -.6]; }); let R: ReglageCartons = { produit: 'gaufres', piles: [0, 0, 0], reponses: [null, null, null], qui: null }; const tr = [9, 9, 9], chute = [0, 0, 0];
  return {
    scene, at, vues: { tous: { t: [1.15, 2, 0], az: .03, el: .22, p: 9.2, l: 14 }, ...Object.fromEntries(X.map((x, i) => [`j${i}`, { t: [x + .1, 1.6, -.3] as V3, az: .18, el: .12, p: 3.5, l: 6.8 }])) },
    regler(q) { q.reponses.forEach((x, i) => { if (x !== R.reponses[i]) tr[i] = 0; }); q.piles.forEach((x, i) => { if (x !== R.piles[i] || q.produit !== R.produit) chute[i] = 0; }); R = q; },
    update(dt, t) {
      boites.forEach((l, i) => { tr[i]! += dt; chute[i]! += dt; const rep = R.reponses[i], s = smooth(clamp((tr[i]! - .3) / 1.1)); l.forEach(({ mats, x, y, k }) => { for (const [p, o] of mats) { o.visible = p === R.produit && k < R.piles[i]! && !(rep === 'dispenser' && s >= 1); const c = Math.max(0, 1 - chute[i]! * 2.4 + k * .28), arc = Math.sin(s * Math.PI) * 1.2; if (rep === 'reprendre') { o.position.set(x + (4.1 + (k % 2) * .5 - x) * s, y * (1 - s) + (1.03 + Math.floor(k / 2) * .3) * s + arc, -.35 + 1.95 * s); o.rotation.y = -.5 * s; o.scale.setScalar(1 - .32 * s); } else { o.position.set(x, y + c * c * 2.5, -.35 - (rep === 'dispenser' ? s * 3 : 0)); o.rotation.y = ((k * 5 + i) % 3 - 1) * .07; o.scale.setScalar(1); } } }); });
      joueurs.forEach((g, i) => { const rep = R.reponses[i], ici = R.qui === i; g.tete.rotation.set(rep === 'insister' ? .42 : rep ? -.08 : .2 + Math.sin(t * .7 + i) * .05, rep === 'insister' ? -.7 : ici ? .1 : Math.sin(t * .5 + i * 2) * .3, 0); g.bras[0].rotation.x = rep && rep !== 'insister' && tr[i]! < 2.5 ? -2.6 + Math.sin(t * 9) * .2 : -.08; g.bras[1].rotation.x = ici && !rep ? -.9 + Math.sin(t * 3) * .25 : -.12; g.g.position.y = rep && rep !== 'insister' && tr[i]! < 1.6 ? Math.abs(Math.sin(t * 8)) * .14 : 0; });
      const but = R.qui === null ? 1.5 : X[R.qui]! + .95, d = but - moi.g.position.x; moi.g.position.x += Math.sign(d) * Math.min(Math.abs(d), dt * 4); const z = R.qui === null ? 1.6 : .45; moi.g.position.z += (z - moi.g.position.z) * Math.min(1, dt * 4); moi.g.rotation.y = R.qui === null ? Math.PI : Math.PI + .75; moi.bras[0].rotation.x = -.15; moi.bras[1].rotation.x = R.qui === null ? -.15 : -.5 + Math.sin(t * 2.4) * .2;
    },
    liberer() { liberer(scene); },
  };
}
