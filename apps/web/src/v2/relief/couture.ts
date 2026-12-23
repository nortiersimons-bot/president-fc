/** L'atelier de couture : un maillot sur son buste, et les rouleaux de tissu qu'on touche pour le teindre. */
import type { EpoqueRetro, MotifMaillot } from '@president-fc/engine';
import { Builder, clair, liberer, melange, T, type Vue } from './kit.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';

export interface DessinMaillot { motif: MotifMaillot; base: string; second: string; epoque?: EpoqueRetro | null; numero?: number }
const L = 512;
/** Le dessin du tissu, à plat. */
export function peindreMaillot(g: CanvasRenderingContext2D, d: DessinMaillot): void {
  const e = d.epoque ?? null, base = e === 1955 ? melange(d.base, '#4a3a28', .22) : d.base, s = e === 1955 ? '#efe3c8' : d.second; g.fillStyle = base; g.fillRect(0, 0, L, L); g.fillStyle = s;
  if (e === 1988) { for (let k = 0; k < 3; k++) { const y = 150 + k * 74; g.beginPath(); g.moveTo(0, y); for (let i = 0; i <= 8; i++) g.lineTo(i * 64, y + (i % 2 ? -44 : 10)); for (let i = 8; i >= 0; i--) g.lineTo(i * 64, y + (i % 2 ? -14 : 40) - k * 4); g.fill(); } g.globalAlpha = .16; g.fillStyle = '#ffffff'; for (let i = 0; i < 20; i++) g.fillRect(i * 27, 0, 5, L); g.globalAlpha = 1; }
  else if (e === null) { if (d.motif === 'rayures') for (let i = 0; i < 4; i++) g.fillRect(128 + i * 74, 0, 37, L); if (d.motif === 'cerceaux') for (let i = 0; i < 5; i++) g.fillRect(0, 100 + i * 86, L, 43); if (d.motif === 'moitie') g.fillRect(L / 2, 0, L / 2, L); if (d.motif === 'echarpe') { g.beginPath(); g.moveTo(96, 0); g.lineTo(196, 0); g.lineTo(430, L); g.lineTo(318, L); g.fill(); } if (d.motif === 'manches') { g.fillRect(0, 0, 118, L); g.fillRect(L - 118, 0, 118, L); } }
  if (e === 1955) { g.globalAlpha = .1; g.fillStyle = '#000'; for (let y = 0; y < L; y += 8) g.fillRect(0, y, L, 3); g.globalAlpha = 1; g.fillStyle = s; g.fillRect(238, 20, 36, 120); g.strokeStyle = '#6b4a2c'; g.lineWidth = 5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(240, 46 + i * 24); g.lineTo(272, 62 + i * 24); g.moveTo(272, 46 + i * 24); g.lineTo(240, 62 + i * 24); g.stroke(); } }
  g.strokeStyle = s; g.lineWidth = 16; if (e === 1974) { g.fillStyle = s; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(256, 96); g.lineTo(256 + k * 34, 14); g.lineTo(256 + k * 96, 22); g.lineTo(256 + k * 74, 132); g.fill(); } } else { g.beginPath(); g.moveTo(186, 6); g.quadraticCurveTo(256, 96, 326, 6); g.stroke(); }
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(330, 172, 25, 0, 7); g.fill(); g.fillStyle = e ? d.second : melange(d.base, '#000000', .25); g.beginPath(); g.arc(330, 172, 18, 0, 7); g.fill();
  if (d.numero) { const f = d.motif === 'moitie' ? d.second : base; g.textAlign = 'center'; g.font = "700 190px 'Barlow Condensed',sans-serif"; g.lineWidth = 12; g.strokeStyle = clair(f) ? '#ffffff' : '#16201a'; g.strokeText(String(d.numero), 256, 400); g.fillStyle = clair(f) ? '#16201a' : '#ffffff'; g.fillText(String(d.numero), 256, 400); }
}
/** Un maillot en volume, deux mètres de large ; `peindre` change le tissu. */
export function chandail(d: DessinMaillot): { g: T.Group; peindre: (d: DessinMaillot) => void } {
  const s = new T.Shape(); s.moveTo(-.33, 1); s.quadraticCurveTo(0, .72, .33, 1); s.lineTo(.62, .93); s.lineTo(1.08, .5); s.lineTo(.8, .16); s.lineTo(.6, .34); s.lineTo(.62, -1); s.lineTo(-.62, -1); s.lineTo(-.6, .34); s.lineTo(-.8, .16); s.lineTo(-1.08, .5); s.lineTo(-.62, .93); s.closePath();
  const geo = new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelThickness: .09, bevelSize: .05, bevelSegments: 3, curveSegments: 8 }); geo.translate(0, 0, -.15); const pos = geo.attributes.position!, uv = geo.attributes.uv!; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 1.14) / 2.28, (pos.getY(i) + 1.06) / 2.12);
  const c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d')!, t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const g = new T.Group(), m = new T.Mesh(geo, new T.MeshStandardMaterial({ map: t, roughness: .8 })); m.castShadow = true; g.add(m); let vu = ''; const peindre = (q: DessinMaillot) => { const k = JSON.stringify(q); if (k === vu) return; vu = k; x.save(); peindreMaillot(x, q); x.restore(); t.needsUpdate = true; }; peindre(d); return { g, peindre };
}

export interface EtatCouture { couleurs: [string, string]; /** Les rouleaux posés sur la table ; aucun pour un maillot d'époque. */ tissus: string[]; dessin: DessinMaillot }
export interface MondeCouture extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { dessin: DessinMaillot; pris: string; fini: boolean }) => void }
export function creerCouture(e: EtatCouture): MondeCouture {
  const { scene, b } = depart(e.couleurs, '#241f1a', 8), n = e.tissus.length; piece(b, 10, 8, e.couleurs, '#e6dac0', ['#a98762', '#a07e5a']);
  b.add('cyl', '#3a3027', 0, .06, -.4, 1, .12, 1).add('cyl', '#6d4c33', 0, .8, -.4, .1, 1.5, .1).add('cyl', '#d8b98c', 0, 3.32, -.4, .3, .3, .3).add('ball', '#8a6240', 0, 3.54, -.4, .2, .2, .2); b.block('#8a6240', -3.6, 0, -3, 1.7, 1.05, .8).block('#22272b', -3.6, 1.05, -3, .8, .12, .4).block('#22272b', -3.3, 1.17, -3, .2, .5, .25).block('#22272b', -3.6, 1.55, -3, .7, .16, .2).add('cyl', '#c8322b', -3.35, 1.8, -3, .1, .2, .1); b.block('#8a6240', 3.4, 2.1, -3.7, 2, .08, .5); for (let i = 0; i < 6; i++) b.add('cyl', ['#c8322b', '#2456a6', '#f0c42c', '#2f8a4c', '#fbfaf4', '#22272b'][i]!, 2.65 + i * .3, 2.29, -3.7, .18, .3, .18);
  if (n) b.block('#8a6240', 0, 0, 1.55, 4, .62, 1.7).block('#a5794e', 0, .62, 1.55, 4.2, .08, 1.9); scene.add(b.mesh());
  const ROULEAU = (i: number): [number, number] => [(i % 5 - 2) * .78, 1.12 + Math.floor(i / 5) * .82], rouleaux = e.tissus.map((h, i) => { const G = new T.Group(), [x, z] = ROULEAU(i); G.add(new Builder().add('cyl', h, 0, .22, 0, .56, .44, .56).add('cyl', melange(h, '#000000', .18), 0, .445, 0, .4, .012, .4).add('cyl', '#d8c7a4', 0, .46, 0, .15, .06, .15).mesh()); const z0 = new T.Mesh(new T.BoxGeometry(.76, .9, .8), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z0.position.y = .3; G.add(z0); G.userData.coin = i + 1; poser(scene, G, x, .7, z); return G; });
  const m = chandail(e.dessin); m.g.scale.setScalar(1.08); poser(scene, m.g, 0, 2.3, -.4); const p = new T.PointLight('#fff4dc', 24, 10, 1.6); p.position.set(1.4, 4, 2.6); scene.add(p); let R = { dessin: e.dessin, pris: '', fini: false }, saut = 9;
  return {
    scene, at: {}, vues: { atelier: n ? { t: [0, 1.75, .1], az: 0, el: .34, p: 4.3, l: 9 } : { t: [0, 2.2, -.4], az: 0, el: .1, p: 3.7, l: 8 } },
    viser(ray) { const h = ray.intersectObjects(rouleaux, true)[0]; let o: T.Object3D | null = h?.object ?? null; while (o && !o.userData.coin) o = o.parent; return o ? (o.userData.coin as number) - 1 : null; },
    regler(q) { if (JSON.stringify(q.dessin) !== JSON.stringify(R.dessin)) saut = 0; R = q; m.peindre(q.dessin); },
    update(dt, t) { saut += dt; const k = Math.max(0, 1 - saut / .45); m.g.rotation.y = Math.sin(t * .6) * .38 + (R.fini ? Math.sin(t * 2) * .1 : 0); m.g.scale.setScalar(1.08 * (1 + Math.sin(k * Math.PI) * .07)); rouleaux.forEach((o, i) => { const on = e.tissus[i] === R.pris; o.position.y += ((on ? .88 : .7) - o.position.y) * Math.min(1, dt * 9); o.rotation.y = on ? Math.sin(t * 2) * .2 : 0; }); },
    liberer() { liberer(scene); },
  };
}
