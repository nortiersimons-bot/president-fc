/** Un samedi sans arbitres : les gamins jouent, le président tient le sifflet, l'arbitre regarde en buvant son café. */
import { Builder, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'>;
export interface EtatSifflet { graine: number; couleurs: [string, string]; moi: Qui; arbitre: Qui; petits: Qui[] }
export interface MondeSifflet extends MondeSalle { vues: Record<string, Vue>; regler: (r: { action: string; reponse: boolean | null }) => void }
const DUREE = 3.4;
export function creerSifflet(e: EtatSifflet): MondeSifflet {
  const { scene, b, r } = plaine(e.graine, { portee: 11 }), [c1, c2] = e.couleurs; haie(b, r, -11, 20); but(b, 0, -7.6, 0, 3, 1.7); b.block('#fbfbf6', 0, .012, -1.4, 16, .012, .09).block('#fbfbf6', 0, .012, -7.5, 16, .012, .09); for (const x of [-4.6, 4.6]) { b.add('cone', '#e8772e', x, .2, 1, .34, .42, .34).add('cone', '#e8772e', x, .2, -5, .34, .42, .34); }
  b.block('#8d6b4a', -3.55, .42, -4.9, 1.9, .08, .42).block('#6a4a2e', -4.3, 0, -4.9, .1, .42, .36).block('#6a4a2e', -2.8, 0, -4.9, .1, .42, .36).block('#c9ced0', -2.95, .5, -4.9, .3, .4, .22); scene.add(b.mesh());
  const petits = e.petits.map((q, i) => { const m = personnage(q.traits, q.habit, e.couleurs); m.g.scale.setScalar(.78); poser(scene, m.g, [-.8, .8, -2.6, 2.7][i] ?? 0, 0, [-1, -1, -3.4, -3.2][i] ?? 0); return m; }), [A, B] = [petits[0]!, petits[1]!];
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs), arb = personnage(e.arbitre.traits, e.arbitre.habit, e.couleurs); moi.g.scale.setScalar(1.12); arb.g.scale.setScalar(1.08); poser(scene, moi.g, 2.15, 0, 1.5, -2.6); poser(scene, arb.g, -2.45, 0, -1.9, .7); const tasse = new Builder().add('cyl', '#fbfaf4', 0, -.72, .12, .15, .16, .15).add('cyl', '#5b3a22', 0, -.64, .12, .12, .02, .12).mesh(); arb.bras[1].add(tasse);
  const sif = new Builder().add('cyl', '#e2ac2c', 0, -.74, .12, .15, .09, .15, 0, 0, Math.PI / 2).block('#e2ac2c', 0, -.7, .22, .07, .06, .16).mesh(); moi.bras[1].add(sif); const ballon = new Builder().add('ball', '#fbfbf6', 0, 0, 0, .34, .34, .34).add('ball', '#22282b', 0, .05, .06, .24, .24, .24).mesh(); scene.add(ballon); const tissu = new Builder().block(c1, 0, 0, 0, .62, .2, .05).block(c2, 0, .02, .03, .62, .06, .02).mesh(); scene.add(tissu);
  const ondes = [0, 1, 2].map(() => { const m = new T.Mesh(new T.RingGeometry(.2, .24, 24), new T.MeshBasicMaterial({ color: '#f5b81f', transparent: true, side: T.DoubleSide })); scene.add(m); return m; });
  let R = { action: '', reponse: null as boolean | null }, k = 0, rep = 0; const S = (x: number) => { const y = Math.max(0, Math.min(1, x)); return y * y * (3 - 2 * y); };
  const cours = (m: typeof A, t: number, on = true) => { m.g.position.y = on ? Math.abs(Math.sin(t * 10)) * .07 : 0; m.bras[0].rotation.x = on ? Math.sin(t * 10) * .7 : -.1; m.bras[1].rotation.x = on ? -Math.sin(t * 10) * .7 : -.1; };
  return {
    scene, at: {}, vues: { pre: { t: [0, 1, -1.2], az: 0, el: .3, p: 5.9, l: 12 } },
    regler(q) { if (q.action !== R.action) k = 0; if (q.reponse !== R.reponse) rep = 0; R = q; },
    update(dt, t) {
      rep += dt; if (R.reponse === null) k = (k + dt) % (DUREE + .9); else k = Math.min(DUREE, k + dt * 2); const u = Math.min(1, k / DUREE), a = A.g, z = B.g; tissu.visible = false; for (const m of petits) { m.g.rotation.set(0, 0, 0); m.g.position.y = 0; m.tete.rotation.set(0, 0, 0); m.bras[0].rotation.x = m.bras[1].rotation.x = -.1; } B.g.visible = true;
      if (R.action === 'main' || R.action === 'ventre') {
        const w = S(u / .55), v = S((u - .55) / .45), H = R.action === 'main'; a.position.set(-.5, 0, -1); a.rotation.y = .9; z.position.set(1.7, 0, -2.2); z.rotation.y = -1.1; const y1 = H ? 1.62 : .78, x1 = H ? -.36 : -.28; ballon.position.set(1.4 + (x1 - 1.4) * w + v * .9, .2 + (y1 - .2) * w + Math.sin(w * Math.PI) * .7 - v * (y1 - .17), -2 + 1.05 * w + v * .8); if (H) A.bras[1].rotation.x = -2.9; else if (u > .55) { A.g.rotation.x = .3 * (1 - v * .4); A.bras[0].rotation.x = A.bras[1].rotation.x = -.9; } B.bras[0].rotation.x = u < .15 ? -.8 : -.1;
      } else if (R.action === 'epaule') { const x = -2 + u * 3.3, c = Math.sin(Math.min(1, Math.max(0, (u - .35) / .3)) * Math.PI) * .16; a.position.set(x, 0, -1.25); z.position.set(x + .08, 0, -.72); a.rotation.y = z.rotation.y = Math.PI / 2; cours(A, t, u < 1); cours(B, t + .2, u < 1); a.rotation.x = c; z.rotation.x = -c; ballon.position.set(x + .75, .17, -.98);
      } else if (R.action === 'croche') { const x = -2 + Math.min(u, .55) * 3.3, f = S((u - .5) / .25); z.position.set(x, f * .12, -1); z.rotation.y = Math.PI / 2; cours(B, t, f <= 0); z.rotation.z = -f * 1.45; z.position.x += f * .45; a.position.set(.1 - S((u - .3) / .22) * .25, 0, -.35); a.rotation.y = Math.PI * .8; a.rotation.x = -S((u - .3) / .22) * .75; ballon.position.set(Math.min(x + .55 + f * 1.4, 2), .17, -1);
      } else if (R.action === 'glisse') { const x = -2 + Math.min(u, .5) * 3.5, f = S((u - .45) / .25); z.position.set(2.5, 0, -2.8); z.rotation.y = -1; a.position.set(x + f * .5, f * .12, -1); a.rotation.y = Math.PI / 2; cours(A, t, f <= 0); a.rotation.z = -f * 1.4; if (f > .9) { A.bras[0].rotation.x = -2.6; A.tete.rotation.y = 1; } ballon.position.set(x + .6 + f, .17, -1);
      } else if (R.action === 'maillot') { const x = -1.6 + Math.min(u, .8) * 2.6, tire = S((u - .3) / .3); a.position.set(x, 0, -1); a.rotation.y = Math.PI / 2; cours(A, t, u < .8); a.rotation.z = tire * .28; z.position.set(x - .85 - tire * .15, 0, -1); z.rotation.y = Math.PI / 2; cours(B, t + .3, u < .3); if (u > .3) { B.bras[0].rotation.x = B.bras[1].rotation.x = -1.35; } tissu.visible = u > .3; tissu.position.set(x - .42 - tire * .08, .72, -.98); tissu.scale.x = .7 + tire * .5; ballon.position.set(x + .6 + S((u - .5) / .5) * .6, .17, -1); }
      petits.slice(2).forEach((m, i) => { m.g.rotation.y = i ? -.7 : .7; if (R.reponse !== null) { m.g.position.y = Math.abs(Math.sin(t * 6 + i)) * .1; m.bras[0].rotation.x = -2.5; } });
      const souffle = R.reponse === true; moi.bras[1].rotation.x = souffle ? -2.35 : -1.25; moi.bras[0].rotation.x = souffle ? -1.55 : R.reponse === false ? -.9 + Math.sin(t * 6) * .3 : -.1; moi.tete.rotation.x = souffle ? -.12 : 0; ondes.forEach((m, i) => { const q = rep * 1.4 - i * .22; m.visible = souffle && q > 0 && q < 1; m.position.set(1.85, 1.85, 1.1); m.scale.setScalar(1 + q * 5); (m.material as T.MeshBasicMaterial).opacity = Math.max(0, 1 - q); }); arb.bras[1].rotation.x = -1.2 + (Math.sin(t * .5) > .75 ? -.7 : 0); arb.tete.rotation.y = Math.sin(t * .8) * .2; arb.bras[0].rotation.x = R.reponse !== null ? -.5 : -.1;
    },
    liberer() { liberer(scene); },
  };
}
