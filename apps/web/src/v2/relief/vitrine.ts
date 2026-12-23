/** Né de vos décisions : une grande table, et un objet posé pour chaque chose que le président a fait exister. */
import type { ObjetNe } from '@president-fc/engine';
import { Builder, C, clair, hasard, liberer, T, textPlane, type V3, type Vue } from './kit.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';

export interface EtatVitrine { graine: number; couleurs: [string, string]; pro: boolean; objets: { id: string; objet: ObjetNe; /** Arrêté faute d'argent. */ pause: boolean }[] }
export interface MondeVitrine extends MondeSalle { atO: V3[]; vueDe: (i: number | null) => Vue; regler: (sel: number | null) => void }

const COLS = 4, PX = 1.5, PZ = 1.35;

/** Chaque objet tient dans un cube d'un mètre, posé sur son socle. */
function objet(o: ObjetNe, [c1, c2]: [string, string], r: () => number): Builder {
  const b = new Builder(), bois = '#8a5f3a', nuit = '#22292d', acier = '#aeb6bb', craie = '#f7f3e8';
  switch (o) {
    case 'ecran': b.block(nuit, 0, .12, 0, .12, .2, .12).block(nuit, 0, 0, 0, .5, .05, .3).block(nuit, 0, .28, 0, 1, .62, .08).block('#0f4a5c', 0, .33, .045, .9, .52, .01); for (let i = 0; i < 5; i++) b.block(i === 3 ? '#ffc72c' : '#58d07c', -.32 + i * .16, .37, .055, .1, .1 + r() * .32, .01); break;
    case 'maison': b.block('#e9dcc0', 0, 0, 0, .8, .5, .6).add('prism', c1, 0, .5, 0, .95, .38, .75).block(bois, 0, 0, .31, .18, .32, .02); for (const s of [-1, 1]) b.block('#ffd98a', s * .26, .2, .31, .16, .16, .02); break;
    case 'chien': b.add('ball', '#b9783f', 0, .38, -.06, .3, .32, .6).add('ball', '#b9783f', 0, .6, .24, .28, .27, .28).add('box', '#f1e2c8', 0, .54, .4, .13, .12, .18).add('ball', '#1a1614', 0, .59, .5, .07, .06, .06).add('cyl', c1, 0, .48, .19, .24, .06, .24, 0, -.5).add('cyl', '#b9783f', 0, .58, -.36, .06, .28, .06, 0, -.6); for (const s of [-1, 1]) { b.add('box', '#8a5228', s * .15, .6, .22, .05, .2, .12).block('#b9783f', s * .09, 0, .14, .09, .3, .1).block('#b9783f', s * .09, 0, -.24, .09, .3, .1); } break;
    case 'coeur': b.add('sph', '#d4323f', -.17, .56, 0, .46, .46, .34).add('sph', '#d4323f', .17, .56, 0, .46, .46, .34).add('cone', '#d4323f', 0, .28, 0, .82, .56, .42, Math.PI / 4, Math.PI).block(acier, 0, 0, 0, .3, .04, .3); break;
    case 'verre': for (const s of [-1, 1]) b.add('cyl', '#dfeef2', s * .2, .04, 0, .26, .03, .26).add('cyl', '#dfeef2', s * .2, .22, 0, .04, .36, .04).add('cyl', '#f0c75a', s * .2, .6, 0, .22, .4, .22).add('cyl', '#fff8e2', s * .2, .82, 0, .22, .05, .22); break;
    case 'micro': b.add('cyl', nuit, 0, .03, 0, .46, .06, .46).add('cyl', acier, 0, .32, 0, .06, .56, .06).add('ball', '#525c62', 0, .74, 0, .34, .4, .34).add('cyl', c1, 0, .56, 0, .22, .1, .22); break;
    case 'journal': for (let i = 0; i < 4; i++) b.block(i % 2 ? '#e6e0cf' : craie, 0, i * .07, 0, .82, .06, .6, (r() - .5) * .3); b.block(nuit, 0, .275, -.16, .6, .01, .1).block('#8b949a', -.18, .275, .1, .26, .01, .26).block('#8b949a', .18, .275, .1, .22, .01, .04).block('#8b949a', .18, .275, .18, .22, .01, .04); break;
    case 'banc': b.block(c1, 0, .3, 0, 1, .07, .34).block(c1, 0, .42, -.17, 1, .28, .05); for (const s of [-1, 1]) b.block(acier, s * .4, 0, 0, .06, .3, .3); break;
    case 'haltere': b.add('cyl', acier, 0, .3, 0, .07, 1, .07, 0, 0, Math.PI / 2); for (const s of [-1, 1]) b.add('cyl', nuit, s * .36, .3, 0, .56, .1, .56, 0, 0, Math.PI / 2).add('cyl', c1, s * .47, .3, 0, .4, .09, .4, 0, 0, Math.PI / 2); break;
    case 'ballon': b.add('cyl', bois, 0, .03, 0, .4, .06, .4).add('sph', '#fbfbf6', 0, .42, 0, .72, .72, .72); for (let i = 0; i < 5; i++) b.add('hex', nuit, Math.cos(i * 1.256 + .3) * .31, .5, Math.sin(i * 1.256 + .3) * .31, .2, .04, .2, -i * 1.256 - .3 + Math.PI / 2, 1.3); break;
    case 'sifflet': b.add('cyl', '#ffc72c', -.12, .34, 0, .5, .3, .5, 0, Math.PI / 2).block('#ffc72c', .22, .42, 0, .5, .16, .3).block(nuit, .08, .56, 0, .14, .03, .2).add('cyl', nuit, -.42, .55, 0, .05, .3, .05, 0, 0, .7); break;
    case 'camion': b.block(c1, 0, .16, 0, 1, .46, .42).block('#d8ecf2', 0, .36, 0, .9, .17, .44).block(c2, 0, .2, 0, 1.01, .07, .43); for (const s of [-1, 1]) for (const q of [-1, 1]) b.add('cyl', nuit, s * .32, .13, q * .2, .24, .08, .24, 0, Math.PI / 2); break;
    case 'livre': b.block('#2f5f7a', -.04, 0, 0, .8, .14, .58, .1).block(c1, .03, .14, 0, .74, .13, .54, -.12).block('#b5533a', 0, .27, 0, .68, .12, .5, .2).block(craie, .05, .39, .02, .5, .02, .36, .2); break;
    case 'arbre': b.add('cyl', '#b0623b', 0, .13, 0, .42, .26, .42).add('cyl', bois, 0, .36, 0, .08, .3, .08); for (let i = 0; i < 7; i++) b.add('ball', C.leaf[i % 4]!, Math.cos(i * 2.2) * .2, .56 + (i % 3) * .14, Math.sin(i * 2.2) * .2, .34, .32, .34, i); break;
    case 'euro': for (let i = 0; i < 9; i++) b.add('cyl', i % 2 ? '#e0a92c' : '#ffc72c', (i % 3 - 1) * .3, .04 + Math.floor(i / 3) * .075 + (i % 3 === 1 ? .12 : 0), 0, .28, .07, .28); b.block('#e0a92c', 0, 0, 0, .27, .12, .27); break;
    case 'lampe': b.add('cyl', acier, 0, .4, 0, .06, .8, .06).add('cyl', nuit, 0, .03, 0, .36, .06, .36).block(nuit, 0, .76, 0, .7, .22, .1); for (let i = 0; i < 4; i++) b.block('#fff3c4', -.25 + i * .167, .8, .055, .13, .14, .02); break;
    case 'plaque': b.block(bois, 0, .06, -.06, .9, .74, .07).block('#e0b64c', 0, .14, -.01, .76, .56, .03); for (let i = 0; i < 3; i++) b.block('#7a5c1c', 0, .54 - i * .14, .01, i ? .46 : .58, .05, .01); break;
    case 'casserole': b.add('cyl', acier, 0, .24, 0, .74, .44, .74).add('cyl', '#c96b2b', 0, .455, 0, .68, .03, .68).block(nuit, .58, .36, 0, .44, .06, .1); for (let i = 0; i < 5; i++) b.add('ball', i % 2 ? '#e9dcc0' : '#6fae5f', Math.cos(i * 2) * .2, .47, Math.sin(i * 2) * .2, .14, .08, .14); break;
    case 'gilet': b.block('#d8f03a', 0, .14, 0, .66, .68, .24).block('#d8f03a', -.24, .74, 0, .2, .12, .24).block('#d8f03a', .24, .74, 0, .2, .12, .24).block('#eef2f0', 0, .3, 0, .68, .09, .26).block('#eef2f0', 0, .5, 0, .68, .09, .26).block(nuit, 0, .14, .125, .02, .66, .01); break;
    case 'camera': b.add('cyl', nuit, -.14, .2, .12, .05, .46, .05, 0, .3).add('cyl', nuit, .14, .2, .12, .05, .46, .05, 0, .3).add('cyl', nuit, 0, .2, -.16, .05, .46, .05, 0, -.3).block('#39434a', 0, .42, 0, .4, .32, .6).add('cyl', nuit, 0, .58, .4, .24, .24, .24, 0, Math.PI / 2).add('cyl', '#5fb8d8', 0, .58, .525, .18, .02, .18, 0, Math.PI / 2).block('#e03c31', .15, .7, .2, .05, .05, .05); break;
    case 'echarpe': for (let i = 0; i < 7; i++) b.block(i % 2 ? c2 : c1, -.42 + i * .14, .34 + Math.sin(i / 6 * Math.PI) * -.18, 0, .145, .34, .1); for (const s of [-1, 1]) b.block(bois, s * .5, 0, 0, .06, .8, .06); break;
  }
  return b;
}

export function creerVitrine(e: EtatVitrine): MondeVitrine {
  const { scene, b } = depart(e.couleurs, '#1c1f1d', 13), r = hasard(e.graine), [c1] = e.couleurs, n = e.objets.length, rangs = Math.max(1, Math.ceil(n / COLS)), prof = rangs * PZ, z0 = -prof / 2 + PZ / 2;
  piece(b, 10.4, Math.max(8, prof + 4.4), e.couleurs, e.pro ? '#dfddd5' : '#dcc797', e.pro ? ['#7d6b57', '#756450'] : ['#a89d89', '#9e937f'], 5.2);
  // Une table en gradins : les derniers rangs montent, on voit tout
  const bois = e.pro ? '#54402f' : '#a27a4c', hauteur = (rang: number) => .95 + (rangs - 1 - rang) * .34;
  for (let k = 0; k < rangs; k++) b.block(bois, 0, 0, z0 + k * PZ, COLS * PX + .7, hauteur(k), PZ).block(c1, 0, hauteur(k) - .09, z0 + k * PZ + PZ / 2 + .01, COLS * PX + .7, .07, .03);
  const lieux: V3[] = e.objets.map((_, i) => { const k = Math.floor(i / COLS), dans = Math.min(COLS, n - k * COLS); return [((i % COLS) - (dans - 1) / 2) * PX, hauteur(k), z0 + k * PZ]; });
  lieux.forEach(([x, y, z]) => b.add('cyl', '#efe8d6', x, y + .04, z, 1.12, .08, 1.12));
  scene.add(b.mesh()); poser(scene, textPlane('NÉ DE VOS DÉCISIONS', 4.6, .52, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), 0, hauteur(0) + 2.1, -Math.max(8, prof + 4.4) / 2 + .1);
  const objets = e.objets.map((o, i) => { const m = objet(o.objet, e.couleurs, r).mesh(o.pause ? new T.MeshStandardMaterial({ color: '#7c8286', roughness: 1 }) : undefined); const [x, y, z] = lieux[i]!; poser(scene, m, x, y + .08, z, (r() - .5) * .5); return { m, y: y + .08, ry: m.rotation.y }; });
  const spot = new T.PointLight('#ffe6b8', 26, 15, 1.7); spot.position.set(0, 5, prof / 2 + 1.6); scene.add(spot);
  let sel: number | null = null;
  return {
    scene, at: { table: [0, 1, 0] }, atO: lieux.map(([x, y, z]) => [x, y - .12, z + .56]),
    vues: { table: { t: [0, 1 + rangs * .12, 0], az: .12, el: .46, p: 3.4 + rangs * .62, l: 7.6 + rangs * .5 } },
    vueDe(i) { const o = i === null ? null : lieux[i]; return o ? { t: [o[0], o[1] + .5, o[2]], az: .18, el: .5, p: 2.3, l: 4.6 } : this.vues.table!; },
    regler(i) { sel = i; },
    update(_d, t) { objets.forEach((o, i) => { const on = sel === i, but = on ? o.ry + t * .8 : o.ry; o.m.rotation.y = but; o.m.position.y = o.y + (on ? .1 + Math.sin(t * 2.2) * .05 : 0); }); },
    liberer() { liberer(scene); },
  };
}
