/** La tribune vue de la pelouse, visage par visage : trouver celui qui crie, faire rasseoir ceux qui lancent, ou jouer devant personne. */
import { Builder, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export const PLACES_GRADINS = 35;
export interface EtatGradins { graine: number; mode: 'cri' | 'calme' | 'vide'; couleurs: [string, string]; club: string; moi: Quelquun; joueur?: Quelquun; maillot?: [string, string]; coupable?: number }
export interface MondeGradins extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { cherche: boolean; faux: number[]; trouve: boolean; debout: number[]; tombes: number; fini: boolean }) => void }
const COLS = 7;
export function creerGradins(e: EtatGradins): MondeGradins {
  const { scene, b, r } = plaine(e.graine, { ciel: '#b9d0db', portee: 12, sol: false }), [c1, c2] = e.couleurs, R0 = 5, pas = 1.12, siege = (i: number): V3 => { const l = Math.floor(i / COLS); return [(i % COLS - 3) * pas + (l % 2 ? .18 : -.18), .7 + l * .78, -3 - l * 1.15]; }; for (let i = 0; i < 8; i++) b.block(i % 2 ? '#5fa04a' : '#69ab53', -21 + i * 6, -.2, 8, 6, .2, 20); b.block('#b9b4a6', 0, -.16, -1.8, 40, .2, 2.4);
  for (let l = 0; l < R0; l++) { b.block(l % 2 ? '#a8a497' : '#b7b2a4', 0, 0, -3 - l * 1.15, 11.5, .7 + l * .78, 1.15); for (let k = 0; k < COLS; k++) { const [x, y, z] = siege(l * COLS + k); b.block(l % 2 ? c2 : c1, x, y, z - .42, .72, .62, .1); } } b.block('#2c343a', 0, 0, -9.1, 12.2, 6.6, .4).block('#454b57', 0, 6.6, -6.6, 13, .25, 6); for (const s of [-1, 1]) b.block('#8b949c', s * 5.8, 0, -4, .22, 6.6, .22); b.block('#e9ece8', 0, 1, -1.7, 12, .08, .08); for (let i = -5; i <= 5; i++) b.block('#e9ece8', i * 1.15, 0, -1.7, .08, 1.05, .08); scene.add(b.mesh()); poser(scene, textPlane(e.club.toUpperCase(), 6, .8, { bg: c1, fg: c2 }), 0, 7.35, -3.6);
  const gens = new People(PLACES_GRADINS + 2, r, 1.02, true); scene.add(gens.g); gens.a.forEach((q, i) => { if (i >= PLACES_GRADINS) { gens.dress(i, { shirt: '#f2a531', shorts: '#2b333a' }); q.on = false; return; } gens.dress(i, { shirt: [c1, c2, '#7a4c5e', '#4b6a7d', c1, '#8a7a4a', '#e4e0d4'][Math.floor(r() * 7)]! }); [q.x, q.y, q.z] = siege(i); q.on = e.mode !== 'vide'; });
  if (e.mode !== 'vide') for (let i = 0; i < PLACES_GRADINS; i++) { const [x, y, z] = siege(i), m = new T.Mesh(new T.BoxGeometry(1.08, 1.35, .3), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); m.position.set(x, y + 1.35, z + .1); m.userData.i = i; scene.add(m); }
  // Le cri : une forme rouge pleine de pointes, jamais un mot
  const forme = new T.Shape(); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, l = i % 2 ? .3 : .58; forme[i ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l); } const cri = new T.Mesh(new T.ShapeGeometry(forme), new T.MeshBasicMaterial({ color: '#d8332a', side: T.DoubleSide, depthTest: false, transparent: true })); cri.renderOrder = 6; cri.visible = false; scene.add(cri);
  const croix = Array.from({ length: 3 }, () => { const m = new Builder().add('box', '#24303a', 0, 0, 0, .5, .1, .05, 0, 0, .78).add('box', '#24303a', 0, 0, 0, .5, .1, .05, 0, 0, -.78).mesh(); m.visible = false; scene.add(m); return m; });
  const objets = Array.from({ length: 5 }, () => { const m = new Builder().add('cyl', '#f3efe4', 0, 0, 0, .2, .3, .2).add('cyl', c1, 0, 0, 0, .21, .1, .21).mesh(); m.visible = false; scene.add(m); return m; }), chute = Array.from({ length: 6 }, (_, i) => { const m = new Builder().add('cyl', '#f3efe4', 0, .12, 0, .22, .32, .22, 0, 1.4).mesh(); m.position.set(-2.6 + i * 1.05, 0, 1 + (i % 3) * .5); m.visible = false; scene.add(m); return m; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.1); poser(scene, moi.g, e.joueur ? 1.15 : 0, 0, .8, Math.PI); if (e.mode === 'calme') { moi.bras[1].add(new Builder().add('cyl', '#22282c', 0, -.72, .02, .08, .3, .08).add('ball', '#9aa3a8', 0, -.9, .02, .13, .13, .13).mesh()); } const lui = e.joueur ? personnage(e.joueur.traits, e.joueur.habit, e.maillot ?? e.couleurs) : null; if (lui) { lui.g.scale.setScalar(1.1); poser(scene, lui.g, 0, 0, 1.1, .35); }
  let R = { cherche: false, faux: [] as number[], trouve: false, debout: [] as number[], tombes: 0, fini: false }, tf = 0; const cp = e.coupable ?? 0, [cx, cy, cz] = siege(cp);
  return {
    scene, at: {}, vues: { large: { t: [0, 2.9, -4], az: 0, el: .12, p: 8.4, l: 17 }, joueur: { t: [.5, 1.35, .5], az: .25, el: .1, p: 4, l: 8.5 } }, viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.i !== undefined); return h ? h.object.userData.i as number : null; }, regler(x) { if (x.trouve && !R.trouve) tf = 0; R = x; },
    update(dt, t) {
      tf += dt; const c = t % 2.3, crie = R.cherche && !R.trouve && c < .42, entendu = R.cherche && !R.trouve && c < 1.25; cri.visible = crie; cri.position.set(cx + Math.sin(Math.floor(t / 2.3) * 5) * .3, cy + 2.25, cz + .5); cri.scale.setScalar(.7 + c * 1.1); cri.rotation.z = Math.floor(t / 2.3); R.faux.slice(0, 3).forEach((i, k) => { const [x, y, z] = siege(i); croix[k]!.visible = !R.trouve; croix[k]!.position.set(x, y + 2.2, z + .4); });
      gens.a.forEach((q, i) => {
        if (i >= PLACES_GRADINS) { q.on = R.trouve; const s = i - PLACES_GRADINS; q.x = cx + (s ? .75 : -.75) + Math.min(7, Math.max(0, tf - .5) * 1.7); q.y = cy; q.z = cz + .35; q.h = Math.PI / 2; q.v = 2; return; } const [x, y, z] = siege(i), d = Math.hypot(x - cx, (z - cz) * 1.2); q.y = y; q.z = z; q.h = 0; q.up = 0;
        if (e.mode === 'cri') { if (i === cp) { q.x = x + (R.trouve ? Math.min(7, Math.max(0, tf - .5) * 1.7) : 0); q.z = z + (R.trouve ? .35 : 0); q.h = R.trouve ? Math.PI / 2 : 0; q.v = R.trouve ? 2 : 0; q.on = !R.trouve || tf < 4.4; } else { if (entendu && d < 2.3) q.h = Math.atan2(cx - x, cz - z + .4) * .9; q.up = (R.trouve && tf > 1.6) || R.fini ? 1 : 0; } }
        if (e.mode === 'calme') q.up = R.debout.includes(i) ? 1 : R.fini && Math.sin(t * 2 + i) > .2 ? 1 : 0;
      }); gens.update(t); objets.forEach((m, k) => { const i = R.debout[k]; m.visible = i !== undefined; if (i !== undefined) { const [x, y, z] = siege(i); m.position.set(x + .35, y + 2.5 + Math.abs(Math.sin(t * 9)) * .3, z + .1); m.rotation.z = t * 5; } }); chute.forEach((m, i) => { m.visible = i < R.tombes; });
      moi.bras[1].rotation.x = e.mode === 'calme' ? -2.25 : e.mode === 'cri' && R.cherche && !R.trouve ? -1.5 : -.1; moi.bras[0].rotation.x = e.mode === 'calme' ? -1.2 + Math.sin(t * 4) * .3 : -.1; moi.g.rotation.y = lui && !R.cherche ? -1.25 : Math.PI; if (lui) { lui.g.rotation.y = R.cherche ? 2.6 : .6; lui.tete.rotation.x = R.fini ? -.05 : .3; lui.bras[0].rotation.x = R.fini ? -.4 : -.1; } moi.tete.rotation.x = lui && !R.cherche ? 0 : -.2; void moi;
    },
    liberer() { liberer(scene); },
  };
}
