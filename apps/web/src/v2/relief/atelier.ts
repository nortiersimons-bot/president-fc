/** Le travail d'un joueur : la boulangerie, l'usine ou le chantier, un tapis qui avance, et le patron qui regarde. */
import type { LieuTravail } from '@president-fc/engine';
import { Builder, C, clamp, hasard, liberer, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatAtelier { graine: number; couleurs: [string, string]; lieu: LieuTravail; enseigne: string; lui: Quelquun['traits']; patron: Quelquun['traits']; moi: Pick<Quelquun, 'traits' | 'habit'> }
export type PhaseAtelier = 'parler' | 'travail' | 'oui' | 'non';
export interface MondeAtelier extends MondeSalle { vues: Record<string, Vue>; regler: (ph: PhaseAtelier) => void; /** Un coup de main : bon si une pièce est devant vous. */ taper: () => boolean | null; quandFini: (f: (bons: number) => void) => void; quandPasse: (f: (faits: boolean[]) => void) => void }
const K = 1.42, N = 8, PAS = 1.15, VIT = 1.75, OU = .75, LARGE = .62;
const TENUES: Record<LieuTravail, [string, string]> = { boulangerie: ['#f4f1ea', '#8c98a6'], usine: ['#3f6b8c', '#2c4356'], chantier: ['#e8912e', '#39434a'], bureau: ['#dfe7ee', '#2f3a4c'] };

export function creerAtelier(e: EtatAtelier): MondeAtelier {
  const four = e.lieu === 'boulangerie', usine = e.lieu === 'usine', dehors = e.lieu === 'chantier', bureau = e.lieu === 'bureau', { scene, b } = depart(e.couleurs, dehors ? '#a9cbe0' : '#22282b'), r = hasard(e.graine), [haut, bas] = TENUES[e.lieu];
  if (dehors) {
    b.block('#b79a72', 0, -.12, 0, 30, .12, 22).block('#6f9a53', 0, -.13, -14, 60, .12, 16); for (let i = 0; i < 9; i++) b.add('ball', C.leaf[i % 4]!, -14 + i * 3.6, 2, -13 - r() * 2, 4, 4.5, 4);
    for (let y = 0; y < 9; y++) for (let x = 0; x < 13; x++) { if (y > 5 && x > 3 + (8 - y) * 2) continue; if (x > 7 && x < 11 && y > 2 && y < 7) continue; b.block(['#b5563c', '#a84c35', '#bd6248'][Math.floor(r() * 3)]!, -4.7 + x * .78 + (y % 2) * .2, y * .36, -4.2, .74, .32, .4); }
    for (const x of [-5, -2.4, .2]) b.block('#c9a23a', x, 0, -3.3, .09, 4.4, .09); for (const y of [1.6, 3.2]) b.block('#d8b98a', -2.4, y, -3.4, 5.4, .08, .8); b.add('ball', '#e07a2e', 4.6, 1.1, -3, 1.4, 1.5, 1.4).block('#4b545a', 4.6, 0, -3, .9, .55, .9);
    for (let i = 0; i < 12; i++) b.block('#b5563c', -4.4 + (i % 4) * .4, Math.floor(i / 4) * .24, -1.9, .36, .22, .6); b.block('#d9d3c2', 3.6, 0, -.8, .9, .3, .6).block('#d9d3c2', 3.7, .3, -.8, .8, .28, .55);
  } else {
    piece(b, 10.5, 8, e.couleurs, four ? '#efe2c8' : bureau ? '#e6e3d8' : '#b9c3c4', four ? ['#c98f66', '#bd8159'] : bureau ? ['#a98a68', '#a08260'] : ['#8d9698', '#848d8f']);
    if (four) {
      b.block('#8c4a34', 1.9, 0, -3.5, 2.9, 3, .9).block('#d9d3c6', 1.9, 1.15, -3.04, 2.1, .1, .06).block('#2a1712', 1.9, 1.28, -3.03, 1.7, .85, .05); for (let i = 0; i < 3; i++) b.block('#caa06b', -3.4, 1 + i * .75, -3.65, 2.6, .07, .55); for (let i = 0; i < 21; i++) b.add('ball', ['#c98b45', '#b87833', '#d9a35c'][i % 3]!, -4.5 + (i % 7) * .37, 1.18 + Math.floor(i / 7) * .75, -3.6, .34, .24, .42);
      for (let i = 0; i < 3; i++) b.add('ball', '#efe8d6', -4.6, .4, -1.7 + i * .8, .8, .85, .7); b.block('#c9b48f', -4.6, 0, -1, .1, .1, .1);
    } else if (bureau) {
      for (let k = 0; k < 2; k++) { b.block('#8a6a4a', -3.5 + k * 6, 0, -3.65, 2.5, 2.9, .5); for (let y = 0; y < 4; y++) { b.block('#5f4631', -3.5 + k * 6, .18 + y * .68, -3.42, 2.3, .56, .1); for (let i = 0; i < 9; i++) b.block(['#3f6b8c', '#a8483a', '#4f7a55', '#c9963c'][Math.floor(r() * 4)]!, -4.48 + k * 6 + i * .24, .2 + y * .68, -3.4, .17, .42 + r() * .1, .2); } }
      b.block('#c9a57a', -.45, 0, -2.9, 1.8, .85, .8).block('#22282b', -.45, 1.02, -2.95, .95, .6, .06).block('#9ec6e0', -.45, 1.07, -2.91, .85, .5, .02).block('#22282b', -.45, .85, -2.95, .12, .2, .1); b.add('cyl', '#b8694a', 4.4, .3, -2.4, .6, .6, .6); for (let i = 0; i < 5; i++) b.add('ball', '#4f8a4a', 4.4 + (r() - .5) * .5, 1 + i * .25, -2.4 + (r() - .5) * .5, .7, .6, .7);
    } else {
      b.block('#5b6d78', 2.6, 0, -3.3, 2.7, 2.5, 1.2).block('#e2b13c', 2.6, 2.5, -3.3, 2.7, .16, 1.2).block('#22303a', 2.1, 1.3, -2.68, 1.1, .75, .05); for (let i = 0; i < 3; i++) b.add('ball', ['#d6453d', '#f0b43c', '#5fb56a'][i]!, 3.1 + i * .28, 1.75, -2.68, .16, .16, .1);
      for (let i = 0; i < 4; i++) { b.block('#3b454b', -4.2 + i * 1.35, 2, -3.96, 1.05, 1.5, .05).block('#bfe0ee', -4.2 + i * 1.35, 2.07, -3.93, .92, 1.36, .05); } for (const y of [0, .62, 1.24]) b.block('#c39a63', -4.4, y, -3.2, .75, .58, .7).block('#b98f58', -3.55, y * .5, -3.2, .7, .58 * (y ? .5 : 1), .7);
    }
  }
  // Le tapis ou l'établi, devant tout le monde
  const zT = -.15; b.block(four || bureau ? '#a9743f' : dehors ? '#c9a23a' : '#3b454b', 0, .78, zT, 6.6, .14, .95); for (const x of [-3, -1, 1, 3]) b.block('#5a636a', x, 0, zT, .12, .78, .6); b.block(four ? '#f3ead6' : bureau ? '#d9c3a0' : '#22282b', 0, .92, zT, 6.5, .02, .78); b.block('#f0b43c', OU - LARGE - .03, .935, zT, .06, .02, .8).block('#f0b43c', OU + LARGE + .03, .935, zT, .06, .02, .8); scene.add(b.mesh());
  const pan = textPlane(e.enseigne.toUpperCase(), 3.4, .5, { bg: '#fbf8ee', fg: '#26332b' }); poser(scene, pan, dehors ? -1.1 : -.6, dehors ? 3.65 : 3.35, dehors ? -2.95 : -3.9);
  const feu = new T.PointLight(four ? '#ff8a3c' : '#e8f2ff', four ? 14 : 8, 8, 1.7); feu.position.set(1.9, 1.8, -2.4); scene.add(feu); const lampe = new T.PointLight('#fff0d8', dehors ? 30 : 22, 14, 1.7); lampe.position.set(-.5, 4.2, 2); scene.add(lampe); if (dehors) scene.add(new T.HemisphereLight('#ffffff', '#b79a72', 1));
  const casque = () => new Builder().add('ball', '#f2c53d', 0, .43, .02, .5, .34, .52).block('#f2c53d', 0, .36, .26, .44, .05, .16).mesh(), toque = () => new Builder().add('ball', '#fbfaf5', 0, .52, 0, .5, .34, .48).block('#fbfaf5', 0, .34, 0, .43, .14, .43).mesh();
  const corps = (t: Quelquun['traits'], h: Quelquun['habit']) => { const q = personnage(t, h, e.couleurs); q.g.scale.setScalar(K); return q; }, lui = corps(e.lui, { type: bureau ? 'veste' : 'pull', haut, bas }), patron = corps(e.patron, { type: 'veste', haut: four ? '#fbfaf5' : bureau ? '#3a4a66' : usine ? '#4b545a' : '#e8912e', bas: '#2f3a42' }), moi = corps(e.moi.traits, e.moi.habit); if (four) { lui.tete.add(toque()); patron.tete.add(toque()); } if (dehors) { lui.tete.add(casque()); patron.tete.add(casque()); }
  poser(scene, lui.g, 2.05, 0, -1.4, -.15); poser(scene, patron.g, -1.15, 0, -1.5, .35); poser(scene, moi.g, OU, 0, 1.25, Math.PI);
  const objet = () => (four ? new Builder().add('ball', '#e8d3a4', 0, .13, 0, .52, .26, .36).add('box', '#c9ab72', 0, .25, 0, .04, .02, .24) : usine ? new Builder().block('#c39a63', 0, 0, 0, .5, .42, .46).block('#e9dcc0', 0, .42, 0, .1, .012, .46) : bureau ? new Builder().block('#e2b75c', 0, 0, 0, .5, .07, .62).block('#fbfaf5', .03, .07, .02, .42, .05, .54) : new Builder().block('#b5563c', 0, 0, 0, .56, .24, .34)).mesh();
  const pieces = Array.from({ length: N }, () => { const m = objet(); m.visible = false; scene.add(m); return { m, etat: 0 as 0 | 1 | -1, t: 0 }; }), tas = Array.from({ length: N }, (_, i) => { const m = objet(); m.visible = false; poser(scene, m, 3.3 + (i % 2) * .55, .02 + Math.floor(i / 2) * (usine ? .43 : .25), .75); return m; });
  let ph: PhaseAtelier = 'parler', tt = 0, geste = 9, fini: ((n: number) => void) | null = null, passe: ((f: boolean[]) => void) | null = null, ordre: boolean[] = [], tr = 0;
  const X = (i: number) => -3.6 + (tt - .6 - i * PAS) * VIT;
  const compter = (ok: boolean) => { ordre.push(ok); passe?.([...ordre]); if (ordre.length === N && fini) { const f = fini, n = ordre.filter(Boolean).length; fini = null; setTimeout(() => f(n), 700); } };
  return {
    scene, at: { patron: [-1.15, 3.05, -1.5] as V3, lui: [2.05, 3.05, -1.4] as V3 }, vues: { salle: { t: [.4, 1.65, -1.1], az: -.08, el: .16, p: 5.2, l: 10 }, travail: { t: [.45, 1.25, -.3], az: -.42, el: .36, p: 4.9, l: 9 }, patron: { t: [-.75, 2, -1.3], az: .12, el: .08, p: 3.3, l: 7.5 } },
    regler(p) { if (p === ph) return; ph = p; tr = 0; if (p === 'travail') { tt = 0; ordre = []; pieces.forEach((q) => { q.etat = 0; q.t = 0; q.m.visible = false; }); tas.forEach((q) => { q.visible = false; }); } },
    taper() { if (ph !== 'travail') return null; geste = 0; const i = pieces.findIndex((q, k) => q.etat === 0 && Math.abs(X(k) - OU) <= LARGE + .16); if (i < 0) return false; pieces[i]!.etat = 1; tas[ordre.filter(Boolean).length]!.visible = true; compter(true); return true; },
    quandFini(f) { fini = f; }, quandPasse(f) { passe = f; },
    update(dt, t) {
      tr += dt; geste += dt * 3.2; if (ph === 'travail') { tt += dt; pieces.forEach((q, i) => { const x = X(i); if (q.etat === 1) { q.t += dt * 2.6; const u = clamp(q.t); q.m.position.set(OU + (3.4 - OU) * u, .95 + Math.sin(u * Math.PI) * 1, zT + u * .9); q.m.rotation.y = u * 4; q.m.visible = u < 1; } else { q.m.visible = x > -3.4 && (x < 3.3 || q.t < 1); const chute = Math.max(0, x - 3.25); q.m.position.set(Math.min(x, 3.6), Math.max(.02, .95 - chute * chute * 3), zT); q.m.rotation.z = -Math.min(1.4, chute * 1.5); if (q.etat === 0 && x > OU + LARGE + .2) { q.etat = -1; compter(false); } if (x > 6) q.t = 1; } }); }
      const w = clamp(1 - geste), jeu = ph === 'travail'; moi.g.position.set(jeu ? OU + .5 : OU, 0, jeu ? 1.02 : 1.35); moi.g.rotation.y = jeu ? Math.PI + .3 : Math.PI + .55; moi.bras.forEach((q, i) => q.rotation.set(jeu ? -.55 - Math.sin(w * Math.PI) * .9 : -.08, 0, (i ? 1 : -1) * .08)); if (!jeu) moi.bras[1].rotation.x = -.5 + Math.sin(t * 2) * .18;
      const s = t * 2.2; lui.bras.forEach((q, i) => q.rotation.set(ph === 'oui' ? -2.5 + Math.sin(t * 7 + i) * .2 : -.75 + Math.sin(s + i * 1.5) * .28, 0, (i ? -1 : 1) * .08)); lui.tete.rotation.set(ph === 'oui' ? -.1 : .25, ph === 'parler' ? -.35 + Math.sin(t * .5) * .3 : 0, 0); lui.g.position.y = ph === 'oui' ? Math.abs(Math.sin(t * 6)) * .1 * Math.max(0, 1 - tr / 3) : 0;
      patron.bras.forEach((q, i) => q.rotation.set(ph === 'oui' && i ? -1.3 : ph === 'non' || ph === 'parler' ? -.95 : -.3, (i ? -1 : 1) * (ph === 'non' || ph === 'parler' ? .75 : 0), 0)); patron.tete.rotation.set(ph === 'oui' ? Math.sin(tr * 7) * .16 * Math.max(0, 1 - tr / 1.6) : .02, ph === 'non' ? Math.sin(tr * 7) * .4 * Math.max(0, 1 - tr / 1.6) : jeu ? .5 : .28 + Math.sin(t * .6) * .1, 0);
      feu.intensity = four ? 13 + Math.sin(t * 9) * 2 + Math.sin(t * 23) : 8;
    },
    liberer() { fini = null; passe = null; liberer(scene); },
  };
}
