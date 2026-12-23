/** Les soirées du président en relief : chez lui, à table avec le président d'en face, et à la maison communale. */
import { Builder, C, clair, hasard, liberer, melange, T, textPlane, type V3 } from './kit.ts';
import { personnage, type Habit, type Personnage, type Traits } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';

type Deux = [string, string];
export interface Quelquun { traits: Traits; habit: Habit }
/** Une scène où l'on répond : la réponse se voit sur les visages et dans les gestes. */
export interface MondeSoiree extends MondeSalle { jouer: (n: number | null) => void }
const K = 1.42;
const asseoir = (scene: T.Scene, q: Quelquun, couleurs: Deux, x: number, z: number, ry: number, k = K): Personnage => { const m = personnage(q.traits, q.habit, couleurs, true); m.g.scale.setScalar(k); poser(scene, m.g, x, (1 - k / K) * .82, z, ry); return m; };
const chaise = (b: Builder, x: number, z: number, ry: number, c: string) => { b.at(x, 0, z, ry).block(c, 0, .72, 0, .95, .12, .9).block(c, 0, .84, -.42, .95, 1.2, .1); for (const s of [-1, 1]) for (const t of [-1, 1]) b.block(melange(c, '#000', .2), s * .4, 0, t * .36, .09, .72, .09); b.at(); };
const assiette = (b: Builder, x: number, y: number, z: number, plein: string | null) => { b.add('cyl', '#fbfaf5', x, y + .02, z, .62, .03, .62).add('cyl', '#e9e6dc', x, y + .035, z, .42, .02, .42); if (plein) b.add('ball', plein, x - .06, y + .06, z, .26, .12, .24).add('ball', '#6f9a45', x + .13, y + .06, z + .05, .15, .1, .15); };
const verre = (b: Builder, x: number, y: number, z: number, vin: string) => b.add('cyl', '#dfe9ec', x, y + .01, z, .16, .02, .16).add('cyl', '#dfe9ec', x, y + .11, z, .025, .2, .025).add('ball', vin, x, y + .28, z, .17, .19, .17);

/* ---------- Chez vous ---------- */
export interface EtatMaison { graine: number; rang: number; couleurs: Deux; moi: Quelquun; proche: Quelquun; enfant: Quelquun; invite: Quelquun | null; humeur: 'bonne' | 'attente' | 'froide'; nuit: boolean; trophees: number }
export function creerMaison(e: EtatMaison): MondeSalle {
  const { scene, b } = depart(e.couleurs, '#231c17'), [c1, c2] = e.couleurs, r = hasard(e.graine), R = e.rang, L = [11, 13, 14.5, 16][R]!, P = 9.6, H = 4.6, G = -L / 2;
  const bois = ['#a57a4c', '#8f6340', '#5b4030', '#3f2a20'][R]!, mur = ['#e3cfa6', '#dfe2d4', '#eee8dc', '#33504a'][R]!, tissu = ['#a4574a', '#5a7a86', '#8b8579', '#7a3f35'][R]!;
  // Pas de frise du club chez soi : la pièce est montée à la main.
  piece(b, L, P, [melange(mur, '#000', .12), melange(mur, '#fff', .2)], mur, ([['#a77f55', '#9c754d'], ['#c49a6a', '#b98f60'], ['#d8d2c6', '#cfc8bb'], ['#5a4030', '#503828']] as Deux[])[R]!);
  b.block(tissu, .3, 0, .5, 6.6, .03, 4.6).block(melange(tissu, '#fff', .35), .3, 0, .5, 6, .035, 4).block(tissu, .3, 0, .5, 5.5, .04, 3.5);
  // La fenêtre : le soir, on voit les projecteurs du stade
  const fx = L / 2 - (R >= 2 ? 3.3 : 2.2), fl = R >= 2 ? 5 : 2.6, ciel = e.nuit ? '#1f2f4a' : '#e8a66b', z0 = -P / 2 + .06;
  b.block('#f6f2e8', fx, 1.1, z0, fl + .3, 2.5, .08).block(ciel, fx, 1.25, z0 + .05, fl, 2.2, .04).block(e.nuit ? '#142018' : '#4f6b3d', fx, 1.25, z0 + .08, fl, .5, .03);
  for (let i = 0; i < 6; i++) b.block(e.nuit ? '#0f1826' : '#8a6a5c', fx - fl * .45 + i * fl * .12, 1.7, z0 + .09, fl * .1, .16 + (i % 3) * .12, .02);
  for (const s of [.22, .42]) b.block('#8b949c', fx + s * fl, 1.72, z0 + .1, .05, 1.1, .02).block('#fff6dc', fx + s * fl, 2.76, z0 + .11, .34, .17, .02);
  for (const s of [-1, 0, 1]) b.block('#f6f2e8', fx + (s * fl) / 2, 1.2, z0 + .12, .07, 2.3, .05);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.block(i % 2 ? tissu : melange(tissu, '#fff', .15), fx + s * (fl / 2 + .15 + i * .13), .35, z0 + .22, .15, 3.4, .12);
  // Le feu ou le radiateur
  const feu: T.Mesh[] = [], hx = G + 2.2;
  if (R === 0) { for (let i = 0; i < 9; i++) b.block('#efece2', hx - .8 + i * .2, .2, -P / 2 + .2, .15, 1, .2); b.block(bois, hx, 1.35, -P / 2 + .25, 2.1, .08, .4); }
  else {
    const pierre = R === 3 ? '#cfc8ba' : R === 2 ? '#4a4d50' : '#a9553d';
    b.block(pierre, hx - 1, 0, -P / 2 + .4, .5, 1.6, .8).block(pierre, hx + 1, 0, -P / 2 + .4, .5, 1.6, .8).block(pierre, hx, 1.35, -P / 2 + .4, 2.5, .35, .85).block(bois, hx, 1.7, -P / 2 + .45, 2.8, .12, 1).block(melange(pierre, '#fff', .1), hx, 1.8, -P / 2 + .25, 1.6, 2.8, .5).block('#15110f', hx, 0, -P / 2 + .1, 1.5, 1.35, .2);
    for (const s of [-.3, .25]) b.add('cyl', '#5b3d28', hx + s, .16, -P / 2 + .55, .2, 1, .2, 0, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.ConeGeometry(.16, .7, 6), new T.MeshBasicMaterial({ color: i % 2 ? '#ffb52e' : '#ff7a2b', toneMapped: false })); poser(scene, m, hx - .36 + i * .24, .5, -P / 2 + .55); feu.push(m); }
  }
  // Dessus : une coupe rapportée du club, et le dessin du petit
  for (let i = 0; i < Math.min(3, e.trophees); i++) { const x = hx - .8 + i * .8, y = R ? 1.82 : 1.43, z = -P / 2 + .5; b.block('#3b2a1c', x, y, z, .2, .1, .2).add('cone', '#e6b93d', x, y + .32, z, .28, .4, .28, .78, Math.PI); }
  const dessin = new Builder().block('#fffdf4', 0, -.45, 0, 1.25, .9, .02).block('#6fae4a', 0, -.4, .012, 1.1, .22, .01).add('ball', '#f2b45c', -.25, .02, .014, .24, .24, .01).block(c1, -.25, -.34, .014, .2, .26, .01).add('ball', '#f2b45c', -.42, .02, .014, .11, .14, .01).add('ball', '#f2b45c', -.08, .02, .014, .11, .14, .01).add('ball', '#ffcf3a', .4, .24, .014, .2, .2, .01).block('#8a8f94', .25, -.2, .014, .35, .22, .01).mesh();
  poser(scene, dessin, G + .04, 2.35, 1.5, Math.PI / 2); b.add('ball', '#c62f2f', G + .08, 2.78, 1.5, .07, .07, .07);
  // Le canapé, les livres, une plante
  b.at(G + 1.25, 0, -1.1, Math.PI / 2).block(tissu, 0, .22, 0, 2.7, .5, 1.1).block(tissu, 0, .5, -.5, 2.7, .95, .3).block(melange(tissu, '#fff', .12), -.65, .7, .08, 1.15, .16, .85).block(melange(tissu, '#fff', .12), .65, .7, .08, 1.15, .16, .85); for (const s of [-1, 1]) b.block(melange(tissu, '#000', .12), s * 1.4, .22, 0, .25, .75, 1.1); b.add('box', c1, .85, 1.02, -.12, .5, .5, .16, .2, -.25).at();
  const lx = G + 4.7; if (L > 12) { b.block(bois, lx, 0, -P / 2 + .3, 1.7, 3.1, .45); for (let k = 0; k < 4; k++) { b.block(melange(bois, '#000', .4), lx, .15 + k * .73, -P / 2 + .52, 1.5, .62, .03); for (let i = 0; i < 9; i++) b.block(['#7d3a34', '#3d5a45', '#4c5a68', '#c9a15a', '#8a6b8a'][Math.floor(r() * 5)]!, lx - .64 + i * .16, .16 + k * .73, -P / 2 + .58, .12, .38 + r() * .18, .1); } }
  b.block('#c9714a', L / 2 - .8, 0, -P / 2 + 1.1, .55, .5, .55); for (let i = 0; i < 9; i++) b.add('cone', C.leaf[i % 4]!, L / 2 - .8 + Math.cos(i * 2.1) * .32, .95 + (i % 3) * .28, -P / 2 + 1.1 + Math.sin(i * 2.1) * .32, .26, .95, .12, i * 2.1, .4);
  if (R === 3) for (let i = 0; i < 12; i++) b.block('#28403a', G + .7 + i * 1.32, -.1, -P / 2 + .03, .06, 1.2, .05);
  // La table, ce qu'il y a dessus, et qui est là
  const TX = .3, TZ = .5, y = 1.38, l = R === 3 ? 5.4 : 4.2; b.block(bois, TX, 1.24, TZ, l, .14, 2.1); for (const s of [-1, 1]) for (const t of [-1, 1]) b.block(melange(bois, '#000', .15), TX + s * (l / 2 - .2), 0, TZ + t * .85, .15, 1.24, .15);
  const X = l / 2 + .55, froid = e.humeur === 'froide', bc = melange(bois, '#fff', .1);
  chaise(b, TX - X, TZ, Math.PI / 2, bc); chaise(b, TX + X, TZ, -Math.PI / 2, bc); chaise(b, TX - .95, TZ - 1.55, 0, bc); chaise(b, TX + .95, TZ - 1.55, 0, bc);
  assiette(b, TX - X + 1.05, y, TZ, froid ? null : '#c98a4a'); assiette(b, TX + X - 1.05, y, TZ, '#c98a4a'); assiette(b, TX - .95, y, TZ - .6, '#c98a4a'); if (e.invite) assiette(b, TX + .95, y, TZ - .6, '#c98a4a');
  b.add('cyl', '#b5482f', TX, y + .14, TZ + .15, .75, .26, .75).add('cyl', '#7a5230', TX, y + .28, TZ + .15, .62, .03, .62).add('cyl', '#e8dcc0', TX + 1, y + .2, TZ + .55, .2, .4, .2).add('box', '#c78f4e', TX - .85, y + .08, TZ + .6, .75, .15, .3, .4);
  if (e.invite) { b.add('cyl', '#2f4a2f', TX + .45, y + .3, TZ - .15, .17, .56, .17).add('cyl', '#2f4a2f', TX + .45, y + .64, TZ - .15, .07, .18, .07); for (const [x, z] of [[TX - X + 1.3, TZ - .4], [TX + X - 1.3, TZ - .4], [TX + .5, TZ - .55]] as const) verre(b, x, y, z, '#8c2230'); }
  if (froid) b.add('box', '#20262b', TX - X + 1.05, y + .02, TZ + .5, .2, .03, .36, .2);
  b.block('#c8a96a', TX, 3.65, TZ, .04, .95, .04).add('cone', R === 3 ? '#d8b25a' : tissu, TX, 3.45, TZ, 1.3, .55, 1.3);
  scene.add(b.mesh());
  const moi = asseoir(scene, e.moi, e.couleurs, TX - X, TZ, Math.PI / 2), proche = asseoir(scene, e.proche, e.couleurs, TX + X, TZ, froid ? -Math.PI / 2 - .7 : -Math.PI / 2), petit = asseoir(scene, e.enfant, e.couleurs, TX - .95, TZ - 1.5, 0, 1.08), hote = e.invite ? asseoir(scene, e.invite, e.couleurs, TX + .95, TZ - 1.55, 0) : null;
  const lampe = new T.PointLight('#ffd49a', froid ? 13 : 24, 13, 1.8); lampe.position.set(TX, 3.1, TZ); scene.add(lampe);
  const chaleur = R ? new T.PointLight('#ff8a3c', 9, 7, 2) : null; if (chaleur) { chaleur.position.set(hx, .9, -P / 2 + 1.3); scene.add(chaleur); }
  return {
    scene, at: { moi: [TX - X, 3, TZ], proche: [TX + X, 3, TZ], petit: [TX - .95, 2.5, TZ - 1.5], invite: [TX + .95, 3, TZ - 1.55], fenetre: [fx, 3.8, -P / 2 + .3] } as Record<string, V3>,
    vues: { salle: { t: [.1, 1.6, -.5], az: .3, el: .28, p: 9, l: 17 }, table: { t: [TX, 1.6, TZ - .4], az: .16, el: .2, p: 7.4, l: 11 } },
    update(_d, t) {
      feu.forEach((m, i) => { m.scale.set(1 + Math.sin(t * 7 + i) * .15, 1 + Math.sin(t * 9 + i * 2) * .28, 1); }); if (chaleur) chaleur.intensity = 8 + Math.sin(t * 8) * 1.4 + Math.sin(t * 13) * .8;
      moi.tete.rotation.y = froid ? 0 : -.1 + Math.sin(t * .5) * .3; moi.tete.rotation.x = froid ? .28 : 0; proche.tete.rotation.y = froid ? -.35 : Math.sin(t * .6 + 1) * .3; petit.tete.rotation.y = Math.sin(t * .9 + 2) * .6; petit.tete.rotation.z = Math.sin(t * 1.3) * .08;
      petit.g.position.y = .2 + (e.humeur === 'bonne' ? Math.abs(Math.sin(t * 2.4)) * .05 : 0);
      if (hote) hote.tete.rotation.y = Math.sin(t * .7 + 3) * .5;
    },
    liberer() { liberer(scene); },
  };
}

/* ---------- À table avec le président d'en face ---------- */
export interface EtatRepas { graine: number; couleurs: Deux; autres: Deux; chic: boolean; moi: Quelquun; lui: Quelquun; nous: string; eux: string }
export function creerRepas(e: EtatRepas): MondeSoiree {
  const { scene, b } = depart(e.couleurs, '#1d1815'), r = hasard(e.graine), mur = e.chic ? '#3d4a44' : '#d9c39a', bois = e.chic ? '#4a3226' : '#8a5f3a';
  piece(b, 12.5, 9.6, [bois, melange(bois, '#fff', .2)], mur, e.chic ? ['#4a3a30', '#524136'] : ['#b8885a', '#ad7e52']);
  for (let i = 0; i < 11; i++) b.block(melange(bois, '#000', i % 2 ? .1 : 0), -5.7 + i * 1.14, -.1, -4.72, 1.1, 1.5, .1); b.block(bois, 0, 1.4, -4.68, 12.4, .12, .22);
  // Le menu à la craie, les cadres, les bouteilles
  const cadre = (x: number, y: number, l: number, h: number, c: string) => b.block(bois, x, y, -4.72, l + .16, h + .16, .06).block(c, x, y + .08, -4.68, l, h, .04);
  cadre(-4.3, 2.2, 1.2, 1.4, '#8fa6a0'); cadre(4.6, 2.3, 1.5, 1, '#c9a874'); b.block('#5b7a4a', 4.6, 2.4, -4.65, 1.4, .4, .02);
  b.block(bois, 2.2, 2.1, -4.55, 2.2, .1, .45); for (let i = 0; i < 9; i++) b.add('cyl', ['#2f4a2f', '#4a2b13', '#274a2c'][Math.floor(r() * 3)]!, 1.3 + i * .23, 2.42, -4.5, .16, .54, .16).add('cyl', '#c9a15a', 1.3 + i * .23, 2.76, -4.5, .07, .16, .07);
  poser(scene, textPlane(e.chic ? 'MENU DU SOIR' : 'BOULETS FRITES', 2.3, .5, { bg: '#1f2a25', fg: '#ffc72c' }), -2.2, 3.35, -4.6);
  // Une table voisine, pour ne pas être seuls au monde
  b.add('cyl', '#efe9dc', 4.4, 1.36, -2.7, 1.9, .06, 1.9).add('cyl', bois, 4.4, .68, -2.7, .18, 1.3, .18); chaise(b, 4.4, -4, 0, bois); chaise(b, 5.8, -2.7, -Math.PI / 2, bois); verre(b, 4.1, 1.39, -2.6, '#d9b45c'); verre(b, 4.8, 1.39, -2.8, '#8c2230');
  // La nappe, les assiettes, une bougie, un fanion de chaque côté
  const Y = 1.42; b.block('#fbf8ef', 0, 1.36, .5, 3.3, .06, 2.2).block('#f1ecdf', 0, .82, 1.59, 3.3, .56, .03).block('#f1ecdf', 0, .82, -.59, 3.3, .56, .03); for (const s of [-1, 1]) b.block('#f1ecdf', s * 1.64, .82, .5, .03, .56, 2.2); b.block(bois, 0, 0, .5, .4, 1.36, .4).block(bois, 0, 0, .5, 1.7, .1, 1.3);
  for (const s of [-1, 1]) { chaise(b, s * 2.15, .5, -s * Math.PI / 2, bois); assiette(b, s * 1.05, Y, .5, e.chic ? '#7a3f2b' : '#9a5a34'); verre(b, s * .75, Y, 0, '#8c2230'); b.block('#c9ced2', s * 1.05, Y, .92, .4, .015, .04).block('#c9ced2', s * 1.05, Y, .1, .4, .015, .04); const [a, z] = s < 0 ? e.couleurs : e.autres; b.add('cyl', '#c9a15a', s * .42, Y + .25, 1.1, .03, .5, .03).add('box', a, s * .56, Y + .42, 1.1, .26, .14, .02).add('box', z, s * .56, Y + .31, 1.1, .26, .08, .02); }
  b.add('cyl', '#c9a15a', 0, Y + .04, .35, .22, .08, .22).add('cyl', '#fffaf0', 0, Y + .22, .35, .09, .32, .09).add('box', '#c78f4e', 0, Y + .06, .8, .45, .1, .24, .3);
  const lampion = new Builder().add('cone', e.chic ? '#c9a15a' : '#b5482f', 0, 0, 0, 1.2, .55, 1.2).block('#2b2420', 0, .25, 0, .04, 1.2, .04).mesh(); poser(scene, lampion, 0, 3.6, .5);
  scene.add(b.mesh());
  for (const [s, n, c] of [[-1, e.nous, e.couleurs], [1, e.eux, e.autres]] as const) poser(scene, textPlane(n.toUpperCase(), 1.25, .26, { bg: c[0], fg: clair(c[0]) ? '#16201a' : '#fff' }), s * .95, 1.12, 1.62);
  const flamme = new T.Mesh(new T.ConeGeometry(.045, .16, 8), new T.MeshBasicMaterial({ color: '#ffc04a', toneMapped: false })); poser(scene, flamme, 0, Y + .46, .35);
  const moi = asseoir(scene, e.moi, e.couleurs, -2.1, .5, Math.PI / 2), lui = asseoir(scene, e.lui, e.autres, 2.1, .5, -Math.PI / 2);
  const lampe = new T.PointLight('#ffd49a', e.chic ? 17 : 23, 12, 1.8); lampe.position.set(0, 3.2, .7); scene.add(lampe);
  let issue: number | null = null, depuis = 0;
  return {
    scene, at: { lui: [2.1, 3.1, .5], moi: [-2.1, 3.1, .5] }, vues: { salle: { t: [0, 1.75, 0], az: .12, el: .15, p: 6.6, l: 10.5 }, reponse: { t: [.9, 1.95, .3], az: -.25, el: .1, p: 5, l: 8 } },
    jouer(n) { if (n !== issue) { issue = n; depuis = 0; } },
    update(dt, t) {
      depuis += dt; flamme.scale.y = 1 + Math.sin(t * 11) * .2; lampion.rotation.z = Math.sin(t * .8) * .02;
      const rire = issue === 0 || issue === 2, fache = issue === 1, k = Math.min(1, depuis * 1.5);
      lui.tete.rotation.y = fache ? .75 * k : Math.sin(t * .6) * .14; lui.tete.rotation.x = rire ? -.12 * k + Math.sin(t * 9) * .05 * Math.max(0, 1 - depuis / 3) : fache ? -.12 * k : Math.sin(t * .9) * .05;
      moi.tete.rotation.y = Math.sin(t * .5 + 1) * .14; moi.tete.rotation.x = rire ? Math.sin(t * 8) * .05 * Math.max(0, 1 - depuis / 3) : 0;
      lui.g.rotation.z = fache ? -.08 * k : 0; lui.bras[1].rotation.x = rire ? -.45 * k : 0; moi.bras[0].rotation.x = rire ? -.45 * k : 0;
      moi.g.scale.y = K * (1 + Math.sin(t * 1.6) * .005); lui.g.scale.y = K * (1 + Math.sin(t * 1.5 + 1) * .005);
    },
    liberer() { liberer(scene); },
  };
}

/* ---------- Les mérites sportifs, à la maison communale ---------- */
export interface EtatCeremonie { graine: number; couleurs: Deux; gagne: boolean; laureat: Quelquun; moi: Quelquun | null; echevin: Quelquun; club: string }
export function creerCeremonie(e: EtatCeremonie): MondeSoiree {
  const { scene, b } = depart(e.couleurs, '#1a1514', 14), r = hasard(e.graine), [c1, c2] = e.couleurs;
  piece(b, 15, 12, ['#c9a15a', '#8c2230'], '#e9dfc8', ['#a5743f', '#9a6b39'], 5.6);
  // Boiseries, tentures et une haute fenêtre de chaque côté de l'estrade
  for (let i = 0; i < 13; i++) b.block('#7a5230', -7 + i * 1.17, -.1, -5.95, 1.08, 1.5, .1); b.block('#8c2230', 0, 1.2, -5.85, 6.4, 3.9, .1); for (let i = 0; i < 9; i++) b.block(i % 2 ? '#7a1c29' : '#9a2a38', -2.9 + i * .72, 1.2, -5.76, .34, 3.7, .08); b.block('#c9a15a', 0, 5, -5.75, 6.7, .16, .16);
  for (const s of [-1, 1]) { b.block('#f4efe2', s * 5.3, 1.7, -5.88, 1.9, 2.9, .08).block('#2a3a55', s * 5.3, 1.85, -5.83, 1.6, 2.6, .05).block('#f4efe2', s * 5.3, 1.85, -5.8, .08, 2.6, .05).block('#f4efe2', s * 5.3, 3, -5.8, 1.6, .08, .05); }
  // L'estrade, le pupitre, les fleurs, les drapeaux
  b.block('#8a5f3a', 0, 0, -3.4, 10, .55, 4).block('#a5743f', 0, .55, -3.4, 10, .04, 4).block('#8c2230', 0, 0, -1.36, 10, .5, .06); for (const s of [0, 1]) b.block('#7a5230', -3.6, 0, -1.2 + s * .35, 1.8, .36 - s * .18, .36);
  const E = .59; b.block('#6b4a30', 2.7, E, -2.7, 1.2, 1.5, .7).block('#7d5839', 2.7, E + 1.5, -2.7, 1.35, .08, .85).add('cyl', '#22262a', 2.85, E + 1.8, -2.45, .035, .5, .035).add('ball', '#22262a', 2.85, E + 2.06, -2.42, .11, .13, .11);
  poser(scene, textPlane('MÉRITES SPORTIFS', 5.6, .7, { bg: '#1f2a25', fg: '#ffc72c' }), 0, 4.45, -5.64);
  [['#222', '#f1c62f', '#c0262f'], [c1, c2, c1]].forEach((d, k) => { const x = k ? 4.6 : -4.6; b.add('cyl', '#c9a15a', x, E + 1.6, -4.9, .06, 3.2, .06); d.forEach((c, i) => b.block(c, x + .2 + i * .24, E + 1.9, -4.86, .24, 1.15, .04)); });
  for (const x of [-4.4, 4.4]) { b.block('#c9714a', x, E, -1.8, .55, .4, .55); for (let i = 0; i < 9; i++) b.add('ball', ['#e85a6a', '#ffd34d', '#ffffff', '#5b8c4a'][i % 4]!, x + Math.cos(i * 2.3) * .28, E + .55 + (i % 3) * .13, -1.8 + Math.sin(i * 2.3) * .28, .26, .24, .26); }
  // La salle : des rangées de dos, les vestes du dimanche
  const dos: T.Mesh[] = [];
  for (let k = 0; k < 2; k++) { const f = new Builder(); for (let i = 0; i < 8; i++) { const x = -5.4 + i * 1.5 + (k ? .4 : 0), z = 1.7 + k * 1.75; if (Math.abs(x + (k ? 0 : .2)) < .5 && k === 1) continue; f.block('#5b3f2a', x, 0, z + .42, .8, 1.5, .08).add('box', ['#39424f', '#5a4a3b', '#2f4a3d', '#4a3b52', '#7a4038', '#6b5a45'][Math.floor(r() * 6)]!, x, 1.35, z, .72, .95, .42).add('ball', C.skin[Math.floor(r() * C.skin.length)]!, x, 2.08, z, .42, .46, .42).add('ball', ['#2a201a', '#6b4a2f', '#b8b3a8', '#a87d45'][Math.floor(r() * 4)]!, x, 2.16, z + .06, .46, .42, .44); } const m = f.mesh(); dos.push(m); scene.add(m); }
  scene.add(b.mesh());
  // Le trophée passe de main en main
  const coupe = new Builder().block('#3b2a1c', 0, 0, 0, .34, .14, .34).add('cyl', '#e6b93d', 0, .26, 0, .1, .24, .1).add('cone', '#e6b93d', 0, .56, 0, .44, .5, .44, .78, Math.PI).mesh();
  const debout = (q: Quelquun, x: number, z: number, ry: number, col: Deux) => { const m = personnage(q.traits, q.habit, col); m.g.scale.setScalar(K); poser(scene, m.g, x, E, z, ry); return m; };
  const ech = debout(e.echevin, 2.7, -3.55, -.15, e.couleurs), bande = new Builder(); ['#222', '#f1c62f', '#c0262f'].forEach((c, i) => bande.add('box', c, -.08 + i * .075, 1.24, .17, .075, .74, .02, 0, 0, .55)); ech.g.add(bande.mesh());
  const lau = e.gagne ? debout(e.laureat, -.2, -2.75, .08, e.couleurs) : null, moi = e.moi ? e.gagne ? debout(e.moi, -1.55, -2.95, .25, e.couleurs) : asseoir(scene, e.moi, e.couleurs, -6.1, .55, Math.PI * .72) : null;
  if (!e.gagne) { const g = debout({ traits: { ...e.laureat.traits, coiffure: 'long', barbe: 'aucune' }, habit: { type: 'training', haut: '#3f8fa8', bas: '#234f5e' } }, -.2, -2.75, .08, ['#3f8fa8', '#ffffff']); g.g.add(coupe); coupe.scale.setScalar(.8); coupe.position.set(0, 1.12, .42); for (const x of g.bras) x.rotation.x = -.95; }
  else if (lau) { lau.g.add(coupe); coupe.scale.setScalar(.8); }
  if (!e.gagne) { const f = new Builder(); chaise(f, 0, 0, 0, '#5b3f2a'); poser(scene, f.mesh(), -6.1, 0, .55, Math.PI * .72); }
  const N = 70, conf: { m: T.Mesh; v: number; p: number }[] = []; if (e.gagne) for (let i = 0; i < N; i++) { const m = new T.Mesh(new T.PlaneGeometry(.12, .07), new T.MeshBasicMaterial({ color: [c1, c2, '#ffc72c'][i % 3]!, side: T.DoubleSide, toneMapped: false })); m.position.set((r() - .5) * 8, 6 + r() * 5, -4 + r() * 4); m.visible = false; scene.add(m); conf.push({ m, v: .9 + r() * .8, p: r() * 6 }); }
  const spot = new T.SpotLight('#fff0cf', 130, 22, .42, .6, 1.5); spot.position.set(0, 6.5, 5); spot.target.position.set(-.3, 1.6, -2.8); scene.add(spot, spot.target);
  let issue: number | null = null, depuis = 0;
  return {
    scene, at: { laureat: [-.2, E + 3.1, -2.75], echevin: [2.7, E + 3.1, -3.5] }, vues: { salle: { t: [0, 2, -2.4], az: .1, el: .12, p: 9.5, l: 14 }, reponse: { t: [-.4, 2.1, -2.8], az: -.12, el: .05, p: 5.6, l: 9 } },
    jouer(n) { if (n !== issue) { issue = n; depuis = 0; } },
    update(dt, t) {
      depuis += dt; const fete = e.gagne && issue !== null, k = fete ? Math.min(1, depuis * 1.6) : 0;
      if (lau) { lau.bras[0].rotation.x = lau.bras[1].rotation.x = -.95 - k * 1.75; coupe.position.set(0, 1.12 + k * 1.12, .42 - k * .32); lau.tete.rotation.x = -.18 * k; lau.tete.rotation.y = Math.sin(t * .7) * .25 * (1 - k); }
      if (moi) { moi.tete.rotation.y = Math.sin(t * .6 + 1) * .25; if (e.gagne) for (const [i, x] of moi.bras.entries()) { x.rotation.x = -1.25; x.rotation.z = (i ? -1 : 1) * (.42 + Math.abs(Math.sin(t * 9)) * .16); } }
      ech.tete.rotation.y = -.35 + Math.sin(t * .5) * .1; for (const [i, x] of ech.bras.entries()) if (!e.gagne || i === 0) x.rotation.x = -.55;
      dos.forEach((m, i) => { m.position.y = fete ? Math.abs(Math.sin(t * 6 + i)) * .07 : Math.sin(t * .8 + i) * .01; });
      for (const c of conf) { c.m.visible = fete; if (!fete) continue; c.m.position.y -= dt * c.v * 1.6; c.m.position.x += Math.sin(t * 2 + c.p) * dt * .5; c.m.rotation.x = t * 4 + c.p; c.m.rotation.y = t * 3; if (c.m.position.y < .7) c.m.position.y += 7; }
    },
    liberer() { liberer(scene); },
  };
}
