/** Le local du lundi : la table, le café, le tableau. On s'y assoit à six, on s'y dispute à deux, et un stagiaire y attend avec sa caisse. */
import { Builder, clair, hasard, liberer, melange, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatReunion { graine: number; couleurs: [string, string]; pro: boolean; mode: 'lundi' | 'dispute' | 'stage'; gens: Quelquun[]; moi: Pick<Quelquun, 'traits' | 'habit'>; mot: string }
export interface MondeReunion extends MondeSalle { vues: Record<string, Vue>; vueDe: (i: number) => Vue; atM: V3[]; /** Qui parle, et comment ça finit : pour lui (0), pour l'autre (1), pour personne (2). */ regler: (parle: number | null, issue: number | null) => void }
const K = 1.34, H = 1.02;
export function creerReunion(e: EtatReunion): MondeReunion {
  const { scene, b } = depart(e.couleurs, '#1d211f'), r = hasard(e.graine), [c1, c2] = e.couleurs, n = e.gens.length, bois = e.pro ? '#5a4030' : '#a9804f', mz = -4.6; piece(b, 10, 9.2, e.couleurs, e.pro ? '#e3e2dc' : '#e2cfa3', e.pro ? ['#8d7a64', '#84715b'] : ['#b6ab98', '#aba08d']);
  // Le tableau, la fenêtre et le percolateur
  b.block('#dfe3e0', .3, 1.7, mz + .08, 3.7, 1.9, .06).block('#fbfcfa', .3, 1.78, mz + .12, 3.5, 1.74, .04).block('#8a9290', .3, 1.62, mz + .2, 3.7, .06, .2); for (let i = 0; i < 3; i++) b.block([c1, '#2b333a', '#c43c2f'][i]!, -.6 + i * .3, 1.68, mz + .22, .22, .05, .05);
  const titre = textPlane(e.mot.toUpperCase(), 2.7, .5, { bg: '#fbfcfa', fg: '#24303a' }); titre.position.set(.3, 3.2, mz + .16); scene.add(titre); for (let i = 0; i < 4; i++) b.block(i ? '#9aa6a8' : melange(c1, '#ffffff', .15), -.1 - (i % 2) * .25, 2.78 - i * .26, mz + .15, 2.1 - (i % 2) * .5 - r() * .3, .07, .02);
  b.block('#f6f2e8', -4.92, 1.6, -1, .08, 1.7, 2.2).block('#a9c9d4', -4.88, 1.7, -1, .06, 1.5, 2); b.block(bois, 3.9, 0, -4.1, 1.7, 1.05, .75).block('#cfd4d2', 3.6, 1.05, -4.1, .5, .75, .45).block('#22282a', 3.6, 1.2, -3.86, .3, .22, .06).add('cyl', c1, 4.2, 1.15, -4, .16, .2, .16).add('cyl', '#f4efe2', 4.42, 1.15, -4.1, .16, .2, .16);
  const at: Record<string, V3> = {}, chaise = (x: number, z: number, ry: number) => { b.at(x, 0, z, ry).block('#37424a', 0, .62, 0, .78, .09, .72).block('#37424a', 0, .7, -.36, .78, .9, .08); for (const s of [-1, 1]) for (const q of [-1, 1]) b.block('#2a3238', s * .32, 0, q * .28, .06, .62, .06); b.at(); };
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs, e.mode !== 'stage'); moi.g.scale.setScalar(K); const vues: Record<string, Vue> = {}, tasse = (x: number, z: number, c: string) => b.add('cyl', c, x, H + .09, z, .15, .18, .15).add('cyl', '#3a2417', x, H + .175, z, .12, .02, .12);
  let atM: V3[] = [], places: { x: number; z: number; ry: number }[];
  if (e.mode === 'lundi') {
    const L = 4.7; b.block(bois, 0, H - .1, -.6, 1.9, .1, L); for (const s of [-1, 1]) for (const z of [-2.6, 1.4]) b.block('#4a3a2c', s * .75, 0, z, .12, H - .1, .12); places = e.gens.map((_, i) => ({ x: (i % 2 ? 1 : -1) * 1.5, z: 1.05 - Math.floor(i / 2) * 1.35, ry: (i % 2 ? -1 : 1) * 1.35 }));
    for (const q of places) { chaise(q.x, q.z, q.ry); b.block('#fdfcf7', q.x * .5, H, q.z, .36, .012, .5, .12).block('#24303a', q.x * .5 + .2, H + .01, q.z + .1, .03, .02, .24, .5); tasse(q.x * .36, q.z - .36, r() < .5 ? c1 : '#f4efe2'); }
    b.add('cyl', '#cfd4d2', 0, H + .2, -.4, .3, .42, .3).add('cyl', '#e8dcc4', .05, H + .03, .55, .5, .05, .5); for (let i = 0; i < 5; i++) b.add('ball', '#c98d48', .05 + Math.cos(i * 1.3) * .14, H + .09, .55 + Math.sin(i * 1.3) * .14, .2, .11, .13, i);
    chaise(0, -3.1, 0); poser(scene, moi.g, 0, 0, -3.05, 0); vues.table = { t: [0, 1.35, -.75], az: 0, el: .3, p: 4.7, l: 10 };
  } else if (e.mode === 'dispute') {
    b.block(bois, 0, H - .1, -1.1, 2.1, .1, 1.5); for (const s of [-1, 1]) for (const z of [-1.7, -.5]) b.block('#4a3a2c', s * .85, 0, z, .12, H - .1, .12); tasse(.1, -.8, c1); b.block('#fdfcf7', -.5, H, -1, .4, .012, .55, .3).block('#fdfcf7', .55, H, -1.1, .4, .012, .55, -.4); chaise(0, -2.2, 0); poser(scene, moi.g, 0, 0, -2.15, 0);
    places = [{ x: -1.5, z: -.35, ry: 1.15 }, { x: 1.5, z: -.35, ry: -1.15 }]; vues.table = { t: [0, 1.65, -.8], az: 0, el: .1, p: 4.5, l: 9 };
  } else {
    places = [{ x: -.75, z: -.7, ry: .55 }]; poser(scene, moi.g, .95, 0, -.9, -.65); b.block(bois, 0, 1.35, -4.35, 0, 0, 0); vues.table = { t: [.1, 1.5, -.9], az: .06, el: .1, p: 4.3, l: 9 };
    // Trois crochets : la trousse, le micro, le sifflet
    b.block(bois, .3, 1.28, mz + .3, 3.7, .09, .45).block('#c43c2f', -1, 1.37, mz + .32, .55, .36, .26).block('#fff', -1, 1.5, mz + .46, .22, .07, .02).block('#fff', -1, 1.43, mz + .46, .07, .21, .02).add('cyl', '#2b333a', .3, 1.55, mz + .32, .09, .36, .09).add('ball', '#8a9290', .3, 1.8, mz + .32, .2, .22, .2).add('ball', '#f0f0ea', 1.6, 1.56, mz + .32, .38, .38, .38).add('ball', '#22282a', 1.62, 1.6, mz + .48, .13, .13, .08);
  }
  scene.add(b.mesh()); atM = places.map((q) => [q.x, e.mode === 'lundi' ? 2.75 : 3.15, q.z]); at.table = [0, 2, 0];
  const gens = e.gens.map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs, e.mode === 'lundi'), o = places[i]!; q.g.scale.setScalar(K); poser(scene, q.g, o.x, 0, o.z, o.ry); return { q, o, ph: r() * 6 }; });
  const caisse = new Builder().block('#b98d56', 0, 0, 0, .62, .4, .42).block('#a87c47', 0, .39, 0, .66, .03, .1).add('cyl', '#5f9a55', -.14, .52, .05, .05, .3, .05).add('ball', '#6fae5f', -.14, .7, .05, .26, .24, .24).block(clair(c2) ? c1 : c2, .15, .38, -.02, .2, .16, .16).mesh(); caisse.visible = e.mode === 'stage'; if (gens[0]) { caisse.position.set(0, .82, .42); gens[0].q.g.add(caisse); }
  // Le mur de droite ne se voit que de l'intérieur
  const mur = new T.Mesh(new T.PlaneGeometry(12, 4.6), new T.MeshStandardMaterial({ color: e.pro ? '#e3e2dc' : '#e2cfa3', roughness: .95 })); mur.receiveShadow = true; poser(scene, mur, 5, 2.2, 1.2, -Math.PI / 2); const bande = new T.Mesh(new T.PlaneGeometry(12, .3), new T.MeshStandardMaterial({ color: c1 })); poser(scene, bande, 4.98, 4, 1.2, -Math.PI / 2);
  const lampe = new T.PointLight('#ffe2b4', 24, 13, 1.7); lampe.position.set(.6, 4, .2); scene.add(lampe); let parle: number | null = null, issue: number | null = null, ti = 0;
  return {
    scene, at, atM, vues, vueDe: (i) => { const o = places[i] ?? places[0]!; return e.mode === 'lundi' ? { t: [o.x * .8, 1.6, o.z], az: o.x < 0 ? .7 : -.6, el: .14, p: 3.4, l: 6.8 } : { t: [o.x * .55, 1.75, o.z - .2], az: o.x < 0 ? .3 : -.3, el: .06, p: 3.7, l: 7.6 }; },
    regler(q, i) { parle = q; if (i !== issue) { issue = i; ti = 0; } },
    update(dt, t) {
      ti += dt; const u = Math.min(1, ti * 1.4); gens.forEach(({ q, o, ph }, i) => {
        const dit = parle === i, s = Math.sin(t * 1.3 + ph), perd = issue !== null && e.mode === 'dispute' && issue !== 2 && issue !== i, gagne = issue !== null && !perd;
        q.tete.rotation.set(dit ? Math.sin(t * 5) * .07 : gagne ? Math.max(0, Math.sin(ti * 5)) * .2 * (ti < 2.2 ? 1 : 0) : .06 + s * .03, parle !== null && !dit && e.mode === 'lundi' ? Math.sin(Math.atan2((places[parle]?.x ?? 0) - o.x, (places[parle]?.z ?? 0) - o.z) - o.ry) * .7 : s * .12, 0);
        if (e.mode === 'stage') { const libre = issue !== null; q.bras[0].rotation.set(-1.05, 0, .12); q.bras[1].rotation.set(libre ? -2.6 + Math.sin(t * 8) * .25 * (ti < 2.5 ? 1 : 0) : -1.05, 0, -.12); }
        else { q.bras[1].rotation.set(dit ? -.6 - Math.abs(Math.sin(t * 3.4)) * .5 : -.35 * (e.mode === 'lundi' ? 1 : .2), 0, dit ? -.1 : 0); q.bras[0].rotation.set(dit ? -.4 + Math.sin(t * 2.6) * .25 : e.mode === 'lundi' ? -.35 : -.05, 0, 0); }
        if (e.mode === 'dispute') { q.g.rotation.y = o.ry + (perd ? (o.x < 0 ? -1.5 : 1.5) * u : dit ? 0 : (o.x < 0 ? -.25 : .25)); q.g.position.x = o.x - (dit ? Math.sign(o.x) * .16 : 0) * (.6 + .4 * Math.sin(t * 3)); }
      });
      const vers = parle !== null ? places[parle] : null; moi.tete.rotation.set(.02 + Math.sin(t * .8) * .03, vers ? Math.max(-.8, Math.min(.8, Math.atan2(vers.x - moi.g.position.x, vers.z - moi.g.position.z) - moi.g.rotation.y)) * .8 : Math.sin(t * .5) * .25, 0); moi.bras[1].rotation.x = issue !== null ? -1.1 + Math.sin(t * 3) * .12 * (1 - u) : e.mode === 'stage' ? -.1 : -.4; moi.bras[0].rotation.x = e.mode === 'stage' ? -.05 : -.4;
    },
    liberer() { liberer(scene); },
  };
}
