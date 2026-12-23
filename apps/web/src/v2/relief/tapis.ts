/** Le tapis vert, vu de votre chaise : le partenaire en face, deux têtes connues, et l'atout qui dépasse du paquet. */
import { Builder, clair, hasard, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { MANTEAUX } from './pre.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatTapis { graine: number; couleurs: [string, string]; /** Dans l'ordre du jeu : à gauche, en face, à droite. */ gens: Pick<Quelquun, 'traits' | 'habit'>[] }
export interface MondeTapis extends MondeSalle { vues: Record<string, Vue>; regler: (r: { pli: { qui: number; carte: string; rouge: boolean }[]; restes: number[]; atout: { carte: string; rouge: boolean }; joue: number | null; gagne: number | null }) => void }
const K = 1.42, H = 1.3, PLACE: [number, number][] = [[0, .68], [-.8, .0], [0, -.62], [.8, .0]], SIEGE: [number, number, number][] = [[-2.15, -.05, Math.PI / 2], [0, -2.05, 0], [2.15, -.05, -Math.PI / 2]];
function face(txt: string, rouge: boolean): T.Mesh {
  const c = document.createElement('canvas'); c.width = 200; c.height = 290; const x = c.getContext('2d')!; x.fillStyle = '#fffdf6'; x.fillRect(0, 0, 200, 290); x.strokeStyle = '#cfc8b6'; x.lineWidth = 6; x.strokeRect(3, 3, 194, 284); x.fillStyle = rouge ? '#c22f2a' : '#1c2126'; x.textAlign = 'center'; const h = txt.slice(0, -1), s = txt.slice(-1); x.font = "800 104px 'Barlow Condensed',sans-serif"; x.fillText(h, 100, 118); x.font = '116px serif'; x.fillText(s, 100, 246); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(.74, 1.07), new T.MeshStandardMaterial({ map: t, roughness: .7 })); m.rotation.x = -Math.PI / 2; m.castShadow = true; return m;
}
export function creerTapis(e: EtatTapis): MondeTapis {
  const { scene, b } = depart(e.couleurs, '#1a1714'), r = hasard(e.graine), [c1] = e.couleurs; piece(b, 13, 11, e.couleurs, '#d8c6a2', ['#a08a68', '#957f5f']); const mot = textPlane('CONCOURS DE CARTES', 4.2, .55, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); mot.position.set(0, 3.25, -5.42); scene.add(mot);
  const table = (x: number, z: number, l: number) => { b.block('#5a4632', x, 0, z, .16, H - .1, .16).block('#7a5638', x, H - .12, z, l, .1, l * .8).block('#2f6b4c', x, H - .02, z, l - .2, .02, l * .8 - .2); };
  table(0, 0, 3.4); for (const [x, z] of [[-4.2, -3.2], [4.2, -3.2], [-4.6, .6], [4.7, .7]] as const) table(x, z, 1.7); for (const [x, z] of SIEGE) b.block('#6a4a33', x, 0, z, .85, .7, .85); b.block('#8a6240', 4.8, 0, -4.9, 2.4, 1, .8).add('cyl', '#b9573f', 4.4, 1.18, -4.9, .4, .75, .4, 0, 0, Math.PI / 2).add('cyl', '#f3dcc4', 4.79, 1.18, -4.9, .41, .03, .41, 0, 0, Math.PI / 2); b.add('cyl', '#e2a13c', -1.35, H + .2, .55, .18, .38, .18).add('ball', '#fbf8ee', -1.35, H + .4, .55, .19, .09, .19).add('cyl', '#e2a13c', 1.3, H + .2, -.85, .18, .38, .18).add('ball', '#fbf8ee', 1.3, H + .4, -.85, .19, .09, .19); scene.add(b.mesh());
  const gens = e.gens.slice(0, 3).map((q, i) => { const g = personnage(q.traits, q.habit, e.couleurs, true), [x, z, ry] = SIEGE[i]!; g.g.scale.setScalar(K); poser(scene, g.g, x, 0, z, ry); return g; });
  const foule = new People(16, r, 1.2, true); scene.add(foule.g); foule.a.forEach((q, i) => { const [x, z] = ([[-4.2, -3.2], [4.2, -3.2], [-4.6, .6], [4.7, .7]] as const)[i >> 2]!, a = (i % 4) * Math.PI / 2; foule.dress(i, { shirt: MANTEAUX[(i * 5) % 6]!, hair: i % 2 ? '#d9d5cc' : '#4a3a2c' }); q.on = true; q.y = -.3; q.x = x + Math.sin(a) * 1.2; q.z = z + Math.cos(a) * 1.1; q.h = a + Math.PI; });
  const dos = new Builder(); dos.block(c1, 0, 0, 0, .4, .58, .012).block('#fffdf6', 0, -.02, -.004, .44, .62, .01); const eventails = [0, 1, 2].map((i) => Array.from({ length: 5 }, (_, k) => { const m = dos.mesh(); scene.add(m); const [x, z, ry] = SIEGE[i]!, dx = Math.sin(ry), dz = Math.cos(ry); m.position.set(x + dx * .78 + dz * (k - 2) * .1, 1.72 - Math.abs(k - 2) * .025, z + dz * .78 - dx * (k - 2) * .1 + k * .004); m.rotation.set(0, ry, -(k - 2) * .16); return m; }));
  const l = new T.PointLight('#ffd9a0', 38, 13, 1.7); l.position.set(0, 3.6, .3); scene.add(l);
  let cartes: { m: T.Mesh; qui: number; cle: string; t: number }[] = [], at0: T.Mesh | null = null, cleA = '', R = { joue: null as number | null, gagne: null as number | null }, tg = 9; const paquet = new Builder().block('#fffdf6', 0, 0, 0, .62, .14, .9).block(c1, 0, .14, 0, .6, .01, .88).mesh(); poser(scene, paquet, -1.2, H, -.85, .3);
  const at: Record<string, V3> = {}; SIEGE.forEach(([x, z], i) => { at[`g${i + 1}`] = [x * .96, i === 1 ? 2.95 : 3.3, z]; });
  return {
    scene, at, vues: { jeu: { t: [0, 1.75, -.4], az: 0, el: .66, p: 5.1, l: 9.6 } },
    regler(q) {
      const cles = q.pli.map((x) => `${x.qui}:${x.carte}`); for (const c of cartes) if (!cles.includes(c.cle)) { scene.remove(c.m); liberer(c.m); } cartes = cles.map((cle, i) => cartes.find((c) => c.cle === cle) ?? (() => { const x = q.pli[i]!, m = face(x.carte, x.rouge); scene.add(m); return { m, qui: x.qui, cle, t: 0 }; })());
      const ca = q.atout.carte; if (ca !== cleA) { cleA = ca; if (at0) { scene.remove(at0); liberer(at0); } at0 = face(ca, q.atout.rouge); scene.add(at0); at0.position.set(-.72, H + .012, -.85); at0.rotation.z = .3 + Math.PI / 2; } eventails.forEach((f, i) => f.forEach((m, k) => { m.visible = k < (q.restes[i] ?? 0); })); if (q.gagne !== R.gagne) tg = 0; R = { joue: q.joue, gagne: q.gagne };
    },
    update(dt, t) {
      tg += dt; cartes.forEach((c, i) => { c.t = Math.min(1, c.t + dt * 4.5); const [x, z] = PLACE[c.qui]!, o: [number, number] = c.qui ? [SIEGE[c.qui - 1]![0], SIEGE[c.qui - 1]![1]] : [0, 2.6], k = 1 - (1 - c.t) ** 3, g = R.gagne === null || tg < .7 ? 0 : Math.min(1, (tg - .7) * 3), [gx, gz] = R.gagne === null ? [0, 0] : R.gagne ? [SIEGE[R.gagne - 1]![0] * .8, SIEGE[R.gagne - 1]![1] * .8] : [0, 1.6]; const bx = o[0] + (x - o[0]) * k, bz = o[1] + (z - o[1]) * k; c.m.position.set(bx + (gx - bx) * g, H + .02 + i * .008 + Math.sin(k * Math.PI) * .35, bz + (gz - bz) * g); c.m.rotation.z = (c.qui - 1.5) * .14 + (1 - k) * 2; c.m.scale.setScalar(1 - g * .4); });
      gens.forEach((g, i) => { const joue = R.joue === i + 1, gag = R.gagne === i + 1 && tg < 2; g.tete.rotation.set(joue ? .25 : .1, gag ? 0 : Math.sin(t * .6 + i * 2) * .25, 0); g.bras[0].rotation.x = -.95; g.bras[1].rotation.x = joue ? -1.35 + Math.sin(t * 6) * .12 : gag ? -2.3 : -.95; }); foule.a.forEach((q, i) => { q.up = Math.sin(t * .4 + i * 1.7) > .97 ? 1 : 0; }); foule.update(t);
    },
    liberer() { liberer(scene); },
  };
}
