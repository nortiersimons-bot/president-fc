/** L'école des gardiens : un petit but, un gamin couvert de boue, et le président qui apprend à ne pas marquer. */
import { Builder, clamp, liberer, smooth, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatGants { graine: number; couleurs: [string, string]; lui: Quelquun['traits']; taille: number; ancien: Quelquun; moi: Pick<Quelquun, 'traits' | 'habit'>; coins: [number, number][] }
export interface MondeGants extends MondeSalle { vues: Record<string, Vue>; coinsA: V3[]; regler: (r: { n: number; x: number; vers: number | null; issue: 'facile' | 'bout' | 'loin' | null; fini: boolean }) => void }
export function creerGants(e: EtatGants): MondeGants {
  const { scene, b, r } = plaine(e.graine, { ciel: '#c9dbe0' }), [c1, c2] = e.couleurs, L = 4.6, H = 1.8; haie(b, r, -7.5);
  b.add('box', '#7a5f40', 0, .01, .5, 5.2, .02, 1.8).add('box', '#6b5236', -.6, .015, .6, 2.6, .02, 1); b.block('#f3f4ec', 0, .02, 0, L, .012, .1); // la boue devant le but
  for (const s of [-1, 1]) b.add('cyl', '#fdfdfb', s * L / 2, H / 2, 0, .1, H, .1).add('cyl', '#c9cfd2', s * L / 2, H * .45, -1.1, .05, H * .9, .05); b.add('cyl', '#fdfdfb', 0, H, 0, .1, L, .1, 0, 0, Math.PI / 2); for (let i = 0; i <= 16; i++) b.block('#e3e8e7', -L / 2 + (i / 16) * L, 0, -1.1, .016, H * .9, .016); for (let j = 0; j < 7; j++) b.block('#e3e8e7', 0, j * .26, -1.1, L, .016, .016);
  for (let i = 0; i < 3; i++) b.add('cone', '#f0763c', -3.6 + i * .5, .18, 2 + i * .3, .28, .36, .28); for (let i = 0; i < 5; i++) b.add('ball', '#f7f6f0', 1.6 + (i % 3) * .34, .17, 4.3 + Math.floor(i / 3) * .3, .32, .32, .32); b.block('#8a6440', -3.9, .42, -.6, 1.6, .08, .45).block('#e2b13a', -4.2, .5, -.6, .3, .09, .24).block('#e2b13a', -3.7, .5, -.6, .3, .09, .24); scene.add(b.mesh());
  const mot = textPlane('ÉCOLE DES GARDIENS', 2.6, .36, { bg: c1, fg: c2 }); mot.position.set(0, H + .34, -1.1); scene.add(mot);
  const lui = personnage(e.lui, { type: 'joueur', haut: '#e0b23a', bas: '#22282b' }, ['#22282b', '#e0b23a']), KL = 1.05 * e.taille; lui.g.scale.setScalar(KL); lui.tete.scale.setScalar(1 + (1 - e.taille) * .5); for (const m of lui.bras) { const g = new Builder().add('box', '#f4f6f2', 0, -.6, 0, .19, .2, .14).mesh(); m.add(g); } scene.add(lui.g);
  const ancien = personnage(e.ancien.traits, e.ancien.habit, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); ancien.g.scale.setScalar(1.05); moi.g.scale.setScalar(1.05); poser(scene, ancien.g, 3.05, 0, .3, -.9); poser(scene, moi.g, -.75, 0, 5.4, Math.PI - .15);
  const balle = new Builder().add('ball', '#f7f6f0', 0, 0, 0, .3, .3, .3).add('ball', '#22282b', .05, .07, .09, .13, .13, .13).mesh(); scene.add(balle); let R = { n: 0, x: 0, vers: null as number | null, issue: null as 'facile' | 'bout' | 'loin' | null, fini: false }, tp = 0, x0 = 0;
  return {
    scene, at: {}, coinsA: e.coins.map(([x, y]) => [x, y, .05] as V3), vues: { but: { t: [0, .85, .9], az: .03, el: .34, p: 6.1, l: 6.6 } },
    regler(q) { if (q.n !== R.n || (q.vers !== null) !== (R.vers !== null)) tp = 0; R = q; },
    update(dt, t) {
      tp += dt; const c = R.vers === null ? null : e.coins[R.vers]!, v = c ? clamp((tp - .3) / .45) : 0, d = c ? smooth(clamp((tp - .36) / .42)) : 0, ap = Math.max(0, tp - .75); x0 += (R.x - x0) * Math.min(1, dt * 5);
      if (!c) { balle.position.set(0, .15, 3.7); lui.g.position.set(x0 + Math.sin(t * 4) * .06, Math.abs(Math.sin(t * 4)) * .05, .35); lui.g.rotation.set(0, 0, 0); lui.bras.forEach((m, k) => { m.rotation.set(-.7, 0, (k ? 1 : -1) * .6); }); }
      else {
        const pris = R.issue !== 'loin', dx = c[0] - R.x, s = Math.sign(dx) || 1, port = Math.min(Math.abs(dx), R.issue === 'loin' ? 1.05 : 1.6), couche = clamp(Math.abs(dx) / 1.4) * (R.issue === 'facile' ? .35 : 1); balle.position.set(c[0] * v, .15 + (c[1] - .15) * v + Math.sin(v * Math.PI) * .25, 3.7 - 3.35 * v); if (ap > 0) { if (pris) balle.position.set(c[0] - s * Math.min(.1, ap), Math.max(.18, c[1] - ap * ap * 2.4), .45); else balle.position.set(c[0], Math.max(.15, c[1] - ap * ap * 5), .35 - Math.min(1.2, ap * 4)); } balle.rotation.x -= dt * (v < 1 ? 14 : 0);
        const bas = Math.max(0, 1 - ap * 1.6); lui.g.position.set(R.x + s * d * port * .45, d * Math.max(0, c[1] - .55) * .55 * bas + d * couche * .12, .35); lui.g.rotation.set(0, 0, -s * d * couche * 1.25); lui.bras.forEach((m, k) => { m.rotation.set(-.7 - d * .4, 0, (k ? 1 : -1) * (.6 + d * 1.9)); });
      }
      if (R.fini) { lui.g.position.set(-.1, Math.abs(Math.sin(t * 6)) * .14, 1.4); lui.g.rotation.set(0, 0, 0); lui.bras.forEach((m, k) => { m.rotation.set(-2.8, 0, (k ? 1 : -1) * .3); }); }
      const el = c && tp < .5 ? smooth(clamp(tp / .3)) : 0; moi.g.position.set(-.75 + el * .5, 0, 5.4 - el * 1.2); moi.g.rotation.x = el * -.08; moi.bras.forEach((m, k) => { m.rotation.x = el * (k ? -.8 : .7); m.rotation.z = (k ? 1 : -1) * .14; });
      ancien.tete.rotation.set(R.issue === 'bout' && ap > 0 ? Math.sin(t * 8) * .16 : .05, -.2, R.issue === 'loin' && ap > 0 ? Math.sin(t * 6) * .12 : 0); ancien.bras.forEach((m, k) => { m.rotation.set(-1, 0, (k ? 1 : -1) * -.35); });
    },
    liberer() { liberer(scene); },
  };
}
