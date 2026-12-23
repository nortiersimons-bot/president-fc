/** L'entrée des joueurs : on la compose d'abord, chacun à sa place, puis on les regarde sortir du vestiaire. */
import { Builder, clamp, crowd, crowdU, goTo, hasard, liberer, melange, People, T, textPlane, type Perso, type V3 } from './kit.ts';
import { lumieres } from './lieux.ts';
import type { MondeSalle } from './salles.ts';

type Deux = [string, string];
export interface EtatEntree { graine: number; club: string; eux: string; couleurs: Deux; autres: Deux; pro: boolean; public: number; figure: string | null }
export interface MiseEnScene { enfants: number | null; ramasseurs: number | null; donateur: string | null; haie: boolean; hommage: boolean; speaker: boolean }
export interface MondeEntree extends MondeSalle { composer: (c: MiseEnScene) => void; entrer: (fini: () => void, direct: boolean) => void }

const N = { nous: 0, eux: 11, arbitres: 22, enfants: 25, ramasseurs: 36, donateur: 42, speaker: 43, total: 44 }, FOND = -10.5, S = 1.12;
export function creerEntree(e: EtatEntree): MondeEntree {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1, c2] = e.couleurs; lumieres(scene, e.pro ? '#16202e' : '#9cc0cd', 2.4, 22);
  for (let i = 0; i < 14; i++) b.block(i % 2 ? '#5f9a47' : '#68a54f', -36.4 + i * 5.6, -.2, 5, 5.6, .2, 27);
  b.block('#c9b893', 0, -.22, -11, 78, .2, 5).block('#f5f7f0', 0, 0, -6.4, 70, .012, .12).block('#f5f7f0', 0, 0, 5, .12, .012, 23);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; b.add('box', '#f5f7f0', Math.sin(a) * 6, .006, 5 + Math.cos(a) * 6, .96, .012, .12, a); }
  // Le tunnel, au milieu de la tribune
  const haut = e.pro ? 10 : 3, places: T.Vector3[] = [];
  for (let k = 0; k < haut; k++) { const y = .5 + k * .58, z = -13 - k * 1.05; for (const s of [-1, 1]) b.block(k % 2 ? '#9aa1a4' : '#8b9296', s * 18, 0, z, 32, y, 1.05); for (let i = 0; i < 70; i++) { const x = -33 + i * .95; if (Math.abs(x) > 2.8) places.push(new T.Vector3(x + (r() - .5) * .3, y, z)); } }
  b.block(e.pro ? '#2a333b' : '#c7a57a', 0, 0, -14.6, 4, 3.6, 4.6).block('#14191c', 0, 0, -12.27, 2.5, 2.7, .06).block(c1, 0, 2.95, -12.25, 3.9, .55, .08).block(c2, 0, 3.55, -14.6, 4.3, .18, 5);
  if (!e.pro) { b.add('prism', '#8a4a36', 0, 3.7, -14.6, 4.6, 1.3, 5.2, Math.PI / 2); for (let i = 0; i < 17; i++) { const x = -36 + i * 4.6 + r() * 2, h = 5 + r() * 4; if (Math.abs(x) > 4) b.block('#6b4a30', x, 0, -20, .4, 2, .4).add('ball', r() < .5 ? '#4f7f3f' : '#5b8f49', x, h * .6, -20 - r() * 3, 4.4, h, 4); } b.block('#eef0ea', -20, 1, -11.9, 34, .08, .08).block('#eef0ea', 20, 1, -11.9, 34, .08, .08); for (let i = 0; i < 13; i++) for (const s of [-1, 1]) b.block('#eef0ea', s * (3.2 + i * 2.8), 0, -11.9, .08, 1, .08); }
  else for (let i = 0; i < 10; i++) for (const s of [-1, 1]) b.block(i % 2 ? c1 : melange(c1, '#0c1418', .5), s * (5 + i * 3.2), 0, -11.8, 3.1, .9, .12);
  const F = crowd(places, e.couleurs, r, 1.2); F.fill(clamp(e.public, .2, 1) * places.length); scene.add(F.g);
  // Le mât, le micro, le socle du ballon
  b.block('#dfe4e6', 9, 0, -11, .1, 7, .1).block('#3a4147', -5.6, 0, -8.6, 1.5, 1.05, .6).block(c1, -5.6, .2, -8.29, 1.3, .6, .03).add('cyl', '#20262b', -5.6, 1.25, -8.55, .05, .4, .05).add('ball', '#20262b', -5.6, 1.5, -8.5, .16, .16, .16);
  scene.add(b.mesh());
  const nom = textPlane(e.club.toUpperCase(), 3.4, .46, { bg: c1, fg: c2 }); nom.position.set(0, 3.22, -12.2); scene.add(nom);
  const drapeau = new Builder().block(c1, .85, .5, 0, 1.7, .5, .04).block(c2, .85, 0, 0, 1.7, .5, .04).mesh(); drapeau.position.set(9, 5.9, -11); scene.add(drapeau);
  const socle = new Builder().add('cyl', '#f7f5ee', 0, .4, 0, .5, .8, .5).add('cyl', c1, 0, .82, 0, .56, .06, .56).mesh(); socle.position.set(1.3, 0, 3.4); scene.add(socle);
  const balle = new T.Mesh(new T.IcosahedronGeometry(.19, 2), new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .15 })); balle.castShadow = true; scene.add(balle);
  // La figure du club : un cadre fleuri au milieu du rond central
  const cadre = new T.Group(); if (e.figure) { const f = new Builder().block('#5a4030', 0, 0, 0, 1.5, 1.7, .1).block('#efe9da', 0, .12, .06, 1.24, 1.46, .02).add('sph', '#8d8478', 0, 1.05, .08, .46, .52, .04).block('#6d655b', 0, .3, .075, .86, .48, .03); for (let i = 0; i < 16; i++) f.add('ball', i % 3 ? '#f4f1ea' : c1, -1.2 + i * .16, .12, .3 + (i % 2) * .16, .24, .24, .24); cadre.add(f.mesh()); const t = textPlane(e.figure, 1.9, .3, { bg: '#1b211e', fg: '#fff' }); t.position.set(0, 1.92, .06); cadre.add(t); cadre.position.set(0, 0, 1.6); cadre.rotation.x = -.06; scene.add(cadre); }

  const gens = new People(N.total, r, S, true), A = gens.a; scene.add(gens.g);
  for (let i = 0; i < 11; i++) { gens.dress(N.nous + i, i ? { shirt: c1, shorts: c2, socks: c1 } : { shirt: '#3fa968', shorts: '#222' }); gens.dress(N.eux + i, i ? { shirt: e.autres[0], shorts: e.autres[1], socks: e.autres[0] } : { shirt: '#e6b62e', shorts: '#222' }); gens.dress(N.enfants + i, { shirt: c1, shorts: '#f4f2ea', socks: '#f4f2ea' }); A[N.enfants + i]!.taille = .66; }
  for (let i = 0; i < 3; i++) gens.dress(N.arbitres + i, { shirt: '#16181a', shorts: '#16181a' });
  for (let i = 0; i < 6; i++) { gens.dress(N.ramasseurs + i, { shirt: melange(c1, '#ffffff', .25), shorts: '#2b333a' }); A[N.ramasseurs + i]!.taille = .76; }
  gens.dress(N.donateur, { shirt: '#7b5b3d', shorts: '#33404f' }); gens.dress(N.speaker, { shirt: '#2f3f56', shorts: '#20262e' });
  const pas = .92, x0 = 1.5, rang = (i: number): [number, number] => i < N.eux ? [-x0 - i * pas, 0] : i < N.arbitres ? [x0 + (i - 11) * pas, 0] : [(i - N.arbitres - 1) * .85, 0];
  const main = (i: number): [number, number] => { const [x] = rang(i); return [x + .42, .5]; };
  const bords: [number, number][] = [[-9, 6], [9.5, 5], [-7, -5.6], [6.4, -5.6], [-12.5, -5.6], [12.5, -5.6]];
  let c: MiseEnScene = { enfants: null, ramasseurs: null, donateur: null, haie: false, hommage: false, speaker: false }, film = -1, fini: (() => void) | null = null, plaque: T.Mesh | null = null, dit = '';
  const poser = (p: Perso, x: number, z: number, h = 0) => { p.x = x; p.z = z; p.h = h; p.v = 0; p.up = 0; };
  const presence = () => {
    for (let i = 0; i < 25; i++) A[i]!.on = true;
    for (let i = 0; i < 11; i++) A[N.enfants + i]!.on = i < (c.enfants ?? 0);
    for (let i = 0; i < 6; i++) A[N.ramasseurs + i]!.on = i < Math.min(6, c.ramasseurs ?? 0);
    A[N.donateur]!.on = !!c.donateur; A[N.speaker]!.on = c.speaker; socle.visible = balle.visible = !!c.donateur; cadre.visible = c.hommage; drapeau.position.y = c.hommage ? 3.6 : 5.9;
    const t = c.donateur ?? ''; if (t !== dit) { dit = t; if (plaque) { scene.remove(plaque); liberer(plaque); plaque = null; } if (t) { plaque = textPlane(t, 3, .42, { bg: '#f7f3e8', fg: '#16231c' }); plaque.position.set(1.3, 2.75, 3.4); scene.add(plaque); } }
  };
  const placer = () => { for (let i = 0; i < 25; i++) poser(A[i]!, ...rang(i)); for (let i = 0; i < 11; i++) poser(A[N.enfants + i]!, ...main(i)); bords.forEach(([x, z], i) => poser(A[N.ramasseurs + i]!, x, z, z > 0 ? Math.atan2(-x, -z) : 0)); poser(A[N.donateur]!, .4, 3.4, .2); poser(A[N.speaker]!, -5.6, -9.2); balle.position.set(1.3, 1.03, 3.4); };
  placer(); presence();
  const DEP = .52, COUP = () => (c.hommage ? 15.5 : 11.5);
  return {
    scene, at: { speaker: [-5.6, 2.9, -9] } as Record<string, V3>,
    vues: {
      enfants: { t: [-4.6, 1.1, .3], az: -.42, el: .16, p: 5.6, l: 13 }, ballon: { t: [.9, 1.2, 3], az: .3, el: .17, p: 4.6, l: 10 }, ramasseurs: { t: [-4, .6, -2], az: .42, el: .42, p: 13, l: 25 }, speaker: { t: [-5.4, 1.5, -8.8], az: 1.2, el: .1, p: 4.4, l: 10 },
      haie: { t: [0, 1, -3], az: .32, el: .25, p: 9, l: 18 }, hommage: { t: [0, 1.3, 1], az: .12, el: .15, p: 6, l: 13 }, film: { t: [0, 2.6, -4], az: .2, el: .27, p: 10, l: 23 }, rang: { t: [0, 1.1, 0], az: .55, el: .16, p: 8.5, l: 22 },
    },
    composer(x) { c = x; presence(); },
    entrer(f, direct) {
      fini = f; film = direct ? 99 : 0; if (direct) return;
      // Deux files dans le tunnel ; la haie d'honneur sort la première.
      for (let i = 0; i < 25; i++) { const k = i < 11 ? i : i < 22 ? i - 11 : 0, s = i < 11 ? -1 : 1; poser(A[i]!, i >= 22 ? (i - 23) * .7 : s * .55, FOND - 2.5 - (i >= 22 ? 0 : 1 + k * 1.05)); }
      for (let i = 0; i < 11; i++) poser(A[N.enfants + i]!, -1.05, A[i]!.z + .2);
    },
    update(dt, t) {
      crowdU.uT.value = t;
      if (film < 0) crowdU.uJump.value = .06;
      else {
        film += dt; const silence = c.hommage && film > 9.5 && film < 14.5, coup = film - COUP();
        crowdU.uJump.value = silence ? 0 : film < 9 ? .7 : coup > .4 && coup < 2.5 ? .8 : .15;
        const haie = c.haie && film < 8.5;
        for (let i = 0; i < 25; i++) {
          const p = A[i]!, k = i < 11 ? i : i < 22 ? i - 11 : 0, tard = i >= 22 ? 0 : k * DEP * .55 + (haie && i >= 11 ? 3.4 : 0), v = film > 12 ? 9 : 2.6; if (film < tard) { p.v = 0; continue; }
          // Entre les deux rangs de la haie, le champion passe un par un.
          if (haie && i < 11) { const s = i % 2 ? 1 : -1; if (goTo(p, s * 1.35, -9.4 + Math.floor(i / 2) * 1.35, 3.6, dt)) { p.h = -s * Math.PI / 2; p.up = film > 4 ? .01 : 0; } continue; }
          p.up = 0; const [x, z] = rang(i); if (p.z < -3.6 && Math.abs(p.x) < 2.6 && !(c.haie && i < 11)) goTo(p, i < 11 ? -.6 : i < 22 ? (c.haie ? 0 : .6) : (i - 23) * .7, -3.2, v, dt); else if (goTo(p, x, z, v * 1.25, dt)) p.h = 0;
        }
        for (let i = 0; i < 11; i++) { const p = A[N.enfants + i]!, q = A[i]!, [x, z] = main(i); if (q.v > 0) { p.x = q.x + Math.cos(q.h) * .46; p.z = q.z - Math.sin(q.h) * .46; p.h = q.h; p.v = q.v; } else if (film > 1 && goTo(p, q.z > -1 ? x : q.x + .45, q.z > -1 ? z : q.z, 3, dt)) p.h = 0; }
        const d = A[N.donateur]!; d.up = coup > .5 && coup < 2.5 ? 1 : 0;
        if (c.donateur) { if (coup > .2) { const u = clamp((coup - .2) / 1.2); balle.position.set(1.3 - u * 9, .19 + Math.sin(u * Math.PI) * 1.6, 3.4 + u * 5); } else if (coup > -1.2) { balle.position.set(1, .19, 3.9); socle.visible = false; } }
        if (film > COUP() + (c.donateur ? 2.4 : 0) && fini) { const f = fini; fini = null; f(); }
      }
      A[N.speaker]!.up = 0; drapeau.rotation.y = Math.sin(t * 1.3) * .22; gens.update(t);
    },
    liberer() { crowdU.uJump.value = 0; liberer(scene); },
  };
}
