/** Jeudi, quatre heures : le clubhouse sent la craie, et le président se fait interroger. */
import { Builder, hasard, liberer, T, type V3, type Vue } from './kit.ts';
import { personnage, type Traits } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatDevoirs { graine: number; couleurs: [string, string]; pro: boolean; enfants: { traits: Traits; taille: number }[]; qui: Quelquun; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeDevoirs extends MondeSalle { vues: Record<string, Vue>; regler: (r: { tableau: string; juste: boolean | null; fini: boolean }) => void }
const K = 1.34, H = .98;
export function creerDevoirs(e: EtatDevoirs): MondeDevoirs {
  const { scene, b } = depart(e.couleurs, '#241f1a', 9), r = hasard(e.graine), [c1, c2] = e.couleurs, mz = -3.9; piece(b, 9.6, 7.8, e.couleurs, e.pro ? '#e3e2dc' : '#ead9ae', e.pro ? ['#8d7a64', '#84715b'] : ['#b08a5c', '#a88153'], 4.6);
  b.block('#7a5636', .2, 1.5, mz + .07, 4.4, 2, .08).block('#8a6440', .2, 1.42, mz + .2, 4.4, .07, .22); for (let i = 0; i < 4; i++) b.block(['#fff', '#f0c33c', '#e07a6a', '#9ad0e6'][i]!, -1 + i * .3, 1.49, mz + .2, .16, .05, .05); b.block('#c9b48a', 1.9, 1.49, mz + .2, .36, .1, .14);
  b.block('#a9804f', 0, H - .1, -.35, 4.4, .1, 1.5); for (const x of [-2, 2]) for (const z of [-.95, .25]) b.block('#6d4a2f', x, 0, z, .12, H - .1, .12); const pl: [number, number, number][] = [[-1.55, -1.4, .18], [-.35, -1.5, .02], [1, -1.4, -.12]];
  for (const [x] of pl) { b.block('#fdfcf7', x + .02, H, -.72, .52, .015, .4, .06).block(c1, x + .42, H, -.6, .2, .05, .28, .3); for (let i = 0; i < 3; i++) b.block('#9aa6a8', x + .02, H + .016, -.82 + i * .09, .38, .004, .015, .06); b.block('#f0c33c', x + .3, H + .02, -.55, .24, .03, .03, .7); }
  b.add('cyl', c2, 1.95, H + .16, -.2, .26, .3, .26); for (let i = 0; i < 5; i++) b.add('cyl', ['#d9443a', '#2f6db0', '#3f9a5a', '#f0c33c', '#7a4c8a'][i]!, 1.88 + (i % 3) * .07, H + .42, -.24 + (i % 2) * .08, .035, .36, .035, 0, 0, (i - 2) * .12); b.add('cyl', '#e0a43a', -1.95, H + .05, -.05, .5, .06, .5); for (let i = 0; i < 6; i++) b.add('ball', '#c98d48', -1.95 + Math.cos(i) * .14, H + .13, -.05 + Math.sin(i) * .14, .18, .1, .13, i);
  for (let i = 0; i < 4; i++) b.block([c1, '#4b6a7d', '#e07a2f', c2][i]!, -4.2 + (i % 2) * .5, 0, -2.9 + Math.floor(i / 2) * .7, .42, .55 + r() * .1, .32); b.block('#f6f2e8', -4.72, 1.6, -.6, .08, 1.7, 2.2).block('#b9d3da', -4.68, 1.7, -.6, .06, 1.5, 2); b.add('cyl', '#3a3f42', 0, 3.75, -.5, .03, 1, .03).add('cone', c1, 0, 3.2, -.5, .85, .4, .85); scene.add(b.mesh());
  const c = document.createElement('canvas'); c.width = 768; c.height = 340; const g = c.getContext('2d')!, tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; const ardoise = new T.Mesh(new T.PlaneGeometry(4.15, 1.82), new T.MeshStandardMaterial({ map: tex, roughness: .95 })); poser(scene, ardoise, .2, 2.5, mz + .125); let ecrit = '';
  const ecrire = (s: string, juste: boolean | null) => { const k = `${s}|${juste}`; if (k === ecrit) return; ecrit = k; g.fillStyle = '#2f4a3d'; g.fillRect(0, 0, 768, 340); g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 6; i++) g.fillRect(i * 140 - 40, 20 + (i % 3) * 90, 190, 46); g.fillStyle = '#f7f3e8'; g.textAlign = 'center'; g.font = "700 104px 'Barlow Condensed',sans-serif"; g.fillText(s, 384, 200, 690); if (juste !== null) { g.strokeStyle = juste ? '#8fe0a0' : '#f09080'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); if (juste) { g.moveTo(640, 270); g.lineTo(668, 300); g.lineTo(724, 226); } else { g.moveTo(655, 232); g.lineTo(718, 298); g.moveTo(718, 232); g.lineTo(655, 298); } g.stroke(); } tex.needsUpdate = true; }; ecrire(' ', null);
  const E = e.enfants.slice(0, 3).map((x, i) => { const q = personnage(x.traits, { type: 'joueur', haut: i === 1 ? c1 : ['#4b6a7d', '', '#a0644a'][i]!, bas: '#33455e' }, e.couleurs, true), k = K * (.72 + x.taille * .22); q.g.scale.setScalar(k); q.tete.scale.setScalar(1.18); const [X, z, ry] = pl[i]!; poser(scene, q.g, X, Math.max(0, H - .32 - .59 * k), z, ry); return q; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs), prof = personnage(e.qui.traits, e.qui.habit, e.couleurs); moi.g.scale.setScalar(K); prof.g.scale.setScalar(K); poser(scene, moi.g, 2.75, 0, -1.7, -.35); poser(scene, prof.g, -2.75, 0, -2.6, .35); const craie = new Builder().block('#ffffff', 0, -.7, .08, .04, .04, .14).mesh(); moi.bras[0].add(craie);
  const lampe = new T.PointLight('#ffe2b4', 26, 11, 1.7); lampe.position.set(0, 2.95, -.3); scene.add(lampe); let R = { tableau: '', juste: null as boolean | null, fini: false }, te = 0;
  return {
    scene, at: {} as Record<string, V3>, vues: { classe: { t: [.05, 1.75, -1.2], az: .03, el: .13, p: 4.7, l: 7.4 } },
    regler(x) { if (x.juste !== R.juste || x.tableau !== R.tableau) te = 0; R = x; ecrire(x.tableau, x.juste); },
    update(dt, t) {
      te += dt; E.forEach((q, i) => { const leve = i === 1 && R.juste === null && !R.fini; q.tete.rotation.set(leve ? -.12 : R.juste !== null ? -.05 : .4 + Math.sin(t * .7 + i) * .05, leve ? .35 : R.juste !== null ? (i - 1) * -.2 + .3 : Math.sin(t * .4 + i) * .15, R.juste === false ? Math.sin(te * 9) * .08 : 0); q.bras.forEach((m, k) => { m.rotation.set(leve && k ? -2.75 + Math.sin(t * 7) * .12 : R.fini || R.juste ? -2.4 + Math.sin(t * 8 + i) * .2 : -1 + (k ? Math.sin(t * 9 + i) * .06 : 0), 0, (k ? 1 : -1) * (leve && k ? .1 : R.fini || R.juste ? .2 : -.12)); }); });
      moi.tete.rotation.set(R.juste === null ? -.12 : .1, R.juste === null ? -.35 + Math.sin(t * .8) * .2 : -.2, R.juste === false ? .15 : 0); moi.bras[0].rotation.set(R.juste === null ? -1.25 + Math.sin(t * 2) * .08 : -.2, 0, -.15); moi.bras[1].rotation.set(R.juste === null ? -2.35 : -.1, 0, R.juste === null ? -.4 : .1); prof.tete.rotation.y = .3 + Math.sin(t * .5) * .2; prof.bras.forEach((m, k) => { m.rotation.set(-.95, 0, (k ? 1 : -1) * -.35); });
    },
    liberer() { tex.dispose(); liberer(scene); },
  };
}
