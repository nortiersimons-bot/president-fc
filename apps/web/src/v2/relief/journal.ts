/** Le journal du lundi, posé sur le bureau à côté du café : quatre pages que l'on tourne au doigt, et des noms que l'on touche. */
import type { LigneType, SujetUne } from '@president-fc/engine';
import { Builder, clair, hasard, liberer, T, textPlane, type Vue } from './kit.ts';
import { depart, poser, type MondeSalle } from './salles.ts';

export type ImageUne = SujetUne | 'victoire' | 'nul' | 'defaite' | 'calme';
export interface NomImprime { id: string; nom: string; club: string; ligne: LigneType; note: number; nous: boolean; couleurs: [string, string] }
export interface EtatJournal {
  graine: number; couleurs: [string, string]; club: string; date: string; image: ImageUne; titre: string; chapeau: string; legende: string;
  type: NomImprime[]; buteurs: { nom: string; club: string; n: number; nous: boolean }[]; table: { pos: number; club: string; pts: number; nous: boolean }[]; ailleurs: string[];
  anciens: { id: string; nom: string; club: string; fait: string; buts: number }[]; annonces: string[];
}
export interface MondeJournal extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => string | null; regler: (r: { page: number; choisi: string | null }) => void }
export const PAGES = 4;
const L = 800, H = 1080, W = 2.4, HT = 3.24, ENCRE = '#26231f', GRIS = '#575045', PAPIER = '#f4efe1';
type Zone = { id: string; x: number; y: number; w: number; h: number };
type X = CanvasRenderingContext2D;
const police = (x: X, t: number, g = 700, f = "'Barlow Condensed',sans-serif") => { x.font = `${g} ${t}px ${f}`; };
/** Écrit sur plusieurs lignes et rend la hauteur atteinte. */
function bloc(x: X, t: string, X0: number, y: number, w: number, h: number, max = 9): number { const mots = t.split(' '); let l = '', n = 0; for (const m of mots) { if (l && x.measureText(`${l} ${m}`).width > w) { x.fillText(l, X0, y); y += h; l = m; if (++n >= max) return y; } else l = l ? `${l} ${m}` : m; } if (l) { x.fillText(l, X0, y); y += h; } return y; }
/** Une ligne qui rétrécit pour tenir. */
const serre = (x: X, t: string, X0: number, y: number, w: number, taille: number, g = 700) => { police(x, taille, g); const k = x.measureText(t).width; if (k > w) police(x, taille * w / k, g); x.fillText(t, X0, y); };
/** Un petit bonhomme de photo de presse. */
function homme(x: X, X0: number, Y: number, k: number, haut: string, bas: string, peau: string, cheveux: string, bras: 'haut' | 'bas' | 'tete' | 'verre', saut = 0): void {
  const y = Y - saut * k; x.lineCap = 'round'; x.strokeStyle = peau; x.lineWidth = k * .16; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(X0 + s * k * .16, y - k * .6); x.lineTo(X0 + s * k * (.2 + saut * .5), y); x.stroke(); }
  x.fillStyle = bas; x.fillRect(X0 - k * .3, y - k * .85, k * .6, k * .36); x.fillStyle = haut; x.beginPath(); x.roundRect(X0 - k * .34, y - k * 1.62, k * .68, k * .85, k * .12); x.fill(); x.strokeStyle = haut; x.lineWidth = k * .19;
  for (const s of [-1, 1]) { x.beginPath(); x.moveTo(X0 + s * k * .32, y - k * 1.46); if (bras === 'haut' || (bras === 'verre' && s > 0)) x.lineTo(X0 + s * k * .62, y - k * 2.15); else if (bras === 'tete') x.lineTo(X0 + s * k * .3, y - k * 1.98); else x.lineTo(X0 + s * k * .5, y - k * .9); x.stroke(); }
  x.fillStyle = cheveux; x.beginPath(); x.arc(X0, y - k * 1.97, k * .3, 0, 7); x.fill(); x.fillStyle = peau; x.beginPath(); x.ellipse(X0, y - k * 1.9, k * .24, k * .27, 0, 0, 7); x.fill(); x.fillStyle = '#1d1512'; for (const s of [-1, 1]) { x.beginPath(); x.arc(X0 + s * k * .09, y - k * 1.93, k * .035, 0, 7); x.fill(); }
  if (bras === 'verre') { x.fillStyle = '#e2a93b'; x.fillRect(X0 + k * .54, y - k * 2.45, k * .2, k * .3); x.fillStyle = '#fff'; x.fillRect(X0 + k * .54, y - k * 2.52, k * .2, k * .09); }
}
function image(x: X, X0: number, Y: number, w: number, h: number, e: EtatJournal): void {
  const [c1, c2] = e.couleurs, r = hasard(e.graine + e.titre.length), P = ['#e8b993', '#c98f67', '#8a5a3c', '#f0c9a5'], C = ['#2a211b', '#6b4a2f', '#c99a4e', '#1a1614'], k = e.image, adv = clair(c1) ? '#2f4f7d' : '#e9e4d6'; x.save(); x.beginPath(); x.rect(X0, Y, w, h); x.clip(); x.translate(X0, Y);
  const g = x.createLinearGradient(0, 0, 0, h * .55); g.addColorStop(0, k === 'defaite' ? '#7f8d96' : '#8fbcd6'); g.addColorStop(1, k === 'defaite' ? '#b9c0c2' : '#e6ece4'); x.fillStyle = g; x.fillRect(0, 0, w, h); const quel = (i: number) => [P[i % 4]!, C[(i * 3 + 1) % 4]!] as const;
  if (k === 'public') { for (let j = 0; j < 4; j++) { x.fillStyle = j % 2 ? '#8b949c' : '#7a838b'; x.fillRect(0, h * (.3 + j * .19), w, h * .2); for (let i = 0; i < 9; i++) { const [p, c] = quel(i + j * 2); homme(x, (i + .5 + (j % 2) * .3) * w / 9, h * (.52 + j * .19), h * .13, [c1, c2, '#4b5a6d', c1, '#7a4c5e'][(i * 2 + j) % 5]!, '#2c3440', p, c, (i + j) % 3 ? 'haut' : 'bas'); } } x.fillStyle = c1; x.fillRect(w * .2, h * .84, w * .6, h * .12); x.fillStyle = clair(c1) ? ENCRE : '#fff'; x.textAlign = 'center'; serre(x, `ALLEZ ${e.club.toUpperCase()}`, w / 2, h * .925, w * .54, h * .1); }
  else if (k === 'benevoles') { x.fillStyle = '#c9a77d'; x.fillRect(0, 0, w, h); x.fillStyle = '#7d5a3c'; x.fillRect(0, h * .72, w, h * .3); for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? c2 : c1; x.fillRect(i * w / 6, 0, w / 6, h * .1); } for (let i = 0; i < 4; i++) { const [p, c] = quel(i + 1); homme(x, w * (.17 + i * .22), h * .88, h * .3, ['#fbfaf4', c1, '#4b6a7d', '#fbfaf4'][i]!, '#2c3440', p, i % 2 ? '#dedad2' : c, i % 2 ? 'verre' : 'bas'); } x.fillStyle = '#5a3d26'; x.fillRect(0, h * .74, w, h * .3); x.fillStyle = '#f0c24a'; for (let i = 0; i < 14; i++) x.fillRect(w * .4 + (i % 7) * 9, h * .69 - Math.floor(i / 7) * 8, 6, 26); }
  else {
    x.fillStyle = '#4f7a45'; for (let i = 0; i < 11; i++) { x.beginPath(); x.arc(i * w / 10, h * .5, h * (.11 + r() * .06), 0, 7); x.fill(); } x.fillStyle = '#69a04c'; x.fillRect(0, h * .55, w, h); x.fillStyle = '#76ad57'; for (let i = 0; i < 4; i++) x.fillRect(i * w / 4, h * .55, w / 8, h); x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(w * .58, h * .24, w * .36, h * .33); x.lineWidth = 1; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(w * (.58 + i * .04), h * .24); x.lineTo(w * (.58 + i * .04), h * .57); x.stroke(); x.beginPath(); x.moveTo(w * .58, h * (.24 + i * .037)); x.lineTo(w * .94, h * (.24 + i * .037)); x.stroke(); }
    const J = (X1: number, Y1: number, t: number, i: number, m: string, b: Parameters<typeof homme>[8], s = 0) => { const [p, c] = quel(i); homme(x, w * X1, h * Y1, h * t, m, m === c1 ? c2 : '#22282b', p, c, b, s); };
    if (k === 'victoire') { J(.72, .72, .17, 4, adv, 'tete'); J(.2, .93, .29, 0, c1, 'haut', .1); J(.4, .97, .33, 1, c1, 'haut', .3); J(.6, .94, .29, 2, c1, 'haut', .05); } else if (k === 'defaite') { J(.78, .74, .18, 1, adv, 'haut', .3); J(.68, .72, .17, 2, adv, 'haut'); J(.22, .95, .32, 0, c1, 'tete'); J(.46, .97, .33, 3, c1, 'bas'); } else if (k === 'nul') { J(.34, .96, .33, 0, c1, 'bas'); J(.58, .96, .33, 2, adv, 'bas'); }
    else if (k === 'buteur') { J(.45, 1.12, .48, 0, c1, 'haut', .06); x.fillStyle = '#fff'; x.beginPath(); x.arc(w * .75, h * .86, h * .08, 0, 7); x.fill(); x.fillStyle = '#22282b'; x.beginPath(); x.arc(w * .75, h * .86, h * .03, 0, 7); x.fill(); } else if (k === 'jeunes') for (let i = 0; i < 7; i++) J(.1 + i * .135, .8 + (i % 2) * .14, .17 + (i % 3) * .02, i, i % 3 ? c1 : c2, i % 2 ? 'haut' : 'bas', i % 2 ? .15 : 0);
    else { x.fillStyle = '#fff'; x.beginPath(); x.arc(w * .3, h * .82, h * .05, 0, 7); x.fill(); x.fillStyle = '#8a6240'; x.beginPath(); x.ellipse(w * .44, h * .8, h * .12, h * .06, 0, 0, 7); x.arc(w * .5, h * .74, h * .05, 0, 7); x.fill(); }
  }
  // Le grain de l'impression
  x.fillStyle = 'rgba(40,34,26,.07)'; for (let i = 0; i < h; i += 5) x.fillRect(0, i, w, 1.6); x.restore(); x.strokeStyle = ENCRE; x.lineWidth = 2; x.strokeRect(X0, Y, w, h);
}
function page(i: number, e: EtatJournal): { c: HTMLCanvasElement; z: Zone[] } {
  const c = document.createElement('canvas'), z: Zone[] = []; c.width = L; c.height = H; const x = c.getContext('2d')!, M = 44, w = L - 2 * M, [c1, c2] = e.couleurs; x.fillStyle = PAPIER; x.fillRect(0, 0, L, H); x.fillStyle = ENCRE; x.textBaseline = 'alphabetic';
  const tete = (t: string, s: string) => { x.fillStyle = ENCRE; x.fillRect(M, 34, w, 5); x.textAlign = 'left'; police(x, 62, 800); x.fillText(t, M, 100); x.textAlign = 'right'; police(x, 28, 500); x.fillStyle = GRIS; x.fillText(s, L - M, 98); x.fillStyle = ENCRE; x.fillRect(M, 118, w, 2); };
  if (i === 0) {
    x.textAlign = 'center'; police(x, 104, 900, "Georgia,'Times New Roman',serif"); x.fillText('Le Lundi', L / 2, 118); x.fillRect(M, 142, w, 4); police(x, 28, 500); x.fillStyle = GRIS; x.fillText(`${e.date}  ·  le journal d’ici  ·  1,90 €`, L / 2, 178); x.fillStyle = ENCRE; x.fillRect(M, 194, w, 2);
    x.textAlign = 'left'; police(x, 78, 800); const y = bloc(x, e.titre, M, 272, w, 78, 2); image(x, M, y - 50, w, 460, e); police(x, 27, 500); x.fillStyle = GRIS; x.fillText(e.legende, M, y + 444); x.fillStyle = ENCRE; police(x, 38, 600); bloc(x, e.chapeau, M, y + 496, w, 44, 4);
  } else if (i === 1) {
    tete('L’équipe type', 'par la rédaction'); const Y = 146, h = 878; for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#9cc07e' : '#a8ca8a'; x.fillRect(M, Y + k * h / 8, w, h / 8); } x.strokeStyle = '#f7f9ef'; x.lineWidth = 4; x.strokeRect(M + 14, Y + 14, w - 28, h - 28); x.strokeRect(L / 2 - 150, Y + h - 144, 300, 130); x.beginPath(); x.moveTo(M + 14, Y + 60); x.lineTo(L - M - 14, Y + 60); x.stroke(); x.beginPath(); x.arc(L / 2, Y + 60, 110, 0, Math.PI); x.stroke();
    const rang: Record<LigneType, number> = { attaque: Y + 130, milieu: Y + 350, defense: Y + 560, gardien: Y + 755 }; for (const l of Object.keys(rang) as LigneType[]) { const q = e.type.filter((n) => n.ligne === l); q.forEach((n, k) => { const X0 = L / 2 + (k - (q.length - 1) / 2) * (w / Math.max(3.05, q.length)), y = rang[l], [a, b] = n.couleurs;
      if (n.nous) { x.fillStyle = '#f5b81f'; x.beginPath(); x.arc(X0, y + 8, 66, 0, 7); x.fill(); } x.fillStyle = b; x.beginPath(); x.moveTo(X0 - 52, y - 26); x.lineTo(X0 - 24, y - 46); x.lineTo(X0 + 24, y - 46); x.lineTo(X0 + 52, y - 26); x.lineTo(X0 + 38, y); x.lineTo(X0 + 28, y - 7); x.lineTo(X0 + 28, y + 50); x.lineTo(X0 - 28, y + 50); x.lineTo(X0 - 28, y - 7); x.lineTo(X0 - 38, y); x.closePath(); x.fill(); x.fillStyle = a; x.fillRect(X0 - 28, y - 46, 56, 96); x.fillStyle = b; x.beginPath(); x.arc(X0, y - 46, 15, 0, Math.PI); x.fill();
      x.fillStyle = clair(a) ? ENCRE : '#fff'; x.textAlign = 'center'; police(x, 34, 800); x.fillText(n.note.toFixed(1).replace('.', ','), X0, y + 24); x.fillStyle = ENCRE; serre(x, n.nom.split(' ').slice(1).join(' ') || n.nom, X0, y + 86, w / Math.max(3.05, q.length) - 12, 36, 800); x.fillStyle = '#3f5a35'; serre(x, n.club, X0, y + 114, w / Math.max(3.05, q.length) - 12, 25, 600); z.push({ id: n.id, x: X0 - 78, y: y - 62, w: 156, h: 186 }); }); }
  } else if (i === 2) {
    tete('La série', 'classement'); const n = e.table.length, h = Math.min(38, 560 / Math.max(1, n)); e.table.forEach((t, k) => { const y = 142 + k * h; const cl = clair(c1) ? c2 : c1; if (t.nous) { x.fillStyle = cl; x.fillRect(M, y, w, h); } else if (k % 2) { x.fillStyle = '#e9e2cf'; x.fillRect(M, y, w, h); } x.fillStyle = t.nous && !clair(cl) ? '#fff' : ENCRE; x.textAlign = 'left'; police(x, h * .8, t.nous ? 800 : 600); x.fillText(String(t.pos), M + 14, y + h * .78); x.fillText(t.club, M + 74, y + h * .78); x.textAlign = 'right'; x.fillText(String(t.pts), L - M - 14, y + h * .78); });
    let y = 142 + n * h + 58; x.textAlign = 'left'; x.fillStyle = ENCRE; police(x, 46, 800); x.fillText('Les buteurs', M, y); x.fillRect(M, y + 12, w, 2); y += 54; for (const b of e.buteurs) { x.textAlign = 'left'; x.fillStyle = b.nous ? (clair(c1) ? ENCRE : c1) : ENCRE; police(x, 34, b.nous ? 800 : 600); x.fillText(`${b.nom}, ${b.club}`, M, y); x.textAlign = 'right'; x.fillText(String(b.n), L - M - 14, y); y += 42; if (y > H - 30) break; }
  } else {
    tete('Que deviennent-ils ?', 'les anciens'); let y = 142; if (!e.anciens.length) { x.textAlign = 'left'; police(x, 36, 600); y = bloc(x, 'Personne n’est encore parti assez loin pour manquer à quelqu’un.', M, y + 48, w, 42) + 20; }
    e.anciens.forEach((a, k) => { const h = 148; x.fillStyle = k % 2 ? '#e9e2cf' : '#efe8d6'; x.fillRect(M, y, w, h - 10); x.fillStyle = c1; x.fillRect(M, y, 12, h - 10); x.fillStyle = c2; x.fillRect(M + 12, y, 5, h - 10); x.fillStyle = ENCRE; x.textAlign = 'left'; serre(x, `${a.nom}, ${a.club}`, M + 34, y + 48, w - 150, 42, 800); x.textAlign = 'right'; police(x, 32, 700); if (a.buts) x.fillText(`${a.buts} but${a.buts > 1 ? 's' : ''}`, L - M - 16, y + 46); x.textAlign = 'left'; x.fillStyle = '#4a443a'; police(x, 32, 500); bloc(x, a.fait, M + 34, y + 88, w - 60, 34, 2); z.push({ id: a.id, x: M, y, w, h: h - 10 }); y += h; });
    y += 40; x.fillStyle = ENCRE; x.textAlign = 'left'; police(x, 46, 800); x.fillText('Petites annonces', M, y); x.fillRect(M, y + 12, w, 2); y += 56; police(x, 32, 500); for (const a of e.annonces) { if (y > H - 80) break; y = bloc(x, a, M, y, w, 36, 2) + 14; }
  }
  x.fillStyle = GRIS; x.textAlign = 'center'; police(x, 24, 600); x.fillText(String(i + 1), L / 2, H - 14); return { c, z };
}
export function creerJournal(e: EtatJournal): MondeJournal {
  const { scene, b } = depart(e.couleurs, '#2b2119', 9), r = hasard(e.graine), [c1, c2] = e.couleurs; for (let i = 0; i < 9; i++) b.block(['#8a5f3e', '#83593a', '#916543'][i % 3]!, -8 + i * 2, -.12, 0, 1.995, .1, 12); b.block('#4a2f1c', 0, -.14, 0, 18, .1, 12);
  // Le bureau du lundi matin : café, lunettes, clés, crayon, courrier
  b.add('cyl', '#efe9da', 2.05, .01, -1.05, .95, .05, .95).add('cyl', c1, 2.05, .27, -1.05, .56, .5, .56).add('cyl', '#3a2417', 2.05, .525, -1.05, .48, .02, .48).block(c1, 2.4, .2, -1.05, .22, .22, .08); for (const s of [-1, 1]) b.add('cyl', '#22282b', 1.95 + s * .23, .03, 1.1, .36, .05, .36).add('cyl', '#cfe0e6', 1.95 + s * .23, .045, 1.1, .29, .05, .29); b.block('#22282b', 1.95, .03, 1.1, .14, .04, .04).block('#22282b', 1.55, .03, 1.38, .04, .04, .6, .3).block('#22282b', 2.35, .03, 1.38, .04, .04, .6, -.3);
  b.block('#e2b23c', -1.75, 0, 1.5, .07, .07, 1, .5).block('#f3ead2', -2.3, 0, -.9, 1, .012, .7, -.3).block('#fbfaf4', -2.15, .012, -.7, 1, .012, .7, .15).block(c2, -2.15, .025, -.86, .3, .004, .1, .15); for (let i = 0; i < 9; i++) b.block('#c98d3a', 1.7 + r() * 1.1, 0, .1 + r() * .5, .05 + r() * .07, .02, .05); scene.add(b.mesh());
  const rond = textPlane('', .1, .1, { bg: '#6d4529' }); rond.visible = false; scene.add(rond);
  const N = 18, feuilles = Array.from({ length: PAGES }, (_, i) => { const { c, z } = page(i, e), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const g = new T.PlaneGeometry(W, HT, N, 1), m = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, color: '#f3eee2', toneMapped: false })), dos = new T.Mesh(g, new T.MeshStandardMaterial({ color: '#e6dfcc', roughness: 1, side: T.BackSide })); m.castShadow = true; scene.add(m, dos); return { m, g, z, k: 0, vu: -1 }; });
  const dessous = new Builder().block('#ded6c1', 0, 0, 0, W, .055, HT).mesh(); scene.add(dessous); const cercle = new T.Mesh(new T.RingGeometry(.17, .2, 28), new T.MeshBasicMaterial({ color: '#c8322b' })); cercle.rotation.x = -Math.PI / 2; cercle.visible = false; scene.add(cercle);
  /** La feuille s'enroule depuis le bord droit : chaque colonne tourne un peu après sa voisine. */
  const plier = (f: (typeof feuilles)[number], i: number) => { const P = f.g.getAttribute('position'), da = W / N, base = .07 + (PAGES - i) * .012 * (1 - f.k) + i * .012 * f.k; let X0 = -W / 2, Y0 = base; for (let c = 0; c <= N; c++) { if (c) { const a = Math.PI * Math.min(1, Math.max(0, f.k * 1.5 - .5 * (1 - c / N))); X0 += Math.cos(a) * da; Y0 += Math.sin(a) * da; } for (let l = 0; l < 2; l++) P.setXYZ(l * (N + 1) + c, X0, Math.max(base, Y0), l ? HT / 2 : -HT / 2); } P.needsUpdate = true; f.g.computeVertexNormals(); f.g.computeBoundingSphere(); };
  let R = { page: 0, choisi: null as string | null }; const pointe = new T.SpotLight('#ffe9c4', 26, 12, .75, .7, 1.4); pointe.position.set(2.6, 5, -2.4); pointe.target.position.set(0, 0, 0); scene.add(pointe, pointe.target);
  return {
    scene, at: {}, vues: { journal: { t: [0, 0, 0], az: 0, el: 1.36, p: 2.62, l: 5.6 } }, regler(q) { R = q; },
    viser(ray) { const f = feuilles[R.page]!; const h = ray.intersectObject(f.m)[0]; if (!h?.uv) return null; const u = h.uv.x * L, v = (1 - h.uv.y) * H; return f.z.find((q) => u >= q.x && u <= q.x + q.w && v >= q.y && v <= q.y + q.h)?.id ?? null; },
    update(dt) {
      feuilles.forEach((f, i) => { const but = i < R.page ? 1 : 0; f.k += Math.max(-dt * 1.7, Math.min(dt * 1.7, but - f.k)); if (f.k !== f.vu) { plier(f, i); f.vu = f.k; } }); const q = R.choisi ? feuilles[R.page]!.z.find((x) => x.id === R.choisi) : null; cercle.visible = !!q && q.w < 300; if (q) cercle.position.set(((q.x + q.w / 2) / L - .5) * W, .15, ((q.y + 70) / H - .5) * HT);
    },
    liberer() { liberer(scene); },
  };
}
