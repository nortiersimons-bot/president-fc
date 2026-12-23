/** Le parking vu d'en haut, un dimanche de juin : des tables pliantes, des allées, et la poussette qui doit passer. */
import { Builder, clair, hasard, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatEtals { graine: number; couleurs: [string, string]; cols: number; rangs: number; entree: number; /** Le jour même : la foule est là. */ jour: boolean; pluie: boolean; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeEtals extends MondeSalle { vues: Record<string, Vue>; case: (x: number, z: number) => number | null; ou: (i: number) => V3; regler: (r: { places: number[]; bons: number[]; ici: number | null; trouve: 'club' | 'autre' | null }) => void }
const L = 1.55, P = 1.5, TOILES = ['#d9574a', '#3f8fc4', '#e2a93b', '#5e9a5a', '#a56aa0', '#e8e4da'];
export function creerEtals(e: EtatEtals): MondeEtals {
  const { scene, b, r } = plaine(e.graine, { sol: false, ciel: e.pluie ? '#aebcc4' : '#bfe0ee' }), [c1, c2] = e.couleurs, W = e.cols * L, D = e.rangs * P, cx = (i: number) => -W / 2 + ((i % e.cols) + .5) * L, cz = (i: number) => D / 2 - (Math.floor(i / e.cols) + .5) * P;
  b.block('#76a354', 0, -.16, 0, 70, .12, 60).block('#8b908d', 0, -.1, 0, W + .7, .1, D + .7).block('#8b908d', cx(e.entree), -.1, D / 2 + 3, L + .5, .1, 6); for (let i = 0; i <= e.cols; i++) b.block('#e9ebe4', -W / 2 + i * L, .001, 0, .05, .01, D); for (let i = 0; i <= e.rangs; i++) b.block('#c9cdc6', 0, .001, -D / 2 + i * P, W, .01, .03);
  haie(b, r, -D / 2 - 2.6, 14); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.add('ball', ['#4f8f45', '#5a9a4a'][k % 2]!, s * (W / 2 + 2.2 + r()), 1, -D / 2 + k * 3, 2, 2.2 + r(), 2); for (const s of [-1, 1]) b.block(c1, cx(e.entree) + s * (L / 2 + .12), 0, D / 2 + .5, .14, 2.3, .14);
  scene.add(b.mesh()); const mot = textPlane('BROCANTE', L + .3, .46, { bg: c1, fg: clair(c1) ? '#16201a' : c2 }); mot.position.set(cx(e.entree), 2.35, D / 2 + .52); scene.add(mot);
  const n = e.cols * e.rangs, g = hasard(e.graine + 9), faire = (ferme: boolean, i: number) => { const q = new Builder(), t = TOILES[(i * 5 + e.graine) % 6]!; if (ferme) { q.block('#8d6f5a', 0, 0, 0, 1.1, .5, .6).block('#d9443a', 0, .5, 0, 1.15, .05, .65); return q.mesh(); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) q.block('#e9e9e4', sx * .6, 0, sz * .48, .05, 1.42, .05); q.add('prism', t, 0, 1.58, 0, 1.4, .36, 1.16).block('#ffffff', 0, 1.36, .56, 1.38, .09, .03).block('#c9a777', 0, .5, .12, 1.2, .06, .62); for (const sx of [-1, 1]) q.block('#8d6f5a', sx * .5, 0, .12, .05, .5, .5); for (let k = 0; k < 8; k++) q.add((['box', 'ball', 'cyl', 'cone'] as const)[Math.floor(g() * 4)]!, ['#d9574a', '#e8d08a', '#3f8fc4', '#7a4a2c', '#f4f2ea', '#5e9a5a'][Math.floor(g() * 6)]!, -.5 + (k % 4) * .33, .66, k < 4 ? 0 : .26, .14 + g() * .1, .16 + g() * .14, .14 + g() * .08); return q.mesh(); };
  const ouverts = Array.from({ length: n }, (_, i) => { const m = faire(false, i); m.visible = false; poser(scene, m, cx(i), 0, cz(i)); return m; }), fermes = Array.from({ length: n }, (_, i) => { const m = faire(true, i); m.visible = false; poser(scene, m, cx(i), 0, cz(i)); return m; }), ts = Array.from({ length: n }, () => 9);
  const foule = new People(e.jour ? 30 : 0, r, .62, true); if (e.jour) scene.add(foule.g); foule.a.forEach((q, i) => { foule.dress(i, { shirt: i % 7 === 0 ? c1 : TOILES[i % 6]!, shorts: i % 2 ? '#3a4a5c' : '#c9b48a' }); q.on = true; q.taille = i % 6 === 5 ? .66 : 1; q.x = cx(e.entree); q.z = D / 2 + 1 + (i % 6) * .6; q.wait = i * .12; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(.72); poser(scene, moi.g, cx(e.entree) + .1, 0, D / 2 + 1.1, Math.PI); const objet = new Builder().block('#e8c36a', 0, 0, 0, .34, .3, .12).block(c1, 0, .06, .065, .22, .18, .01).mesh(); objet.visible = false; scene.add(objet);
  const gouttes = new Builder(); if (e.pluie) for (let i = 0; i < 90; i++) gouttes.block('#dfeaf0', (r() - .5) * 13, r() * 6, (r() - .5) * 12, .015, .4, .015); const pl = gouttes.mesh(); pl.castShadow = false; if (e.pluie) scene.add(pl);
  let R = { places: [] as number[], bons: [] as number[], ici: null as number | null, trouve: null as 'club' | 'autre' | null }, tt = 9; const voisins = (i: number) => { const x = i % e.cols, y = Math.floor(i / e.cols); return [x > 0 ? i - 1 : -1, x < e.cols - 1 ? i + 1 : -1, y > 0 ? i - e.cols : -1, y < e.rangs - 1 ? i + e.cols : -1].filter((k) => k >= 0); }, ou = foule.a.map(() => e.entree), libre = (i: number) => !R.places.includes(i);
  return {
    scene, at: {}, vues: { plan: { t: [0, 0, -.9], az: 0, el: .98, p: W + 1.1, l: W * 2 + 2.4 }, stand: { t: [0, .7, 0], az: .1, el: .3, p: 3.6, l: 7 } },
    case(x, z) { const a = Math.floor((x + W / 2) / L), c = Math.floor((D / 2 - z) / P); return a < 0 || c < 0 || a >= e.cols || c >= e.rangs ? null : c * e.cols + a; }, ou: (i) => [cx(i), 1.95, cz(i)],
    regler(q) { q.places.forEach((i) => { if (!R.places.includes(i)) ts[i] = 0; }); if (q.trouve !== R.trouve) tt = 0; R = { ...q, places: [...q.places] }; },
    update(dt, t) {
      tt += dt; for (let i = 0; i < n; i++) { ts[i]! += dt; const p = R.places.includes(i), ok = R.bons.includes(i), k = Math.min(1, ts[i]! * 5), s = k + Math.sin(k * Math.PI) * .16; ouverts[i]!.visible = p && ok; fermes[i]!.visible = p && !ok; ouverts[i]!.scale.setScalar(s); fermes[i]!.scale.setScalar(s); }
      foule.a.forEach((q, i) => { if (q.wait > 0) { q.wait -= dt; q.v = 0; return; } if (q.tx === undefined) { const l = voisins(ou[i]!).filter(libre); ou[i] = l.length ? l[Math.floor(r() * l.length)]! : ou[i]!; q.tx = cx(ou[i]!) + (r() - .5) * .8; q.tz = cz(ou[i]!) + (r() - .5) * .7; } const dx = q.tx - q.x, dz = q.tz! - q.z, d = Math.hypot(dx, dz), pas = dt * 1.1; if (d <= pas) { delete q.tx; q.wait = r() < .5 ? 1 + r() * 3 : 0; if (q.wait) q.h = r() * 6.3; return; } q.x += (dx / d) * pas; q.z += (dz / d) * pas; q.h = Math.atan2(dx, dz); q.v = 2; }); if (e.jour) foule.update(t);
      const bx = R.ici === null ? cx(e.entree) + .1 : cx(R.ici) + .5, bz = R.ici === null ? D / 2 + 1.1 : cz(R.ici) + .95, dx = bx - moi.g.position.x, dz = bz - moi.g.position.z, d = Math.hypot(dx, dz), pas = Math.min(d, dt * 6); if (d > .02) { moi.g.position.x += (dx / d) * pas; moi.g.position.z += (dz / d) * pas; moi.g.rotation.y = Math.atan2(dx, dz); } else moi.g.rotation.y = R.trouve ? .3 : Math.PI + .3; moi.bras.forEach((m) => { m.rotation.x = R.trouve ? -2.7 : -.3; }); objet.visible = !!R.trouve; objet.position.set(moi.g.position.x, 1.5 + Math.min(.12, tt * .2), moi.g.position.z + .16); objet.rotation.y = R.trouve === 'club' ? t * 1.6 : 0;
      if (e.pluie) { pl.position.y = -((t * 7) % 3); }
    },
    liberer() { liberer(scene); },
  };
}
