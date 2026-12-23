/** Le bar des visiteurs : leur président accoudé avant le match, ou toute leur équipe à la porte quand c'est fini. */
import { Builder, clair, hasard, liberer, melange, T, textPlane } from './kit.ts';
import { personnage, type Personnage } from './personnage.ts';
import { depart, piece, poser } from './salles.ts';
import type { MondeSoiree, Quelquun } from './soirees.ts';

type Deux = [string, string];
export interface EtatBar { graine: number; couleurs: Deux; autres: Deux; nous: string; eux: string; chic: boolean; moi: Quelquun; /** Leur président (avant le match). */ lui: Quelquun | null; visiteurs: Quelquun[]; notres: Quelquun[] }
const K = 1.3;
type P3 = [number, number, number];
/** Leur place devant la porte, puis parmi nous : x, z et orientation. */
const PORTE: P3[] = [[-3.5, .9, .95], [-4.3, .2, 1], [-4.4, 1.6, 1.15], [-3.3, 2.1, 1.35], [-5.1, 1, 1.05]];
const TABLES: P3[] = [[-1.9, .3, .75], [-.2, -.1, -.5], [-1.7, 1.75, 2.1], [2.1, .4, -.95], [.15, 1.45, -2.2]];
const NOTRES: P3[] = [[1.35, -.65, -.65], [2.7, -.5, -1], [3.7, .35, -1.35]];

/** Réponses. Président : 0 le verre, 1 la visite, 2 un bonjour. Équipe : 0 la tournée, 1 la porte ouverte, 2 la porte fermée, 3 la bousculade. */
export function creerBar(e: EtatBar): MondeSoiree {
  const { scene, b } = depart(e.couleurs, '#211a15'), r = hasard(e.graine), bois = e.chic ? '#4a3226' : '#96683f', [c1, c2] = e.couleurs, [d1, d2] = e.autres;
  piece(b, 13, 9, e.couleurs, e.chic ? '#3b4650' : '#e3d3ad', e.chic ? ['#5b4636', '#635041'] : ['#a98a62', '#9d7f58']);
  for (let i = 0; i < 12; i++) b.block(melange(bois, '#000', i % 2 ? .12 : .02), -5.95 + i * 1.08, -.1, -4.45, 1.04, 1.4, .08);
  // Le comptoir, la pompe, les rayons et les verres
  b.block(bois, 1.6, 0, -2, 8.2, 1.4, .95).block(melange(bois, '#1c120a', .35), 1.6, 1.4, -1.95, 8.5, .13, 1.2).block(c1, 1.6, .5, -1.5, 8.2, .36, .04).block(c2, 1.6, .86, -1.5, 8.2, .08, .04);
  b.add('cyl', '#c9ced2', 3.6, 1.95, -2.1, .2, .9, .2).block('#c9ced2', 3.6, 2.3, -2, .8, .16, .22); for (const x of [3.3, 3.6, 3.9]) b.block(c1, x, 2.45, -1.95, .1, .4, .1);
  for (const y of [2.1, 2.95]) { b.block(bois, 2.6, y, -4.2, 5.4, .1, .55); for (let i = 0; i < 15; i++) { const x = .15 + i * .35, f = ['#5b3417', '#2f4a2f', '#c98a2c', '#7a2230'][Math.floor(r() * 4)]!; if (r() < .12) continue; b.add('cyl', f, x, y + .32, -4.2, .19, .5, .19).add('cyl', f, x, y + .65, -4.2, .08, .2, .08); } }
  // Les deux clubs côte à côte : une écharpe chacun, tendue au mur
  const bande = (x: number, a: string, z: string) => { for (let i = 0; i < 6; i++) b.block(i % 2 ? z : a, x - .75 + i * .3, 3.05, -4.43, .3, .42, .05); };
  bande(-3.75, c1, c2); bande(-1.7, d1, d2);
  // Tables hautes
  for (const [x, z] of [[-1, .85], [3, 1.6]] as const) { b.add('cyl', melange(bois, '#fff', .12), x, 1.42, z, 1.25, .1, 1.25).add('cyl', '#3f4346', x, .7, z, .14, 1.4, .14).add('cyl', '#3f4346', x, .04, z, .75, .08, .75); for (let i = 0; i < 2; i++) b.add('cyl', '#e8b23a', x - .2 + i * .42, 1.62, z + i * .15, .16, .3, .16).add('cyl', '#fffdf4', x - .2 + i * .42, 1.8, z + i * .15, .17, .07, .17); }
  // La porte sur le parking, à gauche
  b.block(bois, -6.42, 0, 1.2, .12, 3.05, 2.2).block('#24394a', -6.36, .05, 1.2, .1, 2.85, 1.9).block('#f7e7b0', -6.31, 1.7, 1.2, .06, .6, .6);
  for (let i = 0; i < 9; i++) b.add('ball', '#ffdf9a', -5.6 + i * 1.4, 3.95 + Math.sin(i * 1.7) * .1, -3.6, .18, .18, .18);
  scene.add(b.mesh());
  const plaque = (t: string, x: number, a: string) => poser(scene, textPlane(t.toUpperCase(), 1.8, .34, { bg: a, fg: clair(a) ? '#16201a' : '#fff' }), x, 2.72, -4.38);
  plaque(e.nous, -3.75, c1); plaque(e.eux, -1.7, d1);
  const chaise = new Builder(); chaise.block(bois, 0, .8, 0, .7, .1, .7); for (const s of [-1, 1]) for (const t of [-1, 1]) chaise.block(bois, s * .28, 0, t * .28, .08, .8, .08); const tabouret = chaise.mesh(); poser(scene, tabouret, 1.3, 0, 1.9);
  const verre = () => { const m = new Builder().add('cyl', '#e8b23a', 0, 0, 0, .15, .26, .15).add('cyl', '#fffdf4', 0, .15, 0, .16, .07, .16).mesh(); m.position.set(0, -.68, .12); m.visible = false; return m; };
  const debout = (q: Quelquun, c: Deux, [x, z, ry]: P3) => { const m = personnage(q.traits, q.habit, c); m.g.scale.setScalar(K); poser(scene, m.g, x, 0, z, ry); const v = verre(); m.bras[1].add(v); return { m, v, x, z, ry }; };
  const gens: { m: Personnage; v: T.Object3D; x: number; z: number; ry: number }[] = [];
  const moi = debout(e.moi, e.couleurs, e.lui ? [1.5, -.45, -1.15] : [-.9, -.75, -.7]), lui = e.lui ? debout(e.lui, e.autres, [-.45, -.5, 1.05]) : null;
  const eux = e.visiteurs.map((q, i) => debout(q, e.autres, PORTE[i]!)), nos = e.notres.map((q, i) => debout(q, e.couleurs, e.lui ? [[4.1, .6, -1.6], [2.9, 2.5, -2.6], [4.6, 1.9, -1.9]][i] as P3 : NOTRES[i]!));
  gens.push(moi, ...(lui ? [lui] : []), ...eux, ...nos);
  const lampe = new T.PointLight('#ffcf87', e.chic ? 19 : 25, 14, 1.8); lampe.position.set(.3, 3.7, .8); scene.add(lampe);
  let n: number | null = null, tn = 0;
  return {
    scene, at: { lui: [-.45, 2.95, -.5], eux: [-4, 2.95, 1.1] },
    vues: e.lui ? { salle: { t: [.55, 1.65, -.7], az: .1, el: .13, p: 5.6, l: 9.4 }, reponse: { t: [.2, 1.8, -.6], az: -.12, el: .09, p: 4.5, l: 7.4 } } : { salle: { t: [-1.6, 1.5, .2], az: .16, el: .2, p: 7.2, l: 12.4 }, reponse: { t: [.2, 1.5, .2], az: .14, el: .2, p: 6.8, l: 11.8 }, depart: { t: [-3.4, 1.5, .9], az: .3, el: .17, p: 7, l: 11.5 } },
    jouer(k) { if (k !== n) { n = k; tn = 0; } },
    update(dt, t) {
      tn += dt; const u = Math.min(1, tn * 1.6);
      gens.forEach((q, i) => {
        const z = Math.sin(t * 1.4 + i) * .025; q.m.bras.forEach((a, k) => a.rotation.set(0, 0, (k ? 1 : -1) * (.07 + z)));
        q.m.tete.rotation.set(Math.sin(t * .8 + i * 1.7) * .05, Math.sin(t * .55 + i * 2.1) * .22, 0); q.m.g.rotation.y = q.ry; q.v.visible = false;
      });
      const boire = (q: typeof gens[number], i: number, force = 1) => { q.v.visible = true; q.m.bras[1].rotation.x = -(1.05 + Math.max(0, Math.sin(t * .8 + i * 1.3)) * .75) * force; };
      nos.forEach((q, i) => boire(q, i));
      if (lui) {
        if (n === 0) { boire(moi, 0, u); boire(lui, 0, u); const c = Math.max(0, 1 - tn / 1.6); moi.m.bras[1].rotation.x -= c * .35; lui.m.bras[1].rotation.x -= c * .35; lui.m.tete.rotation.x -= .12 * u; }
        if (n === 1) { moi.m.g.rotation.y = -1.15 + .9 * u; moi.m.bras[0].rotation.set(-1.3 * u, 0, -.5 * u); lui.m.g.rotation.y = 1.05 - .75 * u; lui.m.tete.rotation.y = Math.sin(t * .9) * .6 * u; lui.m.tete.rotation.x = -.2 * u; }
        if (n === 2) { lui.m.g.rotation.y = 1.05 - 2.2 * u; }
        return;
      }
      eux.forEach((q, i) => {
        const but: P3 | null = n === null ? null : n === 2 ? [-7.6, 1.2, -Math.PI / 2] : TABLES[i]!; let [x, z, ry] = PORTE[i]!;
        if (but) { const retard = i * .22, v = Math.max(0, Math.min(1, (tn - retard) / 1.9)), s = v * v * (3 - 2 * v), marche = v > 0 && v < 1; ry = marche ? Math.atan2(but[0] - x, but[1] - z) : v >= 1 ? but[2] : ry; x += (but[0] - x) * s; z += (but[1] - z) * s; if (marche) q.m.bras.forEach((a, k) => { a.rotation.x = Math.sin(t * 8 + (k ? 0 : Math.PI)) * .5; }); else if (n !== 2 && v >= 1) boire(q, i + 2, n === 1 ? .85 : 1); q.m.g.visible = !(n === 2 && x < -6.2); }
        else q.m.g.visible = true;
        q.m.g.position.set(x, 0, z); q.m.g.rotation.y = ry;
      });
      if (n === 0) boire(moi, 1, u);
      if (n === 2) { moi.m.g.rotation.y = -.7 - .7 * u; moi.m.bras[0].rotation.x = -.6 * u; }
      tabouret.rotation.z = n === 3 ? -Math.PI / 2 * Math.min(1, Math.max(0, tn - 2.4) * 3) : 0; tabouret.position.y = n === 3 && tn > 2.4 ? .36 * Math.min(1, (tn - 2.4) * 3) : 0;
      if (n === 3 && tn > 2.2) for (const [q, s] of [[eux[3], 1], [nos[0], -1]] as const) if (q) { q.v.visible = false; q.m.bras.forEach((a, k) => a.rotation.set(-1.45 + Math.sin(t * 7 + k + s) * .3, 0, 0)); q.m.g.position.x += Math.sin(t * 5 + s) * .05; }
    },
    liberer() { liberer(scene); },
  };
}
