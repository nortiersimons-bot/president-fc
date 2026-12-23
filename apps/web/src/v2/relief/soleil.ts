/** « Un, deux, trois… soleil ! » : huit petits de trois à cinq ans, des cerceaux, un goûter trop près. */
import { Builder, clamp, hasard, liberer, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage, type Traits } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatSoleil { graine: number; couleurs: [string, string]; petits: Traits[]; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeSoleil extends MondeSalle { vues: Record<string, Vue>; regler: (r: { phase: 'attente' | 'court' | 'fige' | 'fini'; tour: number; duree: number; bon: boolean }) => void }
const CERCEAUX = ['#e2513f', '#f0b429', '#3f8fc4', '#5fae4f', '#9a5fb8', '#f0763c', '#3fb0a4', '#d95f94'], K = .72;
export function creerSoleil(e: EtatSoleil): MondeSoleil {
  const { scene, b, r } = plaine(e.graine), g = hasard(e.graine + 5), [c1, c2] = e.couleurs, Z0 = -6.4, Z1 = -.2; haie(b, r, -11); const n = e.petits.length, X = (i: number) => (i - (n - 1) / 2) * .58;
  b.block('#f4f1e6', 0, .002, Z0 - .5, n * .8 + 1, .012, .12); for (let i = 0; i < n; i++) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; b.add('box', CERCEAUX[i % 8]!, X(i) + Math.cos(a) * .25, .03, Z1 + Math.sin(a) * .25, .05, .05, .15, -a); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.add('cone', i % 2 ? '#f0763c' : '#f0b429', s * (n * .31 + .4), .16, Z0 + i * 1.5, .26, .32, .26);
  // Le goûter, sur le côté, beaucoup trop visible
  b.block('#f7f3e6', 2.35, .62, 1.7, 1.3, .06, .9); for (const x of [1.8, 2.9]) for (const z of [1.35, 2.05]) b.block('#8a6440', x, 0, z, .07, .62, .07); for (let i = 0; i < 8; i++) b.add('cyl', i % 2 ? '#c9803f' : '#f0b429', 1.88 + (i % 4) * .3, .74, 1.5 + Math.floor(i / 4) * .36, .2, .12, .2); b.block(c1, 2.85, .68, 1.9, .2, .34, .2); scene.add(b.mesh());
  const mot = textPlane('L’ÉVEIL', 2, .5, { bg: c1, fg: c2 }); mot.position.set(-1.6, 1.3, -7.4); scene.add(mot); scene.add(new Builder().block('#d7dbd6', -2.5, 0, -7.45, .07, 1.5, .07).block('#d7dbd6', -.7, 0, -7.45, .07, 1.5, .07).mesh());
  const P = e.petits.map((t, i) => { const q = personnage(t, { type: 'joueur', haut: i % 3 === 2 ? '#f0b429' : c1, bas: '#23303a' }, e.couleurs), k = K * (.72 + g() * .16); q.g.scale.setScalar(k); q.tete.scale.setScalar(1.45); poser(scene, q.g, X(i), 0, Z0); return { q, k, v: .9 + g() * .16, d: g() * 6, x: X(i), z: Z0 }; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.12); poser(scene, moi.g, -.75, 0, 2.7); let R = { phase: 'attente' as 'attente' | 'court' | 'fige' | 'fini', tour: 0, duree: 4, bon: false }, tp = 0; const fleur = new Builder().block('#4f8f3f', 0, 0, 0, .03, .22, .03).add('ball', '#f4d03c', 0, .25, 0, .12, .1, .12).mesh(); poser(scene, fleur, X(1) - .3, 0, -3.1);
  return {
    scene, at: {} as Record<string, V3>, vues: { pre: { t: [.15, .6, -.9], az: 0, el: .4, p: 5, l: 9.4 } },
    regler(x) { if (x.phase !== R.phase || x.tour !== R.tour) tp = 0; R = x; },
    update(dt, t) {
      tp += dt; const court = R.phase === 'court', u = tp / R.duree;
      P.forEach((o, i) => {
        let tx = X(i), tz = Z0, sp = 4, bouge = false;
        if (court) { if (u < 1.02) { const w = clamp(u * o.v); o.z = Z0 + (Z1 - Z0) * w; o.x = X(i) + Math.sin(tp * 2.2 + o.d) * .3 * (1 - w); bouge = u * o.v < 1; } else { tx = 1.6 + (i % 4) * .4; tz = .9 + Math.floor(i / 4) * .35; bouge = true; } }
        else if (R.phase === 'fige' && !R.bon) { if (i % 3 === 0) { tx = 1.6 + (i % 4) * .4; tz = .9; bouge = true; sp = 3; } }
        else if (R.phase === 'attente') bouge = true;
        if (bouge && !(court && u < 1.02)) { const dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz), s = Math.min(d, dt * sp); if (d > .04) { o.x += (dx / d) * s; o.z += (dz / d) * s; o.q.g.rotation.y = Math.atan2(dx, dz); } else { bouge = false; o.q.g.rotation.y = 0; } } else if (court) o.q.g.rotation.y = 0; else if (R.phase !== 'fige') o.q.g.rotation.y = 0;
        const saut = R.phase === 'fini' ? Math.abs(Math.sin(t * 6 + i)) * .16 : bouge ? Math.abs(Math.sin(t * 11 + o.d)) * .09 : 0; o.q.g.position.set(o.x, saut, o.z); o.q.g.rotation.z = R.phase === 'fige' && R.bon ? Math.sin(t * 7 + i) * .035 + (i % 2 ? .09 : -.09) : bouge ? Math.sin(t * 11 + o.d) * .1 : 0;
        o.q.bras.forEach((m, k) => { m.rotation.x = R.phase === 'fini' ? -2.8 : R.phase === 'fige' && R.bon ? [-1.5, .7, -2.7, -.4][(i + k) % 4]! : bouge ? Math.sin(t * 11 + o.d + k * Math.PI) * 1 : -.1; m.rotation.z = (k ? 1 : -1) * (R.phase === 'fige' && R.bon ? .5 : .12); });
      });
      // Le dos tourné pendant qu'ils courent, puis volte-face
      const cible = court || R.phase === 'attente' ? 0 : Math.PI; moi.g.rotation.y += (cible - moi.g.rotation.y) * Math.min(1, dt * 11); moi.bras.forEach((m, k) => { m.rotation.x = court ? -2.35 : R.phase === 'fige' ? -1.5 : -.1; m.rotation.z = (k ? 1 : -1) * (court ? -.42 : .12); }); moi.tete.rotation.x = court ? .22 : .05;
    },
    liberer() { liberer(scene); },
  };
}
