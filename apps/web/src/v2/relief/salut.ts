/** Devant la tribune après le coup de sifflet : les joueurs en ligne, le président au milieu, et ceux d'en haut qui chantent ou sifflent. */
import { Builder, clamp, crowd, crowdU, hasard, lerp, liberer, melange, People, T, textPlane, type V3 } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser } from './salles.ts';
import type { MondeSoiree, Quelquun } from './soirees.ts';

export interface EtatSalut { graine: number; couleurs: [string, string]; club: string; moi: Quelquun; joueurs: { peau: string; cheveux: string }[]; public: number; soir: boolean; pro: boolean }
export interface MondeSalut extends MondeSoiree { taper: () => void; seuls: (sansMoi: boolean) => void }

/** Réponses : 0 chants, 1 bravos, 2 silence, 3 sifflets, 4 plus personne sur la pelouse. */
export function creerSalut(e: EtatSalut): MondeSalut {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1, c2] = e.couleurs, rangs = e.pro ? 11 : 6, L = e.pro ? 46 : 34, ciel = e.soir ? '#0e1729' : '#a9c4d2';
  scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 40, 95);
  const sol = new T.HemisphereLight(e.soir ? '#c3d0ea' : '#e6f0f5', '#4d6339', e.soir ? 1.1 : 1.5), jour = new T.DirectionalLight(e.soir ? '#eef3ff' : '#fff0d2', e.soir ? 2.1 : 2.6); jour.position.set(-12, 22, 18); jour.castShadow = true; jour.shadow.mapSize.set(1024, 1024); Object.assign(jour.shadow.camera, { left: -24, right: 24, top: 18, bottom: -14, far: 60 }); scene.add(sol, jour);
  for (let i = 0; i < 12; i++) b.block(i % 2 ? '#4f8a3a' : '#5a9743', -44 + i * 8, -.1, 4, 8, .1, 40);
  b.block('#f4f3ea', 0, 0, -4.6, 90, .02, .16).block('#b9b4a6', 0, -.05, -8.2, 90, .08, 6);
  // La main courante et les panneaux
  for (let i = 0; i < 13; i++) { const x = -L / 2 + i * (L / 12); b.block('#e9ece8', x, 0, -7, .1, 1.05, .1); } b.block('#e9ece8', 0, 1.02, -7, L, .09, .09);
  for (let i = 0; i < 6; i++) b.block([c1, '#f3efe4', c2][i % 3]!, -L / 2 + (i + .5) * (L / 6), .1, -6.9, L / 6 - .3, .7, .06);
  const places: T.Vector3[] = [];
  for (let k = 0; k < rangs; k++) { const y = .35 + k * .62, z = -9 - k * 1.15; b.block(k % 2 ? '#a8a497' : '#b7b2a4', 0, 0, z, L, y, 1.15); for (let i = 0; i < L / 1.05; i++) if (r() < e.public) places.push(new T.Vector3(-L / 2 + .6 + i * 1.05 + (r() - .5) * .25, y, z + .1)); }
  const zt = -9 - rangs * 1.15, ht = .35 + rangs * .62 + 4.2; b.block(melange(c1, '#1a1a1a', .25), 0, 0, zt - .4, L + 1, ht, .5).block('#454b57', 0, ht, zt + 4, L + 2, .3, 10); for (let i = 0; i < 5; i++) b.block('#8b949c', -L / 2 + i * (L / 4), 0, zt + 7.6, .3, ht, .3);
  scene.add(b.mesh()); const foule = crowd(places, e.couleurs, r, 1.5); foule.fill(places.length); scene.add(foule.g);
  poser(scene, textPlane(e.club.toUpperCase(), L * .5, 1.3, { bg: c1, fg: c2 }), 0, ht + .85, zt + 9.05);
  // Des drapeaux que l'on agite quand cela chante
  const drapeaux = Array.from({ length: 7 }, (_, i) => { const g = new T.Group(), m = new Builder().block('#d8d2c2', 0, 0, 0, .07, 3, .07).block(i % 2 ? c2 : c1, .85, 1.9, 0, 1.6, .55, .04).block(i % 2 ? c1 : c2, .85, 2.45, 0, 1.6, .55, .04).mesh(); g.add(m); const p = places[Math.floor(r() * places.length)] ?? new T.Vector3(); poser(scene, g, p.x, p.y + 1.2, p.z); return g; });
  const gens = new People(11, r, 1.12), P = gens.a; scene.add(gens.g);
  const place = (i: number) => (i - 5) * 1.35 + (i >= 6 ? .7 : i < 5 ? -.7 : 0);
  P.forEach((q, i) => { const j = e.joueurs[i % Math.max(1, e.joueurs.length)]; gens.dress(i, { shirt: i ? c1 : '#3fa968', shorts: c2, socks: c1, ...(j ? { skin: j.peau, hair: j.cheveux } : {}) }); q.on = i !== 5; q.x = place(i); q.z = .6 + Math.abs(i - 5) * .12; q.h = Math.PI; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.12); poser(scene, moi.g, 0, 0, .4, Math.PI);
  let n: number | null = null, tn = 0, elan = 0, mains = 0, sansMoi = false;
  return {
    scene, at: { haut: [0, 6.5, -11] as V3 }, vues: { salle: { t: [0, 2.6, -5], az: .16, el: .17, p: 13, l: 22 }, reponse: { t: [0, 3.5, -8], az: -.1, el: .1, p: 12, l: 21 } },
    jouer(k) { if (k !== n) { n = k; tn = 0; } }, seuls(v) { sansMoi = v; }, taper() { mains = 1; elan = Math.min(1, elan + .34); },
    update(dt, t) {
      tn += dt; mains = Math.max(0, mains - dt * 2.6); elan = Math.max(0, elan - dt * .22);
      crowdU.uT.value = t; const but = n === 0 ? .85 : n === 1 ? .28 : n === null ? elan * .7 : .02; crowdU.uJump.value = lerp(crowdU.uJump.value, but, Math.min(1, dt * 4));
      drapeaux.forEach((g, i) => { g.visible = n === 0 || n === 1; g.rotation.z = Math.sin(t * 3.2 + i) * (n === 0 ? .6 : .25); });
      const part = n === 4 ? clamp(tn / 3) : 0;
      P.forEach((q, i) => { if (i === 5) return; q.up = (n === null ? mains > .15 : n === 0 || (n === 1 && Math.sin(t * 1.4 + i) > -.2)) ? 1 : 0; q.v = part && part < 1 ? 5 : 0; q.h = part ? 0 : Math.PI; q.z = .6 + Math.abs(i - 5) * .12 + part * 16; q.on = part < 1; });
      gens.update(t);
      moi.g.visible = !sansMoi && part < 1; moi.g.position.z = .4 + part * 16; moi.g.rotation.y = part ? 0 : Math.PI;
      const leve = n === 0 || n === 1 ? 1 : n === null ? mains : n === 3 ? .35 : .5;
      moi.bras.forEach((a, k) => a.rotation.set(-2.7 * leve, 0, (k ? 1 : -1) * (.1 + .35 * (1 - Math.abs(Math.sin(t * 6))) * leve))); moi.tete.rotation.x = n === 3 ? .15 : -.1;
    },
    liberer() { crowdU.uJump.value = 0; liberer(scene); },
  } as MondeSalut;
}
