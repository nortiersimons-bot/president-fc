/** Le mur du clubhouse : une échelle, un pot de peinture, et la phrase que tout le monde lira en arrivant. */
import { Builder, clair, clamp, hasard, liberer, melange, People, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatMur { graine: number; couleurs: [string, string]; club: string; mots: string[]; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeMur extends MondeSalle { vues: Record<string, Vue>; /** De 0 à 1 : ce qui est peint. */ regler: (peint: number) => void }
export function creerMur(e: EtatMur): MondeMur {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1, c2] = e.couleurs, ciel = '#bfdcea'; scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 26, 60); scene.add(new T.HemisphereLight('#f3f8ff', '#7d8a5c', 1.7)); const s = new T.DirectionalLight('#fff0cf', 2.7); s.position.set(-6, 10, 9); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -8, right: 8, top: 9, bottom: -4, near: 1, far: 30 }); s.shadow.normalBias = .04; scene.add(s);
  b.block('#79a659', 0, -.14, 4, 60, .12, 30).block('#b9b2a2', 0, -.1, 1.2, 11, .11, 3.2); b.block('#a9604a', 0, 0, -1.2, 9, 4.7, 2.2).block('#6d3b30', 0, 4.7, -1.2, 9.5, .22, 2.7); for (let i = 0; i < 46; i++) b.block(['#b86d55', '#9a5442', '#c07a60'][i % 3]!, -4.3 + r() * 8.6, .15 + Math.floor(r() * 15) * .3, -.09, .5, .13, .03);
  const W = 4.5, HT = 3.35; b.block('#f4efe2', 0, 1.05, -.08, W, HT, .08).block(c1, 0, .92, -.06, W + .1, .13, .12); for (const x of [-3.4, 3.4]) b.block('#f6f3ea', x, 1.3, -.08, 1.2, 1.5, .08).block('#7fa7b8', x, 1.4, -.04, 1.05, 1.3, .06); b.block('#f4efe2', 0, 0, 0, 0, 0, 0);
  for (let i = 0; i < 12; i++) { const x = (i < 6 ? -7.5 : 7.5) + (r() - .5) * 4, z = -4 - r() * 5; b.block('#6a4a33', x, 0, z, .3, 1.5, .3).add('ball', ['#4f8a45', '#5d9a50'][i % 2]!, x, 2.7, z, 2.4, 3, 2.4); }
  b.add('cyl', '#d8d5cc', 1.1, .2, .75, .42, .42, .42).add('cyl', c1, 1.1, .415, .75, .36, .03, .36).block('#d9d0b8', .6, .012, .75, 2.9, .015, 1.4, .06); for (let i = 0; i < 8; i++) b.add('cyl', c1, -.4 + r() * 2.2, .03, .4 + r() * .8, .06 + r() * .08, .01, .06 + r() * .08);
  const nom = textPlane(e.club.toUpperCase(), 3.6, .42, { bg: '#6d3b30', fg: '#f4e6c4' }); nom.position.set(0, 4.82, .18); scene.add(nom);
  // Les lettres, ligne par ligne, d'abord au crayon
  const lignes = e.mots, hl = Math.min(.92, (HT - .4) / lignes.length), lettres: { m: T.Mesh; x: number; y: number }[] = [], fg = !clair(c1) ? c1 : !clair(c2) ? c2 : '#24303a';
  lignes.forEach((l, j) => { const p = Math.min(.62, (W - .4) / l.length), y = 1.05 + HT - .3 - hl * (j + .5); [...l].forEach((c, i) => { if (c === ' ') return; const x = (i - (l.length - 1) / 2) * p, m = textPlane(c, p * 1.5, hl * 1.12, { bg: 'transparent', fg, px: 160 }), k = m.material as T.MeshStandardMaterial; k.transparent = true; k.opacity = .16; m.position.set(x, y, -.025); scene.add(m); lettres.push({ m, x, y }); }); });
  scene.add(b.mesh()); const echelle = new Builder(); for (const q of [-.32, .32]) echelle.block('#c99a4e', q, 0, 0, .07, 3.3, .07); for (let i = 0; i < 9; i++) echelle.block('#c99a4e', 0, .25 + i * .34, 0, .64, .05, .07); const ech = echelle.mesh(); ech.rotation.x = -.16; scene.add(ech); ech.position.set(-1.6, 0, .75);
  const moi = personnage(e.moi.traits, { ...e.moi.habit, type: 'training', haut: '#e9e4d6' }, e.couleurs); moi.g.scale.setScalar(1.2); scene.add(moi.g); const rouleau = new Builder().add('box', '#8a6a4a', 0, -.75, .06, .04, .42, .04).add('cyl', c1, 0, -1, .06, .1, .3, .1, 0, 0, Math.PI / 2).mesh(); moi.bras[1].add(rouleau);
  const gens = new People(5, r, 1.15, true); gens.a.forEach((q, i) => { gens.dress(i, { shirt: [c1, '#4b6a7d', '#a0644a', c2, '#5e7a5a'][i]!, hair: ['#5a4a3a', '#d9d5cc', '#2a211b'][i % 3]! }); q.x = [2.45, 2.95, 3.45, -2.9, -3.4][i]!; q.z = 1.2 + (i % 2) * .5; q.h = Math.PI + (q.x > 0 ? .5 : -.5); q.y = .01; q.on = true; if (i === 1 || i === 4) q.taille = .7; }); scene.add(gens.g);
  let peint = 0, vu = 0;
  return {
    scene, at: {}, vues: { mur: { t: [0, 2.35, 0], az: .08, el: .07, p: 5.5, l: 10.5 }, fini: { t: [0, 2.2, .3], az: -.12, el: .05, p: 6.4, l: 12 } }, regler(x) { peint = x; },
    update(dt, t) {
      const n = lettres.length; vu += clamp(peint - vu, 0, dt * .6); const k = vu * n; lettres.forEach((l, i) => { (l.m.material as T.MeshStandardMaterial).opacity = .16 + .84 * clamp(k - i); }); const l = lettres[Math.min(n - 1, Math.floor(k))]!, fini = vu >= .999, x = fini ? 1.72 : l.x - .32, bas = fini ? 0 : Math.max(0, l.y - 1.75), z = fini ? 1.9 : .52 + bas * .02;
      const v = 1 - Math.exp(-dt * 5); moi.g.position.x += (x - moi.g.position.x) * v; moi.g.position.y += (bas - moi.g.position.y) * v; moi.g.position.z += (z - moi.g.position.z) * v; ech.position.x += ((fini ? -2.75 : x) - ech.position.x) * v; ech.visible = true; moi.g.rotation.y += ((fini ? -.35 : Math.PI) - moi.g.rotation.y) * v; const agit = vu < peint;
      moi.bras[1].rotation.set(fini ? -.1 : -1.9 + (agit ? Math.sin(t * 13) * .35 : 0), 0, .05); moi.bras[0].rotation.set(fini ? -.1 : -1.2, 0, 0); moi.tete.rotation.set(fini ? 0 : -.1, fini ? Math.sin(t) * .3 : 0, 0); gens.a.forEach((q, i) => { q.up = fini && Math.sin(t * 6 + i * 2) > .1 ? 1 : 0; }); gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
