/** À l'hôpital : la jambe en l'air, la fenêtre, une chaise pour le visiteur, et ce qu'on a apporté sur la table de nuit. */
import type { Cadeau } from '@president-fc/engine';
import { Builder, clair, hasard, liberer, melange, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatChambre { graine: number; couleurs: [string, string]; numero: number; nom: string; soir: boolean; lui: Quelquun['traits']; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeChambre extends MondeSalle { vues: Record<string, Vue>; regler: (c: Cadeau | null, fin: boolean) => void }
const K = 1.42;
export function creerChambre(e: EtatChambre): MondeChambre {
  const { scene, b } = depart(e.couleurs, e.soir ? '#1a2027' : '#262c2e'), r = hasard(e.graine), [c1, c2] = e.couleurs, X = -.3, Z = -2.2; piece(b, 9, 8, ['#8fb3b8', '#dfe9e8'], '#e6ece6', ['#cfd3ca', '#c5c9c0']);
  // La fenêtre et la ville
  b.block('#f7f8f5', -3, 1.5, -3.95, 2, 2.1, .08).block(e.soir ? '#1c2c44' : '#a9cbd9', -3, 1.6, -3.9, 1.8, 1.9, .03); for (let i = 0; i < 6; i++) { const h = .35 + r() * .7; b.block(e.soir ? '#111b2a' : '#b98d6c', -3.75 + i * .3, 1.6, -3.88, .28, h, .02); if (e.soir) b.block('#ffd98a', -3.77 + i * .3, 1.7 + r() * .2, -3.865, .07, .09, .01); } b.block('#f7f8f5', -3, 1.6, -3.85, .06, 1.9, .03);
  // Le lit : tête relevée, drap, potence
  const m = '#dfe5e6'; b.block('#8d999d', X, .35, Z + 1.25, 1.75, .14, 3.7).block('#fbfcfa', X, .49, Z + 1.25, 1.65, .34, 3.6).block(m, X, .3, Z - .65, 1.8, 1.75, .1).block(m, X, .3, Z + 3.1, 1.8, .85, .1).block('#fff', X, .85, Z - .45, 1.2, .8, .28); for (const s of [-1, 1]) { b.block('#8d999d', X + s * .85, .1, Z + 1, .06, .06, 2); for (const z of [-.5, 2.95]) b.add('cyl', '#3b444a', X + s * .75, .16, Z + z, .1, .3, .3, 0, 0, Math.PI / 2); }
  b.block('#7fa9b4', X + .32, .83, Z + 1.75, .98, .28, 2.5).block('#97bcc5', X + .32, .83, Z + .62, 1, .32, .3).block('#7fa9b4', X - .52, .83, Z + 2.45, .62, .08, 1.1);
  b.block('#8d999d', X - 1.02, 0, Z - .75, .08, 3.3, .08).block('#8d999d', X - .7, 3.22, Z - .75, .7, .07, .08).block('#8d999d', X - .38, 3.22, Z + .85, .07, .07, 3.2).block('#b9c2c5', X - .38, 1.95, Z + 2.4, .025, 1.28, .025);
  // La jambe plâtrée, suspendue
  b.add('box', '#fbfbf6', X - .32, 1.33, Z + 1.55, .4, .4, 2, 0, -.42).add('box', '#fbfbf6', X - .32, 1.98, Z + 2.42, .4, .55, .32, 0, -.42).add('box', e.lui.peau, X - .32, 2.24, Z + 2.44, .32, .1, .2, 0, -.42).add('box', c1, X - .32, 1.62, Z + 2.02, .43, .06, .2, 0, -.42); for (const [x, y, z, c] of [[-.06, 1.6, 1.7, c1], [-.02, 1.35, 1.2, '#d6453d'], [-.08, 1.5, 1.45, '#2f5d78']] as const) b.add('box', c, X + x - .05, y, Z + z, .02, .1, .22, 0, -.42);
  // La table de nuit, la perfusion, la chaise
  b.block('#e9e2cf', 1.35, 0, Z - .1, .95, 1.15, .85).block('#cfc6ae', 1.35, .55, Z + .34, .8, .4, .02).add('cyl', '#bcd8e0', 1.05, 1.27, Z - .3, .16, .24, .16); b.block('#b9c2c5', -1.75, 0, Z - .3, .05, 3, .05).block('#b9c2c5', -1.75, 2.95, Z - .3, .45, .04, .04).add('ball', '#e6f3f6', -1.58, 2.65, Z - .3, .28, .45, .16);
  const cx = 1.75, cz = Z + 1.35; b.at(cx, 0, cz, -1.25).block('#55707a', 0, .72, 0, .95, .1, .9).block('#55707a', 0, .82, -.42, .95, 1.1, .1); for (const s of [-1, 1]) for (const q of [-1, 1]) b.block('#8d999d', s * .4, 0, q * .36, .07, .72, .07); b.at(); scene.add(b.mesh());
  const lui = personnage(e.lui, { type: 'pull', haut: '#a9c6d6', bas: '#a9c6d6' }, e.couleurs, true); lui.g.scale.setScalar(K); poser(scene, lui.g, X, .02, Z + .1, 0); lui.g.rotation.x = -.16; const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs, true); moi.g.scale.setScalar(K); poser(scene, moi.g, cx, 0, cz, -1.25);
  const dons = { maillot: new T.Group(), fruits: new T.Group(), radio: new T.Group() }; const f = new Builder().add('box', c1, 0, .55, 0, .85, .95, .06).add('box', c1, -.55, .82, 0, .32, .34, .06, 0, 0, .5).add('box', c1, .55, .82, 0, .32, .34, .06, 0, 0, -.5).add('box', c2, 0, 1.03, .01, .3, .07, .07); dons.maillot.add(f.mesh()); const n = textPlane(String(e.numero), .5, .5, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); n.position.set(0, .55, .035); dons.maillot.add(n); const s = new Builder(); for (let i = 0; i < 12; i++) s.add('box', clair(c1) ? '#22303a' : '#f7f3e8', -.32 + r() * .64, .16 + r() * .22, .036, .17, .015, .004, 0, 0, (r() - .5) * .7); dons.maillot.add(s.mesh()); dons.maillot.scale.setScalar(.95);
  const p = new Builder().block('#7a3040', 0, 0, 0, .7, .1, .5); for (let i = 0; i < 12; i++) p.add('ball', i % 3 ? '#4a2718' : '#f0e4cc', -.24 + (i % 4) * .16, .14, -.15 + Math.floor(i / 4) * .15, .13, .1, .13); p.add('box', '#7a3040', 0, .3, -.27, .7, .06, .5, 0, 1.2); dons.fruits.add(p.mesh()); dons.radio.add(new Builder().block('#b04a34', 0, 0, 0, .75, .48, .26).block('#e9ddc0', -.17, .1, .135, .3, .3, .01).add('cyl', '#22282b', .2, .28, .14, .16, .03, .16, 0, Math.PI / 2).add('box', '#b9c2c5', .3, .75, -.05, .02, .6, .02, 0, 0, -.25).mesh());
  for (const g of Object.values(dons)) { g.visible = false; poser(scene, g, X + .36, 1.12, Z + 1.55, -.25); }
  const lampe = new T.PointLight(e.soir ? '#ffdca6' : '#fff5e4', e.soir ? 22 : 15, 12, 1.7); lampe.position.set(.8, 3.6, Z + 1.4); scene.add(lampe);
  let don: Cadeau | null = null, fini = false, td = 0;
  return {
    scene, at: { lui: [X, 3, Z] as V3 }, vues: { chambre: { t: [.3, 1.35, Z + 1], az: -.36, el: .27, p: 4.9, l: 10 }, visage: { t: [.45, 1.75, Z + .2], az: -.2, el: .14, p: 3.3, l: 7 } },
    regler(c, x) { if (c !== don) { don = c; td = 0; for (const [k, g] of Object.entries(dons)) g.visible = k === c; } fini = x; },
    update(dt, t) {
      td += dt; const k = Math.max(0, 1 - td * 1.6); if (don) dons[don].position.y = 1.12 + k * k * .8; lui.tete.rotation.set(fini ? .02 : don ? .12 : .24, don && !fini ? .55 : fini ? .42 : -.35 + Math.sin(t * .3) * .2, 0); lui.bras[0].rotation.x = -.1; lui.bras[1].rotation.set(fini ? -.55 - Math.sin(t * 3.4) * .07 : -.1, 0, fini ? .55 : 0);
      moi.tete.rotation.set(.04, .05 + Math.sin(t * .5) * .08, 0); moi.bras.forEach((a, i) => a.rotation.set(fini && i === 0 ? -.55 - Math.sin(t * 3.4) * .07 : -.1, 0, 0)); lui.g.scale.y = K * (1 + Math.sin(t * 1.3) * .006);
    },
    liberer() { liberer(scene); },
  };
}
