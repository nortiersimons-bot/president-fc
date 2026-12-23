/** La vidéo : une action revue au ralenti, que l'on fait avancer et reculer du doigt. Hors-jeu, main ou contact dans la surface. */
import { Builder, clamp, crowd, crowdU, hasard, lerp, liberer, People, smooth, T, type Vue } from './kit.ts';
import { personnage, type Personnage, type Traits } from './personnage.ts';

export interface EtatRalenti { graine: number; sujet: 'horsjeu' | 'main' | 'contact'; /** Il y a bien hors-jeu, main ou faute. */ oui: boolean; ecart: number; /** Tenue de l'équipe qui attaque, puis de celle qui défend. */ tenues: [[string, string], [string, string]]; joueurs: [Traits, Traits]; /** Un but fêté : la main serait celle de l'attaquant. */ but: boolean }
export interface MondeRalenti { scene: T.Scene; vues: Record<'large' | 'pres' | 'ligne', Vue>; temps: (k: number) => void; ligne: (v: boolean) => void; update: (dt: number, t: number) => void; liberer: () => void }

/** L'instant qui compte : le départ du ballon, ou le contact. */
export const INSTANT = .5;

export function creerRalenti(e: EtatRalenti): MondeRalenti {
  const scene = new T.Scene(), r = hasard(e.graine), b = new Builder(), [att, def] = e.tenues, BUTX = 16.5;
  scene.background = new T.Color('#26343d'); scene.fog = new T.Fog('#26343d', 40, 85);
  scene.add(new T.HemisphereLight('#eef4f8', '#4d6b3c', 1.55)); const s1 = new T.DirectionalLight('#fff6e2', 2.4); s1.position.set(-8, 18, 14); s1.castShadow = true; s1.shadow.mapSize.set(1024, 1024); Object.assign(s1.shadow.camera, { left: -22, right: 22, top: 18, bottom: -18, near: 1, far: 50 }); s1.shadow.bias = -.0008; s1.shadow.normalBias = .04; scene.add(s1);
  b.block('#4f8a3d', 0, -.2, 0, 80, .2, 60); for (let i = -6; i < 5; i++) b.block(i % 2 ? '#5b9846' : '#528c3f', i * 4 + 2.5, -.005, -1, 4, .01, 42);
  const trait = (x: number, z: number, w: number, d: number) => b.block('#f4f3ea', x, .008, z, w, .008, d);
  trait(BUTX, 0, .12, 44); trait(0, 0, .12, 40.3); trait(BUTX / 2, -20.15, BUTX, .12); trait(BUTX / 2, 20.15, BUTX, .12); trait(11, 0, .12, 18.3); trait(13.75, -9.16, 5.5, .12); trait(13.75, 9.16, 5.5, .12); b.add('cyl', '#f4f3ea', 5.5, .012, 0, .3, .01, .3);
  for (const s of [-3.66, 3.66]) b.add('cyl', '#fff', BUTX, 1.22, s, .13, 2.44, .13); b.add('box', '#fff', BUTX, 2.44, 0, .13, .13, 7.45);
  for (let i = -9; i < 10; i++) b.block('#dfe5e6', BUTX + 1.5, 0, i * .4, .03, 2.2, .03); for (let i = 0; i < 6; i++) b.block('#dfe5e6', BUTX + 1.5, i * .4, 0, .03, .03, 7.3);
  for (let i = 0; i < 9; i++) b.block(i % 2 ? att[0] : def[0], -16 + i * 4, 0, -23.4, 3.9, 1, .2); b.block('#565f66', 0, 0, -30, 70, 1.2, 11);
  scene.add(b.mesh());
  const lieux: T.Vector3[] = []; for (let i = 0; i < 7; i++) { for (let k = 0; k < 44; k++) lieux.push(new T.Vector3(-24 + k * 1.1, 1.2 + i * .75, -25.5 - i * 1.15)); } const foule = crowd(lieux, att, r, 1.3); foule.fill(lieux.length); scene.add(foule.g);
  const balle = new T.Mesh(new T.IcosahedronGeometry(.17, 2), new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .12 })); balle.castShadow = true; scene.add(balle);

  // La ligne tracée à la vidéo
  const X0 = 3.4, plan = new T.Mesh(new T.PlaneGeometry(42, 3.2), new T.MeshBasicMaterial({ color: e.oui ? '#ff5a4d' : '#4cc3ff', transparent: true, opacity: .24, side: T.DoubleSide, depthWrite: false })); plan.rotation.y = Math.PI / 2; plan.position.set(X0 + .2, 1.6, 0);
  const pied = new T.Mesh(new T.BoxGeometry(.05, .02, 42), new T.MeshBasicMaterial({ color: e.oui ? '#ff3b2e' : '#24b4ff' })); pied.position.set(X0 + .2, .03, 0); scene.add(plan, pied); plan.visible = pied.visible = false;
  const loin = e.sujet !== 'horsjeu', gens = new People(loin ? 6 : 7, r, 1.02, true); scene.add(gens.g);
  const habille = (i: number, c: [string, string], t?: Traits) => gens.dress(i, { shirt: c[0], shorts: c[1], socks: c[0], ...(t ? { skin: t.peau, hair: t.cheveux } : {}) });
  let k = 0, duo: [Personnage, Personnage] | null = null;
  const joueur = (t: Traits, c: [string, string]) => { const m = personnage(t, { type: 'joueur', haut: c[0], bas: c[1] }, c); m.g.scale.setScalar(1.03); scene.add(m.g); return m; };
  if (loin) { duo = [joueur(e.joueurs[0], att), joueur(e.joueurs[1], def)]; [def, def, att, att, def, ['#e6b62e', '#222'] as [string, string]].forEach((c, i) => habille(i, c)); }
  else [att, def, def, att, def, ['#e6b62e', '#222'] as [string, string], ['#16181a', '#16181a'] as [string, string]].forEach((c, i) => habille(i, c, i < 2 ? e.joueurs[i as 0 | 1] : undefined));

  /** Hors-jeu : tout le monde court ; à l'instant de la passe, l'écart est celui de la vidéo. */
  const pose = () => {
    const d = k - INSTANT, avant = Math.min(0, d), apres = Math.max(0, d);
    gens.a.forEach((q) => { q.on = true; q.y = 0; q.up = 0; });
    if (!loin) {
      const ecart = (e.ecart / 100) * (e.oui ? 1 : -1) * 1.15, [A, D, D2, P, D3, G, B] = gens.a as [typeof gens.a[0], typeof gens.a[0], typeof gens.a[0], typeof gens.a[0], typeof gens.a[0], typeof gens.a[0], typeof gens.a[0]];
      A.x = X0 + ecart + avant * 9 + apres * 17; A.z = 2.6 - apres * 5; D.x = X0 + avant * 1.5 + apres * 11; D.z = -2.4 + apres * 5; D2.x = X0 - 1.1 + avant * 2 + apres * 8; D2.z = 7.5; P.x = -5 + d * 3; P.z = 6.5; D3.x = -3.2 + d * 3; D3.z = 4.8; G.x = 15 - apres * 3; G.z = .4; B.x = X0 - 1.5 + d * 9; B.z = 18.5;
      for (const q of [A, D, D2, P, D3]) { q.h = Math.PI / 2; q.v = 5; } P.h = 1.75; G.h = -Math.PI / 2; G.v = 0; B.h = 2.9; B.v = 4;
      const v = apres / (1 - INSTANT); balle.position.set(d < 0 ? -4.4 + avant * 3 : lerp(-4.4, A.x + .5, v), .17 + Math.sin(v * Math.PI) * 1.7, d < 0 ? 6.4 : lerp(6.4, A.z, v));
      return;
    }
    const fonds: [number, number, number][] = [[2, -6, 1.2], [9.5, -4.5, -1.2], [3.5, 6, .6], [-3, -2, 1.5], [10.5, 4.5, -1.3], [15.2, .3, -Math.PI / 2]];
    gens.a.forEach((q, i) => { const f = fonds[i]!; q.x = f[0] + d * (i % 2 ? -.8 : 1); q.z = f[1]; q.h = f[2]; q.v = 1.2; });
    const [A, D] = duo!, bras = (m: Personnage, g: number, dr: number, av = 0) => { m.bras[0].rotation.set(av, 0, -g); m.bras[1].rotation.set(av, 0, dr); };
    if (e.sujet === 'main') {
      // Celui dont on discute le bras : l'attaquant sur un but, le défenseur sur un penalty.
      const [S, O] = e.but ? [A, D] : [D, A], saut = Math.sin(clamp((k - .18) / .64) * Math.PI) * .55, sens = e.but ? Math.PI / 2 : -Math.PI / 2;
      S.g.position.set(5 + d * .6, saut, .1); S.g.rotation.set(0, sens + .5, 0); O.g.position.set(6.1 - d * .5, Math.max(0, saut - .12), -.55); O.g.rotation.set(0, sens + Math.PI - .3, 0);
      // Coude écarté, ou bras le long du corps.
      const ry = S.g.rotation.y, cote = Math.sin(ry) > 0 ? -1 : 1; bras(S, e.oui ? (cote < 0 ? 1.45 : .35) : .12, e.oui ? (cote < 0 ? .35 : 1.45) : .12); bras(O, .7, .5, -.3);
      // Le bras dont on discute est celui que voit la caméra.
      const l = e.oui ? .78 : .27, hx = S.g.position.x + Math.cos(ry) * cote * l + Math.sin(ry) * .16, hz = S.g.position.z - Math.sin(ry) * cote * l + Math.cos(ry) * .16, hy = (e.oui ? 1.5 : 1.42) + saut, u = clamp(k / INSTANT), v = apres / (1 - INSTANT);
      if (d < 0) balle.position.set(lerp(-7, hx, u), lerp(3.4, hy, u) + Math.sin(u * Math.PI) * .7, lerp(10, hz + .1, u)); else balle.position.set(lerp(hx, e.but ? 13 : hx - 3.6, v), Math.max(.17, lerp(hy, .2, v * v)), lerp(hz + .1, e.but ? 1 : 5, v));
    } else {
      // Le tacle : le pied arrive sur la jambe, ou sur le ballon.
      const u = smooth(clamp(k / INSTANT)), v = apres / (1 - INSTANT), tombe = smooth(clamp((d - .02) * 2.6));
      A.g.position.set(4.8 + avant * 7 + v * 1.7, .06 + Math.sin(tombe * Math.PI) * .3 + tombe * .1, .5); A.g.rotation.set(0, Math.PI / 2, 0); A.g.rotateX(tombe * 1.38 + avant * -.14); bras(A, .4 + tombe * .6, .4 + tombe * .6, -tombe * 2.2);
      D.g.position.set(lerp(9.2, e.oui ? 5.95 : 6.45, u) - v * .5, .2 * u, lerp(-1.6, e.oui ? .42 : 0, u)); D.g.rotation.set(0, -Math.PI / 2 + .12, 0); D.g.rotateX(-1.28 * u); bras(D, .9 * u, .5, .5 * u);
      const touche = !e.oui; balle.position.set(d < 0 ? 5.75 + avant * 7.2 : touche ? 5.85 - v * .6 : 5.75 + v * 2.2, .17 + (touche ? Math.sin(v * Math.PI) * .5 : 0), d < 0 ? .05 : touche ? .05 + v * 5 : .05 - v * .8);
    }
  };
  pose();
  const T0: [number, number, number] = loin ? [e.sujet === 'main' ? 5.3 : 5.9, e.sujet === 'main' ? 1.35 : .75, .2] : [.1, .9, 2.6];
  return {
    scene, vues: { large: { t: loin ? [T0[0], T0[1] - .1, 0] : T0, az: loin ? .5 : -.3, el: loin ? .2 : .3, p: loin ? 5.4 : 11.6, l: loin ? 11 : 24 }, pres: { t: T0, az: e.sujet === 'contact' ? .25 : .16, el: e.sujet === 'contact' ? .3 : .1, p: e.sujet === 'contact' ? 4.4 : loin ? 3.2 : 8, l: loin ? 7 : 15 }, ligne: { t: [X0, .9, .3], az: 0, el: .16, p: 6.4, l: 13 } },
    temps(x) { k = clamp(x); pose(); }, ligne(v) { plan.visible = pied.visible = v && !loin; },
    update(_, t) { crowdU.uT.value = t; gens.update(k * 2.6); },
    liberer() { liberer(scene); },
  };
}
