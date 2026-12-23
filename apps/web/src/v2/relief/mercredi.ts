/** Le mercredi, 14 h : un joueur de la première au milieu d'une bande d'enfants. */
import type { JeuEnfants } from '@president-fc/engine';
import { Builder, C, clamp, goTo, hasard, liberer, People, T, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatMercredi { graine: number; couleurs: [string, string]; enfants: number; taille: number; lui: Quelquun['traits']; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeMercredi extends MondeSalle { vues: Record<string, Vue>; jouer: (j: JeuEnfants | null, fini: boolean) => void }
export function creerMercredi(e: EtatMercredi): MondeMercredi {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1, c2] = e.couleurs, ciel = '#bfe0ee'; scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 26, 60); scene.add(new T.HemisphereLight('#f4fbff', '#5f7a45', 1.7)); const s = new T.DirectionalLight('#fff0cf', 2.9); s.position.set(-8, 13, 9); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); s.shadow.normalBias = .04; scene.add(s);
  for (let i = 0; i < 14; i++) b.block(i % 2 ? '#6fae4f' : '#66a448', 0, -.1, -14 + i * 2, 60, .1, 2); b.block('#f3f4ec', 0, .002, -5.4, 14, .01, .1).block('#f3f4ec', -7, .002, 0, .1, .01, 11).block('#f3f4ec', 7, .002, 0, .1, .01, 11);
  for (const x of [-1.6, 1.6]) b.block('#fbfbf6', x, 0, -5.4, .1, 1.7, .1); b.block('#fbfbf6', 0, 1.65, -5.4, 3.3, .1, .1); for (let i = 0; i < 9; i++) b.block('#dfe6e2', -1.5 + i * .375, 0, -6.1, .025, 1.5, .025); for (let i = 0; i < 4; i++) b.block('#dfe6e2', 0, .3 + i * .38, -6.1, 3.1, .025, .025);
  for (let i = 0; i < 15; i++) b.add('ball', C.leaf[i % 4]!, -20 + i * 2.9, 1.8, -11 - r() * 2, 3.4, 4 + r(), 3.2); b.block('#d8cdb6', 0, 0, -8.6, 40, .85, .1); for (const [x, z] of [[-4.4, 1.5], [-3, -2.6], [3.2, -2.4], [4.5, 1.7], [0, 2.6]] as const) b.add('cone', '#f07b2c', x, .17, z, .28, .34, .28); for (let i = 0; i < 6; i++) b.add('ball', '#f4f1e6', 5.6 + (i % 3) * .3, .14, -3.6 + Math.floor(i / 3) * .3, .28, .28, .28); scene.add(b.mesh());
  const n = clamp(e.enfants, 6, 14), gens = new People(n + 3, r, 1.18, true), A = gens.a.slice(0, n), parents = gens.a.slice(n); scene.add(gens.g); A.forEach((q, i) => { gens.dress(i, { shirt: i % 2 ? c1 : i % 4 ? '#f0c33c' : c2 === '#ffffff' ? '#5fa7c9' : c2, shorts: '#2b333a', socks: c1 }); q.on = true; q.taille = e.taille * (.92 + r() * .16); const a = (i / n) * 6.28; q.x = Math.cos(a) * 1.9; q.z = Math.sin(a) * 1.5 + .2; }); parents.forEach((q, i) => { gens.dress(n + i, { shirt: ['#7a4c5e', '#4b6a7d', '#8a7a4a'][i]! }); q.on = true; q.x = -3.4 + i * 1.1; q.z = -8.2; q.h = 0; });
  const lui = personnage(e.lui, { type: 'training', haut: c1, bas: '#22282b' }, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(1.18); moi.g.scale.setScalar(1.18); poser(scene, lui.g, 0, 0, .1); poser(scene, moi.g, 3.5, 0, 2.5, -1.1); const balle = new Builder().add('ball', '#f7f6f0', 0, 0, 0, .32, .32, .32).mesh(); poser(scene, balle, .6, .17, .7);
  let jeu: JeuEnfants | null = null, fini = false, tj = 0;
  return {
    scene, at: { lui: [0, 2.6, .1] as V3 }, vues: { pre: { t: [.2, .95, -.4], az: .12, el: .3, p: 6.6, l: 13 }, but: { t: [0, 1, -2.6], az: .22, el: .24, p: 6, l: 12 } },
    jouer(j, f) { if (j !== jeu) { jeu = j; tj = 0; } fini = f; },
    update(dt, t) {
      tj += dt; let x = 0, z = .1, h = Math.sin(t * .4) * .5, leve = 0, plonge = 0;
      if (!jeu) A.forEach((q, i) => { const a = (i / n) * 6.28 + Math.sin(t * .2) * .2; goTo(q, Math.cos(a) * 1.9, Math.sin(a) * 1.5 + .2, 2, dt); if (q.v < .1) q.h = Math.atan2(-q.x, .1 - q.z); q.up = Math.sin(t * 3 + i * 2.1) > .8 ? 1 : 0; });
      else if (jeu === 'loup') { const a = tj * 1.1; x = Math.sin(a) * 3.4; z = Math.cos(a * 1.4) * 2.1 - .4; h = Math.atan2(Math.cos(a) * 3.4, -Math.sin(a * 1.4) * 2.9); A.forEach((q, i) => { const k = i * .22 + .55; goTo(q, Math.sin(a - k) * 3.4 + Math.sin(i * 7) * .7, Math.cos((a - k) * 1.4) * 2.1 - .4 + Math.cos(i * 5) * .6, 5.4, dt); q.up = Math.sin(t * 5 + i) > .4 ? 1 : 0; }); }
      else if (jeu === 'tirs') { const p = 1.9, u = (tj % p) / p, i0 = Math.floor(tj / p) % n, cote = Math.floor(tj / p) % 2 ? 1 : -1; z = -5.1; h = 0; A.forEach((q, i) => { const k = (i - i0 + n) % n; if (k === 0) { q.x = 0; q.z = 1.2 - Math.min(1, u * 3) * 1.6; q.h = Math.PI; q.v = u < .33 ? 5 : 0; q.up = u > .6 ? 1 : 0; } else { goTo(q, -2.6 - (k % 2) * .6 + (k > 6 ? 5.6 : 0), .2 + (k % 7) * .5, 3, dt); if (q.v < .1) q.h = Math.PI - .5; q.up = u > .6 ? 1 : 0; } }); const v = clamp((u - .33) * 3); balle.position.set(cote * 1.1 * v, .17 + Math.sin(v * 1.6) * .8, -.6 - v * 5); plonge = clamp((u - .36) * 4) * -cote; x = plonge * .9; }
      else { A.forEach((q, i) => { const k = i % 2 ? 1 : -1, u = ((tj * .42 + Math.floor(i / 2) / Math.ceil(n / 2)) % 1) * 2, zz = u < 1 ? 2.6 - u * 5.4 : -2.8 + (u - 1) * 5.4; const av = q.z; q.x += (k * (1.5 + (u < 1 ? 0 : .7)) - q.x) * Math.min(1, dt * 5); q.z += (zz - q.z) * Math.min(1, dt * 6); q.h = q.z < av ? Math.PI : 0; q.v = 5; q.up = 0; }); balle.position.set(-1.5 + .3, .17, 2.4 - ((tj * .84) % 1) * 5); leve = 1; }
      if (!jeu) balle.position.set(.6, .17, .7); if (fini) A.forEach((q, i) => { q.up = Math.sin(t * 5 + i) > -.3 ? 1 : 0; });
      lui.g.position.x += (x - lui.g.position.x) * Math.min(1, dt * 7); lui.g.position.z += (z - lui.g.position.z) * Math.min(1, dt * 7); lui.g.position.y = jeu === 'loup' ? Math.abs(Math.sin(t * 8)) * .09 : Math.abs(plonge) * .25; lui.g.rotation.set(0, h, plonge * -1.1); lui.bras.forEach((q, i) => q.rotation.set(jeu === 'loup' ? Math.sin(t * 9 + i * 3.1) * .9 : leve || Math.abs(plonge) > .2 ? -2.7 + Math.sin(t * 6 + i) * .15 : -.35 + Math.sin(t * 1.4 + i) * .2, 0, (i ? 1 : -1) * .15)); lui.tete.rotation.set(jeu ? 0 : .3, 0, 0);
      parents.forEach((q, i) => { q.up = jeu && Math.sin(t * 3 + i * 2) > .7 ? 1 : 0; }); moi.tete.rotation.set(.12, Math.sin(t * .6) * .3, 0); moi.bras.forEach((q, i) => q.rotation.set(jeu ? -1.05 - Math.abs(Math.sin(t * 6)) * .14 : -.08, 0, (i ? -1 : 1) * (jeu ? .3 : -.08))); gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
