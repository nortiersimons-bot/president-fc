/** Un logement à choisir pour celui qui arrive de loin : la chambre chez Monique, le studio, la petite maison. */
import type { Logement } from '@president-fc/engine';
import { Builder, C, hasard, liberer, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatAppart { graine: number; couleurs: [string, string]; logement: Logement; lui: Quelquun['traits']; moi: Pick<Quelquun, 'traits' | 'habit'>; hote: Quelquun['traits'] }
export interface MondeAppart extends MondeSalle { vues: Record<string, Vue>; regler: (bulle: string | null, parrain: Quelquun['traits'] | null) => void }
const K = 1.42;
export function creerAppart(e: EtatAppart): MondeAppart {
  const { scene, b } = depart(e.couleurs, '#22282b'), r = hasard(e.graine), l = e.logement, chez = l === 'famille', studio = l === 'studio'; piece(b, 10, 8, chez ? ['#a8483a', '#d9b26a'] : studio ? ['#e9ebe6', '#c9d2d4'] : ['#7ba05b', '#e9dcc0'], chez ? '#e7d3b0' : studio ? '#dfe3e2' : '#eef0e2', chez ? ['#a5714a', '#99663f'] : studio ? ['#b9bfbf', '#aeb5b5'] : ['#c9a57a', '#bd986c']);
  // La fenêtre, et ce qu'on y voit
  b.block('#f7f3e8', -.6, 1.5, -3.97, 2.7, 1.9, .08).block('#a9d3ea', -.6, 1.6, -3.92, 2.45, 1.7, .04); if (studio) { b.block('#5c9446', -.6, 1.6, -3.89, 2.45, .5, .03).block('#e9ece2', -.6, 1.82, -3.87, 2.45, .03, .02); for (const x of [-1.5, .3]) b.block('#5b6167', x, 1.6, -3.88, .05, 1.4, .03).block('#fff6d8', x, 2.95, -3.87, .4, .14, .03); } else if (chez) { b.block('#a8564a', -1.2, 1.6, -3.89, .8, .7, .03).add('ball', C.leaf[1]!, .1, 2, -3.88, .8, .8, .04); } else { for (let i = 0; i < 5; i++) b.add('ball', C.leaf[i % 4]!, -1.6 + i * .5, 1.85, -3.88, .7, .8 + r() * .3, .04); }
  if (chez) for (const x of [-2.15, .95]) b.block('#c9584a', x, 1.4, -3.85, .45, 2.2, .1);
  // Le lit, la table, la cuisine
  b.block(studio ? '#5b6167' : '#8a5f3c', -3.6, 0, -2.4, 2, .42, 2.8).block('#fbfcfa', -3.6, .42, -2.4, 1.9, .2, 2.7).block(chez ? '#d9784a' : studio ? '#4f7a9a' : '#7ba05b', -3.6, .55, -2, 1.95, .14, 1.95).block('#ffffff', -3.6, .62, -3.4, 1.2, .2, .5);
  if (chez) for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) if ((i + k) % 2) b.block('#f0d59a', -4.4 + i * .32, .695, -2.8 + k * .32, .3, .012, .3);
  b.block('#e4e6e2', 3.4, 0, -3.5, 2.6, .95, .85).block('#8d9698', 3.4, .95, -3.5, 2.7, .08, .9).block('#d9dcd8', 4.35, 0, -2.4, .9, 2, .9).block('#8d9698', 3.86, .9, -2.6, .05, .5, .06); if (chez) { b.add('cyl', '#c0392b', 2.9, 1.22, -3.45, .62, .4, .62).block('#c0392b', 2.9, 1.42, -3.45, .7, .05, .7); for (let i = 0; i < 4; i++) b.add('cyl', ['#d9a35c', '#a8483a', '#7a9a57', '#c9963c'][i]!, 3.5 + i * .28, 1.18, -3.7, .2, .3, .2); }
  b.block('#a9743f', 1.4, .72, -1.3, 1.6, .08, 1.1); for (const x of [.75, 2.05]) for (const z of [-1.7, -.9]) b.block('#8a5f3c', x, 0, z, .08, .72, .08); if (chez) b.block('#f3ead6', 1.4, .8, -1.3, 1.5, .012, 1).add('cyl', '#fbfaf5', 1.2, .85, -1.3, .5, .06, .5).add('cyl', '#d98a3c', 1.2, .89, -1.3, .4, .03, .4).add('cyl', '#fbfaf5', 1.75, .85, -1.4, .3, .05, .3);
  if (l === 'maison') { b.block('#d9534a', 2.9, .3, .6, .9, .07, .07).block('#d9534a', 2.65, .3, .6, .07, .5, .07); for (const x of [2.5, 3.3]) b.add('cyl', '#22282b', x, .28, .6, .5, .06, .5, 0, Math.PI / 2); b.add('ball', '#f0c33c', -1.2, .2, .7, .4, .4, .4).block('#5fa7c9', -.7, 0, .9, .3, .3, .3).block('#e07a5f', -.4, 0, .6, .3, .3, .3).block('#8a5f3c', 4, 0, .1, .9, .4, .7).block('#caa06b', 4, .4, .1, .75, .1, .55); }
  if (studio) { b.block('#22282b', 1.5, .8, -1.45, .6, .4, .05).block('#caa06b', -1.2, 0, -.2, .8, .6, .6).block('#caa06b', -1.1, .6, -.25, .6, .45, .5).block('#d8b98a', -1.2, .6, -.2, .81, .01, .1); } scene.add(b.mesh());
  const lui = personnage(e.lui, { type: 'pull', haut: '#3f6b8c', bas: '#2c3440' }, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(K); moi.g.scale.setScalar(K); poser(scene, lui.g, -1, 0, -1.7, .2); poser(scene, moi.g, 2.6, 0, .3, -1.9); const valise = new Builder().block('#7a3f34', 0, .06, 0, .75, .95, .36).block('#c9963c', 0, .5, .18, .75, .05, .02).block('#22282b', 0, 1.01, 0, .3, .12, .06).mesh(); poser(scene, valise, -1.95, 0, -1.2, .3);
  if (chez) { const h = personnage(e.hote, { type: 'pull', haut: '#8a4a6a', bas: '#3a3440' }, ['#ffffff', '#ffffff']); h.g.scale.setScalar(1.3); poser(scene, h.g, 2.8, 0, -2.4, -.5); } const lampe = new T.PointLight(studio ? '#eaf4ff' : '#ffdca0', 24, 13, 1.7); lampe.position.set(.2, 4, 0); scene.add(lampe);
  let bulle: T.Mesh | null = null, dit: string | null = null, ami: ReturnType<typeof personnage> | null = null, amiCle = '', tb = 0, ta = 0;
  return {
    scene, at: { lui: [-1, 3, -1.7] as V3 }, vues: { piece: { t: [-.1, 1.55, -1.7], az: -.06, el: .2, p: 5.7, l: 10.5 }, lui: { t: [-.8, 2.1, -1.6], az: .1, el: .06, p: 3.9, l: 8 } },
    regler(x, q) {
      if (x !== dit) { dit = x; tb = 0; if (bulle) { scene.remove(bulle); bulle.geometry.dispose(); const m = bulle.material as T.MeshBasicMaterial; m.map?.dispose(); m.dispose(); bulle = null; } if (x) { bulle = textPlane(x, Math.min(3.5, .9 + x.length * .115), .52, { bg: '#ffffff', fg: '#16231d' }); poser(scene, bulle, -.8, 3.35, -1.2); } }
      const k = q ? JSON.stringify(q) : ''; if (k !== amiCle) { amiCle = k; ta = 0; if (ami) { liberer(ami.g); scene.remove(ami.g); ami = null; } if (q) { ami = personnage(q, { type: 'training', haut: e.couleurs[0], bas: '#2b333a' }, e.couleurs); ami.g.scale.setScalar(K); poser(scene, ami.g, .9, 0, -1.8, -.6); } }
    },
    update(dt, t) {
      tb += dt; ta += dt; const parle = !!dit && tb < 2; lui.tete.rotation.set(parle ? Math.sin(t * 13) * .07 - .05 : .05, ami ? .5 : Math.sin(t * .5) * .5, 0); lui.bras.forEach((q, i) => q.rotation.set(parle && i ? -1.9 + Math.sin(t * 7) * .2 : -.1, 0, (i ? 1 : -1) * .07)); if (bulle) { const u = Math.min(1, tb * 5); bulle.scale.setScalar(u); }
      if (ami) { ami.g.position.x = .5 + Math.max(0, 1 - ta * 1.8) * 3.5; ami.g.position.y = ta < .6 ? Math.abs(Math.sin(t * 12)) * .06 : 0; ami.bras[0].rotation.set(ta < 2.2 ? -1.5 : -.1, 0, 0); ami.tete.rotation.y = -.2; ami.bras[1].rotation.x = parle ? -1.1 : -.1; } moi.tete.rotation.y = Math.sin(t * .4) * .2 - .1; moi.bras.forEach((q) => q.rotation.set(-.1, 0, 0));
    },
    liberer() { liberer(scene); },
  };
}
