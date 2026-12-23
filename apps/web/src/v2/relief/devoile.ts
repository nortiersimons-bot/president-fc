/** La tribune et son nouveau nom, sous un drap : le vieux monsieur devant, le village autour, et une corde à tirer. */
import { Builder, clair, hasard, liberer, People, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, MANTEAUX, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatDevoile { graine: number; couleurs: [string, string]; noms: string[]; heros: Pick<Quelquun, 'traits' | 'habit'>[]; moi: Pick<Quelquun, 'traits' | 'habit'>; /** Déjà nommée : pas de drap. */ nu: boolean }
export interface MondeDevoile extends MondeSalle { vues: Record<string, Vue>; regler: (r: { qui: number; tire: number }) => void }
export function creerDevoile(e: EtatDevoile): MondeDevoile {
  const { scene, b, r } = plaine(e.graine, { portee: 11 }), h = hasard(e.graine), [c1, c2] = e.couleurs; haie(b, r, -12, 20); b.block('#b9b4a6', 0, 0, -.8, 14, .06, 6);
  for (let i = 0; i < 5; i++) { b.block('#a8a294', 0, i * .5, -4.2 - i * .75, 11, .5, .8); for (let k = 0; k < 15; k++) b.block(k % 5 === 2 ? c2 : c1, -4.9 + k * .7, .5 + i * .5, -4.2 - i * .75, .5, .34, .1); } b.block('#8b949c', -5.3, 0, -3.7, .2, 5, .2).block('#8b949c', 5.3, 0, -3.7, .2, 5, .2).block('#454b57', 0, 5, -5.4, 11.8, .22, 4.6).block('#5a6370', 0, 3.42, -3.62, 10.8, 1.58, .16).block('#8b949c', 0, 3.36, -3.58, 10.9, .1, .22).block('#8b949c', 0, 4.96, -3.58, 10.9, .1, .22); scene.add(b.mesh());
  const panneaux = e.noms.map((n) => { const g = new T.Group(), a = textPlane('TRIBUNE', 1.7, .4, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), p = textPlane(n.toUpperCase(), 4.5, .78, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); g.add(new Builder().block(c1, 0, -.72, -.05, 4.8, 1.42, .06).block(c2, 0, -.78, -.05, 4.8, .07, .08).mesh()); a.position.set(0, .43, 0); p.position.set(0, -.2, 0); g.add(a, p); g.visible = false; poser(scene, g, 0, 4.2, -3.46); return g; });
  const N = 14, geo = new T.PlaneGeometry(5.1, 1.75, N, 6), drap = new T.Mesh(geo, new T.MeshStandardMaterial({ color: '#f4efe0', roughness: .95, side: T.DoubleSide })); drap.castShadow = true; poser(scene, drap, 0, 4.2, -3.2); const base = Float32Array.from(geo.attributes.position!.array); drap.visible = !e.nu;
  const corde = new Builder().block('#d9b98a', 0, -2.3, 0, .05, 2.3, .05).add('ball', '#c8322b', 0, -2.34, 0, .2, .26, .2).mesh(); poser(scene, corde, 1.95, 3.45, -3.1); corde.visible = !e.nu;
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.25); poser(scene, moi.g, 1.55, .06, -2.75, -.35); const heros = e.heros.map((q) => { const g = personnage(q.traits, q.habit, e.couleurs); g.g.scale.setScalar(1.2); poser(scene, g.g, -.55, .06, -1.7, .25); g.g.visible = false; return g; });
  const gens = new People(12, h, 1.15, true); gens.a.forEach((q, i) => { gens.dress(i, { shirt: MANTEAUX[i % 6]!, hair: i % 3 ? '#4a3a2c' : '#d9d5cc' }); const s = i % 2 ? 1 : -1; q.x = s * (2.35 + (i >> 1) * .52); q.z = -2.2 + (i >> 1) * .42 + h() * .3; q.h = Math.PI - s * -.5; }); scene.add(gens.g); let R = { qui: 0, tire: 0 }, chute = 0, tj = 0;
  return {
    scene, at: {}, vues: { plaque: { t: [0, 2.75, -3], az: .06, el: .06, p: 5.4, l: 12 } }, regler(q) { R = q; },
    update(dt, t) {
      const lache = R.tire >= 1; chute = lache ? Math.min(1.6, chute + dt) : 0; if (lache || e.nu) tj += dt; panneaux.forEach((g, i) => { g.visible = i === R.qui && (e.nu || lache); }); heros.forEach((q, i) => { const on = i === R.qui; q.g.visible = on; const emu = lache || e.nu; q.tete.rotation.set(emu ? -.35 : Math.sin(t) * .05, emu ? 2.4 * Math.min(1, tj * 1.5) : Math.sin(t * .8) * .2, 0); q.bras[1].rotation.x = emu && tj > 1.2 ? -2.3 : -.1; });
      const p = geo.attributes.position!, tir = Math.min(1, R.tire); for (let i = 0; i < p.count; i++) { const x = base[i * 3]!, y = base[i * 3 + 1]!, k = (x + 2.55) / 5.1; p.setXYZ(i, x + tir * .25 * k * (y < 0 ? 1 : .2), y - tir * k * .5 * (y > 0 ? 1 : .7), Math.sin(x * 3.2 + t * 1.6) * .05 + Math.sin(x * 7) * .03 + tir * k * .25); } p.needsUpdate = true; geo.computeVertexNormals(); drap.position.y = 4.2 - chute * chute * 4.6; drap.rotation.x = chute * .9; drap.position.z = -3.2 + chute * .5; drap.visible = !e.nu && drap.position.y > .1;
      corde.position.y = 3.45 - tir * .45 - (lache ? chute * 2 : 0); corde.visible = !e.nu && chute < 1; moi.bras[1].rotation.x = lache ? -.2 : -2.4 + tir * .9; gens.a.forEach((q, i) => { q.up = lache && Math.sin(tj * 8 + i) > 0 ? 1 : 0; q.y = q.up * .1; }); gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
