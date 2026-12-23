/** Le dernier match : deux rangées de joueurs, la tribune debout, et lui qui remonte l'allée vers le président. */
import type { Adieu } from '@president-fc/engine';
import { Builder, C, clair, crowd, crowdU, hasard, lerp, liberer, melange, People, smooth, T, textPlane, type V3, type Vue } from './kit.ts';
import { maillot } from './lieux.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatAdieu { graine: number; couleurs: [string, string]; club: string; nom: string; numero: number; pro: boolean; public: number; lui: Quelquun['traits']; moi: Pick<Quelquun, 'traits' | 'habit'>; joueurs: { peau: string; cheveux: string }[] }
export interface MondeAdieu extends MondeSalle { vues: Record<string, Vue>; regler: (c: Adieu | null, phase: 'attente' | 'marche' | 'fin') => void; taper: () => void; /** Ce que la tribune a donné, de 0 à 1. */ bravos: () => number; quandArrive: (f: () => void) => void }
const K = 1.15, DUREE = 9;
export function creerAdieu(e: EtatAdieu): MondeAdieu {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1, c2] = e.couleurs, ciel = '#e9b98a', rangs = e.pro ? 11 : 5, L = e.pro ? 44 : 30; scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 34, 85); scene.add(new T.HemisphereLight('#ffe6cc', '#57753f', 1.45));
  const s = new T.DirectionalLight('#ffd4a0', 2.7); s.position.set(-13, 13, 12); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -18, right: 18, top: 16, bottom: -14, near: 1, far: 50 }); s.shadow.bias = -.0008; s.shadow.normalBias = .04; scene.add(s);
  for (let i = 0; i < 14; i++) b.block(i % 2 ? '#65a04c' : '#5b9544', -42 + i * 6, -.1, 6, 6, .1, 34); b.block('#f3f3ea', 0, 0, -9.5, 84, .012, .14).block('#c3bba6', 0, -.06, -13, 84, .07, 6.8);
  const places: T.Vector3[] = []; for (let k = 0; k < rangs; k++) { const y = .5 + k * .62, z = -14.5 - k * 1.15; b.block(k % 2 ? '#a8a497' : '#b7b2a4', 0, 0, z, L, y, 1.15); for (let i = 0; i < L / 1.05; i++) if (r() < e.public) places.push(new T.Vector3(-L / 2 + .6 + i * 1.05 + (r() - .5) * .25, y, z + .1)); }
  const zt = -14.5 - rangs * 1.15, ht = .5 + rangs * .62 + 3.8; b.block(melange(c1, '#1a1a1a', .25), 0, 0, zt - .4, L + 1, ht, .5).block('#454b57', 0, ht, zt + 3.4, L + 2, .3, 8.6); for (let i = 0; i < 5; i++) b.block('#8b949c', -L / 2 + i * (L / 4), 0, zt + 6.4, .28, ht, .28); for (let i = 0; i < 13; i++) b.block('#eef0ec', -L / 2 + i * (L / 12), 0, -11.6, .09, 1, .09); b.block('#eef0ec', 0, 1, -11.6, L, .08, .08);
  for (const x of [-1, 1]) b.block('#8b949c', x * (e.pro ? 6.5 : 4.75), 0, -11.45, .1, 3.7, .1);
  for (let x = -40; x <= 40; x += 3.2) if (Math.abs(x) > L / 2 + 2) b.add('ball', C.leaf[Math.floor(r() * 4)]!, x, 2.6, -19 + r() * 3, 4, 5.5 + r() * 2, 4);
  // Le tapis aux couleurs du club
  b.block(c1, 0, .005, -1.6, 1.7, .02, 14).block(c2 === c1 ? '#fff' : c2, -.78, .012, -1.6, .1, .02, 14).block(c2 === c1 ? '#fff' : c2, .78, .012, -1.6, .1, .02, 14); scene.add(b.mesh());
  const F = crowd(places, e.couleurs, r, 1.45); F.fill(places.length); scene.add(F.g); const banderole = textPlane(`MERCI ${e.nom.toUpperCase()}`, e.pro ? 13 : 9.5, 1.15, { bg: '#fbf8ee', fg: clair(c1) ? '#26332b' : c1 }); poser(scene, banderole, 0, 3.05, -11.4);
  const gens = new People(20, r, 1.12, true), A = gens.a; scene.add(gens.g); A.forEach((q, i) => { const g = i < 10, j = e.joueurs[i % Math.max(1, e.joueurs.length)]; gens.dress(i, { shirt: g ? c1 : '#3a4550', shorts: g ? c2 : '#2b333a', ...(j ? { skin: j.peau, hair: j.cheveux } : {}) }); q.on = true; q.x = g ? -1.65 : 1.65; q.z = -7.4 + (i % 10) * 1.15; q.h = g ? Math.PI / 2 : -Math.PI / 2; });
  const lui = personnage(e.lui, { type: 'joueur', haut: c1, bas: clair(c1) ? (c2 === c1 ? '#22303a' : c2) : '#ffffff' }, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(K); moi.g.scale.setScalar(K); poser(scene, lui.g, 0, 0, -8.6, 0); poser(scene, moi.g, 1.35, 0, 5.1, -1.9);
  const dos = maillot(e.numero, e.nom, e.couleurs), cadre = new T.Group(); dos.scale.setScalar(.82); dos.position.z = .05; cadre.add(new Builder().add('box', '#5a4030', 0, 0, 0, 1.3, 1.45, .06).add('box', '#f3ecda', 0, 0, .025, 1.12, 1.27, .03).mesh(), dos); cadre.visible = false; scene.add(cadre);
  const micro = new Builder().add('cyl', '#22282b', 0, .75, 0, .05, 1.5, .05).add('cyl', '#22282b', 0, .02, 0, .5, .04, .5).add('ball', '#4a545a', 0, 1.56, 0, .16, .18, .16).mesh(); micro.visible = false; poser(scene, micro, 0, 0, 5.05);
  const enfants = new People(2, r, .74, true); for (let i = 0; i < 2; i++) { enfants.dress(i, { shirt: c1, shorts: c2, skin: e.lui.peau, hair: e.lui.cheveux }); enfants.a[i]!.on = false; } scene.add(enfants.g);
  const papiers = Array.from({ length: 70 }, () => ({ x: (r() - .5) * 12, y: r() * 7, z: -8 + r() * 14, v: .6 + r() * .8, p: r() * 6 })), pm = new T.InstancedMesh(new T.PlaneGeometry(.13, .19), new T.MeshBasicMaterial({ side: T.DoubleSide }), 70), O = new T.Object3D(); papiers.forEach((_, i) => pm.setColorAt(i, new T.Color([c1, c2, '#ffffff'][i % 3]!))); pm.frustumCulled = false; scene.add(pm);
  let don: Adieu | null = null, ph: 'attente' | 'marche' | 'fin' = 'attente', u = 0, elan = 0, somme = 0, mains = 0, arrive: (() => void) | null = null, tf = 0;
  return {
    scene, at: { lui: [0, 2.8, -8.6] as V3 }, vues: { allee: { t: [0, 1.7, -4.5], az: .05, el: .16, p: 6.2, l: 17 }, marche: { t: [0, 1.8, -3], az: .03, el: .12, p: 5, l: 13 }, fin: { t: [.45, 1.45, 4.3], az: .1, el: .07, p: 3.9, l: 8 }, tour: { t: [0, 1.6, 2.5], az: -.35, el: .14, p: 6, l: 14 } },
    regler(c, p) { don = c; if (p !== ph) { ph = p; tf = 0; } cadre.visible = c === 'cadre' && p !== 'attente'; micro.visible = c === 'micro' && p !== 'attente'; enfants.a.forEach((q) => { q.on = c === 'tour' && p === 'fin'; }); },
    taper() { mains = 1; elan = Math.min(1, elan + .2); }, bravos: () => Math.min(1, somme / (DUREE * .55)), quandArrive(f) { arrive = f; },
    update(dt, t) {
      tf += dt; mains = Math.max(0, mains - dt * 2.4); elan = Math.max(0, elan - dt * .26); if (ph === 'marche') { u = Math.min(1, u + dt / DUREE); somme += elan * dt; if (u >= 1 && arrive) { const f = arrive; arrive = null; f(); } }
      crowdU.uT.value = t; crowdU.uJump.value = lerp(crowdU.uJump.value, ph === 'attente' ? .06 : ph === 'marche' ? .12 + elan * .85 : .55, Math.min(1, dt * 4)); banderole.position.y = 3.05 + (ph === 'attente' ? 0 : Math.sin(t * 2) * .07);
      A.forEach((q, i) => { q.up = ph !== 'attente' && Math.sin(t * 6 + i) > (ph === 'marche' ? .1 - elan * .7 : -.2) ? 1 : 0; q.v = 0; const large = (i < 10 ? -1 : 1) * (ph === 'fin' && don === 'tour' ? 4.7 : 1.65); q.x += (large - q.x) * Math.min(1, dt * 1.6); }); gens.update(t);
      const z = lerp(-8.6, 4.1, smooth(u) * .35 + u * .65), marche = ph === 'marche' && u < 1, tour = ph === 'fin' && don === 'tour', a = tf * .55; lui.g.position.set(tour ? Math.sin(a) * 3.2 : 0, marche || tour ? Math.abs(Math.sin(t * 6)) * .06 : 0, tour ? 1 + Math.cos(a) * 3.1 : z); lui.g.rotation.y = tour ? a + Math.PI / 2 : ph === 'fin' && don === 'cadre' ? .15 : 0;
      const salue = (tour || marche) && Math.sin(t * .9) > -.3; lui.bras[0].rotation.set(salue ? -2.6 + Math.sin(t * 7) * .2 : marche ? Math.sin(t * 6) * .5 : -.1, 0, -.15); lui.bras[1].rotation.set(ph === 'fin' && don === 'cadre' ? -.9 : marche ? -Math.sin(t * 6) * .5 : -.08, 0, .1); lui.tete.rotation.set(ph === 'fin' && don === 'micro' ? .3 + Math.sin(t * .8) * .15 : -.05, marche ? Math.sin(t * .8) * .6 : ph === 'fin' ? .2 : 0, 0);
      if (enfants.a[0]!.on) { enfants.a.forEach((q, i) => { const k = a - .35 - i * .3; q.x = Math.sin(k) * 3.2; q.z = 1 + Math.cos(k) * 3.1; q.h = k + Math.PI / 2; q.v = 4; }); } enfants.update(t);
      if (ph === 'fin' && don === 'cadre') { cadre.scale.setScalar(.78); cadre.position.set(.5, 1.12, 4.75); cadre.rotation.y = .12; } else { cadre.position.set(.95, 1.35, 5.25); cadre.rotation.y = -.5; }
      moi.bras.forEach((q, i) => q.rotation.set(don === 'cadre' ? -1 : -1.05 - Math.abs(Math.sin(t * 6)) * .15, 0, (i ? -1 : 1) * (don === 'cadre' ? .1 : .3 - Math.abs(Math.sin(t * 6)) * .2))); moi.g.rotation.y = ph === 'fin' ? -1.1 : -2.6; moi.g.position.set(don === 'micro' ? 1.7 : 1.35, 0, 5.1 - (ph === 'fin' ? .8 : 0));
      pm.visible = ph !== 'attente' && (elan > .25 || ph === 'fin'); if (pm.visible) { papiers.forEach((q, i) => { q.y -= q.v * dt; if (q.y < 0) q.y = 7; O.position.set(q.x + Math.sin(t + q.p) * .3, q.y, q.z); O.rotation.set(t * 2 + q.p, t + q.p, 0); O.updateMatrix(); pm.setMatrixAt(i, O.matrix); }); pm.instanceMatrix.needsUpdate = true; }
    },
    liberer() { crowdU.uJump.value = 0; liberer(scene); },
  };
}
