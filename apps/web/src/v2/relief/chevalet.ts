/** L'ancien entraîneur, en face : son tableau est encore tourné vers vous. Il dessine, puis il vous voit et le retourne. */
import type { Plan } from '@president-fc/engine';
import { Builder, clamp, liberer, smooth, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatChevalet { graine: number; couleurs: [string, string]; eux: [string, string]; plan: Plan; lui: Pick<Quelquun, 'traits' | 'habit'>; joueurs: Pick<Quelquun, 'traits' | 'habit'>[] }
export interface MondeChevalet extends MondeSalle { vues: Record<string, Vue>; regler: (r: { depuis: number; cache: boolean; juste: boolean | null }) => void }
type P2 = [number, number];
/** Où sont leurs joueurs, et par où passent les flèches (le but à attaquer est en haut). */
const DESSINS: Record<Plan, { eux: P2[]; f: [P2, P2, number][] }> = {
  contre: { eux: [[.2, .8], [.4, .84], [.6, .84], [.8, .8], [.3, .7], [.5, .72], [.7, .7], [.5, .56]], f: [[[.6, .82], [.78, .2], .18], [[.5, .54], [.52, .16], -.1], [[.3, .68], [.2, .26], -.14]] },
  pressing: { eux: [[.16, .5], [.38, .54], [.62, .54], [.84, .5], [.26, .36], [.5, .38], [.74, .36], [.5, .24]], f: [[[.26, .34], [.22, .17], 0], [[.5, .36], [.42, .15], 0], [[.74, .34], [.78, .17], 0], [[.5, .22], [.56, .1], 0], [[.16, .48], [.08, .28], 0], [[.84, .48], [.92, .28], 0]] },
  arretes: { eux: [[.94, .05], [.42, .22], [.5, .26], [.58, .22], [.5, .17], [.66, .28], [.36, .3], [.5, .6]], f: [[[.93, .05], [.46, .13], .2], [[.42, .22], [.45, .13], 0], [[.58, .22], [.53, .13], 0], [[.36, .3], [.4, .16], 0]] },
};
export function creerChevalet(e: EtatChevalet): MondeChevalet {
  const { scene, b, r } = plaine(e.graine, { portee: 10 }), [c1, c2] = e.eux; haie(b, r, -9, 16); b.block('#fbfbf6', 0, .012, -2.6, 16, .012, .1).block('#8b949c', -2.7, 0, -1.9, 3, .06, .9).block('#9fc3d2', -2.7, 0, -2.35, 3, 1.9, .05).block('#d8dde0', -2.7, 1.9, -1.95, 3.1, .08, .95).block('#6d4c33', -2.7, .4, -2, 2.7, .09, .45); for (const x of [-4.1, -1.3]) b.block('#8b949c', x, 0, -1.9, .06, 1.9, .9); for (const s of [-1, 1]) b.block('#8a6240', .75 + s * .62, 0, -.3, .08, 1.15, .08, 0); b.block('#8a6240', .75, .5, -.3, 1.2, .07, .07); scene.add(b.mesh());
  const L = 640, H = 800, c = document.createElement('canvas'); c.width = L; c.height = H; const x = c.getContext('2d')!, tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const D = DESSINS[e.plan];
  const dessiner = (k: number) => {
    x.fillStyle = '#3f7d4c'; x.fillRect(0, 0, L, H); x.strokeStyle = '#eef4e6'; x.lineWidth = 6; x.strokeRect(22, 22, L - 44, H - 44); x.beginPath(); x.moveTo(22, H / 2); x.lineTo(L - 22, H / 2); x.stroke(); x.beginPath(); x.arc(L / 2, H / 2, 70, 0, 7); x.stroke(); for (const y of [22, H - 142]) x.strokeRect(L / 2 - 140, y, 280, 120);
    x.fillStyle = '#dfe5e8'; for (const [u, v] of [[.5, .06], [.25, .2], [.42, .17], [.58, .17], [.75, .2], [.35, .36], [.65, .36]] as P2[]) { x.beginPath(); x.arc(u * L, v * H, 17, 0, 7); x.fill(); } for (const [u, v] of D.eux) { x.fillStyle = c1; x.beginPath(); x.arc(u * L, v * H, 23, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = c2; x.stroke(); }
    const n = D.f.length; D.f.forEach(([a, z, q], i) => { const g = clamp(k * n - i); if (!g) return; const mx = (a[0] + z[0]) / 2 + q, my = (a[1] + z[1]) / 2; x.strokeStyle = '#ffe14d'; x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); let p: P2 = a, o: P2 = a; for (let s = 0; s <= 20 * g; s++) { const t = s / 20, u: P2 = [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * mx + t * t * z[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * my + t * t * z[1]]; if (s) x.lineTo(u[0] * L, u[1] * H); else x.moveTo(u[0] * L, u[1] * H); o = p; p = u; } x.stroke(); if (g >= 1) { const w = Math.atan2((p[1] - o[1]) * H, (p[0] - o[0]) * L); x.fillStyle = '#ffe14d'; x.save(); x.translate(p[0] * L, p[1] * H); x.rotate(w); x.beginPath(); x.moveTo(22, 0); x.lineTo(-14, -20); x.lineTo(-14, 20); x.fill(); x.restore(); } }); tx.needsUpdate = true;
  }; dessiner(0);
  const pan = new T.Group(); pan.add(new Builder().block('#d8b98a', 0, 0, 0, 1.76, 2.16, .07).mesh()); const f = new T.Mesh(new T.PlaneGeometry(1.62, 2.02), new T.MeshStandardMaterial({ map: tx, roughness: .8 })); f.position.set(0, 1.08, .041); pan.add(f); pan.add(new Builder().block('#a98a5c', 0, .2, -.045, 1.5, .08, .03).block('#a98a5c', 0, 1.85, -.045, 1.5, .08, .03).mesh()); poser(scene, pan, .75, .72, -.12, 0);
  const lui = personnage(e.lui.traits, e.lui.habit, e.eux); lui.g.scale.setScalar(1.18); poser(scene, lui.g, -.75, 0, .1, 1.2); lui.bras[1].add(new Builder().block('#ffe14d', 0, -.72, .08, .05, .24, .05).mesh()); const eux = e.joueurs.map((q, i) => { const g = personnage(q.traits, q.habit, e.eux, true); poser(scene, g.g, -3.6 + i * .85, 0, -1.95, .4); return g; });
  let R = { depuis: 0, cache: false, juste: null as boolean | null }, dernier = -1, a = 0;
  return {
    scene, at: {}, vues: { banc: { t: [.1, 1.62, -.4], az: 0, el: .1, p: 3.9, l: 9.5 } }, regler(q) { R = q; },
    update(dt, t) {
      const k = R.juste !== null ? 1 : clamp(R.depuis); if (k !== dernier) { dessiner(k); dernier = k; } a += clamp((R.cache && R.juste === null ? 1 : 0) - a, -dt * 1.8, dt * 1.8); pan.rotation.y = smooth(a) * Math.PI; const peint = !R.cache && R.juste === null;
      lui.g.rotation.y += ((peint ? 1.5 : .12) - lui.g.rotation.y) * Math.min(1, dt * 5); lui.bras[1].rotation.x = peint ? -1.7 + Math.sin(t * 5) * .28 : R.juste === true ? -.2 : -.5; lui.bras[0].rotation.x = R.juste === true ? -2.9 : -.1; lui.tete.rotation.set(R.juste === true ? .25 : 0, R.juste === null && !peint ? Math.sin(t * 1.3) * .12 : 0, R.juste === false ? Math.sin(t * 4) * .1 : 0); eux.forEach((q, i) => { q.tete.rotation.y = .5 + Math.sin(t * .8 + i * 2) * .3; });
    },
    liberer() { liberer(scene); },
  };
}
