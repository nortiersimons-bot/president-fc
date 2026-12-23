/** La vente des maillots d'époque : le fil à linge au fond, cinq acheteurs sur leurs bancs, et votre marteau. */
import type { EpoqueRetro } from '@president-fc/engine';
import { chandail } from './couture.ts';
import { Builder, hasard, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatEncan { graine: number; couleurs: [string, string]; epoque: EpoqueRetro; numeros: number[]; gens: Pick<Quelquun, 'traits' | 'habit'>[] }
export interface MondeEncan extends MondeSalle { vues: Record<string, Vue>; regler: (r: { lot: number; mains: number; coup: number; vendus: number }) => void }
const PLACES: [number, number][] = [[-1.35, .3], [0, .1], [1.35, .3], [-.72, 1.75], [.76, 1.75]];
export function creerEncan(e: EtatEncan): MondeEncan {
  const { scene, b } = depart(e.couleurs, '#241f1a', 8), r = hasard(e.graine), [c1, c2] = e.couleurs; piece(b, 9, 9, e.couleurs, '#e3d3ae', ['#a98762', '#a07e5a']);
  b.block('#6d4c33', -3.6, 0, -2.3, .12, 3.95, .12).block('#6d4c33', 3.6, 0, -2.3, .12, 3.95, .12).block('#efe9da', 0, 3.78, -2.3, 7.2, .03, .03); for (const [x, z, l] of [[0, .2, 4.1], [0, 1.72, 2.6]] as const) b.block('#8a6240', x, .5, z, l, .08, .5).block('#6d4c33', x - l / 2 + .2, 0, z, .1, .5, .4).block('#6d4c33', x + l / 2 - .2, 0, z, .1, .5, .4);
  b.block('#75522f', 0, 0, 3.35, 3.2, .92, .7).block('#8a6240', 0, .92, 3.35, 3.4, .08, .85).add('cyl', '#5a3d26', .5, 1.03, 3.3, .42, .07, .42).block('#fbfaf4', -.75, 1, 3.35, .5, .02, .36, .2); scene.add(b.mesh());
  const X = (i: number) => (i - (e.numeros.length - 1) / 2) * 1.55, l = e.numeros.map((n, i) => { const m = chandail({ motif: 'uni', base: c1, second: c2, epoque: e.epoque, numero: n }); m.g.scale.setScalar(.62); poser(scene, m.g, X(i), 3.1, -2.3); return m.g; });
  const gens = e.gens.map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs, true); q.g.scale.setScalar(1.2); poser(scene, q.g, PLACES[i]![0], 0, PLACES[i]![1], 0); const p = new Builder().add('cyl', '#fbfaf4', 0, -.98, .02, .4, .04, .4, 0, Math.PI / 2).add('cyl', c1, 0, -.98, .045, .28, .02, .28, 0, Math.PI / 2).block('#8a6240', 0, -.82, .02, .05, .2, .04).mesh(); p.visible = false; q.bras[1].add(p); return { q, p, ph: r() * 6, h: 0 }; });
  const marteau = new T.Group(); marteau.add(new Builder().add('cyl', '#5a3d26', 0, 0, -.42, .2, .4, .2, 0, 0, Math.PI / 2).add('cyl', '#8a6240', 0, 0, -.12, .06, .62, .06, 0, Math.PI / 2).mesh()); marteau.position.set(.55, 1.28, 3.72); scene.add(marteau); const lum = new T.PointLight('#fff0d0', 26, 10, 1.5); lum.position.set(0, 4, 1.4); scene.add(lum); let R = { lot: 0, mains: 5, coup: 0, vendus: 0 }, tc = 9;
  return {
    scene, at: {}, vues: { salle: { t: [0, 2.15, -.2], az: 0, el: .2, p: 4.7, l: 10 } }, regler(q) { if (q.coup !== R.coup) tc = 0; R = q; },
    update(dt, t) {
      tc += dt; l.forEach((m, i) => { const on = i === R.lot, vendu = i < R.vendus, k = Math.min(1, dt * 5), y = vendu ? 6.4 : on ? 3.32 : 3.1, s = on ? .98 : .46; m.position.x += ((on ? 0 : X(i) * 1.25 + Math.sign(X(i) || 1) * .25) - m.position.x) * k; m.position.y += (y - m.position.y) * k * .7; m.position.z += ((on ? -1.7 : -2.4) - m.position.z) * k; m.scale.setScalar(m.scale.x + (s - m.scale.x) * k); m.rotation.y = on ? Math.sin(t * .9) * .3 : 0; m.visible = m.position.y < 6; });
      gens.forEach((g, i) => { const rang = (i * 2 + R.lot * 3) % gens.length, haut = rang < R.mains; g.h += ((haut ? 1 : 0) - g.h) * Math.min(1, dt * 7); g.q.bras[1].rotation.x = -.3 - g.h * (2.6 + Math.sin(t * 3 + g.ph) * .06); g.q.bras[1].rotation.z = g.h * .18; g.p.visible = g.h > .15; g.q.tete.rotation.set(haut ? -.08 : .22, Math.sin(t * .7 + g.ph) * .22, 0); g.q.g.position.y = g.h * .05; });
      marteau.rotation.x = tc < .5 ? -Math.sin((tc / .5) * Math.PI) * .9 + (tc > .3 ? .12 : 0) : -.15;
    },
    liberer() { liberer(scene); },
  };
}
