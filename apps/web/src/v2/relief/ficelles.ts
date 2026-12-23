/** Le mur aux ficelles : chaque décision est une fiche épinglée, chaque effet une étiquette au bout d'un fil rouge. */
import type { Ficelle } from '@president-fc/engine';
import { Builder, liberer, T, type Vue } from './kit.ts';
import { depart, poser, type MondeSalle } from './salles.ts';

export interface EtatFicelles { graine: number; couleurs: [string, string]; fiches: (Pick<Ficelle, 'id' | 'quoi' | 'choix'> & { jour: string; effets: Ficelle['effets'] })[] }
export interface MondeFicelles extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { choisi: number | null }) => void }
/** Une carte de papier écrite à la main, sur plusieurs lignes. */
function papier(w: number, h: number, fond: string, lignes: { t: string; taille: number; gras?: boolean; c?: string; max: number }[]): T.Mesh {
  const c = document.createElement('canvas'), k = 260; c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d')!; x.fillStyle = fond; x.fillRect(0, 0, c.width, c.height); x.textBaseline = 'alphabetic'; let y = 16;
  for (const l of lignes) { x.fillStyle = l.c ?? '#26231f'; x.font = `${l.gras ? 800 : 600} ${l.taille}px 'Barlow Condensed',sans-serif`; const mots = l.t.split(' '); let s = '', n = 0; const ecrire = (q: string) => { y += l.taille; x.fillText(q, 18, y); n++; }; for (const m of mots) { if (s && x.measureText(`${s} ${m}`).width > c.width - 34) { if (n === l.max - 1) { while (x.measureText(`${s}…`).width > c.width - 34) s = s.slice(0, -1); s += '…'; break; } ecrire(s); s = m; } else s = s ? `${s} ${m}` : m; } if (s && n < l.max) ecrire(s); y += 7; }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 6; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, color: '#f4efe4', toneMapped: false })); return m;
}
const W = 1.5, H = .92, PAS = 1.42;
export function creerFicelles(e: EtatFicelles): MondeFicelles {
  const { scene, b } = depart(e.couleurs, '#2a221a', 9), [c1, c2] = e.couleurs, n = Math.max(1, e.fiches.length), HT = n * PAS + .7; b.block('#c39a66', 0, 0, -.06, 4.5, HT, .1); for (let i = 0; i < 70; i++) b.block(i % 2 ? '#b78d59' : '#cda676', -2.1 + ((i * 37) % 42) / 10, .1 + ((i * 53) % 100) / 100 * (HT - .3), -.008, .07, .03, .01); for (const s of [-1, 1]) b.block('#6a4a2e', s * 2.3, -.1, 0, .14, HT + .2, .16); b.block('#6a4a2e', 0, -.1, 0, 4.7, .14, .16).block('#6a4a2e', 0, HT, 0, 4.7, .14, .16).block('#d9d0bc', 0, -1.6, -.3, 14, HT + 5, .1).block(c1, 0, HT + .5, -.22, 14, .22, .04).block(c2, 0, HT + .4, -.22, 14, .08, .04); scene.add(b.mesh());
  const fil = new T.MeshStandardMaterial({ color: '#8e6a5c', roughness: .9 }), vifM = new T.MeshStandardMaterial({ color: '#d42f27', emissive: '#d42f27', emissiveIntensity: .35, roughness: .7 }), y0 = (i: number) => HT - .35 - (i + .5) * PAS;
  const G = e.fiches.map((f, i) => {
    const y = y0(i), g = new T.Group(), carte = papier(W, H, '#fbf4df', [{ t: f.jour, taille: 27, c: '#8a7f6c', max: 1 }, { t: f.quoi, taille: 40, gras: true, max: 2 }, { t: f.choix, taille: 34, max: 2, c: '#54493a' }]); carte.position.set(-1.3, y, .05); carte.rotation.z = (i % 2 ? 1 : -1) * .025; carte.userData.i = i; g.add(carte); const fils: T.Mesh[] = [], etiq: T.Mesh[] = [], ne = Math.min(3, f.effets.length);
    f.effets.slice(0, 3).forEach((x, k) => { const Y = y + ((ne - 1) / 2 - k) * .44, h = ne === 1 ? .62 : .4, m = papier(1.62, h, x.sens > 0 ? '#d3ebc6' : x.sens < 0 ? '#f3cdbf' : '#e7e2d2', [{ t: x.texte, taille: ne === 1 ? 38 : 38, gras: true, max: ne === 1 ? 3 : 2 }]); m.position.set(1.28, Y, .05); m.rotation.z = ((i + k) % 2 ? 1 : -1) * .02; m.userData.i = i; g.add(m); etiq.push(m); const a = new T.Vector3(-1.3 + W / 2 - .06, y + H / 2 - .12, .09), z = new T.Vector3(1.28 - .74, Y + h / 2 - .07, .09), mil = a.clone().lerp(z, .5); mil.y -= .13; const tube = new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mil, z), 14, .012, 5), fil); g.add(tube); fils.push(tube); const p = new Builder().add('ball', c1, z.x, z.y, .1, .08, .08, .08).mesh(); g.add(p); });
    g.add(new Builder().add('ball', '#d42f27', -1.3 + W / 2 - .06, y + H / 2 - .12, .1, .1, .1, .1).mesh()); scene.add(g); return { g, carte, fils, etiq, y };
  });
  if (!e.fiches.length) { const v = papier(2.4, .7, '#fbf4df', [{ t: 'Rien d’épinglé. Décidez, on verra bien.', taille: 60, gras: true, max: 2 }]); poser(scene, v, 0, HT / 2, .05); }
  let R = { choisi: null as number | null }; const vues: Record<string, Vue> = { mur: { t: [0, HT / 2, 0], az: 0, el: .02, p: Math.max(4.75, HT * .62), l: Math.max(9, HT * 2.1) } }; G.forEach((q, i) => { vues[`f${i}`] = { t: [0, q.y, 0], az: i % 2 ? .06 : -.06, el: .02, p: 4.45, l: 7.6 }; });
  return {
    scene, at: {}, vues, viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.i !== undefined); return h ? (h.object.userData.i as number) : null; }, regler(q) { R = q; },
    update(_dt, t) { G.forEach((q, i) => { const on = R.choisi === i; for (const f of q.fils) f.material = on ? vifM : fil; q.etiq.forEach((m, k) => { m.position.z = on ? .09 + Math.sin(t * 3 + k) * .012 : .05; m.scale.setScalar(on ? 1.04 : 1); }); q.carte.scale.setScalar(on ? 1.05 : 1); }); },
    liberer() { liberer(scene); },
  };
}
