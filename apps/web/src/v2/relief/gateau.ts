/** L'anniversaire du club : le gâteau sur la table de la buvette, des bougies en chiffres, et quatre personnes qui regardent la première part. */
import type { PartGateau } from '@president-fc/engine';
import { Builder, clair, liberer, melange, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatGateau { couleurs: [string, string]; jubile: boolean; gens: Pick<Quelquun, 'traits' | 'habit'>[] }
export interface MondeGateau extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => PartGateau | null; regler: (r: { age: number; souffle: number; part: PartGateau | null; attend: PartGateau | null }) => void }
const G: PartGateau[] = ['doyenne', 'petit', 'cuisine', 'patron'];
export function creerGateau(e: EtatGateau): MondeGateau {
  const { scene, b } = depart(e.couleurs, '#231d18', 8), [c1, c2] = e.couleurs; piece(b, 8.4, 7.4, e.couleurs, '#e3d3ae', ['#a98762', '#a07e5a']);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 15; i++) { const x = -3.9 + i * .55, y = 3.55 - j * .55 - Math.sin(((i % 7) / 6) * Math.PI) * .22; b.add('cone', [c1, c2, '#f5b81f'][(i + j) % 3]!, x, y, -3.45 + j * .5, .46, .42, .03, 0, Math.PI); }
  b.block('#fbf8ef', 0, .84, .5, 4.7, .1, 1.5).block('#6d4c33', -2, 0, .5, .12, .84, 1.1).block('#6d4c33', 2, 0, .5, .12, .84, 1.1); for (let i = 0; i < 9; i++) b.block(i % 2 ? c2 : c1, -2.08 + i * .52, .62, 1.24, .5, .24, .03);
  for (const x of [-1.7, 1.75]) for (let i = 0; i < 3; i++) b.add('cyl', '#fbfaf4', x, .96 + i * .02, .72, .42, .02, .42); for (const [x, c] of [[-1.35, '#e2a93b'], [1.3, '#7a4a2a'], [1.05, '#e2a93b']] as const) b.add('cyl', '#dfe9ee', x, 1.05, .25, .15, .22, .15).add('cyl', c, x, 1.02, .25, .13, .16, .13); scene.add(b.mesh());
  const ENCRE = !clair(c1) ? c1 : !clair(c2) ? c2 : '#c8322b', gros = e.jubile ? 1.12 : 1, cake = new Builder(); cake.add('cyl', '#d9d4c4', 0, .02, 0, 1.6, .04, 1.6).add('cyl', '#fdf6e6', 0, .24, 0, 1.34, .4, 1.34).add('cyl', c1, 0, .1, 0, 1.37, .09, 1.37).add('cyl', '#fdf6e6', 0, .58, 0, .92, .3, .92).add('cyl', c1, 0, .47, 0, .95, .08, .95).add('cyl', melange(c2, '#fff6e6', .3), 0, .745, 0, .94, .04, .94);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; cake.add('ball', i % 2 ? '#c8322b' : '#fff', Math.cos(a) * .57, .47, Math.sin(a) * .57, .11, .11, .11); } const C = new T.Group(); C.add(cake.mesh()); C.scale.setScalar(gros); poser(scene, C, 0, .94, .72);
  const chiffres = Array.from({ length: 10 }, (_, n) => [0, 1, 2].map(() => { const p = textPlane(String(n), .3, .44, { bg: ENCRE, fg: '#fff', px: 128 }); const g = new T.Group(); g.add(p, new Builder().add('box', '#fbfaf4', 0, 0, -.03, .33, .47, .04).add('cyl', '#2a1f18', 0, .28, -.02, .02, .1, .02).mesh()); g.visible = false; C.add(g); return g; }));
  const feu = new T.MeshStandardMaterial({ color: '#ffb83c', emissive: '#ff9a1c', emissiveIntensity: 2.4 }), flammes = [0, 1, 2].map(() => { const m = new T.Mesh(new T.SphereGeometry(.07, 8, 8), feu); m.scale.y = 1.8; C.add(m); return m; }), fumee = [0, 1, 2].map(() => { const m = new T.Mesh(new T.SphereGeometry(.07, 6, 6), new T.MeshBasicMaterial({ color: '#e9e6df', transparent: true, opacity: 0 })); C.add(m); return m; });
  const part = new Builder().add('cyl', '#fbfaf4', 0, .015, 0, .42, .03, .42).add('prism', '#fdf6e6', 0, .03, 0, .26, .24, .3).add('box', c1, 0, .09, .02, .27, .04, .28).add('ball', '#c8322b', 0, .28, 0, .09, .09, .09).mesh(); poser(scene, part, .7, .95, .9); part.visible = false;
  const X = (i: number) => [-1.86, -1, 1, 1.86][i]!, gens = e.gens.map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs), H = new T.Group(), k = G[i] === 'petit' ? .92 : 1.18; q.g.scale.setScalar(k); H.add(q.g); if (G[i] === 'petit') q.g.position.y = .32; const z = new T.Mesh(new T.BoxGeometry(1.1, 1.5, .8), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = 1.7; z.userData.part = G[i]; H.add(z); poser(scene, H, X(i), 0, -.85, -X(i) * .12); return { q, H, y: q.g.position.y }; });
  const chaud = new T.PointLight('#ffb35a', 0, 6, 1.5); chaud.position.set(0, 2.3, 1.2); const lampe = new T.PointLight('#fff0d0', 20, 11, 1.5); lampe.position.set(0, 4, 2); scene.add(chaud, lampe);
  let R = { age: 0, souffle: 0, part: null as PartGateau | null, attend: null as PartGateau | null }, ts = 9, n = 2;
  const placer = () => { chiffres.flat().forEach((g) => { g.visible = false; }); const l = String(Math.max(0, R.age)).split('').map(Number).slice(0, 3); n = l.length; l.forEach((c, i) => { const g = chiffres[c]![i]!, x = (i - (n - 1) / 2) * .36; g.visible = true; g.position.set(x, .99, 0); flammes[i]!.position.set(x, 1.36, -.02); fumee[i]!.position.set(x, 1.4, 0); }); };
  return {
    scene, at: {}, vues: { table: { t: [0, 1.72, 0], az: 0, el: .16, p: 4.9, l: 9.5 } },
    viser(r) { const h = r.intersectObjects(scene.children, true).find((x) => x.object.userData.part); return h ? (h.object.userData.part as PartGateau) : null; },
    regler(q) { const neuf = q.age !== R.age; if (q.souffle !== R.souffle) ts = 0; R = q; if (neuf) placer(); },
    update(dt, t) {
      ts += dt; const eteint = R.souffle >= 3, vent = ts < .5 ? Math.sin((ts / .5) * Math.PI) : 0;
      flammes.forEach((m, i) => { m.visible = i < n && !eteint; const h = 1 - R.souffle * .22 - vent * .4; m.scale.set(1, 1.8 * h * (1 + Math.sin(t * 13 + i * 2) * .1), 1); m.rotation.x = -vent * .9; }); fumee.forEach((m, i) => { const mat = m.material as T.MeshBasicMaterial, k = eteint && i < n ? Math.min(1, ts / 1.8) : 1; mat.opacity = eteint && i < n ? (1 - k) * .6 : 0; m.position.y = 1.4 + k * .7; m.scale.setScalar(1 + k * 2); });
      chaud.intensity += ((eteint ? 0 : 7 - R.souffle * 1.6 + Math.sin(t * 9) * .5) - chaud.intensity) * Math.min(1, dt * 6); lampe.intensity += ((eteint ? 26 : 12) - lampe.intensity) * Math.min(1, dt * 2);
      const i = R.part ? G.indexOf(R.part) : -1; part.visible = i >= 0; if (i >= 0) { const k = Math.min(1, dt * 4); part.position.x += (X(i) - part.position.x) * k; part.position.z += (.02 - part.position.z) * k; }
      gens.forEach((g, j) => { const servi = i === j, envie = eteint && i < 0 && R.attend === G[j], fete = (eteint && ts < 2.4 && i < 0) || servi; g.q.tete.rotation.set(servi ? .3 : .14, i >= 0 && !servi ? (X(i) > X(j) ? .5 : -.5) : Math.sin(t * .8 + j) * .1, 0); g.q.bras.forEach((q, s) => { q.rotation.x = fete ? -1.2 + Math.sin(t * 13 + s * Math.PI) * .16 : -.25; q.rotation.z = fete ? (s ? -.45 : .45) : 0; }); g.q.g.position.y = g.y + (servi ? Math.abs(Math.sin(t * 6)) * .06 : envie ? Math.abs(Math.sin(t * 4)) * .08 : 0); });
    },
    liberer() { liberer(scene); },
  };
}
