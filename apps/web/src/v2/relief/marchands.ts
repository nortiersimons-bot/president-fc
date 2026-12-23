/** La rue des commerces : cinq façades, une vitrine chacune, et derrière la porte un comptoir qui en dit long. */
import { Builder, clair, hasard, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { MANTEAUX } from './pre.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export type Boutique = 'friterie' | 'boulangerie' | 'garage' | 'boucherie' | 'fleuriste';
type Gens = Pick<Quelquun, 'traits' | 'habit'>;
export interface EtatMarchands { graine: number; couleurs: [string, string]; rue: { id: Boutique; nom: string; ami: boolean }[]; moi: Gens; dedans: { id: Boutique; nom: string; humeur: 'presse' | 'calme' | 'foot'; patron: Gens } | null }
export interface MondeMarchands extends MondeSalle { vues: Record<string, Vue>; vueDe: (i: number) => Vue; atM: V3[]; regler: (r: { choisi: number | null; vus: number[]; reaction: 'oui' | 'non' | null }) => void }
const PAS = 5.2, TEINTE: Record<Boutique, [string, string, string]> = { friterie: ['#e8c23a', '#c8322b', '#f4e3b0'], boulangerie: ['#c98a4a', '#7a4a2c', '#f2e2c4'], garage: ['#4b6a8a', '#2b3a4a', '#d8dde0'], boucherie: ['#b8322f', '#ffffff', '#f3dcd6'], fleuriste: ['#5b9a5a', '#e07ab0', '#e4efdc'] };
/** Ce que l'on vend, à l'échelle demandée. */
function etal(q: Builder, id: Boutique, x: number, y: number, z: number, r: () => number): void {
  if (id === 'friterie') for (let i = 0; i < 5; i++) { const a = x - .8 + i * .4; q.add('cone', '#fbfaf4', a, y + .12, z, .2, .26, .2, 0, Math.PI); for (let k = 0; k < 6; k++) q.add('box', '#f0c33c', a + (r() - .5) * .14, y + .28, z + (r() - .5) * .1, .03, .2, .03, 0, (r() - .5) * .5, (r() - .5) * .5); }
  else if (id === 'boulangerie') { for (let i = 0; i < 6; i++) q.add('ball', '#c98d48', x - .8 + i * .3, y + .1, z + .08, .26, .18, .2).add('cyl', '#d9a05a', x - .85 + i * .32, y + .1, z - .2, .11, .56, .11, .3, Math.PI / 2 - .2); }
  else if (id === 'garage') { for (let i = 0; i < 3; i++) q.add('cyl', '#22272b', x - .5 + i * .5, y + .24, z, .46, .16, .46, 0, Math.PI / 2).add('cyl', '#9aa3a6', x - .5 + i * .5, y + .24, z + .02, .22, .18, .22, 0, Math.PI / 2); q.block('#c8453a', x + .92, y, z, .34, .26, .22); }
  else if (id === 'boucherie') { for (let i = 0; i < 4; i++) q.add('ball', '#c25a4e', x - .75 + i * .42, y + .12, z, .34, .22, .26).add('cyl', '#f4ead8', x - .75 + i * .42, y + .13, z + .12, .1, .03, .1, 0, Math.PI / 2); for (let i = 0; i < 5; i++) q.add('ball', '#a5402c', x + .55 + (i % 3) * .13, y + .08 + Math.floor(i / 3) * .1, z, .13, .12, .3); }
  else for (let i = 0; i < 6; i++) { const a = x - .85 + i * .34; q.add('cyl', '#9d5b45', a, y + .12, z, .2, .24, .2).add('ball', '#4d7a3a', a, y + .34, z, .26, .26, .26); for (let k = 0; k < 4; k++) q.add('ball', ['#e07ab0', '#f0c33c', '#d9534a', '#ffffff'][(i + k) % 4]!, a + (r() - .5) * .22, y + .42 + r() * .1, z + (r() - .3) * .2, .1, .1, .1); }
}
export function creerMarchands(e: EtatMarchands): MondeMarchands { return e.dedans ? dedans(e, e.dedans) : rue(e); }

function rue(e: EtatMarchands): MondeMarchands {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1] = e.couleurs, n = e.rue.length, X = (i: number) => (i - (n - 1) / 2) * PAS, ciel = '#cfe4ee'; scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 24, 58); scene.add(new T.HemisphereLight('#f6fbff', '#7a7566', 1.7)); const s = new T.DirectionalLight('#fff0d0', 2.8); s.position.set(-7, 12, 10); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -16, right: 16, top: 12, bottom: -8, near: 1, far: 42 }); s.shadow.normalBias = .04; scene.add(s);
  b.block('#83878a', 0, -.12, 4.6, 70, .12, 5.4).block('#c9c1b0', 0, -.1, .4, 70, .22, 3.2); for (let i = 0; i < 34; i++) b.block(i % 2 ? '#bdb5a4' : '#c5bdac', -24 + i * 1.45, .121, .4, .03, .004, 3.2);
  for (let i = -2; i < n + 2; i++) {
    const x = X(i), k = e.rue[i], h = 5 + r() * .9, mur = k ? TEINTE[k.id][2] : ['#b5604a', '#dcd2bc', '#a9574a'][Math.floor(r() * 3)]!; b.block(mur, x, 0, -3.2, PAS - .05, h, 4).add('prism', '#5c3a34', x, h, -3.2, PAS + .1, 1.5, 4.4); for (const q of [-1.25, 1.25]) b.block('#fbfaf5', x + q, 3.6, -1.19, 1.2, 1.15, .06).block('#8fb7c6', x + q, 3.68, -1.15, 1.04, 1, .04).block('#fbfaf5', x + q, 3.68, -1.12, .05, 1, .03);
    if (!k) { b.block('#5b3d2a', x + 1, .1, -1.18, 1, 2.2, .08).block('#8fb7c6', x - .8, 1.1, -1.18, 1.6, 1.3, .06); continue; } const [t1, t2] = TEINTE[k.id];
    b.block(t1, x, 0, -1.16, PAS - .3, 3.1, .14).block('#22303a', x - .72, .75, -1.07, 2.9, 1.75, .04).block('#ffe9b8', x - .72, .8, -1.06, 2.8, .1, .3).block('#3a2a20', x + 1.65, .12, -1.07, 1.05, 2.2, .06).block('#a9c9d4', x + 1.65, 1, -1.03, .75, 1.15, .03).block('#e6d08a', x + 1.26, 1.05, -.98, .06, .2, .06); etal(b, k.id, x - .72, .9, -.92, r);
    for (let j = 0; j < 8; j++) b.add('box', j % 2 ? '#ffffff' : t1 === '#b8322f' ? t1 : t2 === '#ffffff' ? t1 : t2, x - 2.02 + j * .575, 2.72, -.6, .575, .05, 1.25, 0, .42); const p = textPlane(k.nom.toUpperCase(), 4.3, .56, { bg: t1, fg: clair(t1) ? '#2a1f18' : '#ffffff' }); p.position.set(x, 3.32, -1.06); scene.add(p);
    if (k.id === 'garage') b.block('#c8453a', x - 1.6, .12, .9, 1.1, .5, 2).block('#c8453a', x - 1.6, .62, .8, .95, .42, 1.1).block('#8fb7c6', x - 1.6, .66, 1.36, .8, .32, .02); else if (k.id === 'fleuriste') { b.at(x - .8, .12, .2); etal(b, 'fleuriste', 0, 0, 0, r); b.at(); } else if (k.id === 'friterie') b.block('#8a6240', x - 1.2, .75, .7, 1.4, .06, .7).block('#8a6240', x - 1.2, .12, .7, .1, .64, .1); else b.block('#3a2a20', x - 1.9, .12, .5, .6, .95, .06).block('#1f2a25', x - 1.9, .2, .54, .5, .8, .02);
    if (k.ami) { const f = textPlane('♥ LE CLUB', .95, .3, { bg: c1, fg: clair(c1) ? '#16201a' : '#ffffff' }); f.position.set(x - 1.5, 2.25, -1.02); scene.add(f); }
  } scene.add(b.mesh());
  const gens = new People(7, r, 1.15, true); gens.a.forEach((q, i) => { gens.dress(i, { shirt: MANTEAUX[i % 6]!, hair: i % 2 ? '#d9d5cc' : '#4a3a2c' }); q.x = -12 + i * 4; q.z = 1 + (i % 3) * .35; q.y = .12; q.h = i % 2 ? 1.57 : -1.57; q.v = .8; }); scene.add(gens.g);
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.25); poser(scene, moi.g, X(0) - 2, .12, 1.7, 1.5); let sel: number | null = null;
  return {
    scene, at: {}, atM: e.rue.map((_, i) => [X(i), 4.4, -.9] as V3), vues: { rue: { t: [0, 2.3, -.8], az: 0, el: .1, p: 11, l: 26 } }, vueDe: (i) => ({ t: [X(i), 2.05, -.8], az: .08, el: .1, p: 6, l: 13 }), regler(q) { sel = q.choisi; },
    update(dt, t) { gens.a.forEach((q) => { q.x += (q.h > 0 ? 1 : -1) * dt * .8; if (q.x > 14) q.x = -14; if (q.x < -14) q.x = 14; }); gens.update(t); const cx = sel === null ? X(0) - 2 : X(sel) + .9, dx = cx - moi.g.position.x, va = Math.abs(dx) > .08; moi.g.position.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 5.5); moi.g.position.y = .12 + (va ? Math.abs(Math.sin(t * 9)) * .07 : 0); moi.g.rotation.y = va ? Math.sign(dx) * 1.5 : 2.9; moi.bras.forEach((q, i) => q.rotation.set(va ? Math.sin(t * 9 + i * 3.14) * .5 : -.1, 0, 0)); },
    liberer() { liberer(scene); },
  };
}

function dedans(e: EtatMarchands, k: NonNullable<EtatMarchands['dedans']>): MondeMarchands {
  const { scene, b } = depart(e.couleurs, '#241f1a', 9), r = hasard(e.graine + k.id.length), [t1, t2, t3] = TEINTE[k.id], [c1, c2] = e.couleurs, H = 1.12, mz = -3.6; piece(b, 8, 7.2, [t1, t2], t3, ['#d9d2c2', '#cfc7b6']);
  b.block(t1, 0, 0, -.9, 4.6, H - .08, .9).block('#f4efe2', 0, H - .08, -.9, 4.8, .08, 1.05); b.at(-.55, H, -.95); etal(b, k.id, -.5, 0, 0, r); b.at(); b.block('#3a4248', 1.55, H, -.95, .6, .36, .44).block('#9fe0b4', 1.55, H + .2, -.72, .34, .12, .02);
  for (const y of [1.75, 2.45]) { b.block('#8a6240', .9, y, mz + .3, 3.2, .06, .5); b.at(.9, y + .06, mz + .3); etal(b, k.id, 0, 0, 0, r); b.at(); }
  const nom = textPlane(k.nom.toUpperCase(), 3.4, .46, { bg: t1, fg: clair(t1) ? '#2a1f18' : '#fff' }); nom.position.set(.3, 3.45, mz + .06); scene.add(nom);
  // L'indice : la file, le journal ou l'écharpe et la radio
  const journal = new Builder(); if (k.humeur === 'foot') { b.add('box', c1, -2.25, 2.6, mz + .08, 1.7, .3, .05, 0, 0, .06); for (let i = 0; i < 4; i++) b.add('box', c2, -2.85 + i * .4, 2.58 + i * .024, mz + .1, .13, .3, .05, 0, 0, .06); b.block('#6d4c33', -1.9, H, -1.1, .62, .4, .28).add('cyl', '#22272b', -2.02, H + .2, -.95, .26, .04, .26, 0, Math.PI / 2).block('#e8c42e', -1.72, H + .26, -.95, .18, .08, .02).block('#9aa3a6', -1.65, H + .4, -1.1, .02, .5, .02); }
  if (k.humeur === 'calme') { journal.add('box', '#f4f1e6', -.22, 0, 0, .44, .6, .015, .22).add('box', '#f4f1e6', .22, 0, 0, .44, .6, .015, -.22); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) journal.add('box', '#8d8a80', s * .22, .2 - i * .1, .012, .3, .025, .012, -s * .22); }
  scene.add(b.mesh()); const mj = k.humeur === 'calme' ? journal.mesh() : null;
  const patron = personnage(k.patron.traits, k.patron.habit, e.couleurs); patron.g.scale.setScalar(1.25); poser(scene, patron.g, .15, 0, -2.05, 0); const tablier = new Builder().add('box', k.id === 'garage' ? '#2b3a4a' : '#fbfaf4', 0, 1.12, .165, .42, .62, .02).mesh(); patron.g.add(tablier); if (mj) { mj.position.set(.15, 1.78, -1.5); mj.scale.setScalar(1.1); scene.add(mj); }
  const file = new People(5, r, 1.2, true); file.a.forEach((q, i) => { file.dress(i, { shirt: MANTEAUX[(i * 5 + 1) % 6]!, hair: i % 2 ? '#d9d5cc' : '#4a3a2c' }); q.on = k.humeur === 'presse'; q.x = -1.35 - (i % 2) * .5 + (i === 0 ? .45 : 0); q.z = .05 + i * .52; q.h = Math.PI; }); scene.add(file.g);
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.2); poser(scene, moi.g, 1.25, 0, .75, Math.PI + .35); const l = new T.PointLight('#fff0d0', 26, 11, 1.6); l.position.set(0, 3.7, .6); scene.add(l); let re: 'oui' | 'non' | null = null, tr = 0;
  return {
    scene, at: {}, atM: [], vues: { comptoir: { t: [-.1, 1.7, -1.1], az: .06, el: .13, p: 3.5, l: 8.6 } }, vueDe: () => ({ t: [0, 1.7, -1], az: 0, el: .13, p: 3.5, l: 8.6 }), regler(q) { if (q.reaction !== re) tr = 0; re = q.reaction; },
    update(dt, t) {
      tr += dt; file.a.forEach((q, i) => { q.up = 0; q.y = Math.max(0, Math.sin(t * 2.4 + i * 1.7)) * .03; }); file.update(t); const lit = k.humeur === 'calme' && !re; if (mj) mj.position.y += ((re === 'oui' ? H + .1 : re === 'non' ? 2.02 : 1.72) - mj.position.y) * Math.min(1, dt * 5);
      if (mj) mj.rotation.x = re === 'oui' ? -1.45 : -.15; patron.bras.forEach((q, i) => q.rotation.set(lit || (k.humeur === 'calme' && re === 'non') ? -1.35 : re === 'oui' && i ? -2 + Math.sin(tr * 7) * .3 : k.humeur === 'presse' && !re ? -1 + Math.sin(t * 7 + i * 2) * .35 : -.5, 0, 0)); patron.g.position.x = .15 + (k.humeur === 'presse' && re !== 'oui' ? Math.sin(t * 1.8) * .4 : 0); patron.tete.rotation.set(lit ? .3 : re === 'non' ? .1 : 0, re === 'oui' ? .25 : k.humeur === 'foot' && !re ? -.6 : re === 'non' ? -.7 : Math.sin(t) * .2, 0); if (re === 'oui') patron.g.position.y = Math.abs(Math.sin(tr * 5)) * .05 * Math.max(0, 1 - tr / 2); moi.bras[1].rotation.x = re ? -.2 : -.9 + Math.sin(t * 2) * .15; moi.tete.rotation.y = Math.sin(t * .8) * .15;
    },
    liberer() { liberer(scene); },
  };
}
