/** Le petit musée : trois vitrines contre le mur, deux devant, et ceux que chaque objet fait venir. */
import type { FormeObjet, PublicMusee } from '@president-fc/engine';
import { chandail } from './couture.ts';
import { Builder, clair, liberer, melange, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatGalerie { couleurs: [string, string]; objets: { id: string; forme: FormeObjet; force: number }[]; gens: { quoi: PublicMusee; qui: Pick<Quelquun, 'traits' | 'habit'> }[] }
export interface MondeGalerie extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { socles: (string | null)[]; choisi: number | null; venus: Record<PublicMusee, number> }) => void }
const S: [number, number, number][] = [[-1.75, 1.15, -2.3], [0, 1.15, -2.5], [1.75, 1.15, -2.3], [-.95, .72, -.35], [.95, .72, -.35]];
function objet(f: FormeObjet, force: number, [c1, c2]: [string, string]): T.Group {
  const g = new T.Group(), b = new Builder(), or = force >= 4 ? '#e3b23c' : '#b7a47c';
  if (f === 'maillot') { const m = chandail({ motif: 'uni', base: c1, second: c2, epoque: force >= 3 ? 1974 : 1955 }); m.g.scale.setScalar(.6); m.g.position.y = .46; g.add(m.g); return g; }
  if (f === 'coupe') { b.block('#4a3322', 0, 0, 0, .34, .14, .34).add('cyl', or, 0, .26, 0, .1, .26, .1).add('cyl', or, 0, .4, 0, .22, .08, .22).add('sph', or, 0, .6, 0, .46, .5, .46).add('cyl', melange(or, '#3a2a12', .5), 0, .78, 0, .4, .03, .4); for (const s of force >= 4 ? [-1, 1] : [1]) b.add('box', or, s * .3, .68, 0, .16, .05, .05).add('box', or, s * .36, .56, 0, .05, .26, .05).add('box', or, s * .28, .45, 0, .18, .05, .05); }
  if (f === 'ballon') { const c = force >= 3 ? '#f4f1e6' : '#8a5a34', d = force >= 3 ? '#23282d' : '#6a4226'; b.add('sph', c, 0, .36, 0, .62, .62, .62); for (let i = 0; i < 3; i++) b.add('cyl', d, 0, .36, 0, .632, .035, .632, 0, i * Math.PI / 3, i === 1 ? .5 : 0); if (force < 3) for (let i = 0; i < 4; i++) b.block('#e9e0c6', 0, .3 + i * .045, .31, .12, .018, .03); b.add('cyl', '#4a3322', 0, .03, 0, .36, .06, .36); }
  if (f === 'chaussures') for (const s of [-1, 1]) { const c = force >= 4 ? c1 : '#3a2b20'; b.at(s * .17, .06, 0, s * -.12).block('#1d1a18', 0, 0, .02, .22, .05, .62).block(c, 0, .05, -.12, .21, .24, .3).block(c, 0, .05, .16, .2, .13, .3).block('#f1ead8', 0, .18, .1, .1, .02, .22); for (const z of [-.2, .02, .22]) b.block('#b9b4a6', .06, -.06, z, .05, .06, .05).block('#b9b4a6', -.06, -.06, z, .05, .06, .05); b.at(); }
  if (f === 'sifflet') b.block(c1, 0, .02, 0, .56, .1, .46).add('cyl', '#c9ced2', 0, .3, 0, .3, .2, .3, 0, 0, Math.PI / 2).add('box', '#c9ced2', 0, .39, .2, .18, .12, .34).add('ball', '#22282b', 0, .42, .02, .1, .1, .1).add('box', '#22282b', 0, .14, -.22, .03, .3, .03);
  if (f === 'photo') { b.add('box', '#5a3d26', 0, .42, 0, .9, .7, .06, 0, -.12).add('box', force >= 4 ? '#dfe9ee' : '#d9c9a4', 0, .42, .035, .78, .58, .03, 0, -.12); for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const x = -.3 + i * .12, y = .36 + j * .17, z = .065 - j * .02; b.add('box', force >= 4 ? (i % 2 ? c1 : c2) : '#7a6a4c', x, y - .06, z, .09, .1, .02).add('ball', force >= 4 ? '#e0ab7e' : '#a8946c', x, y + .03, z, .07, .08, .03); } }
  if (f === 'livre') b.add('box', '#f4efe0', 0, .3, 0, .56, .1, .7, .2, .5).add('box', c1, 0, .36, .03, .6, .04, .74, .2, .5).add('box', c2, 0, .39, .05, .3, .02, .1, .2, .5).block('#8a6240', 0, 0, -.12, .5, .3, .06);
  g.add(b.mesh()); return g;
}
export function creerGalerie(e: EtatGalerie): MondeGalerie {
  const { scene, b } = depart(e.couleurs, '#1d1a18', 8), [c1] = e.couleurs; piece(b, 7.4, 8, e.couleurs, '#d9cfb8', ['#8f6b48', '#866342'], 4.4);
  const verre = new T.MeshStandardMaterial({ color: '#dff1f7', transparent: true, opacity: .16, roughness: .1, side: T.DoubleSide, depthWrite: false }), bord = new T.MeshBasicMaterial({ color: '#f5b81f' });
  const cadres = S.map(([x, y, z], i) => { b.block('#f4efe2', x, 0, z, 1.24, y - .06, 1).block(c1, x, y - .06, z, 1.32, .06, 1.08); const v = new T.Mesh(new T.BoxGeometry(1.22, 1.24, .98), verre); v.userData.socle = i; poser(scene, v, x, y + .62, z); const zone = new T.Mesh(new T.BoxGeometry(1.4, y, 1.1), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); zone.userData.socle = i; poser(scene, zone, x, y / 2, z); const f = new T.Group(); for (const s of [-1, 1]) for (const [w, h, dx, dy] of [[1.4, .05, 0, s * .68], [.05, 1.4, s * .68, 0]] as const) { const q = new T.Mesh(new T.BoxGeometry(w, h, .04), bord); q.position.set(dx, dy, .54); f.add(q); } f.visible = false; poser(scene, f, x, y + .62, z); const l = new T.PointLight('#fff0cc', 2.4, 2.6, 1.8); l.position.set(x, y + 1.5, z + .45); scene.add(l); return f; });
  const enseigne = textPlane('NOTRE HISTOIRE', 3.4, .5, { bg: '#d9cfb8', fg: clair(c1) ? '#2b2620' : c1 }); poser(scene, enseigne, 0, 3.32, -3.9); scene.add(b.mesh());
  const objets = new Map(e.objets.map((o) => { const g = objet(o.forme, o.force, e.couleurs); g.visible = false; scene.add(g); return [o.id, g] as const; }));
  const P: Record<PublicMusee, [number, number, number][]> = { anciens: [[-2.35, -1.05, 2.5], [-2.1, .6, 2.4]], enfants: [[-.3, .95, 3.3], [.35, 1.05, 2.9]], curieux: [[2.35, -1.05, -2.5], [2.1, .6, -2.4]] }, rang = { anciens: 0, enfants: 0, curieux: 0 };
  const gens = e.gens.map((g, i) => { const q = personnage(g.qui.traits, g.qui.habit, e.couleurs), n = rang[g.quoi]++, [x, z, ry] = P[g.quoi][n % 2]!; q.g.scale.setScalar(g.quoi === 'enfants' ? .72 : 1.1); poser(scene, q.g, x, 0, z + 5, ry); return { q, quoi: g.quoi, n, x, z, ry, ph: i * 1.7 }; });
  let R = { socles: [] as (string | null)[], choisi: null as number | null, venus: { anciens: 0, enfants: 0, curieux: 0 } };
  return {
    scene, at: {}, vues: { salle: { t: [0, 1.5, -1.3], az: 0, el: .3, p: 5.9, l: 11 } },
    viser(r) { const h = r.intersectObjects(scene.children, true).find((x) => x.object.userData.socle !== undefined); return h ? (h.object.userData.socle as number) : null; },
    regler(q) { R = q; for (const [id, g] of objets) { const i = q.socles.indexOf(id), vu = g.visible; g.visible = i >= 0; if (i >= 0) { g.position.set(S[i]![0], S[i]![1], S[i]![2]); if (!vu) g.scale.setScalar(.3); } } },
    update(dt, t) {
      for (const g of objets.values()) if (g.visible) { const k = g.scale.x + (1 - g.scale.x) * Math.min(1, dt * 7); g.scale.setScalar(k); g.rotation.y = Math.sin(t * .5 + g.position.x) * .35; }
      cadres.forEach((f, i) => { f.visible = R.choisi === i; });
      for (const g of gens) { const on = R.venus[g.quoi] > g.n * 8, cible = on ? g.z : g.z + 6, d = cible - g.q.g.position.z; g.q.g.visible = on || Math.abs(d) > .4; g.q.g.position.z += Math.sign(d) * Math.min(Math.abs(d), dt * 3.2); const marche = Math.abs(d) > .1; g.q.g.position.y = marche ? Math.abs(Math.sin(t * 9 + g.ph)) * .06 : 0; g.q.tete.rotation.set(-.05, Math.sin(t * .6 + g.ph) * .3, 0); g.q.bras[1].rotation.x = !marche && Math.sin(t * .5 + g.ph) > .55 ? -1.4 : -.08; }
    },
    liberer() { liberer(scene); },
  };
}
