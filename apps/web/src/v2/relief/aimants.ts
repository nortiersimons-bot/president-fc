/** Le tableau des divisions : un aimant par club. Les séries se refont, ou se coupent en deux, sous les yeux du président. */
import { Builder, clair, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface Aimant { id: string; nom: string; nous: boolean; couleur: string; /** Rang à gauche avant, à droite après (absent : il vient d'ailleurs, ou part). */ de: number | null; a: number | null }
export interface EtatAimants { graine: number; couleurs: [string, string]; mode: 'reforme' | 'coupure'; gauche: string; droite: string; aimants: Aimant[]; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeAimants extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => string | null; regler: (r: { fait: boolean; choisi: string | null }) => void }
const PAS = .37, L = 2.05, H = .31;
export function creerAimants(e: EtatAimants): MondeAimants {
  const { scene, b } = depart(e.couleurs, '#2a2e33', 10), [c1, c2] = e.couleurs, coupe = e.mode === 'coupure', nb = Math.max(...e.aimants.map((x) => Math.max(x.de ?? 0, x.a ?? 0))) + 1, haut = Math.max(12, nb) * PAS + (coupe ? .9 : .2), HT = haut + 1.3, W = 5.1, X = coupe ? [0, 0] : [-1.22, 1.22];
  b.block('#d8d2c4', 0, -2.4, -.5, 16, HT + 6, .1).block('#eef2f3', 0, 0, -.06, W, HT, .08); for (const s of [-1, 1]) b.block('#8a9296', s * W / 2, -.06, 0, .12, HT + .14, .14); b.block('#8a9296', 0, -.08, .02, W + .1, .14, .2).block('#8a9296', 0, HT, 0, W + .1, .12, .14).block(c1, 0, HT + .45, -.42, 16, .24, .04).block(c2, 0, HT + .32, -.42, 16, .08, .04).block('#d42f27', 1.6, .03, .1, .5, .07, .07).block('#2f5fa8', .95, .03, .1, .5, .07, .07); if (!coupe) b.block('#c3ccd0', 0, .3, -.012, .03, HT - .5, .01); scene.add(b.mesh());
  const y0 = HT - .95, titre = (t: string, x: number, w: number) => { const m = textPlane(t, w, .36, { bg: '#eef2f3', fg: '#26313a' }); poser(scene, m, x, HT - .42, .012); return m; }; titre(e.gauche, X[0]!, coupe ? 3.6 : 2.15); if (!coupe) titre(e.droite, X[1]!, 2.15);
  const A = e.aimants.map((q, i) => { const g = new T.Group(), fond = q.nous ? c1 : '#ffffff', plaque = new Builder().block(q.nous ? c1 : '#fbfbf8', 0, -H / 2, 0, L, H, .06).block(q.couleur, -L / 2 + .07, -H / 2, .012, .14, H, .06).mesh(), t = textPlane(q.nom, L - .28, H - .05, { bg: fond, fg: q.nous ? (clair(c1) ? '#1d2326' : '#ffffff') : '#26313a' }); t.position.set(.08, 0, .075); g.add(plaque, t); g.userData.id = q.id; for (const m of [plaque, t]) m.userData.id = q.id; const de: [number, number] = q.de !== null ? [X[0]!, y0 - q.de * PAS] : [X[1]! + 4.2, y0 - (q.a ?? 0) * PAS], a: [number, number] = q.a !== null ? [X[1]!, y0 - q.a * PAS - (coupe && q.a > 5 ? .72 : 0)] : [X[0]!, y0 - (q.de ?? 0) * PAS]; scene.add(g); g.position.set(de[0], de[1], .04); return { g, q, de, a, k: 0, retard: (q.a ?? 20) * .09 + (i % 3) * .04 }; });
  const fil = new Builder().block('#d42f27', 0, 0, 0, W - .5, .035, .035).mesh(), po = textPlane('PLAY-OFFS', 1.5, .24, { bg: '#eef2f3', fg: '#1f7a44' }), pd = textPlane('MAINTIEN', 1.5, .24, { bg: '#eef2f3', fg: '#a3271f' }); const yf = y0 - 5.5 * PAS - .36; poser(scene, fil, 0, yf, .06); poser(scene, po, 0, yf + .2, .012); poser(scene, pd, 0, yf - .2, .012); fil.visible = po.visible = pd.visible = false;
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.15); poser(scene, moi.g, coupe ? -1.75 : 0, -1.9, 1.3, Math.PI - .15); let R = { fait: false, choisi: null as string | null }, h = 0;
  return {
    scene, at: {}, vues: { tableau: { t: [0, HT / 2 - .15, 0], az: 0, el: .02, p: 5.35, l: Math.max(10, HT * 1.75) } },
    viser(ray) { const x = ray.intersectObjects(scene.children, true).find((q) => q.object.userData.id); return x ? (x.object.userData.id as string) : null; }, regler(q) { R = q; },
    update(dt, t) {
      h = R.fait ? h + dt : 0; for (const q of A) { const k = Math.max(0, Math.min(1, (h - q.retard) * 1.6)), s = k * k * (3 - 2 * k), on = R.choisi === q.q.id; q.g.position.set(q.de[0] + (q.a[0] - q.de[0]) * s, q.de[1] + (q.a[1] - q.de[1]) * s, .04 + Math.sin(s * Math.PI) * .45 + (on ? .1 : 0)); q.g.rotation.z = Math.sin(s * Math.PI) * .12 + (on ? Math.sin(t * 5) * .015 : 0); q.g.scale.setScalar(on || q.q.nous ? 1.05 + (q.q.nous ? Math.sin(t * 3) * .012 : 0) : 1); q.g.visible = q.q.de !== null || k > 0; if (q.q.a === null) { const o = Math.min(1, h * .9); q.g.children.forEach((m) => { (m as T.Mesh).visible = o < 1 || !R.fait; }); q.g.position.y -= R.fait ? o * o * 1.2 : 0; } }
      const f = coupe && R.fait && h > .9; fil.visible = po.visible = pd.visible = f; fil.scale.x = Math.min(1, Math.max(.01, (h - .9) * 2)); moi.bras[1].rotation.x = R.fait && h < 2.4 ? -2.2 + Math.sin(t * 6) * .3 : -.1; moi.tete.rotation.y = Math.sin(t * .7) * .25;
    },
    liberer() { liberer(scene); },
  };
}
