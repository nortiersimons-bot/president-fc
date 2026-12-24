/** Un pari se paie devant témoins : l'écharpe de l'autre autour du cou, ou son tablier et ses clients. */
import { Builder, clair, liberer, People, T, textPlane, type Vue } from './kit.ts';
import { echarpe, personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';
import { hasard } from './kit.ts';

/** `chez` : couleurs du club qui reçoit le paiement ; `perdant` et `gagnant` se tiennent devant le bar. */
export interface EtatPariScene { graine: number; mode: 'serment' | 'echarpe' | 'tablier'; chez: [string, string]; club: string; perdant: Quelquun; gagnant: Quelquun; siens: [string, string] }
export interface MondePari extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { fait: number[]; flash: number; fini: boolean }) => void }
export function creerPari(e: EtatPariScene): MondePari {
  const { scene, b } = depart(e.chez, '#241b14', 9), r = hasard(e.graine), [c1, c2] = e.chez, tab = e.mode === 'tablier'; piece(b, 9, 7, e.chez, '#dcc79c', ['#8f7c62', '#87745b']); b.block('#7a4f30', 0, 0, -2.2, 6.4, 1.15, .8).block('#c08d56', 0, 1.15, -2.2, 6.7, .1, 1).block('#5b4030', 0, 1.9, -3.35, 4.6, .08, .3); for (let i = 0; i < 9; i++) b.add('cyl', ['#7fa65a', '#c9a24a', '#a5583c'][i % 3]!, -2 + i * .5, 2.18, -3.35, .15, .45, .15); scene.add(b.mesh());
  const mot = textPlane(e.club.toUpperCase(), 3.6, .55, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); poser(scene, mot, 0, 3.05, -3.42);
  const perd = personnage(e.perdant.traits, { ...e.perdant.habit, echarpe: false }, e.siens), gagne = personnage(e.gagnant.traits, { ...e.gagnant.habit, echarpe: e.mode !== 'serment' }, e.chez); for (const x of [perd, gagne]) { x.g.scale.setScalar(1.25); scene.add(x.g); }
  // L'écharpe se noue en trois tours ; le tablier, lui, est déjà mis
  const tours = [0, 1, 2].map((i) => { const q = new Builder(); if (i === 0) q.add('cyl', c1, 0, 1.52, .01, .46, .1, .42); if (i === 1) q.add('cyl', c2, 0, 1.6, .01, .48, .1, .44); if (i === 2) echarpe(q, e.chez, .06); const m = q.mesh(); perd.g.add(m); return m; }); if (tab) perd.g.add(new Builder().add('box', c1, 0, 1.12, .175, .44, .82, .03).add('box', c2, 0, .92, .195, .26, .18, .02).add('box', c1, 0, 1.55, .1, .3, .05, .2).mesh());
  const flottante = new T.Group(); for (let i = 0; i < 9; i++) flottante.add(new Builder().add('box', i % 2 ? c2 : c1, 0, 0, 0, .15, .05, .3).mesh()); flottante.children.forEach((m, i) => m.position.set((i - 4) * .15, 0, 0)); scene.add(flottante);
  const zones = (tab ? [-1.75, -.1, 1.55] : [0]).map((x, i) => { const z = new T.Mesh(new T.BoxGeometry(tab ? 1.35 : 2.2, 2.8, 1), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.set(tab ? x : -.35, 1.3, tab ? .9 : .3); z.userData.i = i; scene.add(z); return z; });
  const gens = new People(9, r, 1.2, true); scene.add(gens.g); gens.a.forEach((q, i) => { gens.dress(i, { shirt: i % 2 ? c1 : ['#7a4c5e', '#4b6a7d', '#8a7a4a', '#5e7a5a'][i % 4]!, hair: i % 3 ? '#4a3a2c' : '#d9d5cc' }); q.on = tab || i > 2; if (tab && i < 3) { q.x = [-1.75, -.1, 1.55][i]!; q.z = .9; q.h = Math.PI; } else { q.x = -3.4 + (i - 3) * 1.35; q.z = i % 2 ? -1.15 : -.7; q.h = i < 6 ? .5 : -.5; if (Math.abs(q.x) < 1.6) q.z = -1.35; } });
  const verres = [0, 1, 2].map((i) => { const g = new T.Group(), v = new T.Mesh(new T.CylinderGeometry(.13, .11, .36, 14), new T.MeshStandardMaterial({ color: '#e6f3f6', transparent: true, opacity: .45 })), p = new Builder().add('cyl', '#d98508', 0, -.02, 0, .22, .28, .22).add('cyl', '#fffaf0', 0, .15, 0, .23, .08, .23).mesh(); g.add(v, p); g.position.set([-1.75, -.1, 1.55][i]! + .42, 1.75, .85); g.visible = tab; scene.add(g); return { g, p }; });
  const l = new T.PointLight('#ffd49a', 26, 12, 1.7); l.position.set(0, 3.6, 2.4); scene.add(l); const eclat = new T.PointLight('#ffffff', 0, 14, 1); eclat.position.set(0, 2, 4.5); scene.add(eclat); let R = { fait: [] as number[], flash: 0, fini: false }, fl = 0, n = 0, tf = 9, px = tab ? -.1 : -.35;
  return {
    scene, at: {}, vues: { scene: { t: [0, 1.3, 0], az: tab ? .5 : 0, el: tab ? .28 : .1, p: tab ? 5.1 : 4.1, l: 9 } }, viser(ray) { const h = ray.intersectObjects(zones)[0]; return h ? h.object.userData.i as number : null; },
    regler(x) { if (x.flash !== fl) { fl = x.flash; tf = 0; } if (x.fait.length !== n) { n = x.fait.length; } R = x; },
    update(dt, t) {
      tf += dt; eclat.intensity = tf < .3 ? 260 * (1 - tf / .3) : 0; const k = R.fait.length, serre = e.mode === 'serment'; tours.forEach((m, i) => { m.visible = e.mode === 'echarpe' && k > i; }); flottante.visible = e.mode === 'echarpe' && k < 3; flottante.position.set(-.35 + Math.sin(t * 1.4) * .12, 2.62 + Math.sin(t * 2.1) * .05, .1); flottante.children.forEach((m, i) => { m.position.y = Math.sin(t * 3 + i * .7) * .06 - Math.abs(i - 4) * .05; });
      if (tab) { const d = R.fait.at(-1), x = d === undefined ? -.1 : [-1.75, -.1, 1.55][d]!; px += (x - px) * Math.min(1, dt * 6); perd.g.position.set(px, 0, -.55); perd.g.rotation.y = 0; perd.bras[1].rotation.x = -1.2; perd.bras[0].rotation.x = -.5; gagne.g.position.set(2.65, 0, -.35); gagne.g.rotation.y = -.75; } else { perd.g.position.set(serre ? -.62 : -.35, 0, 0); perd.g.rotation.y = serre ? 1.1 : .05; gagne.g.position.set(serre ? .62 : 1.05, 0, serre ? 0 : -.1); gagne.g.rotation.y = serre ? -1.1 : -.45; if (serre) { const s = R.fini ? -1.15 + Math.sin(t * 9) * .12 : -.3; perd.bras[0].rotation.x = s; gagne.bras[1].rotation.x = s; } else gagne.bras[0].rotation.x = R.fini ? -2.7 : -1.1; }
      perd.tete.rotation.set(!serre && k ? .22 : 0, serre ? 0 : Math.sin(t * .8) * .2, R.fini && !serre ? .1 : 0); gagne.tete.rotation.set(R.fini || k ? -.12 : 0, 0, Math.sin(t * 7) * (k || R.fini ? .06 : 0)); verres.forEach((v, i) => { v.p.visible = R.fait.includes(i); v.g.position.y = 1.75 + (R.fait.includes(i) ? .1 : Math.sin(t * 5 + i) * .05); }); gens.a.forEach((q, i) => { q.up = tab && i < 3 ? 0 : R.fini || (k && Math.sin(t * 2 + i * 1.7) > .5) ? 1 : 0; }); gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
