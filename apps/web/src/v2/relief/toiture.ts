/** Le toit de la buvette, le soleil qui passe, et l'ombre de la cheminée qu'il faut éviter. */
import { Builder, liberer, T, type V3, type Vue } from './kit.ts';
import { haie, plaine } from './pre.ts';
import type { MondeSalle } from './salles.ts';

export interface EtatToiture { graine: number; couleurs: [string, string]; nom: string; cheminee: [number, number]; fenetre: [number, number]; arbre: 1 | -1 }
export interface MondeToiture extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { cases: number[]; heure: number | null }) => void }
const NX = 8, NY = 3, LX = 8, LY = 4.2, PX = 56;
export function creerToiture(e: EtatToiture, ombre: (x: number, y: number, h: number) => boolean): MondeToiture {
  const { scene, b, r } = plaine(e.graine, { ciel: '#cfe6f0', portee: 14 }), [c1] = e.couleurs, inc = .82, y0 = 2.7, z0 = 2.2;
  b.block('#b0734f', 0, 0, -.3, 7.6, y0 + .1, 4.4).block(c1, 0, y0 - .42, 1.95, 7.7, .3, .08).block('#3a2a20', -1.2, 0, 1.92, 1, 2, .06).block('#8fb7c6', 1.3, .9, 1.92, 2.6, 1, .06).block('#fbfbf6', 1.3, 1.36, 1.96, 2.6, .06, .04); haie(b, r, -9, 17); const ax = e.arbre * 5.1; b.add('cyl', '#6d4c33', ax, 1.7, 1.6, .42, 3.4, .42); for (const [x, y, z, s] of [[0, 4.3, 0, 2.2], [.6, 5, .2, 1.7], [-.5, 5.1, -.2, 1.6], [.1, 5.9, 0, 1.5]] as const) b.add('ball', ['#4d7a3a', '#5b8a44', '#446f35'][Math.round(y * 3) % 3]!, ax + x, y, 1.6 + z, s, s * .9, s); scene.add(b.mesh());
  const toit = new T.Group(); toit.position.set(0, y0, z0); toit.rotation.x = inc - Math.PI / 2; scene.add(toit);
  const c = document.createElement('canvas'); c.width = NX * PX; c.height = Math.round((LY / LX) * NX * PX); const g = c.getContext('2d')!, tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const plan = new T.Mesh(new T.PlaneGeometry(LX, LY), new T.MeshStandardMaterial({ map: tex, roughness: .7, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .22 })); plan.position.set(0, LY / 2, .04); toit.add(plan); const q = new Builder(); q.add('box', '#5d3329', 0, LY / 2, -.06, LX + .5, LY + .3, .16).add('box', '#8d979b', 0, -.12, .05, LX + .6, .12, .18); toit.add(q.mesh());
  const pose = (i: [number, number]): V3 => [-LX / 2 + (i[0] + .5) * (LX / NX), (i[1] + .5) * (LY / NY), 0]; const [hx, hy] = pose(e.cheminee), [fx, fy] = pose(e.fenetre), ch = new T.Group(), qb = new Builder(); qb.block('#9d5b45', 0, -.5, 0, .5, 1.7, .5).block('#c9c2b4', 0, 1.2, 0, .62, .12, .62).add('cyl', '#7d3a30', 0, 1.46, 0, .22, .3, .22); ch.add(qb.mesh()); ch.position.set(hx, hy, 0); ch.rotation.x = Math.PI / 2 - inc; toit.add(ch); const f = new Builder(); f.add('box', '#fbfbf6', fx, fy, .08, .78, 1.05, .12).add('box', '#8fc4d8', fx, fy, .15, .62, .88, .03); toit.add(f.mesh());
  const soleil = new T.Mesh(new T.SphereGeometry(.62, 18, 12), new T.MeshBasicMaterial({ color: '#ffd84a', fog: false })), halo = new T.Mesh(new T.SphereGeometry(1, 18, 12), new T.MeshBasicMaterial({ color: '#fff0b0', transparent: true, opacity: .4, fog: false, depthWrite: false })); scene.add(soleil, halo);
  let cases: number[] = [], heure: number | null = null, h = -4, vu = '', pop = -1, tp = 9;
  const dessiner = () => {
    const cy = c.height / NY; g.fillStyle = '#8a4a3b'; g.fillRect(0, 0, c.width, c.height); for (let j = 0; j < 14; j++) { g.fillStyle = j % 2 ? '#94513f' : '#814436'; g.fillRect(0, (j * c.height) / 14, c.width, c.height / 14 - 2); }
    for (const i of cases) { const x = (i % NX) * PX, y = c.height - (Math.floor(i / NX) + 1) * cy, k = i === pop && tp < .3 ? 1 - Math.sin((tp / .3) * Math.PI) * .25 : 1, w = (PX - 6) * k, H = (cy - 6) * k; g.fillStyle = '#d5dde0'; g.fillRect(x + PX / 2 - w / 2, y + cy / 2 - H / 2, w, H); g.fillStyle = '#17335f'; g.fillRect(x + PX / 2 - w / 2 + 3, y + cy / 2 - H / 2 + 3, w - 6, H - 6); g.strokeStyle = 'rgba(150,190,230,.55)'; g.lineWidth = 1.5; g.beginPath(); for (let a = 1; a < 3; a++) { g.moveTo(x + (PX * a) / 3, y + 6); g.lineTo(x + (PX * a) / 3, y + cy - 6); } for (let a = 1; a < 5; a++) { g.moveTo(x + 6, y + (cy * a) / 5); g.lineTo(x + PX - 6, y + (cy * a) / 5); } g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; for (let x = 1; x < NX; x++) { g.beginPath(); g.moveTo(x * PX, 0); g.lineTo(x * PX, c.height); g.stroke(); } for (let y = 1; y < NY; y++) { g.beginPath(); g.moveTo(0, y * cy); g.lineTo(c.width, y * cy); g.stroke(); }
    const A = 72, B = 30, sx = c.width / A, sy = c.height / B; g.fillStyle = 'rgba(12,14,30,.52)'; for (let j = 0; j < B; j++) { let d = -1; for (let i = 0; i <= A; i++) { const o = i < A && ombre(((i + .5) / A) * NX, NY - ((j + .5) / B) * NY, h); if (o && d < 0) d = i; if (!o && d >= 0) { g.fillRect(d * sx, j * sy, (i - d) * sx, sy + .5); d = -1; } } } tex.needsUpdate = true;
  };
  return {
    scene, at: {}, vues: { toit: { t: [0, 4.3, .6], az: 0, el: .34, p: 10.2, l: 21 } },
    viser(ray) { const k = ray.intersectObject(plan)[0]; if (!k?.uv) return null; return Math.min(NX - 1, Math.floor(k.uv.x * NX)) + Math.min(NY - 1, Math.floor(k.uv.y * NY)) * NX; },
    regler(z) { const neuf = z.cases.find((i) => !cases.includes(i)); if (neuf !== undefined) { pop = neuf; tp = 0; } cases = z.cases; heure = z.heure; },
    update(dt, t) { tp += dt; const v = heure ?? -4 + ((t * .9) % 8.6); h += (v - h) * (Math.abs(v - h) > 5 ? 1 : Math.min(1, dt * 8)); const cle = `${Math.round(h * 12)}|${cases.join()}|${tp < .35 ? tp.toFixed(2) : ''}`; if (cle !== vu) { vu = cle; dessiner(); } const a = h / 4.4; soleil.position.set(-a * 4.4, 9.2 - a * a * 1.9, -6); halo.position.copy(soleil.position); halo.scale.setScalar(1 + Math.sin(t * 2) * .06); },
    liberer() { liberer(scene); },
  };
}
