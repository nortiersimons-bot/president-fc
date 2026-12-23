/** Samedi, dix heures : dix enfants autour d'un ballon, des parents avec un gobelet, et toujours quelqu'un qui a besoin de vous. */
import { Builder, clair, clamp, goTo, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { adverse, but, haie, MANTEAUX, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatSamedi { graine: number; couleurs: [string, string]; taille: number; cat: string; moi: Pick<Quelquun, 'traits' | 'habit'>; buts: [number, number] }
export interface MondeSamedi extends MondeSalle { vues: Record<string, Vue>; /** Les six endroits où l'on peut avoir besoin de vous. */ atI: V3[]; regler: (r: { appel: number | null; la: number | null; score: [number, number]; fini: boolean }) => void }
const ENDROITS: [number, number][] = [[-2.3, 1.2], [1.1, -1.6], [3.9, 3.3], [-4, 3.4], [.2, .5], [2.5, 1.5]];
export function creerSamedi(e: EtatSamedi): MondeSamedi {
  const { scene, b, r } = plaine(e.graine), [c1, c2] = e.couleurs, X = 5.2, Z = 2.7, av = adverse(e.couleurs); haie(b, r, -9.5);
  const trait = (x: number, z: number, l: number, p: number) => b.block('#f3f4ec', x, .002, z, l, .01, p); trait(0, -Z, X * 2, .08); trait(0, Z, X * 2, .08); for (const x of [-X, 0, X]) trait(x, 0, .08, Z * 2); but(b, -X - .05, 0, Math.PI / 2, 2, 1.25); but(b, X + .05, 0, -Math.PI / 2, 2, 1.25);
  // Le second terrain, plus loin, et la tente aux gaufres
  trait(0, -7.4, 9, .07); trait(0, -4, 9, .07); for (const x of [-4.5, 4.5]) trait(x, -5.7, .07, 3.4); b.block('#8a6440', 4.4, 0, 4.7, 2.2, .85, .7).block('#f7f3e6', 4.4, .85, 4.7, 2.3, .05, .8); for (const x of [3.4, 5.4]) for (const z of [4.3, 5.4]) b.block('#d7dbd6', x, 0, z, .07, 2.3, .07); for (let i = 0; i < 6; i++) b.add('box', i % 2 ? c1 : '#ffffff', 3.4 + i * .42, 2.5, 4.85, .42, .07, 1.7, 0, .18); for (let i = 0; i < 5; i++) b.add('box', '#d79a4a', 3.7 + i * .3, .93, 4.6, .22, .06, .16);
  for (let i = 0; i < 5; i++) b.block(i % 2 ? c1 : '#39434a', -5 + i * .5, 0, 4.4, .4, .3, .28); scene.add(b.mesh());
  const nom = textPlane(e.cat, 1.1, .5, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); nom.position.set(-3.6, 1.9, -3.1); scene.add(nom); const pieds = new Builder().block('#d7dbd6', -4.1, 0, -3.12, .06, 2.1, .06).block('#d7dbd6', -1.7, 0, -3.12, .06, 2.1, .06).mesh(); scene.add(pieds);
  const c = document.createElement('canvas'); c.width = 256; c.height = 112; const g2 = c.getContext('2d')!, tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; const ecran = new T.Mesh(new T.PlaneGeometry(1.15, .5), new T.MeshBasicMaterial({ map: tex })); poser(scene, ecran, -2.35, 1.9, -3.08); let affiche = '';
  const afficher = (s: string) => { if (s === affiche) return; affiche = s; g2.fillStyle = '#16201b'; g2.fillRect(0, 0, 256, 112); g2.fillStyle = '#ffc72c'; g2.font = "800 88px 'Barlow Condensed',sans-serif"; g2.textAlign = 'center'; g2.fillText(s, 128, 87); tex.needsUpdate = true; };
  const N = 10, gens = new People(N + 8 + 12, r, 1.15, true), J = gens.a.slice(0, N), P = gens.a.slice(N, N + 12), L = gens.a.slice(N + 12); scene.add(gens.g);
  J.forEach((q, i) => { gens.dress(i, { shirt: i < 5 ? c1 : av, shorts: i < 5 ? (c2 === '#ffffff' ? '#2b333a' : c2) : '#26303a', socks: i < 5 ? c1 : av }); q.on = true; q.taille = e.taille * (.93 + r() * .14); q.x = (i < 5 ? -1 : 1) * (1 + r() * 2.5); q.z = (r() - .5) * 3; });
  P.forEach((q, i) => { gens.dress(N + i, { shirt: MANTEAUX[i % 6]!, hair: i % 4 ? '#4a3a2c' : '#d9d5cc' }); q.on = true; q.x = (i % 2 ? 1 : -1) * (1.75 + Math.floor(i / 2) * .62) + r() * .2; q.z = 3.4 + (Math.floor(i / 2) % 2) * .35; q.h = Math.PI; }); L.forEach((q, i) => { gens.dress(N + 12 + i, { shirt: i % 2 ? '#e8e4da' : '#5fa7c9', shorts: '#2b333a' }); q.on = true; q.taille = e.taille * .95; q.x = (r() - .5) * 7; q.z = -5.7; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.2); poser(scene, moi.g, .6, 0, 4.1, Math.PI); const balle = new Builder().add('ball', '#f7f6f0', 0, 0, 0, .26, .26, .26).mesh(); poser(scene, balle, 0, .13, 0);
  let bx = 0, bz = 0, vx = 1.4, vz = .6, appel: number | null = null, la: number | null = null, fini = false, score: [number, number] = [0, 0], fete = 0, t0 = 0;
  return {
    scene, at: {}, atI: ENDROITS.map(([x, z], i) => [x, i === 3 || i === 2 ? 2.5 : 1.9 * e.taille + .5, z] as V3), vues: { terrain: { t: [0, .5, .5], az: .05, el: .58, p: 7.4, l: 15 } },
    regler(q) { if (q.score[0] + q.score[1] !== score[0] + score[1]) { fete = 1.6; bx = bz = 0; vx = q.score[0] !== score[0] ? 1.5 : -1.5; } score = q.score; appel = q.appel; la = q.la; fini = q.fini; afficher(`${score[0]} - ${score[1]}`); },
    update(dt, t) {
      t0 += dt; fete = Math.max(0, fete - dt); const joue = !fini && fete <= 0; if (joue) { bx += vx * dt; bz += vz * dt; if (Math.abs(bx) > X - .5) vx = -Math.sign(bx) * (1 + r() * 1.5); if (Math.abs(bz) > Z - .3) vz = -Math.sign(bz) * (.5 + r()); if (Math.sin(t * 1.7) > .995) { vx = (r() - .5) * 3.4; vz = (r() - .5) * 2.6; } } balle.position.set(bx, .13 + Math.abs(Math.sin(t * 6)) * .1, bz); balle.rotation.set(t * 4, 0, t * 3);
      // Tous sur le ballon, sauf le gardien et celui qui regarde un papillon ; l'enfant en peine ne bouge plus
      J.forEach((q, i) => { const e0 = ENDROITS[appel ?? 0]!, k = i % 5; if ((appel === 0 || appel === 1 || appel === 4 || appel === 5) && i === 1 + (appel % 3)) { if (goTo(q, e0[0], e0[1], 5, dt)) { q.dive = appel === 1 ? 1 : 0; q.h = 0; } return; } q.dive = 0; if (fini || fete > 0) { q.v = 0; q.up = (fini ? true : (i < 5) === (vx > 0)) && Math.sin(t * 9 + i) > 0 ? 1 : 0; return; } q.up = 0; if (k === 0) { goTo(q, (i < 5 ? -1 : 1) * (X - .45), clamp(bz, -.7, .7), 2, dt); if (!q.v) q.h = i < 5 ? 1.57 : -1.57; } else if (k === 4) { goTo(q, (i < 5 ? -2.6 : 2.8), -1.7 + Math.sin(t * .4) * .5, 1.2, dt); } else goTo(q, bx + Math.cos(i * 2.2) * .62, bz + Math.sin(i * 2.2) * .5, 2.6 + (i % 3) * .3, dt); });
      P.forEach((q, i) => { const crie = appel === 3 && (i === 6 || i === 8); q.up = crie ? (Math.sin(t * 11 + i) > -.2 ? 1 : 0) : fete > 0 && Math.sin(t * 8 + i) > .2 ? 1 : 0; q.h = Math.PI + Math.sin(t * .4 + i) * .2; }); L.forEach((q, i) => { q.wait -= dt; if (q.wait <= 0) { q.tx = (r() - .5) * 8; q.tz = -4.4 - r() * 2.6; q.wait = 1 + r() * 2; } goTo(q, q.tx ?? 0, q.tz ?? -5.7, 2.3 + (i % 2) * .5, dt); }); gens.update(t);
      const c0 = la === null ? [.6, 4.1] : [ENDROITS[la]![0] + .75, ENDROITS[la]![1] + .45], dx = c0[0]! - moi.g.position.x, dz = c0[1]! - moi.g.position.z, d = Math.hypot(dx, dz), pas = Math.min(d, dt * 7), bouge = d > .08; if (bouge) { moi.g.position.x += (dx / d) * pas; moi.g.position.z += (dz / d) * pas; moi.g.rotation.y = Math.atan2(dx, dz); } else moi.g.rotation.y = la === null ? Math.PI : -1.9; moi.g.position.y = bouge ? Math.abs(Math.sin(t * 13)) * .08 : la !== null && la !== 3 && la !== 2 ? -.42 : 0; moi.g.rotation.x = !bouge && la !== null ? .22 : 0; moi.bras.forEach((q, i) => q.rotation.set(bouge ? Math.sin(t * 13 + i * 3.14) * .8 : la !== null ? -1 : i ? -.7 : -.1, 0, 0));
    },
    liberer() { tex.dispose(); liberer(scene); },
  };
}
