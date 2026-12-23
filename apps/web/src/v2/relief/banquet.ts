/** Le soir du souper : six tables rondes, la salle qui se remplit, et le président qui passe de l'une à l'autre. */
import { Builder, clair, hasard, liberer, melange, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { MANTEAUX } from './pre.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatBanquet { graine: number; couleurs: [string, string]; quoi: 'souper' | 'tournoi' | 'diables' | 'quiz'; titre: string; chic: boolean; hotes: (Pick<Quelquun, 'traits' | 'habit'> & { taille?: number })[]; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeBanquet extends MondeSalle { vues: Record<string, Vue>; regler: (r: { ou: number | null; bon: boolean | null }) => void }
const TABLES: [number, number][] = [[-3.5, 2.1], [.2, 2.7], [3.8, 2.1], [-3.5, -1.7], [.2, -1.2], [3.8, -1.7]], PLACES = 4, SIEGES = [1, 2, 4, 5], PORTE: [number, number] = [-6.2, 4.4];
export function creerBanquet(e: EtatBanquet): MondeBanquet {
  const { scene, b } = depart(e.couleurs, '#1d1916', 12), r = hasard(e.graine), [c1, c2] = e.couleurs, rouge = e.quoi === 'diables'; piece(b, 13.4, 11.4, e.couleurs, e.chic ? '#e6e0d3' : '#dcc99f', e.chic ? ['#8b7257', '#816a51'] : ['#b3aa97', '#a69d8b']); const mz = -5.7;
  const mot = textPlane(e.titre.toUpperCase(), 4.6, .62, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); mot.position.set(rouge ? -3.6 : 0, 3.1, mz + .08); scene.add(mot);
  // Le grand écran, la coupe du tournoi, ou le buffet
  if (rouge) { b.block('#15181a', 2.6, 1.35, mz + .06, 5, 2.5, .1); const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d')!; for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#4f9a45' : '#58a84d'; g.fillRect(i * 64, 0, 64, 256); } g.strokeStyle = '#f4f6ee'; g.lineWidth = 5; g.strokeRect(14, 14, 484, 228); g.beginPath(); g.moveTo(256, 14); g.lineTo(256, 242); g.arc(256, 128, 42, -Math.PI / 2, Math.PI * 1.5); g.stroke(); for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#c8202c' : '#f4f4f4'; g.fillRect(40 + r() * 430, 30 + r() * 190, 10, 18); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(4.7, 2.25), new T.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(2.6, 2.6, mz + .13); scene.add(m); }
  else { b.block('#6a4a33', 0, 0, mz + .9, 5.4, 1, 1).block('#fbf6e8', 0, 1, mz + .9, 5.5, .04, 1.1); for (let i = 0; i < 6; i++) { const x = -2.2 + i * .88; if (e.quoi === 'tournoi' && i % 2) b.add('cyl', '#8a6a2a', x, 1.1, mz + .9, .26, .14, .26).add('cone', '#e8b93a', x, 1.42, mz + .9, .42, .5, .42, 0, Math.PI).add('ball', '#e8b93a', x, 1.62, mz + .9, .36, .12, .36); else b.add('cyl', '#9aa3a6', x, 1.16, mz + .9, .62, .26, .62).add('ball', i % 2 ? '#8a4a2a' : '#e8c36a', x, 1.3, mz + .9, .54, .2, .54); } }
  // Le bar à gauche
  const bois = e.chic ? '#6a4a33' : '#a5794c'; b.block(bois, -5.9, 0, -.6, .9, 1.15, 4).block('#f1ece0', -5.9, 1.15, -.6, 1, .06, 4.1); for (let i = 0; i < 9; i++) b.add('cyl', i % 3 ? '#e2a13c' : '#7a4a1c', -5.85, 1.36, -2.2 + i * .4, .15, .3, .15);
  const table = (x: number, z: number, k: number) => { b.add('cyl', '#5a4632', x, .5, z, .2, 1, .2).add('cyl', k % 2 ? '#fbf6e8' : melange(c1, '#ffffff', .82), x, 1.02, z, 1.75, .08, 1.75).add('cyl', c1, x, 1.07, z, .5, .02, .5).add('cyl', '#e9e4d8', x, 1.16, z, .1, .2, .1).add('ball', '#ffd98a', x, 1.32, z, .1, .16, .1); for (let i = 0; i <= PLACES; i++) { const a = angle(i ? SIEGES[i - 1]! : 0), dx = Math.sin(a), dz = Math.cos(a); b.add('cyl', '#fdfbf5', x + dx * .62, 1.08, z + dz * .62, .36, .03, .36).add('ball', e.quoi === 'diables' ? '#ecc04f' : i % 2 ? '#8a4a2a' : '#e8c36a', x + dx * .62, 1.12, z + dz * .62, .22, .1, .22).add('cyl', i % 3 ? '#e2a13c' : '#8d2f3d', x + dx * .4, 1.18, z + dz * .4 + .12, .09, .2, .09); b.block('#6a5140', x + dx * 1.2, 0, z + dz * 1.2, .44, .5, .44); } };
  TABLES.forEach(([x, z], k) => table(x, z, k)); scene.add(b.mesh());
  // Les autres convives, dont les jambes disparaissent sous la table
  const n = TABLES.length * PLACES, foule = new People(n, r, 1.02, true); scene.add(foule.g); const cible = foule.a.map((q, i) => { const k = Math.floor(i / PLACES), a = angle(SIEGES[i % PLACES]!), [x, z] = TABLES[k]!; foule.dress(i, { shirt: rouge ? ['#c8202c', '#f0c33c', '#22262a', '#c8202c'][i % 4]! : i % 4 === 0 ? c1 : MANTEAUX[i % 6]!, shorts: '#2b333a', hair: ['#4a3a2c', '#d9d5cc', '#1f1a17', '#a8763c'][i % 4]! }); q.on = false; q.x = PORTE[0]; q.z = PORTE[1]; return { x: x + Math.sin(a) * 1.15, z: z + Math.cos(a) * 1.15, h: a + Math.PI, part: .15 + (i * .37) % 3.8, la: false }; });
  const hotes = e.hotes.slice(0, 6).map((h, k) => { const [x, z] = TABLES[k]!, a = angle(0), g = personnage(h.traits, h.habit, e.couleurs, true); g.g.scale.setScalar(1.12 * (h.taille ?? 1)); if (h.taille) g.tete.scale.setScalar(1.25); poser(scene, g.g, x + Math.sin(a) * 1.2, h.taille ? .22 : 0, z + Math.cos(a) * 1.2, a + Math.PI); return { g, a, x, z }; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.18); poser(scene, moi.g, -1.7, 0, 4.4, 0);
  const am = new Builder(); for (let k = 0; k < 2; k++) for (let i = 0; i < 15; i++) { const u = i / 14; am.add('ball', rouge ? ['#ffd34d', '#ff6a55', '#fff2cf'][i % 3]! : '#ffe2a0', -6 + u * 12, 4.3 - Math.sin(u * Math.PI) * .5, -3 + k * 4, .13, .17, .13); } const guir = am.mesh(); guir.material = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); guir.castShadow = false; scene.add(guir);
  for (const [x, z] of [[-3, 1], [3.4, 1]] as const) { const l = new T.PointLight('#ffce8a', 24, 13, 1.7); l.position.set(x, 3.7, z); scene.add(l); }
  const at: Record<string, V3> = {}, vues: Record<string, Vue> = { salle: { t: [0, 1.1, -.9], az: .04, el: .56, p: 10.8, l: 17 } }; hotes.forEach((h, k) => { at[`t${k}`] = [h.x, 2.35, h.z]; vues[`t${k}`] = { t: [h.x, 1.3, h.z + .1], az: .32, el: .22, p: 3.5, l: 7.2 }; });
  let R = { ou: null as number | null, bon: null as boolean | null }, tr = 9;
  return {
    scene, at, vues, regler(q) { if (q.ou !== R.ou || q.bon !== R.bon) tr = 0; R = q; },
    update(dt, t) {
      tr += dt; foule.a.forEach((q, i) => { const c = cible[i]!; if (c.la) { q.v = 0; q.y = -.3; const k = Math.floor(i / PLACES), ici = R.ou === k; q.h = c.h + Math.sin(t * .6 + q.ph) * (ici ? .05 : .4); q.up = R.bon && ici && tr < 2.4 ? 1 : rouge && Math.sin(t * .5) > .965 ? 1 : 0; return; } if (t < c.part) return; q.on = true; const dx = c.x - q.x, dz = c.z - q.z, d = Math.hypot(dx, dz), pas = dt * 3.4; if (d <= pas) { q.x = c.x; q.z = c.z; c.la = true; } else { q.x += (dx / d) * pas; q.z += (dz / d) * pas; q.h = Math.atan2(dx, dz); q.v = 3; } }); foule.update(t);
      hotes.forEach(({ g, a }, k) => { const ici = R.ou === k; g.tete.rotation.set(ici && R.bon === false ? .3 : 0, ici ? .55 : Math.sin(t * .5 + k) * .4, 0); g.bras[0].rotation.x = ici ? -.6 - Math.sin(t * 3) * .3 : -.3; g.bras[1].rotation.x = ici && R.bon ? -1.9 + Math.sin(t * 5) * .15 : -.3 - Math.max(0, Math.sin(t * 1.4 + k)) * .5; g.g.rotation.y = a + Math.PI; });
      const h = R.ou === null ? null : hotes[R.ou]!, bx = h ? h.x + Math.sin(h.a + .75) * 1.62 : -1.7, bz = h ? h.z + Math.cos(h.a + .75) * 1.62 : 4.4, dx = bx - moi.g.position.x, dz = bz - moi.g.position.z, d = Math.hypot(dx, dz), pas = Math.min(d, dt * 5.5);
      if (d > .03) { moi.g.position.x += (dx / d) * pas; moi.g.position.z += (dz / d) * pas; moi.g.position.y = Math.abs(Math.sin(t * 9)) * .05; moi.g.rotation.y = Math.atan2(dx, dz); } else { moi.g.position.y = 0; moi.g.rotation.y = h ? Math.atan2(h.x + Math.sin(h.a) * 1.2 - bx, h.z + Math.cos(h.a) * 1.2 - bz) + .25 : Math.PI + .3; } moi.bras[0].rotation.x = d > .03 ? Math.sin(t * 9) * .5 : -.2; moi.bras[1].rotation.x = d > .03 ? -Math.sin(t * 9) * .5 : h ? -.7 + Math.sin(t * 2.6) * .25 : -.2;
    },
    liberer() { liberer(scene); },
  };
}
/** La place 0, celle de l'hôte, est tournée vers nous, un peu de côté. */
const angle = (i: number) => Math.PI + .5 + (i * Math.PI) / 3;
