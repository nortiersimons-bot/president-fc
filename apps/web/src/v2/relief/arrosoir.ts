/** L'été sec : le terrain jauni vu d'en haut, un tuyau, et le doigt qui rend le vert. */
import { Builder, hasard, liberer, T, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatArrosoir { graine: number; couleurs: [string, string]; citerne: boolean; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeArrosoir extends MondeSalle { vues: Record<string, Vue>; aller: (x: number, z: number, debut?: boolean) => void; part: () => number; regler: (r: { actif: boolean; eau: number }) => void }
const LX = 13, LZ = 19, NX = 26, NZ = 38;
export function creerArrosoir(e: EtatArrosoir): MondeArrosoir {
  const { scene, b } = plaine(e.graine, { ciel: '#dcebe9', portee: 30 }), r = hasard(e.graine), sec = new Float32Array(NX * NZ); for (let k = 0; k < 9; k++) { const cx = r() * NX, cz = r() * NZ, R = 4 + r() * 5; for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const d = Math.hypot(i - cx, j - cz) / R; if (d < 1) sec[j * NX + i] = Math.min(1, sec[j * NX + i]! + (1 - d) * 1.6); } } let total = 0; for (const s of sec) total += s;
  const c = document.createElement('canvas'); c.width = 416; c.height = 608; const g = c.getContext('2d')!, tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; const cw = 16; let sale = true;
  const dessiner = () => { for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const s = sec[j * NX + i]!, v = (Math.floor(j / 4) % 2 ? 6 : 0) + ((i * 7 + j * 13) % 5); g.fillStyle = `rgb(${Math.round(84 + v + s * 118)},${Math.round(150 + v + s * 26)},${Math.round(66 + s * 34)})`; g.fillRect(i * cw, j * cw, cw + 1, cw + 1); } g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; g.strokeRect(20, 20, 376, 568); g.beginPath(); g.moveTo(20, 304); g.lineTo(396, 304); g.stroke(); g.beginPath(); g.arc(208, 304, 58, 0, 7); g.stroke(); g.strokeRect(108, 20, 200, 84); g.strokeRect(108, 504, 200, 84); tex.needsUpdate = true; sale = false; }; dessiner();
  const sol = new T.Mesh(new T.PlaneGeometry(LX, LZ), new T.MeshStandardMaterial({ map: tex, roughness: 1 })); sol.rotation.x = -Math.PI / 2; sol.position.y = .04; sol.receiveShadow = true; scene.add(sol); but(b, 0, -LZ / 2 + .5, 0); but(b, 0, LZ / 2 - .5, Math.PI); if (e.citerne) b.add('cyl', '#3f7a5a', -LX / 2 - 1.2, .75, 1, 1.7, 1.5, 1.7).add('cyl', '#2f5a43', -LX / 2 - 1.2, 1.55, 1, .7, .12, .7); else b.block('#8d979b', -LX / 2 - 1, 0, 1, .16, 1, .16).block('#c8453a', -LX / 2 - 1, .95, 1, .34, .08, .08); scene.add(b.mesh());
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.25); poser(scene, moi.g, -3, 0, 6, Math.PI); moi.bras[1].add(new Builder().block('#2f8f4a', 0, -1.05, .1, .1, .1, .4).mesh()); const tuyau = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ color: '#2f8f4a', roughness: .6 })); scene.add(tuyau);
  const gouttes = new T.InstancedMesh(new T.SphereGeometry(.07, 5, 4), new T.MeshBasicMaterial({ color: '#d8f1ff' }), 60), M = new T.Matrix4(); gouttes.frustumCulled = false; scene.add(gouttes); const src: V3 = [-LX / 2 - 1, .3, 1]; let cx = 0, cz = 2, jet = 0, actif = false, eau = 1, tr = 9;
  return {
    scene, at: {}, vues: { haut: { t: [0, 0, .4], az: 0, el: 1.02, p: 15.4, l: 34 } }, part() { let s = 0; for (const x of sec) s += x; return total ? 1 - s / total : 1; }, regler(q) { actif = q.actif; eau = q.eau; },
    aller(x, z, debut) { if (!actif || eau <= 0) return; const X = Math.max(-LX / 2, Math.min(LX / 2, x)), Z = Math.max(-LZ / 2, Math.min(LZ / 2, z)), pas = debut ? 1 : Math.max(1, Math.min(60, Math.round(Math.hypot(X - cx, Z - cz) / .45))), ax = debut ? X : cx, az = debut ? Z : cz; jet = .35;
      // L'eau suit tout le trajet du doigt, même quand le téléphone n'en voit que quelques points
      for (let q = 1; q <= pas; q++) { cx = ax + (X - ax) * q / pas; cz = az + (Z - az) * q / pas; const i0 = ((cx + LX / 2) / LX) * NX, j0 = ((cz + LZ / 2) / LZ) * NZ; for (let j = Math.max(0, Math.floor(j0 - 4)); j < Math.min(NZ, j0 + 4); j++) for (let i = Math.max(0, Math.floor(i0 - 4)); i < Math.min(NX, i0 + 4); i++) { const d = Math.hypot(i - i0, j - j0); if (d < 3.6 && sec[j * NX + i]) { sec[j * NX + i] = Math.max(0, sec[j * NX + i]! - .34 * (1.2 - d / 3.6)); sale = true; } } } },
    update(dt, t) {
      jet -= dt; if (sale) dessiner(); const g0 = moi.g.position, dx = cx - g0.x, dz = cz + 2.6 - g0.z, k = Math.min(1, dt * 2.2); if (actif) { g0.x += dx * k; g0.z += dz * k; } g0.y = Math.hypot(dx, dz) > .4 && actif ? Math.abs(Math.sin(t * 9)) * .08 : 0; moi.g.rotation.y = Math.atan2(cx - g0.x, cz - g0.z); moi.bras[1].rotation.x = -1.35; moi.bras[0].rotation.x = -1;
      tr += dt; if (tr > .12) { tr = 0; const cb = new T.CatmullRomCurve3([new T.Vector3(...src), new T.Vector3((src[0] + g0.x) / 2, .08, Math.max(src[2], g0.z) + 1.6), new T.Vector3(g0.x + .3, .1, g0.z + .7), new T.Vector3(g0.x + .3, 1.1, g0.z)]); tuyau.geometry.dispose(); tuyau.geometry = new T.TubeGeometry(cb, 24, .07, 5); }
      for (let i = 0; i < 60; i++) { const u = (t * 1.6 + i / 60) % 1, a = i * 2.4, s = jet > 0 ? 1 : 0; M.makeScale(s, s, s); M.setPosition(g0.x + (cx - g0.x) * u + Math.cos(a) * u * 1.1, 1.4 + Math.sin(u * Math.PI) * 1.3 - u * 1.35, g0.z + (cz - g0.z) * u + Math.sin(a) * u * 1.1); gouttes.setMatrixAt(i, M); } gouttes.instanceMatrix.needsUpdate = true;
    },
    liberer() { liberer(scene); },
  };
}
