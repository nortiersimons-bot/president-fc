/** Devant le stade : les marches et la rampe, les vélos, l'arrêt de la navette ; et, de l'autre côté du mur, la tribune des familles et les places pour fauteuils. */
import { Builder, C, clair, clamp, goTo, hasard, liberer, melange, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export type Fait = 'rien' | 'projet' | 'chantier' | 'fait';
export interface EtatDevant { graine: number; couleurs: [string, string]; club: string; pro: boolean; lui: Quelquun }
export interface ReglageDevant { rampe: Fait; places: Fait; toilettes: Fait; velos: Fait; navette: Fait; familles: 0 | 1 | 2; habitues: number; lucien: 'dehors' | 'entre' | 'place' }
export interface MondeDevant { scene: T.Scene; at: Record<string, V3>; vues: Record<string, Vue>; regler: (r: ReglageDevant) => void; update: (dt: number, t: number) => void; liberer: () => void; /** La lumière du jour suit le regard : la rue et la tribune sont loin l'une de l'autre. */ eclairer: (cote: 'rue' | 'tribune') => void }

/** La tribune est de l'autre côté du mur, assez loin pour ne pas se voir d'ici. */
const TX = 60, H = .66, MUR = -4.6;
const VOIE: [number, number, number][] = [[3.2, 0, 1.6], [7.3, 0, 1], [7.3, 0, -1.6], [2.4, H, -1.6], [.3, H, -2.6], [.3, H, -7]];

export function creerDevant(e: EtatDevant): MondeDevant {
  const scene = new T.Scene(), r = hasard(e.graine), [c1, c2] = e.couleurs, b = new Builder(), mur = e.pro ? melange(c1, '#39434a', .55) : '#b6694f', ciel = '#b4d3e2';
  scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 50, 130);
  scene.add(new T.HemisphereLight('#eef5f8', '#5f6b4c', 1.5));
  const jour = new T.DirectionalLight('#fff0d4', 2.6); jour.position.set(-12, 20, 16); jour.castShadow = true; jour.shadow.mapSize.set(1024, 1024); Object.assign(jour.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 60 }); jour.shadow.bias = -.0008; jour.shadow.normalBias = .04; scene.add(jour, jour.target);
  const suivre = (x: number) => { jour.position.set(x - 12, 20, 16); jour.target.position.set(x, 0, 0); };

  suivre(0);
  // La rue, le trottoir, la façade
  b.block('#6a9a4a', 0, -.3, 0, 90, .2, 60).block('#b9b2a2', 0, -.1, .4, 30, .1, 10.4).block('#54575b', 0, -.12, 9, 60, .1, 6.8).block('#d8d4c8', 0, -.1, 5.65, 60, .14, .3);
  for (let i = -7; i < 8; i++) b.block('#e9e6da', i * 3.6, -.015, 9, 1.7, .01, .14).block('#a59e8e', i * 2, .001, .4, .05, .004, 10.4);
  const h = e.pro ? 7 : 4.4;
  for (const s of [-1, 1]) b.block(mur, s * 8.1, 0, MUR, 13, h, .5).block(c1, s * 8.1, h - .75, MUR + .27, 13, .5, .06).block(c2, s * 8.1, h - .95, MUR + .27, 13, .14, .06).block(melange(mur, '#000', .2), s * 8.1, 0, MUR + .28, 13, .35, .06);
  b.block(mur, 0, 3.6 + H - .3, MUR, 3.4, h - 3.6 - H + .3, .5).block('#6fa04c', 0, 0, -14, 26, .05, 18).block('#93b8c8', 0, 0, -23, 60, 7, .1);
  for (const s of [-1, 1]) b.block('#3a4148', s * 1.55, 0, MUR + .2, .16, 3.9, .3);
  // Trois marches et le palier
  for (let i = 0; i < 3; i++) b.block(['#cfc9ba', '#c5bfb0', '#bbb5a6'][i]!, 0, 0, -2.1 - i * .55 + .5, 3.6, H / 3 * (i + 1), .6);
  b.block('#bbb5a6', .6, 0, -3.5, 5.4, H, 2.4).block('#e6c63c', 0, H / 3, -1.32, 3.6, .015, .1);
  // La billetterie
  b.block('#e9e3d2', -5.2, 0, MUR + 1, 2.2, 2.7, 1.6).block('#2d3a42', -5.2, 1.25, MUR + 1.81, 1.6, .9, .05).block(c1, -5.2, 2.7, MUR + 1, 2.5, .2, 2);
  for (const [x, z, k] of [[-13, -1, 1.1], [13.4, 1, 1], [-15.5, 3, 1.3]] as const) b.add('cyl', C.wood, x, 1.2 * k, z, .4, 2.5 * k, .4).add('ball', C.leaf[Math.floor(r() * 4)]!, x, 3.4 * k, z, 2.9 * k, 2.9 * k, 2.9 * k).add('ball', C.leaf[Math.floor(r() * 4)]!, x + .8, 2.8 * k, z + .4, 1.8 * k, 1.8 * k, 1.8 * k);
  scene.add(b.mesh());
  const enseigne = (t: string, w: number, hh: number, bg = c1) => textPlane(t, w, hh, { bg, fg: clair(bg) ? '#16201a' : '#fff' });
  poser(scene, enseigne(e.club.toUpperCase(), e.pro ? 5 : 3.2, e.pro ? .9 : .62), 0, h + (e.pro ? .1 : .4), MUR + .32);
  poser(scene, enseigne('ENTRÉE', 1.7, .36, '#24303a'), 0, 3.75, MUR + .3); poser(scene, enseigne('TICKETS', 1.5, .3, '#24303a'), -5.2, 2.4, MUR + 1.84);

  // Ce qui n'est pas encore construit se devine en transparence
  const fantome = new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .5, roughness: .8, depthWrite: false });
  type Piece = { g: T.Group; vrai: T.Mesh; projet: T.Mesh; extra: T.Object3D[]; barriere: T.Mesh; etat: Fait; saut: number };
  const piece = (faire: (m: Builder) => void, x: number, y: number, z: number, large: number, extra: T.Object3D[] = []): Piece => {
    const m = new Builder(); faire(m); const g = new T.Group(), vrai = m.mesh(), projet = m.mesh(fantome, false); projet.receiveShadow = false; g.add(vrai, projet, ...extra); poser(scene, g, x, y, z);
    const q = new Builder(), n = Math.max(2, Math.round(large / 1.5));
    for (let i = 0; i < n; i++) { const u = (i / (n - 1) - .5) * large; q.add('cone', '#e8722b', u, .32, 0, .42, .62, .42).block('#e8722b', u, 0, 0, .46, .05, .46).block('#fff', u, .28, 0, .24, .1, .24); if (i) for (let k = 0; k < 4; k++) q.block(k % 2 ? '#fff' : '#d5402f', u - (large / (n - 1)) * (.875 - k * .25), .62, 0, large / (n - 1) / 4, .1, .03); }
    const barriere = q.mesh(); g.add(barriere); return { g, vrai, projet, extra, barriere, etat: 'rien', saut: 1 };
  };
  const rail = (m: Builder, x0: number, y0: number, x1: number, y1: number, z: number) => { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(l / 1.2)); m.add('box', '#e8ecee', (x0 + x1) / 2, (y0 + y1) / 2 + .95, z, l, .07, .07, 0, 0, Math.atan2(y1 - y0, x1 - x0)); for (let i = 0; i <= n; i++) { const k = i / n, y = y0 + (y1 - y0) * k; m.block('#c3cacf', x0 + (x1 - x0) * k, y, z, .06, .95, .06); } };
  const rampe = piece((m) => {
    const L = 4.4, a = Math.atan2(H, L); m.add('box', '#d8d2c2', 5.4, H / 2 - .02, -1.6, Math.hypot(L, H), .16, 1.5, 0, 0, -a).block('#cfc9ba', 2.6, 0, -1.9, 1.3, H, 2.1);
    for (let i = 1; i < 6; i++) { const k = i / 6; m.block('#c8c2b2', 7.6 - L * k, 0, -1.6, L / 6, H * k - .06, 1.42); }
    rail(m, 7.5, .05, 3.2, H, -.83); rail(m, 7.5, .05, 3.2, H, -2.37); rail(m, 3.2, H, 2, H, -.85); m.block('#2f7cc4', 7.6, .006, -1.6, .9, .012, 1.4);
  }, 0, 0, 0, 5.5); rampe.barriere.position.set(5.2, 0, -.2);
  const picto = (k = 1) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#1f6fb8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 10; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(56, 24, 9, 0, 7); g.fill(); g.beginPath(); g.moveTo(57, 42); g.lineTo(60, 74); g.lineTo(86, 74); g.lineTo(98, 102); g.stroke(); g.beginPath(); g.moveTo(59, 56); g.lineTo(82, 56); g.stroke(); g.beginPath(); g.arc(58, 84, 26, .35, 4.1); g.stroke(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.Mesh(new T.PlaneGeometry(k, k), new T.MeshStandardMaterial({ map: t, roughness: .7 })); };
  const p1 = picto(.8); p1.position.set(0, 2.45, 1.02); const p2 = enseigne('WC', .7, .34, '#24303a'); p2.position.set(0, 3.02, 1.02);
  const toilettes = piece((m) => { m.block('#e9ece8', 0, 0, 0, 2.7, 3.3, 2).block('#24303a', 0, 3.3, 0, 2.9, .14, 2.2).block('#2f7cc4', 0, .02, 1.01, 1.45, 2.15, .05).block('#dfe5e8', .5, 1, 1.06, .1, .3, .06).block('#cfc9ba', 0, 0, 1.6, 2.1, .03, 1.1); }, 9.6, 0, MUR + 1.4, 2.6, [p1, p2]); toilettes.barriere.position.z = 2.4;

  // Les arceaux et leurs vélos
  const velo = (m: Builder, x: number, z: number, c: string) => { for (const s of [-.52, .52]) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; m.add('box', '#22272b', x, .36 + Math.sin(a) * .33, z + s + Math.cos(a) * .33, .05, .06, .22, 0, -a - Math.PI / 2 + Math.PI, 0); } m.add('box', c, x, .58, z + .02, .06, .06, .8, 0, .42).add('box', c, x, .78, z + .06, .06, .06, .72).add('box', c, x, .6, z - .25, .06, .55, .06, 0, -.28).add('box', c, x, .66, z + .46, .06, .7, .06, 0, .22).block('#22272b', x, .94, z - .34, .16, .07, .26).block('#22272b', x, 1.03, z + .38, .5, .05, .05); };
  const panneau = enseigne('VÉLOS', 1.5, .4, '#1f6fb8'); panneau.position.set(-3.1, 2.3, -.5);
  const arceaux = piece((m) => { m.block('#a9a290', 0, .003, 0, 6.4, .02, 2.5).block('#8b949c', -3.1, 0, -.54, .08, 2.4, .08); for (let i = 0; i < 7; i++) { const x = -2.7 + i * .9; m.block('#9aa4ab', x, 0, -.35, .07, .85, .07).block('#9aa4ab', x, 0, .35, .07, .85, .07).block('#9aa4ab', x, .82, 0, .07, .07, .77); } }, -8.6, 0, 1.6, 6, [panneau]); arceaux.barriere.position.z = 1.7;
  const cycles = Array.from({ length: 7 }, (_, i) => { const m = new Builder(); velo(m, 0, 0, [c1, c2, '#2f7cc4', '#c8503f', '#3f8a55', '#d8a13a', '#5a6470'][i]!); const o = m.mesh(); poser(scene, o, -11.05 + i * .9, .02, 1.6, r() * .16 - .08); o.visible = false; return o; });

  // La navette : elle arrive, s'arrête, repart
  const bus = new T.Group(), bm = new Builder(); bm.block('#f3efe4', 0, .45, 0, 5.4, 1.1, 2.1).block('#22303a', 0, 1.5, 0, 5.2, .85, 2.04).block('#f3efe4', 0, 2.35, 0, 5.3, .16, 2.06).block(c1, 0, .75, 0, 5.44, .34, 2.14).block('#20242a', 2.68, 1.45, 0, .08, .85, 1.8).block('#ffe9a8', 2.7, .75, .75, .06, .2, .3).block('#ffe9a8', 2.7, .75, -.75, .06, .2, .3);
  for (const x of [-1.7, 1.7]) for (const z of [-.95, .95]) bm.add('cyl', '#1c2023', x, .42, z, .84, .28, .84, 0, Math.PI / 2); for (const x of [-1.6, -.5, .6]) bm.block('#f3efe4', x + .55, 1.5, 0, .1, .85, 2.08);
  const nav = enseigne('NAVETTE', 2.2, .3); nav.position.set(-.4, 1.02 - .08, -1.09); nav.rotation.y = Math.PI; const nav2 = enseigne('NAVETTE', 2.2, .3); nav2.position.set(-.4, .92, 1.09); bus.add(bm.mesh(), nav, nav2); scene.add(bus);
  const arret = piece((m) => { m.block('#8b949c', 0, 0, 0, .1, 2.7, .1).block('#a9a290', 0, .003, 0, 3.4, .02, 1); }, -1.6, 0, 4.9, 3, [(() => { const o = enseigne('NAVETTE', 1.5, .42); o.position.set(0, 2.6, .07); return o; })()]);

  // De l'autre côté : la tribune
  const tb = new Builder(), RANGS = 6, COLS = 18, sieges: [number, number, number][] = [];
  tb.block('#6fa04c', TX, -.1, 9, 60, .1, 16).block('#a8a497', TX, -.08, -1, 40, .1, 6.2); for (let i = 0; i < 5; i++) tb.block(i % 2 ? '#74a850' : '#659646', TX - 16 + i * 8, -.005, 10, 8, .02, 14); tb.block('#fff', TX, .02, 3.6, 40, .012, .12);
  for (let i = 0; i < RANGS; i++) tb.block('#b4afa1', TX, 0, -2.6 - i * .95, 18.6, .5 + i * .5, .95);
  tb.block(mur, TX, 0, -8.6, 19, e.pro ? 9 : 5.6, .4).block('#4b535a', TX, e.pro ? 8.4 : 5.6, -6.2, 19.4, .16, 5.4); for (const s of [-1, 0, 1]) tb.block('#7b848b', TX + s * 9, 0, -3.9, .14, e.pro ? 8.4 : 5.6, .14);
  for (const x of [-6, -2, 2, 6]) tb.block('#e8ecee', TX + x, .98, 1.9, 4, .07, .07); for (let i = -4; i < 5; i++) tb.block('#e8ecee', TX + i * 2, 0, 1.9, .07, 1, .07);
  scene.add(tb.mesh());
  for (let i = 0; i < RANGS; i++) for (let k = 0; k < COLS; k++) sieges.push([TX - 8.5 + k, .5 + i * .5, -2.45 - i * .95]);
  const boite = new T.InstancedMesh(new T.BoxGeometry(.72, .5, .5).translate(0, .25, 0), new T.MeshStandardMaterial({ roughness: .7 }), sieges.length); sieges.forEach((s, i) => boite.setMatrixAt(i, new T.Matrix4().makeTranslation(...s))); boite.castShadow = boite.receiveShadow = true; boite.frustumCulled = false; scene.add(boite);
  const ordre = sieges.map((s, i) => ({ i, d: Math.abs(s[0] - TX + 4.5) + r() * .3 })).sort((x, y) => x.d - y.d).map((x) => x.i), zone = [0, 48, 84];
  const bandeau = enseigne('TRIBUNE DES FAMILLES', 6.4, .7, '#f2c230'); poser(scene, bandeau, TX - 4, e.pro ? 4.7 : 4.55, -8.36);
  const foule = new People(COLS * RANGS, r, 1.02), tirage = sieges.map(() => r()); scene.add(foule.g);
  const ballons = Array.from({ length: 9 }, (_, i) => { const o = new T.Group(), m = new Builder().add('ball', [c1, '#f2c230', '#e2574a', '#4a8fd0', c2][i % 5]!, 0, 1.5, 0, .5, .6, .5).block('#ddd', 0, 0, 0, .02, 1.25, .02); o.add(m.mesh()); scene.add(o); return o; });
  const p3 = picto(.75); p3.position.set(-2.6, 1.55, -.72);
  const places = piece((m) => { m.block('#d8d2c2', 0, 0, 0, 6.6, .22, 2).add('box', '#d8d2c2', 3.95, .1, 0, 1.5, .14, 1.8, 0, 0, -.16).block('#2f7cc4', -1.6, .222, .1, 1.5, .012, 1.5).block('#2f7cc4', 1, .222, .1, 1.5, .012, 1.5).block('#8b949c', -2.6, .2, -.78, .08, 1.7, .08); for (const x of [-.35, 2.25]) m.block(c1, x, .6, -.2, .66, .1, .6).block(c1, x, .6, -.5, .66, .7, .08).block('#5a6066', x, .22, -.2, .1, .4, .1); rail(m, -3.3, .22, 3.3, .22, .95); }, TX + 4.6, 0, -.7, 5.6, [p3]); places.barriere.position.z = 1.6;

  // Le vieux fidèle, dans son fauteuil
  const lui = personnage(e.lui.traits, { ...e.lui.habit, echarpe: true }, e.couleurs, true), fauteuil = new T.Group(), fm = new Builder(), roues: T.Mesh[] = [];
  fm.block('#27323b', 0, .5, .02, .56, .09, .56).block('#27323b', 0, .55, -.27, .56, .75, .07).block('#7b848b', 0, .1, .62, .42, .05, .22); for (const s of [-1, 1]) fm.block('#7b848b', s * .3, .5, .02, .05, .3, .5).block('#20242a', s * .3, .8, .05, .08, .05, .42).add('cyl', '#20242a', s * .24, .1, .42, .2, .06, .2, 0, 0, Math.PI / 2).block('#7b848b', s * .22, .12, .45, .04, .42, .04).block('#20242a', s * .24, 1.2, -.38, .06, .06, .2);
  for (const s of [-1, 1]) { const w = new Builder(); for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; w.add('box', '#1c2023', 0, Math.sin(a) * .35, Math.cos(a) * .35, .07, .17, .06, 0, -a, 0); } for (let i = 0; i < 4; i++) w.add('box', '#aab3b9', 0, 0, 0, .025, .68, .025, 0, (i * Math.PI) / 4); const o = w.mesh(); o.position.set(s * .36, .36, .02); fauteuil.add(o); roues.push(o); }
  lui.g.position.y = -.04; fauteuil.add(lui.g, fm.mesh()); fauteuil.scale.setScalar(1.12); scene.add(fauteuil);

  // Les passants : ils montent les marches, sans y penser
  const gens = new People(14, r, 1.08); scene.add(gens.g); gens.a.forEach((q, i) => { gens.dress(i, { shirt: r() < .45 ? c1 : ['#33404f', '#8a4a3a', '#5b6b7b', '#c9b28a', c2][Math.floor(r() * 5)]!, shorts: ['#2b3442', '#4a4236'][i % 2]! }); q.on = false; q.wait = i * 1.3 + r(); q.leg = 0; });
  // Deux ouvriers
  const ouvriers = new People(3, r, 1.08); scene.add(ouvriers.g); ouvriers.a.forEach((_, i) => ouvriers.dress(i, { shirt: '#f08a2c', shorts: '#2b3442', hair: '#f4d03a' }));

  let etat: ReglageDevant = { rampe: 'rien', places: 'rien', toilettes: 'rien', velos: 'rien', navette: 'rien', familles: 0, habitues: 0, lucien: 'dehors' }, voie = 0, pos: [number, number, number] = [...VOIE[0]!], cap = Math.PI, roule = 0, tb_ = 0, neuf = true;
  const col = new T.Color(), pieces: Record<'rampe' | 'places' | 'toilettes' | 'velos' | 'navette', Piece> = { rampe, places, toilettes, velos: arceaux, navette: arret };
  const peindre = () => { const n = zone[etat.familles]!, dedans = new Set(ordre.slice(0, n)); sieges.forEach((_, i) => boite.setColorAt(i, col.set(dedans.has(i) ? ['#f2c230', '#f2c230', '#e2574a', '#4a8fd0'][i % 4]! : c1))); boite.instanceColor!.needsUpdate = true;
    sieges.forEach((s, i) => { const q = foule.a[i]!, f = dedans.has(i), petit = f && i % 2 === 1; q.on = tirage[i]! < (f ? .3 + etat.habitues * .68 : .52); q.x = s[0]; q.y = s[1] - .05; q.z = s[2] + .12; q.h = 0; q.taille = petit ? .66 : 1; q.up = 0; foule.dress(i, { shirt: f ? [c1, '#e2574a', '#4a8fd0', '#f3efe4', '#6fae46'][i % 5]! : i % 3 ? c1 : '#33404f' }); });
    bandeau.visible = n > 0; ballons.forEach((o, i) => { const s = sieges[ordre[i * 5 + 2]!]!; o.visible = n > 0 && i < 3 + etat.habitues * 6; o.position.set(s[0] + .3, s[1] + .7, s[2] + .1); }); };
  peindre();
  return {
    scene, at: { lui: [3.2, 2.5, 1.6], rampe: [5.4, 2, -1.6], toilettes: [9.6, 4, MUR + 1.4], places: [TX + 4.6, 2.3, -.7], velos: [-8.6, 2.6, 1.6] },
    vues: { acces: { t: [2.6, 1.1, -1.4], az: .2, el: .3, p: 12, l: 21 }, rampe: { t: [4.2, .9, -1.4], az: .3, el: .34, p: 9.6, l: 17 }, toilettes: { t: [7.6, 1.3, -2], az: .25, el: .26, p: 10, l: 18 }, places: { t: [TX + 4.4, .8, -1.2], az: -.3, el: .36, p: 9.4, l: 17 }, route: { t: [-4.4, .6, 2.6], az: -.16, el: .42, p: 14.5, l: 25 }, familles: { t: [TX - 3.4, 1.9, -4], az: .12, el: .27, p: 13, l: 23 } },
    regler(x) {
      const f = neuf || x.familles !== etat.familles || Math.abs(x.habitues - etat.habitues) > .01, l = x.lucien !== etat.lucien || neuf; etat = x;
      for (const k of ['rampe', 'places', 'toilettes', 'velos', 'navette'] as const) { const q = pieces[k]; if (q.etat !== x[k]) { if (!neuf && x[k] !== 'rien') q.saut = 0; q.etat = x[k]; } }
      if (l) { if (x.lucien === 'place') pos = [TX + 5.6, .24, -.55]; else { voie = x.lucien === 'entre' ? 1 : 0; pos = [...VOIE[0]!]; } }
      if (f) peindre(); neuf = false;
    },
    update(dt, t) {
      for (const q of Object.values(pieces)) { const fait = q.etat === 'fait', pj = q.etat === 'projet' || q.etat === 'chantier'; q.vrai.visible = fait; q.projet.visible = pj; for (const o of q.extra) o.visible = fait || pj; q.barriere.visible = q.etat === 'chantier'; q.saut = Math.min(1, q.saut + dt * 2.6); q.g.scale.set(1, .7 + .3 * q.saut + Math.sin(q.saut * Math.PI) * .14, 1); }
      fantome.opacity = .46 + Math.sin(t * 2.4) * .1;
      const veut = etat.velos === 'fait' ? 7 : 0; cycles.forEach((o, i) => { o.visible = i < veut && !(i === 5 && t % 16 > 11); });
      // La navette
      const roule_ = etat.navette === 'fait' || etat.navette === 'projet'; bus.visible = roule_; if (roule_) { tb_ = (tb_ + dt) % 17; const k = tb_ < 4 ? -34 * (1 - tb_ / 4) ** 2 : tb_ < 10 ? 0 : 34 * ((tb_ - 10) / 7) ** 2 * 1.6; bus.position.set(1.4 + k, Math.abs(Math.sin(t * 9)) * .015, 7.4); }
      // Le fidèle
      if (etat.lucien === 'entre' && voie < VOIE.length) { const c = VOIE[voie]!, dx = c[0] - pos[0], dy = c[1] - pos[1], dz = c[2] - pos[2], d = Math.hypot(dx, dz), st = Math.min(d, dt * 2.1); if (d < .08) voie++; else { pos[0] += (dx / d) * st; pos[1] += (dy / d) * st; pos[2] += (dz / d) * st; const a = Math.atan2(dx, dz), q = Math.atan2(Math.sin(a - cap), Math.cos(a - cap)); cap += q * Math.min(1, dt * 5); roule += st; } }
      else if (etat.lucien !== 'entre') cap = etat.lucien === 'place' ? 0 : -2.5 + Math.sin(t * .5) * .08;
      fauteuil.position.set(...pos); fauteuil.rotation.y = cap; for (const w of roues) w.rotation.x = roule / .4;
      const joie = etat.lucien === 'place' && Math.sin(t * .8) > .3; lui.bras.forEach((a, k) => a.rotation.set(etat.lucien === 'entre' && voie < VOIE.length ? -.7 + Math.sin(roule * 3) * .4 : joie ? -2.7 + Math.sin(t * 6 + k) * .2 : -.55, 0, (k ? 1 : -1) * .1)); lui.tete.rotation.set(etat.lucien === 'dehors' ? -.08 : 0, Math.sin(t * .6) * (etat.lucien === 'dehors' ? .18 : .45), 0);
      gens.a.forEach((q, i) => {
        if (!q.on) { if ((q.wait -= dt) > 0) return; q.on = true; q.leg = 0; const bus_ = roule_ && tb_ > 4 && tb_ < 9 && i % 2 === 0; q.x = bus_ ? 1.5 + r() * 2 : i % 2 ? -13 : 13; q.z = bus_ ? 5.9 : 3 + r() * 1.6; q.y = 0; }
        const cible: [number, number][] = [[(i % 5 - 2) * .5, .6], [(i % 5 - 2) * .4, -7.5]]; if (goTo(q, ...cible[q.leg]!, 2.7, dt)) { if (++q.leg > 1) { q.on = false; q.wait = 1 + r() * 9; q.leg = 0; } }
        q.y = q.z > -1.3 || q.z < -4.8 ? (q.z < -4.8 ? .1 : 0) : clamp((-1.3 - q.z) / 1.5) * H;
      });
      const ch = (['rampe', 'toilettes', 'places'] as const).filter((k) => etat[k] === 'chantier'); ouvriers.a.forEach((q, i) => { const k = ch[i]; q.on = !!k; if (!k) return; const [x, z] = k === 'rampe' ? [4.4, -.6] : k === 'toilettes' ? [8.4, -.9] : [TX + 3, .7]; q.x = x + Math.sin(t * .4 + i) * 1.1; q.z = z; q.h = Math.PI + Math.sin(t * .7) * .5; q.v = 1.2; });
      foule.a.forEach((q, i) => { q.up = q.on && q.taille! < 1 && Math.sin(t * 1.3 + i * 1.7) > .8 ? 1 : 0; }); ballons.forEach((o, i) => { o.rotation.z = Math.sin(t * 1.4 + i) * .12; });
      gens.update(t); ouvriers.update(t); foule.update(t);
    },
    liberer() { liberer(scene); fantome.dispose(); },
    eclairer(cote) { suivre(cote === 'rue' ? 0 : TX); },
  };
}
