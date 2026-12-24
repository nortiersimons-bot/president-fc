/** Deux factures côte à côte sur le bureau, l'ancienne et la nouvelle : on entoure au crayon rouge ce qui cloche. */
import type { Indice } from '@president-fc/engine';
import { traduire } from '../pays.ts';
import { Builder, liberer, T, type Vue } from './kit.ts';
import { depart, poser, type MondeSalle } from './salles.ts';

export interface EtatFactures { couleurs: [string, string]; nom: string; objet: string; montant: string; adresse: string; faux: string; indices: Indice[]; teinte: string }
export interface MondeFactures extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => Indice | null; regler: (r: { vus: Indice[]; tampon: string | null }) => void }
const L = 460, H = 640, LIGNES: [Indice, number, number][] = [['logo', 0, 132], ['adresse', 132, 218], ['compte', 318, 418], ['delai', 418, 506], ['faute', 506, 640]];
function dessiner(x: CanvasRenderingContext2D, e: EtatFactures, neuve: boolean, vus: Indice[], tampon: string | null) {
  const f = (i: Indice) => neuve && e.indices.includes(i), ecrire = (t: string, px: number, y: number, taille: number, c = '#23303a', gras = 700) => { x.fillStyle = c; x.font = `${gras} ${taille}px 'Barlow Condensed', sans-serif`; x.fillText(traduire(t), px, y, L - px - 18); };
  x.fillStyle = neuve ? '#fdfaf0' : '#f3ead2'; x.fillRect(0, 0, L, H); x.textAlign = 'left'; x.save(); x.translate(64, 66); x.fillStyle = e.teinte; if (f('logo')) x.scale(-1, 1); x.beginPath(); x.arc(0, 0, 38, .6, Math.PI * 2 - .6); x.lineTo(0, 0); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(-8, -16, 6, 0, 7); x.fill(); x.restore();
  ecrire(e.nom, 118, 62, 44); ecrire(neuve ? 'Facture de ce matin' : 'Facture de l’an dernier', 118, 100, 28, '#77705e', 600); x.fillStyle = e.teinte; x.fillRect(22, 128, L - 44, 4);
  ecrire(f('adresse') ? e.faux : e.adresse, 26, 186, 39); ecrire(e.objet, 26, 258, 32, '#4a5560', 600); ecrire(e.montant, 26, 304, 44); x.fillStyle = '#d8ceb2'; x.fillRect(22, 320, L - 44, 2);
  ecrire('À verser sur le compte', 26, 354, 26, '#77705e', 600); ecrire(neuve ? '88 0417 … 9032' : '21 5530 … 1846', 26, 400, 44); ecrire(f('delai') ? 'À PAYER AVANT MIDI !' : 'À payer sous 30 jours', 26, 474, f('delai') ? 42 : 36, f('delai') ? '#c22f22' : '#23303a'); ecrire(f('faute') ? 'Mersi de votre confience' : 'Merci de votre confiance', 26, 568, 36, '#4a5560', 600);
  if (!neuve) { x.save(); x.translate(344, 268); x.rotate(-.25); x.strokeStyle = '#3f8f4a'; x.lineWidth = 6; x.strokeRect(-72, -34, 144, 62); ecrire('PAYÉ', -54, 16, 52, '#3f8f4a'); x.restore(); return; }
  x.strokeStyle = '#d2301f'; x.lineWidth = 8; for (const v of vus) { const l = LIGNES.find((q) => q[0] === v)!, m = (l[1] + l[2]) / 2 + (v === 'faute' ? -16 : 6), r = (l[2] - l[1]) / 2; x.beginPath(); x.ellipse(L / 2, m, L / 2 - 16, Math.min(46, r), -.02, .15, Math.PI * 2 + .35); x.stroke(); }
  if (tampon) { x.save(); x.translate(L / 2, 330); x.rotate(-.3); x.strokeStyle = tampon === 'FAUX' ? '#d2301f' : '#2f5fa8'; x.lineWidth = 12; x.strokeRect(-190, -70, 380, 130); x.textAlign = 'center'; x.fillStyle = x.strokeStyle; x.font = "700 110px 'Barlow Condensed', sans-serif"; x.fillText(tampon, 0, 36, 350); x.restore(); }
}
export function creerFactures(e: EtatFactures): MondeFactures {
  const { scene, b } = depart(e.couleurs, '#241c16', 8), feuille = (neuve: boolean) => { const c = document.createElement('canvas'); c.width = L; c.height = H; const g = c.getContext('2d')!, tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; dessiner(g, e, neuve, [], null); const m = new T.Mesh(new T.PlaneGeometry(1.72, 1.72 * H / L), new T.MeshStandardMaterial({ map: tex, roughness: .95 })); m.receiveShadow = true; return { m, g, tex }; };
  b.block('#6d4a30', 0, -.2, 0, 9, .2, 6.4); for (let i = 0; i < 8; i++) b.block(i % 2 ? '#704d32' : '#69462d', -4 + i * 1.14, 0, 0, 1.12, .006, 6.4);
  b.add('cyl', '#efe9da', -1.35, .16, -1.95, .5, .32, .5).add('cyl', '#4a2f1c', -1.35, .325, -1.95, .42, .01, .42).block('#30363b', 1.1, 0, -1.95, 1, .16, .56).block('#c9ced2', 1.1, .16, -1.95, .88, .03, .42); for (let i = 0; i < 12; i++) b.block('#f2efe6', .78 + (i % 4) * .2, .18, -2.08 + Math.floor(i / 4) * .13, .14, .04, .09);
  scene.add(b.mesh()); const vieille = feuille(false), neuve = feuille(true); for (const [q, x, r] of [[vieille, -.91, .03], [neuve, .91, -.025]] as const) { q.m.rotation.set(-Math.PI / 2, 0, r); q.m.position.set(x, .03, .05); scene.add(q.m); }
  const crayon = new Builder().add('cyl', '#d2301f', 0, 0, 0, .09, 1.05, .09).add('cone', '#ecd3a4', 0, .6, 0, .09, .16, .09).add('cone', '#d2301f', 0, .66, 0, .035, .06, .035).mesh(); poser(scene, crayon, 1.3, .1, 1.62); let R = { vus: [] as Indice[], tampon: null as string | null }, trace = '';
  const but = new T.Vector3(1.3, .1, 1.62);
  return {
    scene, at: {}, vues: { bureau: { t: [0, 0, 0], az: 0, el: 1.26, p: 4.25, l: 8 } },
    viser(ray) { const h = ray.intersectObject(neuve.m)[0]; if (!h?.uv) return null; const y = (1 - h.uv.y) * H; return LIGNES.find((l) => y >= l[1] && y < l[2])?.[0] ?? null; },
    regler(x) { R = x; const c = JSON.stringify(x); if (c === trace) return; trace = c; dessiner(neuve.g, e, true, x.vus, x.tampon); neuve.tex.needsUpdate = true; const l = LIGNES.find((q) => q[0] === x.vus.at(-1)); if (l && !x.tampon) but.set(1.62, .5, .05 - .92 * H / L + ((l[1] + l[2]) / 2 / H) * 1.72 * H / L); else but.set(1.3, .1, 1.62); },
    update(dt, t) { const k = Math.min(1, dt * 8), leve = but.y > .2; crayon.position.lerp(but, k); crayon.rotation.z += ((leve ? 2.5 : 1.45) - crayon.rotation.z) * k; crayon.rotation.y = leve ? Math.sin(t * 9) * .1 : .1; neuve.m.position.y = .03 + (R.tampon ? 0 : Math.max(0, Math.sin(t * .8)) * .01); },
    liberer() { liberer(scene); },
  };
}
