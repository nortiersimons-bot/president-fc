/** Derrière la main courante, un enfant, celui qui l'amène, et le président qui se penche. */
import { Builder, goTo, liberer, People, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, haie, MANTEAUX, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatGamin { graine: number; couleurs: [string, string]; /** De 0,5 (six ans) à 1 (adulte). */ taille: number; lui: Quelquun['traits']; parent: Quelquun; moi: Pick<Quelquun, 'traits' | 'habit'>; triste: boolean }
export interface MondeGamin extends MondeSalle { vues: Record<string, Vue>; regler: (fini: boolean, content: boolean) => void }
const K = 1.4;
export function creerGamin(e: EtatGamin): MondeGamin {
  const { scene, b, r } = plaine(e.graine), [c1, c2] = e.couleurs; haie(b, r, -13); but(b, 0, -9.5, 0, 3, 1.7); b.block('#f3f4ec', 0, .002, -8.9, 12, .01, .1);
  for (let x = -9; x <= 9; x += 2) b.block('#f4f6f2', x, 0, -1.9, .07, .98, .07); b.block('#f4f6f2', 0, .94, -1.9, 18, .08, .08); b.block('#b9a27a', 0, -.02, 1, 18, .03, 4.6); b.block('#8a6440', 2.6, .42, -1, 1.8, .09, .5); for (const x of [2, 3.2]) b.block('#4a4f52', x, 0, -1, .08, .42, .4);
  b.block(c1, 2.3, .51, -1, .5, .34, .3).block(c2, 2.3, .85, -1, .52, .05, .1).add('ball', '#f4f1e6', 3, .66, -1, .28, .28, .28); scene.add(b.mesh());
  const lui = personnage(e.lui, { type: 'joueur', haut: c1, bas: '#23303a' }, e.couleurs), parent = personnage(e.parent.traits, e.parent.habit, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(K * e.taille); lui.tete.scale.setScalar(1 + (1 - e.taille) * .55); parent.g.scale.setScalar(K); moi.g.scale.setScalar(K);
  poser(scene, lui.g, -.12, 0, .1, .28); poser(scene, parent.g, -1.05, 0, -.45, .4); poser(scene, moi.g, 1.05, 0, .1, -.95); const balle = new Builder().add('ball', '#f7f6f0', 0, 0, 0, .3, .3, .3).add('ball', '#22282b', .05, .06, .1, .13, .13, .13).mesh(); poser(scene, balle, .2, .16, .62);
  const gens = new People(8, r, 1.1, true); gens.a.forEach((q, i) => { gens.dress(i, { shirt: i % 2 ? c1 : MANTEAUX[i % 6]!, shorts: '#2b333a', socks: c1 }); q.on = true; q.taille = .7; q.x = (r() - .5) * 7; q.z = -5 - r() * 3; }); scene.add(gens.g); let fini = false, content = false, tf = 0;
  return {
    scene, at: { lui: [-.12, 2.6 * e.taille + .4, .1] as V3 }, vues: { eux: { t: [-.05, 1.45, 0], az: .06, el: .09, p: 3.9, l: 8.4 }, lui: { t: [0, .55 + e.taille * 1.15, .1], az: -.18, el: .06, p: 3.1, l: 7 } },
    regler(f, c) { if (f && !fini) tf = 0; fini = f; content = c; },
    update(dt, t) {
      tf += dt; const joie = fini && content, baisse = !fini && e.triste; lui.tete.rotation.set(baisse ? .42 + Math.sin(t * .7) * .05 : -.22, joie ? Math.sin(t * 5) * .15 : Math.sin(t * .6) * .22, 0); lui.g.position.y = joie ? Math.abs(Math.sin(tf * 6)) * .22 : 0; lui.bras.forEach((q, i) => q.rotation.set(joie ? -2.6 + Math.sin(t * 9 + i) * .3 : baisse ? .08 : -.25 + Math.sin(t * 1.6 + i) * .1, 0, (i ? 1 : -1) * (joie ? .25 : .06)));
      moi.tete.rotation.set(.38 * (1.25 - e.taille), Math.sin(t * .5) * .08, 0); moi.g.rotation.x = .1; moi.bras[0].rotation.set(-.35 - Math.max(0, Math.sin(t * 2.2)) * .4, 0, 0); moi.bras[1].rotation.set(fini ? -.9 : -.12, 0, 0); parent.tete.rotation.set(.1, .15 + Math.sin(t * .9) * .15, 0); parent.bras.forEach((q, i) => q.rotation.set(-.75, 0, (i ? -1 : 1) * .55)); balle.position.y = .16 + (joie ? Math.abs(Math.sin(tf * 6 + 1)) * .5 : 0);
      gens.a.forEach((q, i) => { q.wait -= dt; if (q.wait <= 0) { q.tx = (r() - .5) * 8; q.tz = -4 - r() * 4.5; q.wait = 1.4 + r() * 2; } goTo(q, q.tx ?? 0, q.tz ?? -5, 2.6 + (i % 3) * .5, dt); q.up = 0; }); gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
