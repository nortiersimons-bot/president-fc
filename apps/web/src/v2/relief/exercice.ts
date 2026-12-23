/** Après la séance : un joueur répète dix fois le même geste, sous les projecteurs, et on voit combien de fois il le réussit. */
import type { Exercice } from '@president-fc/engine';
import { Builder, C, hasard, liberer, People, T, textPlane, type Perso, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatExercice { graine: number; ex: Exercice; couleurs: [string, string]; club: string; lui: Quelquun; coach: { peau: string; cheveux: string } }
export interface MondeExercice {
  scene: T.Scene; vues: Record<string, Vue>;
  /** Combien de gestes réussis sur dix, et qui prévenir à chaque essai. */
  regler: (reussis: number, dit: (n: number, faits: boolean[]) => void) => void;
  update: (dt: number, t: number) => void; liberer: () => void;
}
type P2 = [number, number];
const BUT = -9, COURSE: readonly Exercice[] = ['sprints', 'endurance'];
const doux = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
const lin = (a: number, b: number, k: number) => a + (b - a) * Math.max(0, Math.min(1, k));

export function creerExercice(e: EtatExercice): MondeExercice {
  const scene = new T.Scene(), r = hasard(e.graine), [c1, c2] = e.couleurs, b = new Builder(), course = COURSE.includes(e.ex), nuit = '#22323f';
  scene.background = new T.Color(nuit); scene.fog = new T.Fog(nuit, 26, 62);
  scene.add(new T.HemisphereLight('#c9dcea', '#4d6a3a', 1.25));
  const phare = new T.DirectionalLight('#fff3d6', 2.5); phare.position.set(-9, 15, 9); phare.castShadow = true; phare.shadow.mapSize.set(1024, 1024); Object.assign(phare.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 }); phare.shadow.bias = -.0008; phare.shadow.normalBias = .04; scene.add(phare);
  // La pelouse, tondue en bandes, et ses lignes
  for (let i = 0; i < 12; i++) b.block(i % 2 ? '#5c9446' : '#549040', 0, -.1, BUT - 5 + i * 2.4, 60, .1, 2.4);
  b.block('#e9ece2', 0, .001, BUT, 40, .01, .12).block('#e9ece2', 0, .001, BUT + 5.5, 18.3, .01, .12); for (const s of [-1, 1]) b.block('#e9ece2', s * 9.15, .001, BUT + 2.75, .12, .01, 5.5);
  // Le but et son filet
  for (const s of [-1, 1]) b.block('#fbfbf6', s * 3.66, 0, BUT, .13, 2.5, .13).block('#c9cfcb', s * 3.66, 0, BUT - 1.7, .07, 1.5, .07);
  b.block('#fbfbf6', 0, 2.44, BUT, 7.45, .13, .13);
  // Une haie, un banc, des projecteurs
  for (let x = -26; x <= 26; x += 1.7) b.add('ball', C.leaf[Math.floor(r() * 4)]!, x, 1.1, BUT - 8 + r() * .5, 2.1, 2.3 + r() * .7, 1.7);
  for (const x of [-11, 11]) { b.block('#7b858c', x, 0, BUT - 4, .22, 8.5, .22).block('#3b444b', x, 8.4, BUT - 4, 1.8, .5, .3); for (const s of [-.6, 0, .6]) b.block('#fff6d8', x + s, 8.48, BUT - 3.83, .46, .34, .04); }
  b.block('#8a6240', -7.6, .42, BUT + 2.4, .5, .08, 2.4).block('#5b6167', -7.6, 0, BUT + 1.5, .4, .42, .08).block('#5b6167', -7.6, 0, BUT + 3.3, .4, .42, .08);
  for (const [x, z] of [[-7.55, BUT + 1.8], [-7.6, BUT + 2.4], [-6.6, BUT + 4.4], [-6.2, BUT + 4.1], [-6.5, BUT + 3.8]] as const) b.add('ball', '#f4f1e6', x, z < BUT + 3 ? .62 : .12, z, .24, .24, .24);
  b.add('cyl', '#e07b2a', -7.7, .56, BUT + 3.1, .1, .2, .1).add('cyl', c1, -7.5, .56, BUT + 3.2, .1, .2, .1);
  const plot = (x: number, z: number, c = '#f08a1c') => b.add('cone', c, x, .16, z, .34, .34, .34);
  // Le matériel de chaque geste
  if (e.ex === 'tirs') for (const s of [-1, 1]) b.block('#ffc72c', s * 3.05, 1.6, BUT + .02, .95, .06, .05).block('#ffc72c', s * 3.05, 2.32, BUT + .02, .95, .06, .05).block('#ffc72c', s * 2.58, 1.6, BUT + .02, .06, .78, .05);
  if (e.ex === 'centres') { b.add('cyl', '#ffc72c', -1, .006, BUT + 4, 3.2, .012, 3.2).add('cyl', '#5c9446', -1, .012, BUT + 4, 2.8, .014, 2.8); for (const [x, z] of [[2.2, BUT + 3.6], [1.1, BUT + 5.4]] as const) b.block('#2f6b8f', x, .1, z, .5, 1.75, .1).add('ball', '#2f6b8f', x, 2, z, .3, .34, .16); }
  if (e.ex === 'duels') for (const z of [-5.5, -2.5, .5, 3.5]) for (const s of [-1, 1]) plot(s * 3.2, z);
  if (e.ex === 'placement') { for (const [x, z] of [[-6, -4.6], [6, -4.6]] as const) b.add('cyl', '#ffc72c', x, .006, z, 1.7, .012, 1.7); for (const [x, z] of [[-2.4, -.5], [2.4, -.5], [0, 1.4]] as const) plot(x, z); }
  if (e.ex === 'sprints') { b.block('#f4f1e6', -5.6, .002, -.6, .12, .01, 3.6).block('#f4f1e6', 5.4, .002, -.6, .12, .01, 3.6); for (let i = 0; i < 6; i++) plot(-4.4 + i * 1.8, 1.1); }
  if (e.ex === 'endurance') for (const [x, z] of [[-5, -4.6], [5, -4.6], [5, 2.6], [-5, 2.6]] as const) plot(x, z);
  if (course) { b.block('#3b444b', 6.3, 0, -2.6, .16, 2.3, .16).block('#22282d', 6.3, 2.2, -2.6, .75, .75, .3); }
  scene.add(b.mesh());
  const filet = new T.Mesh(new T.PlaneGeometry(7.3, 2.9, 24, 10), new T.MeshBasicMaterial({ color: '#eef2ee', wireframe: true, transparent: true, opacity: .33 })); poser(scene, filet, 0, 1.22, BUT - .85); filet.rotation.x = .6;
  poser(scene, textPlane(e.club.toUpperCase(), 4.6, .7, { bg: c1, fg: c2 === c1 ? '#fff' : c2 }), -5.5, 1.25, BUT - 6.3);

  const gens = new People(3, r, 1, true); scene.add(gens.g);
  const gardien = e.ex === 'arrets', j = gens.dress(0, { shirt: c1, shorts: c2, skin: e.lui.traits.peau, hair: e.lui.traits.cheveux }), autre = gens.dress(1, e.ex === 'duels' ? { shirt: '#e8e03c', shorts: '#20262e' } : { shirt: '#20262e', shorts: '#20262e', skin: e.coach.peau, hair: e.coach.cheveux }), coach = gens.dress(2, { shirt: '#20262e', shorts: '#20262e', skin: e.coach.peau, hair: e.coach.cheveux });
  Object.assign(j, { on: !gardien }); autre.on = !course && e.ex !== 'tirs' && e.ex !== 'centres'; Object.assign(coach, { on: e.ex !== 'placement' && e.ex !== 'tetes' && e.ex !== 'arrets', x: -5.2, z: -2.2, h: .9 });
  const G = gardien ? personnage(e.lui.traits, { type: 'joueur', haut: '#ffd23f', bas: '#20262e' }, ['#20262e', '#ffd23f']) : null; if (G) scene.add(G.g);
  const ballon = new T.Mesh(new T.IcosahedronGeometry(.13, 1), new T.MeshStandardMaterial({ color: '#fbfaf4', roughness: .5 })); ballon.castShadow = true; ballon.visible = !course; scene.add(ballon);
  const feu = new T.Mesh(new T.SphereGeometry(.24, 16, 10), new T.MeshBasicMaterial({ color: '#4a5258', toneMapped: false })); feu.visible = course; poser(scene, feu, 6.3, 2.58, -2.4);
  const bille = (x: number, y: number, z: number) => ballon.position.set(x, Math.max(.13, y), z);
  /** Une cloche entre deux points. */
  const cloche = (a: V3, z: V3, haut: number, k: number) => { const q = Math.max(0, Math.min(1, k)); bille(lin(a[0], z[0], q), lin(a[1], z[1], q) + Math.sin(q * Math.PI) * haut, lin(a[2], z[2], q)); };
  const cours = (q: Perso, a: P2, z: P2, k: number, v: number) => { const u = Math.max(0, Math.min(1, k)); q.x = lin(a[0], z[0], u); q.z = lin(a[1], z[1], u); if (u > 0 && u < 1) { q.v = v; q.h = Math.atan2(z[0] - a[0], z[1] - a[1]); } else q.v = 0; };

  const DUREE = course ? 3.4 : 2.9;
  let suite: boolean[] = [], n = 0, u = 0, dite = -1, demande = -1, prevenir: (n: number, f: boolean[]) => void = () => {};
  const tirage = (k: number) => { suite = Array.from({ length: 10 }, (_, i) => i < k); for (let i = 9; i > 0; i--) { const q = Math.floor(r() * (i + 1)); [suite[i], suite[q]] = [suite[q]!, suite[i]!]; } };
  const jouer = (ok: boolean, s: number) => {
    const cote = n % 2 ? 1 : -1, fin = s > (course ? 2.6 : 2.1); j.up = 0;
    if (e.ex === 'tirs') {
      const x = cote * 1.6, rate = n % 3; cours(j, [x - cote * .7, .6], [x, -1.55], s / .75, 5); if (!j.v) j.h = Math.PI;
      if (s < .72) bille(x, .13, -2); else if (s < 1.3) cloche([x, .13, -2], ok ? [cote * 3.05, 1.95, BUT] : rate === 0 ? [cote * 4.7, 1.2, BUT] : [cote * 1.8, 3.4, BUT], .35, (s - .72) / .58); else cloche(ok ? [cote * 3.05, 1.95, BUT] : rate === 0 ? [cote * 4.7, 1.2, BUT] : [cote * 1.8, 3.4, BUT], ok ? [cote * 2.9, .13, BUT - 1] : rate === 0 ? [cote * 5.6, .13, BUT - 5] : [cote * 2, .13, BUT - 7], .2, (s - 1.3) / .6);
    } else if (e.ex === 'tetes') {
      Object.assign(autre, { x: 5.6, z: -4, h: -Math.PI / 2 + .4, v: 0, up: s < .15 ? 1 : 0 }); cours(j, [.4, -1.6], [0, -4], s / .95, 3); if (!j.v) j.h = Math.PI; const saut = Math.max(0, 1 - Math.abs(s - 1.05) / .32); j.y = saut * .45;
      const but: V3 = ok ? [cote * 2.4, 1.1, BUT] : n % 3 ? [cote * 2, 3.3, BUT] : [cote * 4.6, 1.6, BUT];
      if (s < 1.05) cloche([5.2, 1.7, -4.1], [0, 2.4, -4.3], 1.5, s / 1.05); else if (s < 1.65) cloche([0, 2.4, -4.3], but, .1, (s - 1.05) / .6); else cloche(but, [but[0] * 1.05, .13, ok ? BUT - 1 : BUT - 6], .1, (s - 1.65) / .5);
    } else if (e.ex === 'centres') {
      cours(j, [5, .2], [4.4, -1.5], s / .7, 4); if (!j.v) j.h = -Math.PI * .72; const but: V3 = ok ? [-1 + cote * .5, .13, BUT + 4 + cote * .4] : n % 3 ? [2.1, 1.2, BUT + 3.7] : [-5.4, .13, BUT + 2.4];
      if (s < .68) bille(4.2, .13, -1.9); else if (s < 1.75) cloche([4.2, .13, -1.9], but, 2.3, (s - .68) / 1.07); else cloche(but, [but[0] - (ok ? .3 : -.6), .13, but[2] + .5], ok ? .3 : .1, (s - 1.75) / .5);
    } else if (e.ex === 'duels') {
      cours(autre, [cote * .8, -6], ok ? [-cote * .4, -.9] : [-cote * 1.6, 3.6], s / (ok ? 1.35 : 2.4), 4); cours(j, [0, 2.2], [ok ? -cote * .35 : cote * .7, -.2], s / 1.3, 3.4);
      if (!ok || s < 1.35) { bille(autre.x + (ok ? 0 : -cote * .15), .13, autre.z + .62); if (!j.v && s < 1.35) j.h = Math.PI; } else { const k = (s - 1.35) / .7; cours(j, [-cote * .35, -.2], [cote * 2, -2.6], k, 4); bille(j.x + cote * .35, .13, j.z - .45); autre.h = Math.PI; }
      if (!ok && s > 1.3) j.h = Math.atan2(autre.x - j.x, autre.z - j.z);
    } else if (e.ex === 'placement') {
      Object.assign(autre, { x: -6, z: -4.6, h: Math.PI / 2, v: 0 }); Object.assign(coach, { on: true, x: 6, z: -4.6, h: -Math.PI / 2, v: 0 }); const mi: P2 = [cote * 1.4, -4.5];
      cours(j, [cote * 2.4, 1], ok ? mi : [cote * 1.2, -3.2], (s - (ok ? .15 : .55)) / .95, 5); if (!j.v) j.h = -Math.PI / 2 * .9;
      if (s < .55) bille(-5.5, .13, -4.6); else { const k = (s - .55) / 1.05, x = lin(-5.5, 5.5, k); if (ok && x > mi[0] - .4) bille(mi[0] - .35, .13, -4.55); else bille(x, .13, -4.6); }
    } else if (e.ex === 'sprints') {
      const d = ok ? 1.55 : 2.25; cours(j, [-6, -.6], [7.2, -.6], (s - .35) / d, 9); if (s < .35) { j.h = Math.PI / 2; j.v = 0; } const passe = j.x > 5.4;
      (feu.material as T.MeshBasicMaterial).color.set(s < .35 ? '#4a5258' : passe ? (ok ? '#4fe07a' : '#ff4b3a') : s > 1.95 ? '#ff4b3a' : '#ffc72c');
    } else if (e.ex === 'endurance') {
      const T4: P2[] = [[-5.6, -5.2], [5.6, -5.2], [5.6, 3.2], [-5.6, 3.2]], k = Math.min(3.999, Math.max(0, s / (ok ? 2.75 : 3.9)) * 4), i = Math.floor(k); cours(j, T4[i]!, T4[(i + 1) % 4]!, k - i || .001, ok ? 7 : 4.5); if (!ok && s > 2.75) j.v = 0;
      (feu.material as T.MeshBasicMaterial).color.set(s > 2.7 ? (ok ? '#4fe07a' : '#ff4b3a') : '#ffc72c');
    } else if (G) {
      const x = cote * (ok ? 1.9 : 2.9), y = n % 3 === 1 ? .6 : 1.7; cours(autre, [cote * -.8, 2.6], [cote * -.3, .7], s / .7, 4.5); if (!autre.v) autre.h = Math.PI;
      const pl = doux((s - (ok ? .82 : .95)) / .42), re = 1 - doux((s - 2.1) / .5); G.g.position.set(cote * (ok ? 1.05 : .85) * pl * re, (y > 1 ? .55 : .1) * Math.sin(Math.min(1, pl) * Math.PI * .6) * re, BUT + .35); G.g.rotation.z = -cote * 1.15 * pl * re; G.bras.forEach((a) => { a.rotation.x = -.7 * (1 - pl); a.rotation.z = -cote * -2.6 * pl * re; });
      if (s < .68) bille(cote * -.3, .13, .2); else if (s < 1.25) cloche([cote * -.3, .13, .2], [x, y, ok ? BUT + .5 : BUT], .3, (s - .68) / .57); else cloche([x, y, ok ? BUT + .5 : BUT], ok ? [x + cote * 3, .13, BUT + 2.6] : [x, .13, BUT - 1], ok ? .7 : .1, (s - 1.25) / .6);
    }
    return fin;
  };
  const proche: Record<Exercice, Vue> = {
    tirs: { t: [0, 1.1, -5.2], az: .3, el: .2, p: 9.6, l: 19 }, tetes: { t: [.8, 1.2, -5.6], az: -.32, el: .18, p: 8.6, l: 17 }, centres: { t: [2, .9, -3], az: .28, el: .3, p: 13, l: 20 }, duels: { t: [0, .8, -1.2], az: .55, el: .26, p: 7.6, l: 15 },
    placement: { t: [0, .7, -3], az: .1, el: .34, p: 14.6, l: 19 }, sprints: { t: [.4, .9, -.8], az: .3, el: .24, p: 12.6, l: 20 }, endurance: { t: [.3, .6, -1], az: .3, el: .42, p: 13, l: 22 }, arrets: { t: [0, 1.2, BUT + 1.4], az: .32, el: .14, p: 7.8, l: 16 },
  };
  return {
    scene, vues: { geste: proche[e.ex] },
    regler(k, dit) { prevenir = dit; if (k !== demande) { demande = k; tirage(k); n = 0; u = 0; dite = -1; prevenir(0, []); } },
    update(dt, t) {
      u += Math.min(dt, .1); if (u > DUREE) { u = 0; n = (n + 1) % 10; }
      const fin = jouer(suite[n] ?? false, u); if (fin && dite !== n) { dite = n; prevenir(n + 1, suite.slice(0, n + 1)); }
      if (coach.on && e.ex !== 'placement') coach.v = 0; ballon.rotation.x = u * 9; filet.position.z = BUT - .85 - (e.ex !== 'arrets' && !course && u > 1.3 && u < 1.8 && suite[n] && e.ex !== 'duels' && e.ex !== 'placement' && e.ex !== 'centres' ? Math.sin((u - 1.3) * 6.3) * .22 : 0);
      if (G) G.tete.rotation.x = .05; gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
