/** Le vendredi soir au club : une longue table, l'équipe des deux côtés, le président au bout avec la louche. */
import { Builder, clair, hasard, liberer, melange, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatTablee { graine: number; couleurs: [string, string]; club: string; chic: boolean; phrase: string; moi: Pick<Quelquun, 'traits' | 'habit'>; /** Les trois premiers racontent : ils sont assis près de nous. */ gens: Quelquun['traits'][] }
export interface ReglageTablee { menu: 'spaghetti' | 'frites' | 'barbecue' | null; parle: number }
export interface MondeTablee extends MondeSalle { vues: Record<string, Vue>; regler: (r: ReglageTablee) => void }
const K = 1.42, H = 1.3, PAS = 1.5;

export function creerTablee(e: EtatTablee): MondeTablee {
  const { scene, b } = depart(e.couleurs, '#1d1916'), r = hasard(e.graine), [c1, c2] = e.couleurs, n = Math.min(12, e.gens.length), rangs = Math.ceil(n / 2), L = rangs * PAS + .8, z0 = 1.6, fond = z0 - L;
  const bois = e.chic ? '#6a4a33' : '#a5794c', mur = e.chic ? '#e6e0d3' : '#dcc99f', P = L + 7; piece(b, 11, P, e.couleurs, mur, e.chic ? ['#8b7257', '#816a51'] : ['#b3aa97', '#a69d8b']);
  // La nuit derrière la fenêtre, un fanion, la phrase du vestiaire
  const mz = -P / 2; for (const x of [-3.1, 3.1]) { b.block('#f4efe2', x, 1.35, mz + .04, 2.1, 1.75, .06).block('#1b2a3c', x, 1.45, mz + .08, 1.9, 1.55, .04).block('#f4efe2', x, 1.45, mz + .11, .07, 1.55, .03); }
  const t = (txt: string, w: number, h: number, bg: string, x: number, y: number) => { const m = textPlane(txt, w, h, { bg, fg: clair(bg) ? '#16201a' : '#fff' }); m.position.set(x, y, mz + .1); scene.add(m); }; t(e.club.toUpperCase(), 3.2, .6, c1, 0, 2.95); if (e.phrase) t(e.phrase, 3.2, .42, '#f7f1e0', 0, 2.36);
  b.block(bois, -4.9, 0, fond + 2, 1, 1.15, 3).block('#f1ece0', -4.9, 1.15, fond + 2, 1.05, .06, 3.05); for (let i = 0; i < 5; i++) b.add('cyl', '#7a4a1c', -4.9, 1.42, fond + .9 + i * .5, .15, .45, .15);
  // La table sur tréteaux et les bancs
  const zc = z0 - L / 2; b.block(bois, 0, H - .1, zc, 1.9, .1, L).block('#fbf6e8', 0, H, zc, 1.5, .015, L + .02); for (let i = 0; i < Math.ceil(L); i++) b.block(i % 2 ? c1 : melange(c1, '#ffffff', .75), 0, H + .012, z0 - .5 - i, .42, .008, 1);
  for (const z of [z0 - .8, zc, fond + .8]) for (const s of [-1, 1]) b.block('#5a4632', s * .7, 0, z, .1, H - .1, .1); for (const s of [-1, 1]) { b.block(bois, s * 1.72, .72, zc, .8, .1, L); for (const z of [z0 - .5, zc, fond + .5]) b.block('#5a4632', s * 1.72, 0, z, .6, .72, .1); }
  const at: Record<string, V3> = {}, vues: Record<string, Vue> = {}, mets = { spaghetti: new Builder(), frites: new Builder(), barbecue: new Builder() };
  const gens = e.gens.slice(0, n).map((q, i) => {
    // Le capitaine à gauche, l'ancien en face, le plus jeune à côté du capitaine.
    const s = i % 2 ? 1 : -1, z = z0 - .75 - Math.floor(i / 2) * PAS, habits = [c1, '#40505c', melange(c1, '#000', .25), '#7b6a55', '#e9e4d8', '#54705c'], g = personnage(q, { type: i % 3 === 0 ? 'training' : 'pull', haut: habits[Math.floor(r() * habits.length)]!, bas: '#2f3a46' }, e.couleurs, true); g.g.scale.setScalar(K); poser(scene, g.g, s * 1.72, 0, z, -s * Math.PI / 2);
    b.add('cyl', '#fdfbf5', s * .55, H + .03, z, .52, .03, .52).add('cyl', i % 4 === 3 ? '#e2a13c' : '#9fc3d1', s * .34, H + .15, z - .42, .15, .28, .15);
    mets.spaghetti.add('ball', '#e8c36a', s * .55, H + .07, z, .38, .12, .38).add('ball', '#b33f27', s * .55, H + .13, z, .22, .09, .22);
    mets.frites.add('ball', '#7a4428', s * .62, H + .1, z - .09, .17, .16, .17).add('ball', '#7a4428', s * .5, H + .1, z - .14, .17, .16, .17); for (let k = 0; k < 7; k++) mets.frites.add('box', '#ecc04f', s * .55 + (r() - .5) * .3, H + .07 + r() * .05, z + .1 + (r() - .5) * .16, .05, .05, .22, r() * 3);
    mets.barbecue.add('box', '#8a3d24', s * .6, H + .08, z - .08, .1, .09, .34, .3).add('box', '#6d2f1c', s * .48, H + .08, z - .06, .1, .09, .32, -.2).add('ball', '#6fae4a', s * .6, H + .08, z + .14, .2, .12, .16);
    at[i] = [s * 1.6, 3.25, z]; vues[i] = { t: [s * 1.15, 1.95, z], az: s < 0 ? .75 : -.3, el: .1, p: 3.1, l: 6.6 }; return { g, s, z, ph: r() * 6 };
  });
  // Les plats au milieu, un par menu
  for (let k = 0; k < rangs; k += 2) { const z = z0 - 1.5 - k * PAS; mets.spaghetti.add('cyl', '#8d979c', 0, H + .2, z, .52, .36, .52).add('ball', '#e8c36a', 0, H + .38, z, .44, .14, .44); mets.frites.add('cyl', '#c9b084', 0, H + .12, z, .5, .2, .5); for (let q = 0; q < 14; q++) mets.frites.add('box', '#ecc04f', (r() - .5) * .34, H + .25 + r() * .1, z + (r() - .5) * .34, .05, .05, .26, r() * 3, r() - .5); mets.barbecue.block('#b9c0c4', 0, H + .02, z, .6, .05, .9); for (let q = 0; q < 6; q++) mets.barbecue.add('box', q % 2 ? '#8a3d24' : '#6d2f1c', -.18 + (q % 2) * .32, H + .12, z - .3 + q * .12, .3, .09, .09); }
  scene.add(b.mesh()); const plats = Object.entries(mets).map(([k, m]) => { const o = m.mesh(); o.visible = false; scene.add(o); return [k, o] as const; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(K); poser(scene, moi.g, 0, 0, fond - .75, 0); const louche = new Builder().add('box', '#aab2b6', 0, -.72, .1, .05, .5, .05).add('ball', '#aab2b6', 0, -.98, .12, .18, .12, .18).mesh(); moi.bras[1].add(louche);
  const ampoules = new Builder(); for (let i = 0; i < 16; i++) { const k = i / 15; ampoules.add('ball', '#ffe2a0', -4.6 + k * 9.2, 4.5 - Math.sin(k * Math.PI) * .45, zc - 1, .14, .18, .14); } const guirlande = ampoules.mesh(); guirlande.material = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); guirlande.castShadow = false; scene.add(guirlande);
  for (const z of [z0 - .5, fond + 1]) { const l = new T.PointLight('#ffce8a', 26, 14, 1.7); l.position.set(0, 3.7, z); scene.add(l); }
  vues.table = { t: [0, 1.55, zc + .6], az: 0, el: .36, p: 5.1, l: 11 }; let g: ReglageTablee = { menu: null, parle: -1 };
  return {
    scene, at, vues, regler(x) { g = x; for (const [k, o] of plats) o.visible = k === x.menu; },
    update(_d, q) {
      gens.forEach(({ g: a, s, ph }, i) => {
        const parle = g.parle === i, mange = !!g.menu && !parle && Math.sin(q * .7 + ph) > .1, c = Math.max(0, Math.sin(q * 2.2 + ph));
        a.bras[0].rotation.x = parle ? -.5 - Math.sin(q * 3.1) * .4 : -.1; a.bras[1].rotation.x = mange ? -.12 - c * .75 : parle ? -.35 - Math.sin(q * 2.3 + 1) * .3 : -.1;
        // Quand l'un parle, les autres se tournent vers lui.
        const cible = g.parle >= 0 ? gens[g.parle]! : null, dz = cible ? cible.z - gens[i]!.z : 0; a.tete.rotation.set(mange ? .16 : parle ? -.06 + Math.sin(q * 3.1) * .06 : .03, cible && !parle ? -s * -Math.atan2(dz, cible.s === s ? .6 : 3) * .7 : parle ? Math.sin(q * .9) * .3 - s * .25 : Math.sin(q * .5 + ph) * .45, 0); a.g.position.y = g.menu && !g.parle ? 0 : Math.abs(Math.sin(q * 1.4 + ph)) * .012;
      });
      moi.bras[1].rotation.x = g.menu ? -.7 + Math.sin(q * 1.8) * .18 : -.5; moi.bras[0].rotation.x = -.15; moi.tete.rotation.set(.08, Math.sin(q * .6) * .35, 0);
    },
    liberer() { liberer(scene); },
  };
}
