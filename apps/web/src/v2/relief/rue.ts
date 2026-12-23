/** La rue des joueurs du village : une porte par famille, et le voisin d'en face qui a tout vu. */
import { Builder, C, clair, clamp, hasard, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatRue { graine: number; couleurs: [string, string]; gens: { nom: string; lui: Quelquun['traits'] }[]; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeRue extends MondeSalle { vues: Record<string, Vue>; vueDe: (i: number) => Vue; atM: V3[]; regler: (vus: number[], choisi: number | null) => void }
const PAS = 3.5;
export function creerRue(e: EtatRue): MondeRue {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1, c2] = e.couleurs, n = e.gens.length, ciel = '#f1d2a8', X = (i: number) => (i - (n - 1) / 2) * PAS; scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 24, 60); scene.add(new T.HemisphereLight('#fff0dc', '#7a7566', 1.6)); const s = new T.DirectionalLight('#ffd79c', 2.9); s.position.set(-8, 11, 10); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -13, right: 13, top: 12, bottom: -8, near: 1, far: 40 }); s.shadow.normalBias = .04; scene.add(s);
  b.block('#8a8d8b', 0, -.12, 3.4, 70, .12, 5.4).block('#c3bdaf', 0, -.1, 0, 70, .22, 1.7).block('#c3bdaf', 0, -.1, 7, 70, .22, 1.7); for (let i = 0; i < 12; i++) b.block('#e9ebe6', -22 + i * 4, .002, 3.4, 1.8, .01, .12);
  const murs = ['#b5604a', '#e9dcc0', '#c98a5a', '#dfe3dc', '#a9574a', '#e3c9a0']; for (let i = -3; i < n + 3; i++) {
    const x = X(i), ici = i >= 0 && i < n, h = 4.2 + r() * .8, m = murs[Math.floor(r() * murs.length)]!; b.block(m, x, 0, -3, PAS - .04, h, 4).block('#7a3f34', x, h, -3, PAS, .18, 4.3).add('box', '#8c4a3c', x, h + .5, -2, PAS, .12, 2.7, 0, .5).add('box', '#8c4a3c', x, h + .5, -4, PAS, .12, 2.7, 0, -.5).block('#7a4a3a', x + 1, h + .7, -3, .4, 1, .5);
    b.block(['#2f5d78', '#5b3d2a', '#4f7a55', '#8c2f2a'][Math.floor(r() * 4)]!, x - .85, .1, -.98, .95, 2.1, .08).block('#d9b26a', x - .5, 1.1, -.92, .07, .07, .05).block('#d9d3c6', x - .85, 0, -.8, 1.2, .14, .5); for (const [q, y, w] of [[.7, 1.05, 1.25], [-.8, 2.75, .9], [.75, 2.75, .9]] as const) b.block('#fbfaf5', x + q, y, -.99, w + .14, 1.2, .06).block('#86b2c4', x + q, y + .08, -.95, w, 1.04, .04).block('#fbfaf5', x + q, y + .08, -.92, .05, 1.04, .03);
    if (ici || r() < .5) { b.block('#8a5f3c', x + .7, .85, -.8, 1.3, .22, .3); for (let k = 0; k < 6; k++) b.add('ball', ['#d9534a', '#f0c33c', '#e07ab0'][k % 3]!, x + .18 + k * .21, 1.15, -.78, .2, .2, .2); }
  } for (const x of [-9.5, 9.5]) b.block('#4b5459', x, 0, .7, .14, 4.4, .14).block('#ffe9b0', x, 4.3, .9, .3, .2, .6); scene.add(b.mesh());
  const drapeaux = e.gens.map((g, i) => { const o = new T.Group(), q = new Builder().block('#8a6a4a', 0, 0, 0, .06, 1.7, .06).mesh(), f = textPlane(g.nom.toUpperCase(), 1.55, .8, { bg: c1, fg: clair(c1) ? '#16201a' : '#ffffff' }); f.position.set(.8, 1.3, 0); (f.material as T.Material).side = T.DoubleSide; o.add(q, f, new Builder().block(c2, .8, .82, 0, 1.55, .1, .03).mesh()); poser(scene, o, X(i) - .8, 2.3, -.75); o.rotation.x = .3; o.visible = false; return o; });
  const eux = e.gens.map((g, i) => { const q = personnage(g.lui, { type: 'pull', haut: c1, bas: '#2c3440' }, e.couleurs); q.g.scale.setScalar(1.25); poser(scene, q.g, X(i) - .55, .12, .1, .1); q.g.visible = false; return q; }), voisins = new People(n * 2, r, 1.15, true); voisins.a.forEach((q, i) => { voisins.dress(i, { shirt: ['#7a4c5e', '#4b6a7d', '#8a7a4a', '#5e7a5a', '#a0644a'][i % 5]!, hair: i % 2 ? '#d9d5cc' : '#5a4a3a' }); q.on = i % 2 === 0; q.x = X(Math.floor(i / 2)) + (i % 2 ? .95 : .35); q.z = i % 2 ? .35 : .15; q.y = .12; q.h = .3 - (i % 2) * .7; if (i % 2) q.taille = .7; }); scene.add(voisins.g);
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.25); poser(scene, moi.g, X(0) - 1.6, 0, 1.9, 2.6); let vus: number[] = [], sel: number | null = null; const ts = e.gens.map(() => 0);
  return {
    scene, at: {}, atM: e.gens.map((_, i) => [X(i), 3.1, -.3] as V3), vues: { rue: { t: [0, 1.7, -.4], az: -.16, el: .15, p: Math.max(6.4, n * 2.9), l: Math.max(13, n * PAS + 4) } }, vueDe: (i) => ({ t: [X(i) + .1, 1.75, -.2], az: .12, el: .1, p: 4.1, l: 8.5 }),
    regler(v, c) { vus = v; sel = c; },
    update(dt, t) {
      e.gens.forEach((_, i) => { const la = vus.includes(i); ts[i] = la ? Math.min(1, ts[i]! + dt * 1.6) : 0; drapeaux[i]!.visible = la; drapeaux[i]!.scale.setScalar(clamp(ts[i]! * 1.2)); drapeaux[i]!.rotation.z = Math.sin(t * 2 + i) * .05; const q = eux[i]!; q.g.visible = la; q.g.position.z = -.6 + ts[i]! * .75; q.bras[1].rotation.set(sel === i ? -2.7 + Math.sin(t * 8) * .25 : -.1, 0, .15); q.tete.rotation.y = Math.sin(t * .7 + i) * .25; const a = voisins.a[i * 2]!, k = voisins.a[i * 2 + 1]!; k.on = la; a.up = sel === i && Math.sin(t * 4) > .1 ? 1 : 0; k.up = la && Math.sin(t * 6 + i) > 0 ? 1 : 0; }); voisins.update(t);
      const cx = sel === null ? X(0) - 1.6 : X(sel) + 1.3, dx = cx - moi.g.position.x, pas = Math.sign(dx) * Math.min(Math.abs(dx), dt * 3.4); moi.g.position.x += pas; moi.g.position.y = Math.abs(dx) > .1 ? Math.abs(Math.sin(t * 9)) * .06 : 0; moi.g.rotation.y = Math.abs(dx) > .1 ? Math.sign(dx) * 1.5 : -2.6; moi.bras.forEach((q, i) => q.rotation.set(Math.abs(dx) > .1 ? Math.sin(t * 9 + i * 3.14) * .5 : -.1, 0, 0)); if (sel !== null && Math.abs(dx) < .1) moi.bras[1].rotation.set(-1.3, 0, 0);
    },
    liberer() { liberer(scene); },
  };
}
