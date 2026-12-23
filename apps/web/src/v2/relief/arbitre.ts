/** Le vestiaire de l'arbitre, une heure avant le match : un banc, un radiateur, un maillot noir et le président à la porte. */
import { Builder, liberer, melange, T, textPlane } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser } from './salles.ts';
import type { MondeSoiree, Quelquun } from './soirees.ts';

export interface EtatArbitre { couleurs: [string, string]; moi: Quelquun; lui: Quelquun; soigne: boolean }
/** Réponses : 0 le café, 1 la main, 2 « soyez juste » bien pris, 3 mal pris. */
export function creerArbitre(e: EtatArbitre): MondeSoiree {
  const { scene, b } = depart(e.couleurs, '#1e2422', 8), bois = '#8f6340';
  piece(b, 8.4, 6.4, e.couleurs, e.soigne ? '#dfe5df' : '#cfc8b4', e.soigne ? ['#b9c0c0', '#c6cccb'] : ['#a9a294', '#b3ac9e'], 4);
  // Le banc, les patères, la tenue et le sac
  b.block(bois, -1.6, .72, -2.65, 4, .1, .75); for (const s of [-1, 1]) b.block('#4a4f52', -1.6 + s * 1.8, 0, -2.65, .1, .72, .6);
  b.block(bois, -1.6, 2.75, -3.1, 4, .2, .08); for (let i = 0; i < 5; i++) b.add('cyl', '#c9ced0', -3.2 + i * .8, 2.8, -2.98, .05, .2, .05, 0, Math.PI / 2);
  b.block('#1a1c1f', -2.4, 1.75, -2.95, .85, 1, .1).block('#1a1c1f', -2.95, 2.3, -2.95, .32, .42, .1).block('#1a1c1f', -1.85, 2.3, -2.95, .32, .42, .1).block('#f2d13b', -2.2, 2.3, -2.88, .17, .22, .02);
  b.block('#23303b', -.6, .82, -2.6, .95, .5, .5).block('#e9e6dc', -.6, 1.02, -2.33, .6, .08, .02);
  // Une petite table : la feuille de match, le sifflet, les cartons, la cafetière
  const tx = 2.55, tz = -2; b.block(bois, tx, 1.05, tz, 1.9, .09, 1.1); for (const s of [-1, 1]) for (const t of [-1, 1]) b.block('#4a4f52', tx + s * .85, 0, tz + t * .45, .08, 1.05, .08);
  b.add('box', '#fbfaf4', tx - .3, 1.15, tz + .15, .5, .015, .68, .15).add('box', '#f2d13b', tx + .35, 1.15, tz + .3, .16, .02, .24, .3).add('box', '#d0342c', tx + .58, 1.155, tz + .26, .16, .02, .24, -.2).add('cyl', '#23303b', tx + .7, 1.3, tz - .25, .28, .42, .28).add('cyl', '#c9ced0', tx + .7, 1.53, tz - .25, .3, .05, .3);
  b.add('ball', '#f7f6f0', 3.3, .2, 1.2, .42, .42, .42);
  // Le radiateur et la fenêtre haute
  for (let i = 0; i < 8; i++) b.block('#efece2', 1.95 + i * .19, .12, -3.05, .14, .8, .16); b.block('#f6f2e8', 1.4, 2.35, -3.14, 2, 1, .08).block('#a9cbd6', 1.4, 2.43, -3.09, 1.84, .84, .04);
  const plaque = textPlane('ARBITRE', 1.5, .34, { bg: '#20302a', fg: '#fff' }); poser(scene, plaque, -1.6, 3.35, -3.1);
  scene.add(b.mesh());
  const K = 1.25, lui = personnage(e.lui.traits, e.lui.habit, ['#1a1c1f', '#e9e6dc']), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(K); moi.g.scale.setScalar(K);
  poser(scene, lui.g, -.85, 0, -.6, 1.15); poser(scene, moi.g, 1, 0, -.1, -1.35);
  const tasse = new Builder().add('cyl', '#fbfaf5', 0, 0, 0, .15, .16, .15).add('cyl', '#4a2b17', 0, .075, 0, .12, .02, .12).mesh(); tasse.visible = false; tasse.position.set(0, -.72, .1); tasse.rotation.x = 1.3; lui.bras[1].add(tasse);
  const l = new T.PointLight('#ffe2b4', 14, 9, 1.6); l.position.set(0, 3.4, 1); scene.add(l);
  let n: number | null = null, tn = 0;
  return {
    scene, at: { lui: [-.85, 2.75, -.6] }, vues: { salle: { t: [0, 1.35, -.9], az: .12, el: .16, p: 4.6, l: 8.6 }, reponse: { t: [0, 1.5, -.5], az: .05, el: .1, p: 3.7, l: 6.6 } },
    jouer(k) { if (k !== n) { n = k; tn = 0; } },
    update(dt, t) {
      tn += dt; const u = Math.min(1, tn * 2.2), z = Math.sin(t * 1.4) * .02;
      lui.bras.forEach((q, i) => { q.rotation.set(0, 0, (i ? 1 : -1) * (.07 + z)); }); moi.bras.forEach((q, i) => { q.rotation.set(0, 0, (i ? 1 : -1) * (.07 - z)); });
      lui.g.rotation.y = 1.15; lui.tete.rotation.set(Math.sin(t * .7) * .04, Math.sin(t * .5) * .16, 0); moi.tete.rotation.set(Math.sin(t * .9 + 1) * .03, Math.sin(t * .6 + 2) * .12, 0);
      tasse.visible = n === 0;
      if (n === 0) { lui.bras[1].rotation.x = -1.25 * u - Math.max(0, Math.sin(t * .9)) * .5; moi.bras[0].rotation.x = -.5 * u; }
      if (n === 1) { const s = Math.sin(tn * 9) * .1 * Math.max(0, 1 - tn / 2.2); lui.bras[0].rotation.x = (-1.15 + s) * u; moi.bras[0].rotation.x = (-1.15 + s) * u; }
      if (n === 2) { moi.bras[1].rotation.x = -.8 * u; lui.tete.rotation.x = Math.sin(t * 4) * .12; }
      if (n === 3) { moi.bras[1].rotation.x = -.8 * u; lui.g.rotation.y = 1.15 - 1.5 * u; lui.bras.forEach((q, i) => { q.rotation.set(-.95 * u, 0, (i ? -1 : 1) * .75 * u); }); lui.tete.rotation.set(-.12 * u, 0, 0); }
    },
    liberer() { liberer(scene); },
  };
}

