/** Les gobelets du club : l'arrière du bar après le match, ce qui revient, ce qui traîne par terre, et comment on lave. */
import { Builder, clair, hasard, lerp, liberer, melange, T, textPlane, type V3 } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatVerres { graine: number; couleurs: [string, string]; club: string; pro: boolean; barman: Quelquun }
export interface ReglageVerres { genre: 'jetable' | 'loue' | 'club'; caution: 0 | 1 | 2; lavage: 'benevoles' | 'machine' | 'societe' | null; terre: number }
export interface MondeVerres extends MondeSalle { regler: (r: ReglageVerres) => void }

/** Presque blanc : un gobelet du club ne se distinguerait pas d'un jetable. */
const pale = (c: string) => { const k = new T.Color(c); return Math.min(k.r, k.g, k.b) > .75; };

export function creerVerres(e: EtatVerres): MondeVerres {
  const { scene, b } = depart(e.couleurs, '#1f1a16', 10), r = hasard(e.graine), [k1, k2] = e.couleurs, [c1, c2] = e.couleurs, [g1, g2] = pale(k1) && !pale(k2) ? [k2, k1] : [k1, k2], bois = e.pro ? '#3f474d' : '#96683f';
  piece(b, 11, 8, e.couleurs, e.pro ? '#48535b' : '#e3d3ad', e.pro ? ['#565c60', '#5f656a'] : ['#a98a62', '#9d7f58']);
  b.block(bois, 0, 0, -1.7, 7.6, 1.3, 1.15).block(melange(bois, '#1c120a', .35), 0, 1.3, -1.65, 8, .13, 1.45).block(c1, 0, .45, -1.1, 7.6, .4, .04).block(c2, 0, .85, -1.1, 7.6, .08, .04);
  b.block(bois, 2.6, 2.5, -3.85, 4, .1, .5); for (let i = 0; i < 11; i++) b.add('cyl', ['#5b3417', '#2f4a2f', '#c98a2c', '#7a2230'][i % 4]!, .85 + i * .35, 2.82, -3.85, .17, .55, .17);
  scene.add(b.mesh());
  const forme = new T.CylinderGeometry(.5, .37, 1, 18), petit = new T.CylinderGeometry(.5, .37, 1, 8), teinte = { jetable: '#eceae2', loue: '#cfe3ea', club: g1 };
  // Le gobelet vedette, sur le comptoir
  const hero = new T.Group(), peau = new T.MeshStandardMaterial({ color: '#fff', roughness: .35, transparent: true, opacity: .93 }), corps = new T.Mesh(forme, peau); corps.scale.set(1.05, 1.35, 1.05); corps.castShadow = true;
  const mousse = new T.Mesh(forme, new T.MeshStandardMaterial({ color: '#fffdf2', roughness: .9 })); mousse.scale.set(1.02, .16, 1.02); mousse.position.y = .7; hero.add(corps, mousse);
  const logo = new T.Group(); for (let k = 0; k < 2; k++) { const t = textPlane(e.club.toUpperCase(), .78, .34, { bg: g1, fg: clair(g1) ? '#16201a' : '#fff' }); t.position.set(0, .06, k ? -.485 : .485); t.rotation.set(k ? .096 : -.096, k ? Math.PI : 0, 0, 'YXZ'); logo.add(t); } const bande = new T.Mesh(forme, new T.MeshStandardMaterial({ color: g2, roughness: .4 })); bande.scale.set(1.012, .1, 1.012); bande.position.y = -.38; bande.scale.multiplyScalar(.93); bande.scale.y = .1; logo.add(bande); hero.add(logo); poser(scene, hero, -.2, 2.12, -1.45);
  // La caution affichée sur une ardoise
  const ardoises = ['SANS CAUTION', 'CAUTION 1 €', 'CAUTION 2 €'].map((t) => { const g = new T.Group(); g.add(new Builder().block('#6b4a2e', 0, -.42, -.03, 1.9, .84, .05).mesh()); const x = textPlane(t, 1.75, .68, { bg: '#1e2a26', fg: '#f7f3e8' }); g.add(x); return poser(scene, g, -2.35, 1.95, -1.5, .22); });
  // Les piles : les gobelets revenus
  const N = 60, piles = new T.InstancedMesh(petit, new T.MeshStandardMaterial({ roughness: .5 }), N), sol = new T.InstancedMesh(petit, new T.MeshStandardMaterial({ roughness: .6 }), 70), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
  for (let i = 0; i < N; i++) { const p = i % 6, n = Math.floor(i / 6); piles.setMatrixAt(i, M.compose(V.set(1.35 + (p % 3) * .46, 1.6 + n * .15, -1.85 + Math.floor(p / 3) * .48), Q.identity(), S.set(.4, .5, .4))); }
  const places = Array.from({ length: 70 }, () => { const a = r() * 8.6 - 4.3, z = -.6 + r() * 4.2; return [a, z, r() * 6.3, r() < .75] as const; });
  places.forEach(([x, z, ry, couche], i) => sol.setMatrixAt(i, M.compose(V.set(x, couche ? .16 : .2, z), Q.setFromEuler(E.set(couche ? Math.PI / 2 : 0, ry, 0, 'YXZ')), S.set(.32, .42, .32))));
  piles.castShadow = sol.castShadow = true; piles.frustumCulled = sol.frustumCulled = false; scene.add(piles, sol);
  // Le lavage : un évier et des mains, une machine, ou des caisses qui partent
  const evier = new T.Group(); evier.add(new Builder().block('#8b949c', 0, 0, 0, 1.9, 1.15, 1).block('#c9ced2', 0, 1.15, 0, 2, .12, 1.1).block('#79b9d4', 0, 1.24, 0, 1.5, .05, .75).add('cyl', '#c9ced2', 0, 1.6, -.45, .1, .8, .1).add('cyl', '#c9ced2', 0, 1.98, -.25, .1, .5, .1, 0, Math.PI / 2).add('ball', '#fff', -.4, 1.32, .1, .5, .3, .4).add('ball', '#fff', .2, 1.34, -.1, .6, .34, .5).add('ball', '#fff', .55, 1.3, .15, .3, .24, .3).mesh()); poser(scene, evier, 3.75, 0, .5, -.75);
  const machine = new T.Group(); machine.add(new Builder().block('#c3c9cd', 0, 0, 0, 1.7, 2.1, 1.35).block('#8b949c', 0, 2.1, 0, 1.75, .1, 1.4).block('#2b3a44', 0, .75, .7, 1.35, .95, .05).block('#6fc3e8', 0, .85, .73, 1.15, .7, .02).block('#e9ece8', 0, 1.8, .7, 1.4, .16, .06).add('cyl', '#58b368', .5, 1.88, .73, .12, .06, .12, 0, Math.PI / 2).mesh()); poser(scene, machine, 3.75, 0, .5, -.75);
  const caisses = new T.Group(), cb = new Builder(); for (const [x, y, z] of [[0, 0, 0], [0, .62, 0], [0, 1.24, 0], [1.15, 0, .15], [1.15, .62, .15]] as const) { cb.block('#3f7fb5', x, y, z, 1.05, .58, .8).block('#2f6494', x, y + .5, z, 1.1, .08, .85); } caisses.add(cb.mesh()); const chariot = new Builder().block('#8b949c', .55, -.12, .1, 2.5, .1, 1.1).block('#8b949c', -.75, -.1, .1, .08, 1.9, .9).mesh(); caisses.add(chariot); poser(scene, caisses, 3.1, .2, .6, -.7);
  const gars = personnage(e.barman.traits, e.barman.habit, e.couleurs); gars.g.scale.setScalar(1.3); poser(scene, gars.g, 2.75, 0, 1, 2.35);
  const l = new T.PointLight('#ffdca6', 26, 13, 1.7); l.position.set(-.4, 4, 1); scene.add(l);
  let etat: ReglageVerres = { genre: 'jetable', caution: 1, lavage: null, terre: 1 }, terre = 1, saut = 0; const col = new T.Color();
  const peindre = () => { const c = teinte[etat.genre]; peau.color.set(c); for (const [m, n] of [[piles, N], [sol, 70]] as const) { for (let i = 0; i < n; i++) m.setColorAt(i, col.set(etat.genre === 'club' && i % 5 === 0 ? g2 : c)); m.instanceColor!.needsUpdate = true; } logo.visible = etat.genre === 'club'; };
  peindre();
  return {
    scene, at: { gobelet: [-.2, 3.2, -1.45] as V3 }, vues: { salle: { t: [.35, 1.35, -.3], az: .04, el: .24, p: 9.4, l: 15 }, lavage: { t: [2.2, 1.3, .2], az: .3, el: .2, p: 6.6, l: 12 } },
    regler(x) { if (x.genre !== etat.genre || x.caution !== etat.caution) saut = 1; const g = x.genre !== etat.genre; etat = x; if (g) peindre(); },
    update(dt, t) {
      saut = Math.max(0, saut - dt * 2.2); terre = lerp(terre, etat.terre, Math.min(1, dt * 3));
      hero.rotation.y = Math.sin(t * .6) * .55 + saut * 5; hero.position.y = 2.12 + Math.sin(saut * Math.PI) * .35;
      const jet = etat.genre === 'jetable'; ardoises.forEach((a, i) => { a.visible = !jet && i === etat.caution; });
      sol.count = Math.round(4 + terre * 66) * (terre < .01 ? 0 : 1); piles.count = jet ? 0 : Math.round((1 - terre * .8) * N);
      evier.visible = etat.lavage === 'benevoles'; machine.visible = etat.lavage === 'machine'; caisses.visible = etat.lavage === 'societe';
      const lave = etat.lavage === 'benevoles', w = Math.sin(t * 5); gars.g.visible = !!etat.lavage || jet; gars.g.rotation.y = lave ? 1.95 : etat.lavage === 'machine' ? 1.9 : etat.lavage === 'societe' ? 1.8 : -.35;
      gars.bras.forEach((a, k) => a.rotation.set(lave ? -1 + (k ? w : -w) * .22 : etat.lavage ? -.75 + Math.sin(t * 2 + k) * .08 : 0, 0, (k ? 1 : -1) * .08)); gars.tete.rotation.set(jet ? .35 : .15, jet ? Math.sin(t * .7) * .5 : 0, 0);
    },
    liberer() { liberer(scene); },
  };
}
