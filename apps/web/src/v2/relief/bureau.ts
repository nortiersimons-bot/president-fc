/** Le bureau du président : un coin de table à la buvette au début, une baie vitrée sur le stade tout en haut. */
import { cadrePresident } from './cles.ts';
import type { PhotoEquipe } from '@president-fc/engine';
import { Builder, C, clair, hasard, liberer, melange, T, textPlane, type V3 } from './kit.ts';
import { personnage, type Habit, type Personnage, type Traits } from './personnage.ts';
import { toilePhoto } from './photo2d.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';

export interface EtatBureau { graine: number; couleurs: [string, string]; rang: number; club: string; plis: number; appels: number; trophees: number; fanions: number; photos: PhotoEquipe[]; traits: Traits; habit: Habit; nuit: boolean; /** Ceux d'avant, au mur. */ anciens?: Traits[] }

/** Une photo encadrée à accrocher. */
export function cadrePhoto(f: PhotoEquipe, l: number): T.Group {
  const g = new T.Group(), h = l * .7, t = new T.CanvasTexture(toilePhoto(f)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  g.add(new Builder().add('box', '#4a3122', 0, 0, 0, l + .14, h + .14, .07).mesh());
  const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshStandardMaterial({ map: t, roughness: .8, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .16 })); m.position.z = .045; g.add(m);
  return g;
}

export function creerBureau(e: EtatBureau): MondeSalle & { moi: Personnage } {
  const { scene, b } = depart(e.couleurs, '#241f1b'), [c1, c2] = e.couleurs, r = hasard(e.graine), R = e.rang;
  const bois = ['#9b7046', '#a98a63', '#8a5f3a', '#4a2f22'][R]!;
  piece(b, 13, 9.6, e.couleurs, ['#d8c7a0', '#dfe0da', '#e9e2d0', '#6b4a35'][R]!, ([['#8a7455', '#7d694d'], ['#9aa0a2', '#8f9597'], ['#b59a72', '#a98e67'], ['#3f4a55', '#3a4550']] as [string, string][])[R]!);
  if (R >= 2) b.block(R === 3 ? c1 : '#8c4a3c', 0, 0, .2, 7.6, .03, 5).block(R === 3 ? c2 : '#d9c39a', 0, 0, .2, 7.2, .035, 4.6).block(R === 3 ? c1 : '#8c4a3c', 0, 0, .2, 6.9, .04, 4.3);
  // La table
  const H = 1.3, Z = .3;
  if (R === 0) { b.add('box', bois, 0, H - .07, Z, 5.2, .14, 2.1); for (const x of [-2.3, 2.3]) for (const z of [-.8, .8]) b.block(bois, x, 0, Z + z, .16, H - .1, .16); }
  else { b.block(bois, 0, H - .14, Z, R === 3 ? 6.6 : 5.6, .16, 2.3); for (const s of [-1, 1]) { b.block(melange(bois, '#000', .18), s * (R === 3 ? 2.6 : 2.1), 0, Z, 1, H - .14, 2); for (let i = 0; i < 3; i++) b.block('#d8c48a', s * (R === 3 ? 2.6 : 2.1), .25 + i * .36, Z + 1.02, .3, .05, .05); } b.block(melange(bois, '#000', .3), 0, .3, Z - .7, R === 3 ? 4.4 : 3.4, .85, .08); }
  // Le fauteuil
  const ch = R === 0 ? '#6b4f36' : '#23272b';
  b.block(ch, 0, .72, -1.72, 1.1, .12, 1).block(ch, 0, .84, -2.2, 1.1, R === 3 ? 2 : 1.4, .13).block('#3b3f42', 0, 0, -1.72, R ? .16 : .8, .72, R ? .16 : .7);
  // Papiers, tasse, lampe
  b.add('box', '#f8f6ee', -.15, H + .03, Z + .25, .55, .02, .75, .12).add('box', '#f1ede0', .35, H + .035, Z + .3, .55, .02, .75, -.2).add('box', c1, .1, H + .06, Z + .5, .3, .03, .04, .5);
  b.add('cyl', R ? c1 : '#e8b23a', .95, H + .14, Z + .5, .19, .26, .19); if (!R) b.add('cyl', '#fffdf4', .95, H + .3, Z + .5, .2, .07, .2);
  if (R) { b.add('cyl', '#2b3035', -1.25, H + .05, Z - .65, .45, .06, .45).add('box', '#2b3035', -1.25, H + .4, Z - .65, .05, .7, .05).add('cone', R === 3 ? '#2f6b4c' : c1, -1.25, H + .8, Z - .55, .6, .3, .6); }
  if (R >= 2) b.add('box', '#23272b', 1.25, H + .42, Z - .6, 1.1, .7, .05, -.25).block('#23272b', 1.25, H, Z - .62, .3, .1, .25);
  // Le courrier : une corbeille, et une pile qui penche
  const TX = R === 3 ? 2.45 : 2, PX = -TX;
  b.block('#7b858c', TX, H, Z + .35, 1.05, .06, .8); for (const s of [-1, 1]) b.block('#7b858c', TX + s * .5, H, Z + .35, .04, .2, .8);
  for (let i = 0; i < Math.min(14, e.plis * 3); i++) { const k = i * .012; b.add('box', ['#fbf8ee', '#efe3c4', '#f4f1e6', '#e3ecf1'][i % 4]!, TX + (r() - .5) * .12 + k * 2, H + .09 + i * .055, Z + .35 + (r() - .5) * .1, .82, .045, .55, (r() - .5) * .3); if (i % 3 === 2) b.add('box', '#c62f2f', TX + .28 + k, H + .115 + i * .055, Z + .18, .12, .01, .12, r()); }
  // Le carnet d'adresses, usé aux coins, ouvert sur une page cornée
  b.add('box', '#6b2f2a', -.95, H + .02, Z + .6, .74, .04, .56, .18).add('box', '#fbf6e6', -1.12, H + .055, Z + .63, .34, .03, .5, .18).add('box', '#f4eeda', -.78, H + .055, Z + .57, .34, .03, .5, .18).add('box', c1, -.96, H + .075, Z + .84, .06, .01, .22, .18); for (let i = 0; i < 4; i++) for (const s of [0, 1]) b.add('box', '#7c8791', -1.12 + s * .34, H + .073, Z + .47 + i * .09 - s * .06, .24, .005, .015, .18);
  // Le téléphone
  const tel = new T.Group(), ft = new Builder(), combine = new Builder().add('box', '#1d2125', 0, 0, 0, .95, .12, .2).add('box', '#1d2125', -.4, -.07, 0, .2, .16, .24).add('box', '#1d2125', .4, -.07, 0, .2, .16, .24).mesh();
  ft.add('box', '#2b3035', 0, .12, 0, .8, .2, .75).add('box', '#cfd6da', 0, .235, .15, .42, .02, .34); for (let i = 0; i < 9; i++) ft.add('box', '#2b3035', -.12 + (i % 3) * .12, .25, .05 + Math.floor(i / 3) * .1, .07, .02, .06);
  combine.position.set(0, .36, -.2); tel.add(ft.mesh(), combine); poser(scene, tel, PX, H, Z + .35, .25);
  const ondes = [0, 1].map(() => { const o = new T.Mesh(new T.RingGeometry(.5, .56, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffc72c', transparent: true, toneMapped: false })); o.visible = false; poser(scene, o, PX, H + .02, Z + .35); return o; });
  // L'étagère des coupes et les fanions
  const EX = -3.9; b.block(bois, EX, 0, -4.4, 3.4, 1.15, .7).block(bois, EX, 2, -4.5, 3.4, .1, .55);
  for (let i = 0; i < Math.min(8, e.trophees); i++) { const x = EX - 1.25 + (i % 4) * .83, y = i < 4 ? 1.15 : 2.1; b.block('#3b2a1c', x, y, -4.4, .3, .14, .3).add('cyl', '#e6b93d', x, y + .26, -4.4, .1, .26, .1).add('cone', '#e6b93d', x, y + .52, -4.4, .42, .4, .42, .78, Math.PI); }
  if (!e.trophees) for (let i = 0; i < 7; i++) b.block(['#7d3a34', '#3d5a45', '#4c5a68'][i % 3]!, EX - 1.3 + i * .24, 1.15, -4.4, .18, .55 + (i % 2) * .1, .45);
  for (let i = 0; i < Math.min(5, e.fanions); i++) b.add('cone', i % 2 ? c2 : c1, EX - 1.3 + i * .62, 2.75, -4.72, .5, .55, .04, .785, Math.PI);
  // Les photos d'équipe au mur, ou un clou qui attend
  const murs: [number, number, number, number][] = [[-.75, 2.75, -4.72, 2.1], [-6.4, 2.6, -1.1, 1.7], [-6.4, 2.6, 1.1, 1.7], [-6.4, 2.6, 3.1, 1.5]], vues = [...e.photos].reverse().slice(0, 4);
  vues.forEach((f, i) => { const [x, y, z, l] = murs[i]!; poser(scene, cadrePhoto(f, l), x, y, z, i ? Math.PI / 2 : 0); });
  if (!vues.length) b.add('box', '#c9b890', -.75, 2.75, -4.76, 1.9, 1.35, .02).add('ball', '#55585a', -.75, 3.35, -4.72, .08, .08, .08);
  (e.anciens ?? []).slice(-2).forEach((t, i) => poser(scene, cadrePresident(t, '#2f3946'), .95 + i * .9, 2.8, -4.72));
  // À droite : le comptoir, l'armoire ou la fenêtre
  const FX = 3.6;
  if (R === 0) {
    b.block('#7b5a3c', FX + .6, 0, -4, 4.4, 1.4, 1).block('#5e432c', FX + .6, 1.4, -4, 4.6, .12, 1.15); for (const x of [2.6, 2.95, 3.3]) b.add('cyl', '#c9ced2', x, 1.95, -4, .12, .8, .12).block(c1, x, 2.3, -3.95, .1, .36, .1);
    for (let i = 0; i < 9; i++) b.add('cyl', ['#5b3417', '#3f2a14', '#274a2c'][i % 3]!, 4.4 + (i % 9) * .22, 2.95, -4.6, .16, .5, .16); b.block('#6a4c33', 5.2, 2.62, -4.6, 2.2, .08, .45);
    for (let i = 0; i < 3; i++) b.add('cyl', '#aeb6bb', 5.6, .45 + i * .95 - (i === 2 ? .95 : 0), i === 2 ? -1.8 : -2.7, .8, .9, .8);
    poser(scene, textPlane('BUVETTE', 2, .42, { bg: '#1f2a25', fg: '#ffc72c' }), FX, 3.35, -4.72);
  } else {
    const l = R === 3 ? 5 : R === 2 ? 3.4 : 1.8, x = R === 1 ? 2 : FX, ciel = e.nuit ? '#24364f' : '#a9d0e6';
    b.block('#f4f1e6', x, 1.35, -4.74, l + .3, 2.4, .08).block(ciel, x, 1.5, -4.69, l, 2.1, .04).block(e.nuit ? '#2f5a34' : '#5f9f4a', x, 1.5, -4.66, l, .55, .03);
    if (R >= 2) { b.block('#f3efe4', x, 1.78, -4.64, l, .035, .02); for (const s of R === 3 ? [-1, 1] : [1]) b.block('#8b949c', x + s * l * .42, 1.9, -4.64, .06, 1.35, .02).block('#fff6dc', x + s * l * .42, 3.2, -4.63, .36, .16, .02); }
    if (R === 3) { b.block(c1, x, 2.05, -4.645, l * .74, .42, .02); for (let i = 0; i < 22; i++) b.block(i % 3 ? c2 : '#33404f', x - l * .35 + i * l * .0335, 2.14 + (i % 2) * .16, -4.63, .08, .1, .02); }
    b.block('#f4f1e6', x, 1.45, -4.62, .08, 2.2, .06);
    if (R === 1) { b.block('#8b9096', 4.9, 0, -4.2, 1.5, 2.6, .9); for (let i = 0; i < 4; i++) b.block('#6b7076', 4.9, .3 + i * .62, -3.73, 1.3, .04, .03).block('#d5dadd', 4.9, .5 + i * .62, -3.72, .3, .06, .04); }
    if (R >= 2) { b.block('#6b4a30', 5.8, 0, -2.2, .6, .6, .6); for (let i = 0; i < 9; i++) b.add('cone', C.leaf[i % 4]!, 5.8 + Math.cos(i * 2.1) * .35, 1.1 + (i % 3) * .28, -2.2 + Math.sin(i * 2.1) * .35, .28, 1, .12, i * 2.1, .4); }
    if (R === 3) for (let i = 0; i < 11; i++) b.block('#5a3c2a', -6 + i * 1.2, -.1, -4.76, .05, 1.5, .05);
  }
  poser(scene, textPlane(e.club.toUpperCase(), 2.3, .34, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), 0, H - .55, Z + (R ? 1.17 : 1.08));
  scene.add(b.mesh());
  const moi = personnage(e.traits, e.habit, e.couleurs, true); moi.g.scale.setScalar(1.42); poser(scene, moi.g, 0, 0, -1.72);
  const lampe = new T.PointLight('#ffdca6', R === 3 ? 20 : 26, 14, 1.8); lampe.position.set(-.4, 4.1, 1.4); scene.add(lampe);
  const at: Record<string, V3> = { telephone: [PX, H + .75, Z + .35], courrier: [TX, H + .5 + Math.min(14, e.plis * 3) * .055, Z + .35], coupes: [EX, 3.35, -4.3], photos: [-.75, 3.6, -4.6], carnet: [-.95, H + .35, Z + .6], moi: [0, 3.4, -1.7] };
  return {
    scene, moi, at, vues: { carnet: { t: [-.95, 1.45, Z + .55], az: .1, el: .62, p: 3.6, l: 7 }, salle: { t: [-.1, 1.75, -1.5], az: .16, el: .25, p: 7.7, l: 15 }, telephone: { t: [PX, 1.5, .4], az: .1, el: .5, p: 4.4, l: 9 }, courrier: { t: [TX, 1.5, .4], az: .1, el: .5, p: 4.4, l: 9 }, coupes: { t: [EX, 1.9, -4.2], az: .2, el: .16, p: 5, l: 10 }, photos: { t: [-.75, 2.6, -4.6], az: .05, el: .1, p: 4.4, l: 9 } },
    update(_d, t) {
      const phase = t % 2.6, sonne = e.appels > 0 && phase < 1.1;
      combine.position.y = .36 + (sonne ? Math.abs(Math.sin(t * 34)) * .045 : 0); combine.rotation.z = sonne ? Math.sin(t * 41) * .06 : 0;
      ondes.forEach((o, i) => { const k = (phase - i * .35) / 1.1; o.visible = e.appels > 0 && k > 0 && k < 1; if (o.visible) { o.scale.setScalar(.8 + k * 1.3); (o.material as T.MeshBasicMaterial).opacity = 1 - k; } });
      moi.g.scale.y = 1.42 * (1 + Math.sin(t * 1.6) * .005); moi.tete.rotation.y = sonne ? -.55 : Math.sin(t * .4) * .3; moi.tete.rotation.x = e.appels ? 0 : .12 + Math.sin(t * .27) * .1;
    },
    liberer() { liberer(scene); },
  };
}
