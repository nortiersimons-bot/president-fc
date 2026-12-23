/** Le minibus des U23 : quatre fauteuils à la fenêtre pour ceux qui manquent de minutes. À côté, trois gamins attendent devant la porte. */
import { Builder, clair, liberer, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'> & { id: string; nom: string };
export interface EtatNavette { graine: number; couleurs: [string, string]; joueurs: Qui[]; espoirs: Qui[]; moi: Omit<Qui, 'id' | 'nom'> }
export interface MondeNavette extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => { joueur?: string; espoir?: string } | null; regler: (r: { bord: string[]; choisi: string | null; montes: string[]; parti: boolean }) => void }
const DX = 15;
export function creerNavette(e: EtatNavette): MondeNavette {
  const { scene, b, r } = plaine(e.graine, { ciel: '#bfd9e6', sol: false }), [c1, c2] = e.couleurs; b.block('#7c8280', 8, -.12, 0, 70, .12, 14).block('#76a354', 8, -.14, -15, 90, .12, 17).block('#d9d4c4', 8, 0, -6.6, 70, .14, .4); haie(b, r, -13); for (let i = 0; i < 7; i++) b.block('#e9ebe6', -7 + i * 3, .002, -5.4, .09, .012, 2);
  // La porte du centre, à droite.
  b.block('#e8e2d2', DX, 0, -4.6, 11, 3.8, 3).block(c1, DX, 3.8, -4.6, 11.4, .3, 3.4).block('#2b333a', DX, 0, -3.08, 2.2, 2.6, .08).block('#a9c6d2', DX - .52, .1, -3.02, .92, 2.4, .05).block('#a9c6d2', DX + .52, .1, -3.02, .92, 2.4, .05).block('#c9c2b0', DX, 0, -2.2, 3.4, .1, 1.7); for (const s of [-1, 1]) b.block('#a9c6d2', DX + s * 3.4, 1.1, -3.08, 2.2, 1.3, .06).block('#6b5a48', DX + s * 2.1, 0, -2.6, .7, .5, .7).add('ball', '#5b9a4a', DX + s * 2.1, .85, -2.6, .95, .9, .95); scene.add(b.mesh());
  const porte = textPlane('ÉQUIPE PREMIÈRE', 3.4, .5, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); poser(scene, porte, DX, 3.1, -3.04);
  // Le minibus, flanc vers nous.
  const bus = new T.Group(), q = new Builder(), L = 6.4; q.block(c1, 0, .42, 0, L, .95, 2).block(c2, 0, .8, 0, L + .02, .14, 2.02).block('#2b333a', 0, 1.37, -.96, L - .1, 1, .06).block(c1, 0, 2.36, 0, L, .16, 2).block('#22282b', 0, .3, 0, L - .3, .16, 1.9).block('#a9c6d2', L / 2 - .04, 1.37, 0, .06, 1, 1.8).block('#fff3cf', L / 2 + .02, .62, .66, .06, .22, .36).block('#fff3cf', L / 2 + .02, .62, -.66, .06, .22, .36).block('#4a5359', 0, 1.0, -.1, L - .3, .1, 1.7); for (let i = 0; i < 6; i++) q.block(c1, -L / 2 + .08 + i * (L - .16) / 5, 1.37, .97, .14, 1, .06); for (const s of [-1, 1]) for (const z of [-.9, .9]) q.add('cyl', '#1c2024', s * 2.05, .42, z, .84, .24, .84, 0, Math.PI / 2, 0); for (let i = 0; i < 4; i++) q.block('#39434a', -2.45 + i * 1.23, 1.1, -.42, .6, .75, .14); bus.add(q.mesh()); const flanc = textPlane('U23', 1.1, .5, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); flanc.position.set(0, .58, 1.03); bus.add(flanc); poser(scene, bus, 0, 0, -2.4);
  const fait = (l: Qui[], cle: 'joueur' | 'espoir', place: (i: number) => V3) => l.map((x, i) => { const G = new T.Group(), m = personnage(x.traits, x.habit, e.couleurs); G.add(m.g); const n = textPlane(x.nom, 1.02, .26, { bg: '#fffdf6', fg: '#24303a' }); n.position.set(0, 2.12, 0); G.add(n); const z = new T.Mesh(new T.BoxGeometry(.95, 2.4, .8), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = 1.1; z.userData[cle] = x.id; G.add(z); const p = place(i); poser(scene, G, ...p); return { x, G, m, n, p, k: 0 }; });
  const eux = fait(e.joueurs, 'joueur', (i) => [-1.15 + (i % 3) * 1.15, 0, i < 3 ? .35 : 1.65]), gosses = fait(e.espoirs, 'espoir', (i) => [DX - 1.25 + i * 1.25, 0, -.6]); const sacs = new Builder(); gosses.forEach((g, i) => sacs.block(i % 2 ? c1 : '#39434a', g.p[0] + .42, 0, g.p[2] + .25, .42, .28, .26, .3)); scene.add(sacs.mesh());
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.05); scene.add(moi.g); let R = { bord: [] as string[], choisi: null as string | null, montes: [] as string[], parti: false }, tp = 0;
  return {
    scene, at: {}, vues: { bus: { t: [0, 1.15, -.6], az: 0, el: .26, p: 4.9, l: 12 }, porte: { t: [DX, 1.35, -1.2], az: 0, el: .16, p: 4.7, l: 11.5 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.joueur || x.object.userData.espoir); return h ? h.object.userData as { joueur?: string; espoir?: string } : null; }, regler(z) { if (z.parti && !R.parti) tp = 0; R = z; },
    update(dt, t) {
      tp += dt; const f = R.parti ? Math.max(0, tp - .5) : 0; bus.position.x = f * f * 3.2; bus.position.y = R.parti ? Math.abs(Math.sin(t * 17)) * .015 : 0; moi.g.position.set(R.choisi !== null || R.montes.length ? DX + 1.95 : 2.05, 0, .8); moi.g.rotation.y = -.5; moi.bras[1].rotation.x = R.parti ? -2.4 + Math.sin(t * 7) * .3 : -.1;
      eux.forEach((o, i) => { const s = R.bord.indexOf(o.x.id), la = s >= 0; o.k += ((la ? 1 : 0) - o.k) * Math.min(1, dt * 6); const k = o.k, bx = bus.position.x - 2.45 + Math.max(0, s) * 1.23; if (la) o.G.userData.bx = bx; const X = (o.G.userData.bx as number | undefined) ?? 0; o.G.position.set(o.p[0] + (X - o.p[0]) * k, .72 * k + Math.sin(k * Math.PI) * .7, o.p[2] + (-2.4 - o.p[2]) * k); o.G.scale.setScalar(1 - k * .22); o.n.visible = k < .4; o.m.g.rotation.y = Math.sin(t * .6 + i * 1.8) * .2; o.m.bras[1].rotation.x = la && !R.parti ? -2.3 + Math.sin(t * 6 + i) * .3 : -.1; o.m.g.position.y = !la && Math.sin(t * 1.4 + i * 2) > .95 ? .05 : 0; });
      gosses.forEach((o, i) => { const mont = R.montes.includes(o.x.id), on = R.choisi === o.x.id; o.k += ((mont ? 1 : 0) - o.k) * Math.min(1, dt * 1.6); o.G.position.set(o.p[0] + (DX - o.p[0]) * o.k, mont ? Math.abs(Math.sin(t * 8)) * .1 : on ? Math.abs(Math.sin(t * 5)) * .1 : 0, o.p[2] - o.k * 2.6); o.G.visible = o.k < .97; o.m.g.rotation.y = mont ? Math.PI : Math.sin(t * .7 + i * 2) * .25; o.m.bras[0].rotation.x = mont ? -2.7 : -.1; o.m.bras[1].rotation.x = mont ? -2.7 : on ? -2.4 + Math.sin(t * 6) * .3 : -.1; });
    },
    liberer() { liberer(scene); },
  };
}
