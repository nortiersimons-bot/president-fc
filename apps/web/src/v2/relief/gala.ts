/** La soirée du trophée : trois joueurs sur leur bloc. Chaque voix fait monter le bloc d'un cran. */
import { Builder, clair, clamp, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'>;
export interface Nomme extends Qui { id: string; nom: string; club: string; couleurs: [string, string]; nous: boolean }
export interface EtatGala { graine: number; couleurs: [string, string]; moi: Qui; nommes: Nomme[]; salle: Qui[] }
export interface MondeGala extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => string | null; regler: (r: { choisi: string | null; voix: number[] | null; gagnant: string | null }) => void }
export function creerGala(e: EtatGala): MondeGala {
  const { scene, b } = depart(e.couleurs, '#231d2e', 10); b.block('#3d3150', 0, -.12, 5, 24, .12, 17).block('#5b3a22', 0, 0, -1.6, 9.5, .34, 3).block('#7a5232', 0, .34, -1.6, 9.5, .03, 3);
  for (let i = 0; i < 16; i++) b.block(i % 2 ? '#7a1f2c' : '#93283a', -4.7 + i * .63, .3, -3.05, .63, 5, .12 + (i % 2) * .1); b.block('#e2ac2c', 0, 5, -2.9, 10.2, .22, .2); for (const s of [-1, 1]) { b.add('ball', '#3f7d4c', s * 4.1, .95, -1, .9, .9, .9).block('#c98a3a', s * 4.1, .34, -1, .5, .36, .5); }
  // Les tables rondes, devant la scène.
  for (const s of [-1, 1]) b.add('cyl', '#fbf6e6', s * 2.9, .7, 2, 1.5, .08, 1.5).add('cyl', '#e8dfc8', s * 2.9, .35, 2, 1.36, .66, 1.36).add('cyl', '#7fb0c4', s * 2.9 - .2, .9, 2, .1, .3, .1).add('cyl', '#e2ac2c', s * 2.9 + .25, .84, 2.1, .11, .2, .11);
  b.block('#6d4c33', 0, 0, 1.05, .74, .86, .5).block('#fbfaf4', 0, .86, 1.05, .5, .5, .4).block('#22282b', 0, 1.36, 1.05, .28, .02, .06); scene.add(b.mesh()); const urne = textPlane('VOTE', .44, .2, { bg: '#fbfaf4', fg: '#a3271f' }); poser(scene, urne, 0, 1.12, 1.26);
  const col = e.nommes.map((q, i) => { const g = new T.Group(), k = clair(q.couleurs[0]); const bloc = new Builder().block(q.couleurs[0], 0, -1.9, 0, 1.18, 1.9, 1).block(q.couleurs[1], 0, -.1, 0, 1.22, .1, 1.04).mesh(); g.add(bloc); const nom = textPlane(q.nom, 1.12, .24, { bg: q.couleurs[0], fg: k ? '#1d2326' : '#ffffff' }); nom.position.set(0, -.28, .52); g.add(nom); const m = personnage(q.traits, q.habit, q.couleurs); m.g.scale.setScalar(1.02); g.add(m.g); const z = new T.Mesh(new T.BoxGeometry(1.25, 2.6, 1.1), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = .75; z.userData.nomme = q.id; g.add(z); const rond = new T.Mesh(new T.RingGeometry(.48, .58, 32), new T.MeshBasicMaterial({ color: '#f5b81f', side: T.DoubleSide, toneMapped: false })); rond.rotation.x = -Math.PI / 2; rond.position.y = .02; g.add(rond); poser(scene, g, (i - 1) * 1.36, .62, -1.45); return { q, g, m, rond, h: 0 }; });
  const coupe = new Builder().block('#5b3a22', 0, 0, 0, .3, .14, .3).add('cyl', '#e2ac2c', 0, .24, 0, .1, .2, .1).add('cone', '#f2c23c', 0, .5, 0, .46, .5, .46, 0, Math.PI).add('ball', '#f2c23c', 0, .78, 0, .24, .24, .24).mesh(); scene.add(coupe); const bulletin = new Builder().block('#fbfaf4', 0, 0, 0, .26, .18, .015).mesh(); scene.add(bulletin);
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.08); poser(scene, moi.g, 1.02, 0, 1.25, Math.PI + .7); const gens = e.salle.map((q, i) => { const m = personnage(q.traits, q.habit, e.couleurs, true); poser(scene, m.g, (i % 2 ? 1 : -1) * (2.35 + Math.floor(i / 2) * 1.05), -.1, 2.7, Math.PI + (i % 2 ? .35 : -.35)); return m; });
  const conf = Array.from({ length: 60 }, (_, i) => { const m = new T.Mesh(new T.PlaneGeometry(.08, .12), new T.MeshBasicMaterial({ color: [e.couleurs[0], e.couleurs[1], '#f2c23c', '#fbfaf4'][i % 4]!, side: T.DoubleSide, toneMapped: false })); m.visible = false; scene.add(m); return m; });
  let R = { choisi: null as string | null, voix: null as number[] | null, gagnant: null as string | null }, d = 0; const total = () => (R.voix ?? []).reduce((a, x) => a + x, 0);
  return {
    scene, at: {}, vues: { scene: { t: [0, 1.75, -.5], az: 0, el: .13, p: 4.7, l: 11 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.nomme); return h ? (h.object.userData.nomme as string) : null; }, regler(q) { if (!!q.voix !== !!R.voix) d = 0; R = q; },
    update(dt, t) {
      d += dt; const N = Math.max(1, total()), u = R.voix ? clamp((d - .7) / 3.4) : 0, fini = !!R.voix && d > 4.3, gi = col.findIndex((x) => x.q.id === R.gagnant);
      col.forEach((x, i) => { const cible = R.voix ? (R.voix[i]! / N) * 1.25 * u : 0; x.h += (cible - x.h) * Math.min(1, dt * 6); x.g.position.y = .62 + x.h; const on = R.choisi === x.q.id && !R.voix, g = fini && i === gi; x.rond.visible = on || g; x.m.g.position.y = g ? Math.abs(Math.sin(t * 6)) * .16 : 0; x.m.g.rotation.y = Math.sin(t * .7 + i) * .12; x.m.bras[1].rotation.x = g ? -2.9 : fini ? -1.2 + Math.sin(t * 9) * .25 : on ? -2.3 + Math.sin(t * 6) * .25 : -.1; x.m.bras[0].rotation.x = g ? -2.7 : fini ? -1.2 - Math.sin(t * 9) * .25 : -.1; x.m.tete.rotation.x = fini && !g ? .2 : 0; });
      const b1 = clamp(d / .6); bulletin.visible = !!R.choisi && (!R.voix || b1 < 1); bulletin.position.set(R.voix ? .5 - b1 * .5 : .56, R.voix ? 1.55 + Math.sin(b1 * Math.PI) * .3 - b1 * .2 : 1.45 + Math.sin(t * 3) * .03, 1.2); bulletin.rotation.set(0, .2, R.voix ? 0 : .1); moi.bras[0].rotation.x = R.choisi && !R.voix ? -1.4 : fini ? -1.4 + Math.sin(t * 9) * .3 : -.2; moi.bras[1].rotation.x = fini ? -1.4 - Math.sin(t * 9) * .3 : -.1;
      if (fini && gi >= 0) { const g = col[gi]!; coupe.position.set(g.g.position.x, g.g.position.y + 2.1 + g.m.g.position.y, g.g.position.z + .1); coupe.rotation.y = t; } else { coupe.position.set(-1.5, 0, 1.2); coupe.rotation.y = t * .4; coupe.position.y = .02; }
      gens.forEach((m, i) => { m.bras[0].rotation.x = fini ? -1.3 + Math.sin(t * 9 + i) * .3 : -.5; m.bras[1].rotation.x = fini ? -1.3 - Math.sin(t * 9 + i) * .3 : -.5; m.tete.rotation.y = Math.sin(t * .8 + i * 2) * .25; });
      conf.forEach((m, i) => { m.visible = fini; if (!fini) return; const y = (d * 1.1 + i * .37) % 4.6; m.position.set(Math.sin(i * 7.3) * 2.6 + Math.sin(t + i) * .1, 4.8 - y, -1 + Math.cos(i * 3.1) * 1.2); m.rotation.set(t * 2 + i, t + i, 0); });
    },
    liberer() { liberer(scene); },
  };
}
