/** Le tapis synthétique vu d'en haut : les grains noirs s'en vont sous la brosse du petit tracteur que suit le doigt. */
import { Builder, clamp, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, plaine } from './pre.ts';
import type { MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatBrosse { graine: number; couleurs: [string, string]; moi: Quelquun }
export interface MondeBrosse extends MondeSalle { vues: Record<string, Vue>; aller: (x: number, z: number, debut: boolean) => void; part: () => number; regler: (r: { actif: boolean; matiere: 'liege' | 'sans' | null }) => void }
const LX = 12, LZ = 17, NX = 24, NZ = 34;
export function creerBrosse(e: EtatBrosse): MondeBrosse {
  const { scene, b } = plaine(e.graine, { ciel: '#d3e6ea', portee: 26 }), fait = new Float32Array(NX * NZ), c = document.createElement('canvas'); c.width = 384; c.height = 544; const g = c.getContext('2d')!, tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4; let sale = true, actif = false, matiere: 'liege' | 'sans' | null = null;
  const dessiner = () => {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const f = fait[j * NX + i]!, v = (Math.floor(j / 4) % 2 ? 7 : 0); g.fillStyle = f > .5 ? `rgb(${58 + v},${158 + v},${74})` : `rgb(${50 + v},${98 + v},${52})`; g.fillRect(i * 16, j * 16, 17, 17); for (let k = 0; k < 5; k++) { const a = (i * 7 + j * 13 + k * 29) % 14, q = (i * 11 + j * 5 + k * 17) % 14; if (f > .5) { if (matiere !== 'liege') continue; g.fillStyle = k % 2 ? '#c99a5c' : '#b58648'; } else g.fillStyle = '#17191b'; g.fillRect(i * 16 + a, j * 16 + q, 3, 3); } }
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(16, 16, 352, 512); g.beginPath(); g.moveTo(16, 272); g.lineTo(368, 272); g.stroke(); g.beginPath(); g.arc(192, 272, 54, 0, 7); g.stroke(); g.strokeRect(100, 16, 184, 76); g.strokeRect(100, 452, 184, 76); tex.needsUpdate = true; sale = false;
  };
  const sol = new T.Mesh(new T.PlaneGeometry(LX, LZ), new T.MeshStandardMaterial({ map: tex, roughness: 1 })); sol.rotation.x = -Math.PI / 2; sol.position.y = .04; sol.receiveShadow = true; scene.add(sol); but(b, 0, -LZ / 2 + .5, 0); but(b, 0, LZ / 2 - .5, Math.PI); for (let i = 0; i < 5; i++) b.block(i % 2 ? '#e8e0c8' : '#d8cdae', 7.3 + (i % 2) * .8, 0, -5 + i * 1.3, .9, .75, .9, i * .3); scene.add(b.mesh());
  const tr = new T.Group(), M = new Builder().block(e.couleurs[0], 0, .35, .55, .9, .5, 1.1).block('#20242a', 0, .3, -.35, 1, .2, .9).block('#30363b', 0, .85, .95, .5, .06, .06).add('cyl', '#1c1f22', 0, .9, .35, .06, .5, .06, 0, .4); for (const s of [-1, 1]) M.add('cyl', '#1c1f22', s * .58, .38, -.35, .76, .26, .76, 0, 0, Math.PI / 2).add('cyl', '#1c1f22', s * .5, .26, .8, .5, .2, .5, 0, 0, Math.PI / 2).add('cyl', '#ffc72c', s * .6, .38, -.35, .3, .28, .3, 0, 0, Math.PI / 2); M.block('#5b3a22', 0, .16, -1.35, 2.1, .14, .3).block('#e0b25a', 0, 0, -1.35, 2.1, .17, .22).block('#30363b', 0, .3, -1, .1, .08, .7); tr.add(M.mesh()); const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs, true); moi.g.scale.setScalar(1.05); moi.g.position.set(0, -.02, -.45); moi.bras[0].rotation.x = moi.bras[1].rotation.x = -1.1; tr.add(moi.g); tr.scale.setScalar(1.12); tr.position.set(0, 0, 5); tr.rotation.y = Math.PI; scene.add(tr);
  const but0 = new T.Vector3(0, 0, 5); let roule = 0;
  return {
    scene, at: {}, vues: { haut: { t: [0, 0, .3], az: 0, el: 1, p: 14.6, l: 32 }, bord: { t: [0, .6, 5], az: .5, el: .42, p: 5.4, l: 11 } }, part() { let s = 0; for (const x of fait) s += x > .5 ? 1 : 0; return s / fait.length; },
    regler(x) { actif = x.actif; if (matiere !== x.matiere) { matiere = x.matiere; sale = true; } }, aller(x, z) { if (actif) but0.set(clamp(x, -LX / 2 + .4, LX / 2 - .4), 0, clamp(z, -LZ / 2 + .2, LZ / 2 - .2)); },
    update(dt, t) {
      if (actif) { const p = tr.position, dx = but0.x - p.x, dz = but0.z - p.z, d = Math.hypot(dx, dz), v = Math.min(d, dt * 13), n = Math.max(1, Math.ceil(v / .2)); if (d > .15) { const veut = Math.atan2(dx, dz); let a = veut - tr.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); tr.rotation.y += a * Math.min(1, dt * 11); roule = .2; }
        for (let q = 1; q <= n; q++) { const X = p.x + (dx / (d || 1)) * v * q / n, Z = p.z + (dz / (d || 1)) * v * q / n, i0 = ((X + LX / 2) / LX) * NX, j0 = ((Z + LZ / 2) / LZ) * NZ; for (let j = Math.max(0, Math.floor(j0 - 3)); j < Math.min(NZ, j0 + 3); j++) for (let i = Math.max(0, Math.floor(i0 - 3)); i < Math.min(NX, i0 + 3); i++) if (!fait[j * NX + i] && Math.hypot(i + .5 - i0, j + .5 - j0) < 2.7) { fait[j * NX + i] = 1; sale = true; } } p.x += (dx / (d || 1)) * v; p.z += (dz / (d || 1)) * v; }
      roule = Math.max(0, roule - dt); tr.position.y = roule ? Math.abs(Math.sin(t * 24)) * .03 : 0; moi.tete.rotation.y = Math.sin(t) * .2; if (sale) dessiner();
    },
    liberer() { liberer(scene); },
  };
}
