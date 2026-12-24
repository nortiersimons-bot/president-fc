/** Une personne vue de près : visage, coiffure, tenue. Sert au président, à son bureau et à la photo d'équipe. */
import type { Look, TenuePresident } from '@president-fc/engine';
import { Builder, C, liberer, melange, T } from './kit.ts';
import { lumieres } from './lieux.ts';
import type { MondeSalle } from './salles.ts';

type Deux = [string, string];
export type Traits = Pick<Look, 'coiffure' | 'barbe' | 'lunettes'> & { peau: string; cheveux: string };
export interface Habit { type: TenuePresident | 'joueur'; haut: string; bas: string; echarpe?: boolean; /** L'écharpe d'un autre club. */ echarpeDe?: [string, string] }

/** La tête, centrée en (x, y, z), de largeur k. */
export function tete(b: Builder, t: Traits, x: number, y: number, z: number, k: number): void {
  const a = (f: 'sph' | 'ball' | 'box', c: string, dx: number, dy: number, dz: number, w: number, h: number, d: number, ry = 0) => b.add(f, c, x + dx * k, y + dy * k, z + dz * k, w * k, h * k, d * k, ry);
  const h = t.cheveux, ombre = melange(t.peau, '#5a2b1c', .28);
  a('sph', t.peau, 0, 0, 0, 1, 1.08, 1).add('ball', ombre, x, y - .04 * k, z + .52 * k, .14 * k, .2 * k, .14 * k);
  for (const s of [-1, 1]) { a('ball', t.peau, s * .5, -.02, -.02, .16, .26, .2); a('box', '#1d1512', s * .19, .07, .47, .1, .13, .06); a('box', melange(h, '#1a120d', .25), s * .19, .21, .46, .2, .045, .06); }
  a('box', melange(t.peau, '#8c2f2a', .55), 0, -.27, .455, .22, .045, .05);
  if (t.coiffure === 'rase') a('sph', melange(t.peau, h, .5), 0, .15, -.06, 1.02, .86, 1);
  else if (t.coiffure === 'degarni') a('sph', h, 0, -.02, -.2, 1.12, .6, .86);
  else {
    a('sph', h, 0, .22, -.09, 1.1, .86, 1.04);
    if (t.coiffure === 'plat') a('box', h, .06, .4, .3, .78, .16, .34, .1);
    if (t.coiffure === 'boucle') for (let i = 0; i < 11; i++) { const g = (i / 11) * Math.PI * 2; a('ball', h, Math.cos(g) * .44, .42 + (i % 2) * .1, -.08 + Math.sin(g) * .4, .4, .36, .4); }
    if (t.coiffure === 'long') { a('sph', h, 0, -.12, -.3, 1.2, 1.4, .72); for (const s of [-1, 1]) a('sph', h, s * .5, -.18, -.04, .26, 1.05, .5); }
    if (t.coiffure === 'chignon') a('ball', h, 0, .66, -.3, .46, .42, .46);
  }
  if (t.barbe === 'courte') a('sph', melange(t.peau, h, .5), 0, -.25, .04, .98, .62, .9);
  if (t.barbe === 'pleine') a('sph', h, 0, -.3, .05, 1.04, .74, .96);
  if (t.barbe === 'courte' || t.barbe === 'pleine') a('box', melange(t.peau, '#8c2f2a', .6), 0, -.27, .5, .22, .06, .06);
  if (t.barbe === 'moustache') a('box', h, 0, -.17, .48, .4, .1, .1);
  if (t.lunettes) {
    for (const s of [-1, 1]) {
      for (const d of [-.12, .12]) { a('box', '#20242a', s * .2, .07 + d, .54, .3, .035, .04); a('box', '#20242a', s * .2 + d * 1.2, .07, .54, .035, .26, .04); }
      a('box', '#20242a', s * .48, .1, .24, .03, .04, .62);
    }
    a('box', '#20242a', 0, .09, .55, .12, .035, .04);
  }
}
/** L'écharpe aux couleurs du club, autour du cou et sur la poitrine. */
export function echarpe(b: Builder, [c1, c2]: Deux, dy = 0): void {
  b.add('cyl', c1, 0, 1.53 + dy, .01, .4, .12, .38);
  for (let i = 0; i < 5; i++) b.add('box', i % 2 ? c2 : c1, .12, 1.45 - i * .09 + dy, .18 + (i ? .01 : 0), .13, .09, .05);
  for (let i = 0; i < 3; i++) b.add('box', i % 2 ? c2 : c1, -.1, 1.45 - i * .09 + dy, .18, .13, .09, .05);
}

export interface Personnage { g: T.Group; tete: T.Group; bras: [T.Group, T.Group]; langue: T.Mesh }
/** Debout : les pieds sont à 0. Assis : le siège est à 0,59. Environ 1,95 de haut. */
export function personnage(t: Traits, h: Habit, couleurs: Deux, assis = false): Personnage {
  const [c1, c2] = couleurs, g = new T.Group(), b = new Builder(), dy = assis ? -.17 : 0, joueur = h.type === 'joueur', jambe = joueur ? t.peau : h.bas;
  for (const s of [-1, 1]) {
    const x = s * .13;
    if (assis) b.block(h.bas, x, .59, .2, .2, .17, .56).block(joueur ? h.bas : h.bas, x, .1, .44, .16, .52, .17).block(joueur ? '#20242a' : '#2a1f18', x, 0, .5, .17, .1, .32);
    else { b.block(jambe, x, .1, 0, .17, .75, .19).block(joueur ? '#20242a' : '#2a1f18', x, 0, .05, .18, .1, .32); if (joueur) b.block(c1, x, .1, 0, .185, .38, .2).block(h.bas, x, .58, 0, .22, .3, .27); }
  }
  b.block(h.bas, 0, .74 + dy, 0, .46, .24, .3).add('box', h.haut, 0, 1.24 + dy, 0, .52, .64, .3);
  if (h.type === 'costume' || h.type === 'veste') {
    b.add('box', '#f6f3ea', 0, 1.36 + dy, .145, .17, .38, .03);
    for (const s of [-1, 1]) b.add('box', melange(h.haut, '#ffffff', .12), s * .11, 1.38 + dy, .157, .07, .36, .02, 0, 0, s * -.24);
    if (h.type === 'costume') b.add('box', c1, 0, 1.32 + dy, .167, .065, .32, .02); else b.add('box', '#8fb0cc', 0, 1.36 + dy, .15, .16, .37, .03);
    b.add('ball', '#e6d08a', 0, 1.1 + dy, .155, .035, .035, .03);
  }
  if (h.type === 'pull') b.add('box', '#f6f3ea', 0, 1.53 + dy, .1, .24, .07, .13).add('box', melange(h.haut, '#000', .2), 0, .95 + dy, 0, .53, .07, .31);
  if (h.type === 'training') { b.add('box', c2, 0, 1.24 + dy, .152, .035, .62, .01).add('box', c2, 0, 1.55 + dy, 0, .32, .06, .28); for (const s of [-1, 1]) b.block(c2, s * .225, assis ? .6 : .2, 0, .02, assis ? .14 : .6, .06); }
  if (joueur) b.add('box', c2, 0, 1.55 + dy, 0, .26, .05, .24).add('box', c2, .13, 1.4 + dy, .152, .1, .11, .01);
  b.add('cyl', t.peau, 0, 1.58 + dy, 0, .18, .12, .18);
  if (h.echarpe) echarpe(b, h.echarpeDe ?? couleurs, dy);
  g.add(b.mesh());
  const T0 = new T.Group(), bt = new Builder(); tete(bt, t, 0, .2, .02, .42); T0.position.y = 1.56 + dy; T0.add(bt.mesh());
  const langue = new Builder().add('box', '#d9636b', 0, .06, .235, .07, .1, .03).mesh(); langue.visible = false; T0.add(langue); g.add(T0);
  const bras = [-1, 1].map((s) => {
    const q = new T.Group(), f = new Builder(), manche = joueur ? .24 : .54;
    if (assis && !joueur) f.add('box', h.haut, 0, -.17, .06, .15, .36, .17, 0, -.3).add('box', h.haut, -s * .05, -.33, .31, .14, .14, .42).add('ball', t.peau, -s * .07, -.32, .55, .14, .12, .15);
    else { f.add('box', h.haut, 0, -manche / 2, 0, .15, manche, .17); if (joueur) f.add('box', t.peau, 0, -.4, 0, .115, .34, .13); f.add('ball', t.peau, 0, -.6, .01, .15, .16, .16); }
    q.position.set(s * .335, 1.53 + dy, 0); q.add(f.mesh()); g.add(q); return q;
  }) as [T.Group, T.Group];
  return { g, tete: T0, bras, langue };
}

export interface EtatPersonne { traits: Traits; habit: Habit; couleurs: Deux }
/** Le président qu'on compose : il tourne un peu sur lui-même, sur un bout de pelouse. */
export function creerPersonne(e: EtatPersonne): MondeSalle {
  const scene = new T.Scene(), b = new Builder(); lumieres(scene, '#20362b', 2.3, 5);
  b.add('cyl', '#5f9447', 0, -.1, 0, 3.4, .2, 3.4).add('cyl', C.white, 0, -.06, 0, 2.9, .14, 2.9).add('cyl', '#6aa04f', 0, -.05, 0, 2.75, .15, 2.75).add('ball', '#f5f2e8', .82, .2, .5, .36, .36, .36);
  for (const [x, z] of [[.9, .62], [.72, .66], [.95, .4]] as const) b.add('ball', '#22262b', x, .24, z, .1, .1, .1);
  scene.add(b.mesh());
  const q = personnage(e.traits, e.habit, e.couleurs); scene.add(q.g);
  const face = new T.PointLight('#fff1d8', 9, 9, 1.4); face.position.set(1, 2.5, 3); scene.add(face);
  return {
    scene, at: {}, vues: { corps: { t: [0, 1, 0], az: 0, el: .1, p: 2.3, l: 2.95 }, visage: { t: [0, 1.6, 0], az: 0, el: .06, p: 1.15, l: 1.9 } },
    update(_d, t) { q.g.rotation.y = Math.sin(t * .6) * .55; q.tete.rotation.y = Math.sin(t * .6 + .7) * .15; q.bras.forEach((x, i) => { x.rotation.z = (i ? 1 : -1) * (.07 + Math.sin(t * 1.4) * .012); }); },
    liberer() { liberer(scene); },
  };
}
