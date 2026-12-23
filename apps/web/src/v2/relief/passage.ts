/** Le rond central, un soir : les joueurs font la haie, la tribune est debout. L'écharpe glisse d'une épaule à l'autre. */
import { Builder, clair, clamp, crowd, hasard, liberer, smooth, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'>;
export interface EtatPassage { graine: number; couleurs: [string, string]; nom: string; moi: Qui; lui: Qui; joueurs: Qui[] }
export interface MondePassage extends MondeSalle { vues: Record<string, Vue>; glisser: (x: number, debut: boolean) => boolean; regler: (r: { fini: boolean }) => void }
export function creerPassage(e: EtatPassage): MondePassage {
  const { scene, b, r } = plaine(e.graine, { portee: 11, ciel: '#f0b98a' }), [c1, c2] = e.couleurs; haie(b, r, -13, 20);
  for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; b.block('#fbfbf6', Math.cos(a) * 3.4, .012, -.4 + Math.sin(a) * 3.4, .46, .012, .1, -a + Math.PI / 2); } b.block('#fbfbf6', 0, .012, -.4, .1, .012, 24);
  for (let i = 0; i < 4; i++) b.block('#8b949c', 0, 0, -7 - i * .8, 13, .4 + i * .42, .8); for (const x of [-6.4, 6.4]) b.block('#5f666a', x, 0, -9.6, .16, 4.4, .16); b.block(c1, 0, 4.4, -8.6, 13.4, .14, 3.6).block(c2, 0, 4.2, -6.8, 13.4, .24, .08); scene.add(b.mesh());
  const siege: T.Vector3[] = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 20; k++) siege.push(new T.Vector3(-5.9 + k * .62, .4 + i * .42, -7 - i * .8)); const f = crowd(siege, e.couleurs, hasard(e.graine), .95); f.fill(70); scene.add(f.g);
  const drap = textPlane(`MERCI ${e.nom.toUpperCase()}`, 5, .8, { bg: c1, fg: clair(c1) ? '#1d2326' : '#ffffff' }); poser(scene, drap, 0, 3.15, -6.5);
  const haies = e.joueurs.map((q, i) => { const m = personnage(q.traits, q.habit, e.couleurs), s = i % 2 ? 1 : -1; poser(scene, m.g, s * (1.75 + Math.floor(i / 2) * .16), 0, -.7 - Math.floor(i / 2) * 1.05, -s * 1); return m; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs), lui = personnage(e.lui.traits, e.lui.habit, e.couleurs); moi.g.scale.setScalar(1.15); lui.g.scale.setScalar(1.15); poser(scene, moi.g, -.72, 0, .7, .75); poser(scene, lui.g, .72, 0, .7, -.75);
  // L'écharpe : une bande de carrés qui se plie d'un cou à l'autre.
  const N = 15, ech = Array.from({ length: N }, (_, i) => { const m = new Builder().block(i % 2 ? c1 : c2, 0, -.09, 0, .15, .2, .05).mesh(); scene.add(m); return m; }), fl = new T.Mesh(new T.ConeGeometry(.14, .26, 3), new T.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })); fl.rotation.z = -Math.PI / 2; scene.add(fl);
  let k = 0, but = 0, x0: number | null = null, k0 = 0, fini = false;
  return {
    scene, at: {}, vues: { rond: { t: [0, 1.45, -.5], az: 0, el: .13, p: 4.4, l: 10.5 } },
    glisser(x, debut) { if (fini) return false; if (debut || x0 === null) { x0 = x; k0 = but; return false; } but = clamp(k0 + (x - x0) / 1.35); return but > .93; }, regler(q) { if (q.fini && !fini) but = 1; fini = q.fini; },
    update(dt, t) {
      k += (but - k) * Math.min(1, dt * 7); const u = smooth(k), cx = -.72 + 1.44 * u, haut = Math.sin(u * Math.PI) * .25;
      ech.forEach((m, i) => { const a = (i / (N - 1) - .5) * 2, au = Math.abs(a) < .34, pli = 1 - Math.sin(u * Math.PI) * .75; const x = cx + (au ? a * .75 : Math.sign(a) * .25) * (pli) + a * (1 - pli) * .75, y = (au ? 1.3 : 1.3 - (Math.abs(a) - .34) * 1.0 * pli) + haut + Math.sin(t * 5 + i) * .015; m.position.set(x, y, .7 + (au ? .27 : .31)); m.rotation.z = au ? 0 : a * .06; });
      fl.visible = but < .5; fl.position.set(-.05 + ((t * .6) % 1) * .5, 1.75, 1.2); const pris = u > .9; moi.bras[1].rotation.x = u > .04 && !pris ? -1.5 : -.1; lui.bras[0].rotation.x = u > .3 && !pris ? -1.5 : -.1; if (fini) { moi.bras[0].rotation.x = -2.6 + Math.sin(t * 5) * .25; lui.bras[1].rotation.x = -2.8 + Math.sin(t * 6) * .2; lui.g.position.y = Math.abs(Math.sin(t * 5)) * .08; } lui.g.rotation.y += ((fini ? -.1 : -.75) - lui.g.rotation.y) * Math.min(1, dt * 3); moi.g.rotation.y += ((fini ? .25 : .75) - moi.g.rotation.y) * Math.min(1, dt * 3); moi.tete.rotation.x = fini ? .1 : 0;
      haies.forEach((m, i) => { m.bras[0].rotation.x = -1.35 + Math.sin(t * 9 + i) * .3; m.bras[1].rotation.x = -1.35 - Math.sin(t * 9 + i) * .3; m.g.position.y = fini ? Math.abs(Math.sin(t * 6 + i)) * .12 : 0; });
    },
    liberer() { liberer(scene); },
  };
}
