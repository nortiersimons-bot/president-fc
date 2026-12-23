/** Le cabinet du docteur : le joueur assis au bord de la table, et la radio qui s'allume quand on regarde au bon endroit. */
import type { ZoneCorps } from '@president-fc/engine';
import { Builder, hasard, liberer, melange, T, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatCabinet { graine: number; couleurs: [string, string]; pro: boolean; lui: Quelquun['traits']; doc: Quelquun['traits']; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeCabinet extends MondeSalle { vues: Record<string, Vue>; montrer: (z: ZoneCorps | null, fragile: boolean) => void }
const K = 1.42;

/** Une radiographie : les os en clair sur fond bleu nuit, et le défaut entouré quand il y en a un. */
function cliche(z: ZoneCorps, fragile: boolean): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 320; c.height = 400; const x = c.getContext('2d')!; x.fillStyle = '#0a1a2a'; x.fillRect(0, 0, 320, 400);
  const g = x.createRadialGradient(160, 200, 30, 160, 200, 230); g.addColorStop(0, '#35607d'); g.addColorStop(1, '#0a1a2a00'); x.fillStyle = g; x.fillRect(0, 0, 320, 400); x.lineCap = 'round'; x.lineJoin = 'round';
  const os = (pts: [number, number][], l: number, t = '#dcebf2') => { x.strokeStyle = t; x.lineWidth = l; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); }, rond = (a: number, b: number, r: number, s = r, t = '#dcebf2') => { x.fillStyle = t; x.beginPath(); x.ellipse(a, b, r, s, 0, 0, 7); x.fill(); }, noir = (pts: [number, number][], l: number) => os(pts, l, '#0d2234');
  const cercle = (a: number, b: number, r: number) => { if (!fragile) return; x.strokeStyle = '#ff5a48'; x.lineWidth = 7; x.setLineDash([16, 10]); x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); x.setLineDash([]); };
  if (z === 'genou') { os([[166, 0], [162, 140]], 46); rond(130, 168, 38, 32); rond(192, 168, 38, 32); const y = fragile ? 226 : 240; rond(132, y, 42, 17); rond(192, 240, 40, 18); os([[162, 262], [158, 400]], 42); os([[216, 262], [214, 400]], 15, '#a9c4d2'); rond(162, 150, 24, 29, '#f7fcff'); if (fragile) noir([[100, 202], [150, 206]], 3); cercle(128, 204, 54); }
  else if (z === 'cheville') { os([[140, 0], [146, 214]], 44); os([[190, 0], [186, 236]], 16, '#a9c4d2'); rond(158, 252, 42, 25); os([[110, 306], [196, 292]], 50); os([[204, 300], [286, 344]], 26, '#c3d9e4'); os([[200, 322], [276, 366]], 17, '#a9c4d2'); if (fragile) { noir([[176, 196], [206, 216]], 6); noir([[190, 252], [208, 270]], 9); } cercle(192, 222, 48); }
  else if (z === 'cuisse') { x.fillStyle = '#4d7d98aa'; x.beginPath(); x.ellipse(160, 210, 96, 200, 0, 0, 7); x.fill(); rond(118, 34, 34); os([[128, 46], [176, 82], [168, 400]], 40); if (fragile) for (let i = 0; i < 6; i++) os([[212 + (i % 2) * 12, 168 + i * 13], [240, 174 + i * 13]], 5, '#0d2234'); cercle(222, 204, 52); }
  else { for (let i = 0; i < 7; i++) { const b = 34 + i * 56, a = 160 + Math.sin(i * .7) * 13; rond(a, b, 42, 19); os([[a - 66, b + 6], [a - 40, b]], 10, '#a9c4d2'); os([[a + 66, b + 6], [a + 40, b]], 10, '#a9c4d2'); rond(a, b, 10, 8, '#7fa3b6'); if (i < 6) os([[a - 24, b + 28], [a + 24, b + 28]], fragile && i === 4 ? 3 : 11, '#56849e'); } if (fragile) rond(212, 290, 14, 9, '#ff8d7f'); cercle(176, 287, 56); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function creerCabinet(e: EtatCabinet): MondeCabinet {
  const { scene, b } = depart(e.couleurs, '#22282b'), r = hasard(e.graine), mur = e.pro ? '#e9eff0' : '#dfe6d9'; piece(b, 10, 8, e.couleurs, mur, e.pro ? ['#c9d2d4', '#bec8ca'] : ['#b9b7a6', '#aeac9b']);
  // La table d'examen et son papier, le tabouret, l'armoire, le lavabo
  b.block('#5d6a70', -.9, 0, -1.6, 1.4, .62, .9).block(e.pro ? '#2f5d78' : '#7c4a3a', -.9, .62, -1.6, 3.4, .22, 1.35).block('#fbfcfa', -.9, .84, -1.6, 2.6, .012, 1.1).block('#fbfcfa', -2.3, .84, -1.6, .55, .14, 1);
  b.block('#f7f8f5', -4.1, 0, -3.5, 1.5, 2.5, .8).block('#c9d2d4', -4.1, .15, -3.09, .04, 2.2, .02); b.block('#d6453d', -4.1, 1.7, -3.08, .5, .15, .03).block('#d6453d', -4.1, 1.52, -3.075, .15, .5, .03);
  b.block('#f7f8f5', 4.2, .95, -3.5, 1, .25, .8).block('#9aa5a9', 4.2, 0, -3.6, .25, .95, .25).block('#9aa5a9', 4.2, 1.2, -3.75, .08, .4, .08); b.block('#f7f8f5', 4.2, 2, -3.9, .8, 1, .05);
  for (let i = 0; i < 4; i++) b.add('cyl', ['#6fa8a0', '#c9843c', '#7a9a57', '#b04a5a'][i]!, -4.6 + i * .32, 2.62, -3.5, .18, .28 + r() * .12, .18);
  b.block('#3b444a', 2.25, 1.55, -3.95, 2.15, 2.55, .12); scene.add(b.mesh());
  const ecran = new T.MeshBasicMaterial({ color: '#cfe4ee', toneMapped: false }), plaque = new T.Mesh(new T.PlaneGeometry(1.92, 2.32), ecran); poser(scene, plaque, 2.25, 2.83, -3.87); const lueur = new T.PointLight('#bfe2ff', 7, 6, 1.6); lueur.position.set(2.2, 2.8, -2.7); scene.add(lueur);
  const lui = personnage(e.lui, { type: 'joueur', haut: '#e9ecea', bas: melange(e.couleurs[0], '#000', .2) }, ['#ffffff', '#c9d2d4'], true); lui.g.scale.setScalar(K); poser(scene, lui.g, -.6, 0, -1.55, .12);
  const doc = personnage(e.doc, { type: 'veste', haut: '#fbfcfa', bas: '#5d7f8c' }, e.couleurs); doc.g.scale.setScalar(K); poser(scene, doc.g, 1.05, 0, -1.8, -.75); const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(K); poser(scene, moi.g, -3.6, 0, -.5, .95);
  const lampe = new T.PointLight('#fff4e0', 20, 12, 1.7); lampe.position.set(-.4, 4, 1); scene.add(lampe);
  let zone: ZoneCorps | null = null, tz = 0, mal = false;
  return {
    scene, at: { genou: [-.42, 1.15, -.72], cheville: [-.78, .42, -.62], cuisse: [-.95, 1.35, -1.1], dos: [-.3, 2.05, -1.3] } as Record<string, V3>,
    vues: { salle: { t: [.35, 1.6, -1.6], az: .06, el: .14, p: 4.9, l: 9.5 }, film: { t: [1.65, 2.35, -3], az: .12, el: .05, p: 3.7, l: 8 } },
    montrer(z, f) { mal = f; if (z === zone) return; zone = z; tz = 0; ecran.map?.dispose(); ecran.map = z ? cliche(z, f) : null; ecran.color.set(z ? '#ffffff' : '#cfe4ee'); ecran.needsUpdate = true; },
    update(dt, t) {
      tz += dt; const u = Math.min(1, tz * 2), pliee = zone === 'dos' ? u : 0; lui.tete.rotation.set(zone && mal ? .28 * u : .04 + pliee * .3, zone ? .35 * u : Math.sin(t * .6) * .3, 0); lui.g.rotation.x = pliee * (mal ? .12 : .34) * (.8 + Math.sin(t * 1.3) * .2); lui.bras.forEach((a, i) => a.rotation.set(-.12 - pliee * .7, 0, (i ? 1 : -1) * .05));
      doc.tete.rotation.set(zone ? -.12 : .12, zone ? .9 * u : -.1 + Math.sin(t * .5) * .12, 0); doc.bras[0].rotation.x = zone ? -.3 : -.9 + Math.sin(t * 1.6) * .08; doc.bras[1].rotation.set(zone ? -1.7 * u : -.5, 0, zone ? .5 * u : 0); moi.tete.rotation.y = zone ? .25 * u : Math.sin(t * .4) * .15; lueur.intensity = zone ? 9 + Math.sin(t * 40) * (tz < .4 ? 4 : 0) : 6;
    },
    liberer() { ecran.map?.dispose(); liberer(scene); },
  };
}
