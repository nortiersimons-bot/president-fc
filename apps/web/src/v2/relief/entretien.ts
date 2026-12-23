/** Dans le bureau du président, un joueur convoqué : il entre, s'assoit, écoute, et son corps répond avant lui. */
import type { Reaction } from '@president-fc/engine';
import { creerBureau, type EtatBureau } from './bureau.ts';
import { Builder, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatEntretien { bureau: EtatBureau; lui: Quelquun; fort: boolean }
export interface MondeEntretien extends MondeSalle { vues: Record<string, Vue>; jouer: (r: Reaction | null) => void }
const K = 1.42, X = 1.05, Z = 3.05, RY = Math.PI - .28;

export function creerEntretien(e: EtatEntretien): MondeEntretien {
  const m = creerBureau(e.bureau), { scene } = m, chaise = new Builder(), bois = '#6b4f36';
  chaise.block(bois, 0, .7, 0, 1, .1, .95).block(bois, 0, .8, -.45, 1, 1.05, .1); for (const a of [-1, 1]) for (const b of [-1, 1]) chaise.block(bois, a * .42, 0, b * .4, .09, .7, .09);
  poser(scene, chaise.mesh(), X, 0, Z + .12, RY);
  // Les deux murs du fond de la pièce, qu'on ne voit que depuis le fauteuil du président
  const mur = new T.MeshStandardMaterial({ color: ['#d8c7a0', '#dfe0da', '#e9e2d0', '#6b4a35'][e.bureau.rang]!, roughness: .95 }), plinthe = new T.MeshStandardMaterial({ color: e.bureau.couleurs[0], roughness: .9 }), pan = (l: number, h: number, mat: T.Material, x: number, y: number, z: number, ry: number) => { const q = new T.Mesh(new T.PlaneGeometry(l, h), mat); poser(scene, q, x, y, z, ry); };
  pan(13.4, 5, mur, 0, 2.5, 5, Math.PI); pan(10, 5, mur, 6.7, 2.5, 0, -Math.PI / 2); pan(13.4, .35, plinthe, 0, 2.05, 4.97, Math.PI); pan(10, .35, plinthe, 6.67, 2.05, 0, -Math.PI / 2);
  pan(1.7, 3.3, new T.MeshStandardMaterial({ color: bois, roughness: .8 }), 4.7, 1.65, 4.96, Math.PI); pan(.14, .14, new T.MeshStandardMaterial({ color: '#d8c48a' }), 4.05, 1.6, 4.94, Math.PI);
  // Debout pour entrer et sortir, assis pour parler.
  const assis = personnage(e.lui.traits, e.lui.habit, e.bureau.couleurs, true), debout = personnage(e.lui.traits, e.lui.habit, e.bureau.couleurs); for (const q of [assis, debout]) { q.g.scale.setScalar(K); scene.add(q.g); }
  assis.g.position.set(X, 0, Z); assis.g.rotation.y = RY;
  const lampe = new T.PointLight('#ffe6bd', 9, 9, 1.5); lampe.position.set(2.7, 3.7, 2.7); scene.add(lampe);
  let r: Reaction | null = null, tr = 0, te = 0; const PORTE: [number, number] = [4.7, 5.4], avant = m.update;
  return {
    ...m, at: { ...m.at, lui: [X, 3.2, Z] },
    vues: { parler: { t: [.75, 1.75, 1.35], az: .98, el: .13, p: 5.4, l: 9.6 }, reponse: { t: [X + .1, 2.05, Z - .35], az: 2.2, el: .07, p: 3.5, l: 7 }, sortie: { t: [2.2, 1.8, 3.2], az: 1.1, el: .14, p: 6.6, l: 11 } },
    jouer(x) { if (x !== r) { r = x; tr = 0; } },
    update(dt, t) {
      avant(dt, t); te += dt; if (r) tr += dt; const u = Math.min(1, tr * 1.5), entre = Math.min(1, te / 1.5), part = r === 'parti' && tr > .9 ? Math.min(1, (tr - .9) / 2) : 0, marche = entre < 1 || (r === 'parti' && tr > .5);
      assis.g.visible = !marche; debout.g.visible = marche && part < 1;
      if (marche) { const k = entre < 1 ? 1 - entre : part, s = k * k * (3 - 2 * k), vers = entre < 1 ? Math.atan2(X - PORTE[0], Z - PORTE[1]) : Math.atan2(PORTE[0] - X, PORTE[1] - Z); debout.g.position.set(X + .5 + (PORTE[0] - X) * s, Math.abs(Math.sin(k * 14)) * .05, Z + .3 + (PORTE[1] - Z) * s); debout.g.rotation.y = part > 0 || entre < 1 ? vers : RY; debout.bras.forEach((a, i) => { a.rotation.x = Math.sin(k * 14 + i * Math.PI) * .5; }); }
      const respire = Math.sin(t * 1.5) * .015, tete = assis.tete.rotation, bras = assis.bras;
      if (!r) { tete.set(e.fort ? -.04 : .16 + Math.sin(t * .4) * .06, Math.sin(t * .5) * (e.fort ? .12 : .3), 0); bras.forEach((a, i) => a.rotation.set(-.12, 0, (i ? 1 : -1) * (.05 + respire))); assis.g.position.y = 0; }
      if (r === 'content') { tete.set(-.1 * u + Math.max(0, Math.sin(tr * 5)) * .16 * (tr < 2.4 ? 1 : 0), 0, 0); bras[1].rotation.set(-.12 - Math.max(0, Math.sin(Math.min(tr, 2.2) * 1.4)) * .35, 0, .05); assis.g.position.y = .02 * u; }
      if (r === 'froid') { tete.set(.24 * u, .4 * u + Math.sin(t * .5) * .08, 0); bras.forEach((a, i) => a.rotation.set(-.12, 0, (i ? 1 : -1) * .03)); }
      if (r === 'vexe') { tete.set(-.05, -.85 * u, 0); bras.forEach((a, i) => a.rotation.set(.1 * u, 0, (i ? -1 : 1) * .32 * u)); assis.g.rotation.y = RY - .35 * u; }
    },
  };
}
