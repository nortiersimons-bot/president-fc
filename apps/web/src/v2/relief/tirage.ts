/** Derrière la pompe : un verre sous le bec, la bière qui monte, la mousse qui monte plus vite, et la file qui regarde. */
import { Builder, clair, hasard, liberer, People, T, textPlane, type Vue } from './kit.ts';
import { MANTEAUX } from './pre.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';

export interface EtatTirage { graine: number; couleurs: [string, string] }
export interface MondeTirage extends MondeSalle { vues: Record<string, Vue>; regler: (r: { biere: number; mousse: number; coule: boolean; servis: number[]; deborde: boolean }) => void }
const H = 1.1, G = 1.05, R = .3;
export function creerTirage(e: EtatTirage): MondeTirage {
  const { scene, b } = depart(e.couleurs, '#241b14', 8), r = hasard(e.graine), [c1] = e.couleurs; piece(b, 11, 10, e.couleurs, '#dcc79c', ['#8f7c62', '#87745b']);
  const mot = textPlane('ICI, ON SERT', 3, .5, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); mot.position.set(0, 3.35, -4.9); scene.add(mot);
  b.block('#7a4f30', 0, 0, .1, 8, H - .1, 1.5).block('#c08d56', 0, H - .1, .1, 8.2, .1, 1.7).block('#4d555a', 0, H, .1, 1.5, .03, .8); for (let i = 0; i < 7; i++) b.block('#2b3034', -.6 + i * .2, H + .03, .1, .1, .01, .7);
  // La colonne et sa poignée
  b.add('cyl', '#d9b354', 0, H + 1.05, -.42, .26, 2.1, .26).add('ball', '#e8c56b', 0, H + 2.15, -.42, .4, .3, .4).add('cyl', '#d9b354', 0, H + 1.78, -.2, .14, .5, .14, 0, Math.PI / 2).add('cyl', '#c9ced2', 0, H + 1.62, .06, .11, .3, .11).add('cyl', '#8d979b', 0, H + 1.45, .06, .08, .1, .08); scene.add(b.mesh());
  const manche = new T.Group(); manche.position.set(0, H + 1.84, .02); manche.add(new Builder().block(c1, 0, 0, 0, .13, .62, .1).add('ball', '#f3efe4', 0, .64, 0, .17, .14, .14).mesh()); scene.add(manche);
  const verreM = new T.MeshStandardMaterial({ color: '#e6f3f6', transparent: true, opacity: .3, roughness: .1, depthWrite: false }), or = new T.MeshStandardMaterial({ color: '#d98508', roughness: .35, emissive: '#6a3a00', emissiveIntensity: .3 }), blanc = new T.MeshStandardMaterial({ color: '#fffaf0', roughness: .95 }), cyl = (k = 1) => new T.CylinderGeometry(R * k, R * .84 * k, 1, 24);
  const verre = new T.Group(), paroi = new T.Mesh(cyl(1.05), verreM), biere = new T.Mesh(cyl(), or), mousse = new T.Mesh(cyl(1.01), blanc), dome = new T.Mesh(new T.SphereGeometry(R * 1.02, 20, 10, 0, 7, 0, Math.PI / 2), blanc); paroi.scale.y = G; paroi.position.y = G / 2; paroi.renderOrder = 2; verre.add(paroi, biere, mousse, dome, new Builder().add('cyl', '#cfe2e6', 0, .02, 0, R * 1.8, .04, R * 1.8).mesh()); poser(scene, verre, 0, H + .04, .06);
  const trait = new T.Mesh(new T.TorusGeometry(R * 1.07, .012, 6, 32), new T.MeshBasicMaterial({ color: c1 })); trait.rotation.x = Math.PI / 2; trait.position.y = G * .97; verre.add(trait);
  const filet = new T.Mesh(new T.CylinderGeometry(.035, .03, 1, 8), or); scene.add(filet); const coulures = Array.from({ length: 5 }, (_, i) => { const m = new T.Mesh(new T.SphereGeometry(.07, 8, 6), blanc); m.position.set(Math.cos(i * 1.3) * R * 1.08, 0, Math.sin(i * 1.3 + .3) * R * 1.08); verre.add(m); return m; });
  // Les verres servis, alignés devant
  const servi = Array.from({ length: 6 }, (_, i) => { const g = new T.Group(), bi = new T.Mesh(cyl(), or), mo = new T.Mesh(cyl(1.02), blanc), pa = new T.Mesh(cyl(1.05), verreM); pa.scale.y = G; pa.position.y = G / 2; pa.renderOrder = 2; g.add(bi, mo, pa); g.scale.setScalar(.52); poser(scene, g, (i < 3 ? -1.35 : .7) + (i % 3) * .34, H + .02, .62); g.visible = false; return { g, bi, mo }; });
  const file = new People(8, r, 1.25, true); scene.add(file.g); file.a.forEach((q, i) => { file.dress(i, { shirt: i % 3 ? MANTEAUX[(i * 5) % 6]! : c1, hair: i % 3 ? '#4a3a2c' : '#d9d5cc' }); q.on = true; q.x = -2.6 + (i % 4) * 1.75 + (i > 3 ? .8 : 0); q.z = -1.75 - (i > 3 ? 1.3 : 0); q.h = 0; });
  const l = new T.PointLight('#ffd49a', 30, 12, 1.7); l.position.set(0, 3.7, 1.6); scene.add(l);
  let S = { biere: 0, mousse: 0, coule: false, servis: [] as number[], deborde: false }, n = 0, tj = 9, ca = 0;
  return {
    scene, at: {}, vues: { pompe: { t: [0, H + .8, 0], az: 0, el: .16, p: 2.75, l: 6.4 } },
    regler(q) { if (q.servis.length !== n) { n = q.servis.length; tj = 0; } S = q; },
    update(dt, t) {
      tj += dt; ca += ((S.coule ? 1 : 0) - ca) * Math.min(1, dt * 14); manche.rotation.x = ca * 1.05; const hb = Math.max(.002, Math.min(1, S.biere) * G), hm = Math.max(.002, Math.min(1.05 - Math.min(1, S.biere), S.mousse) * G);
      biere.scale.y = hb; biere.position.y = hb / 2 + .03; mousse.scale.y = hm; mousse.position.y = hb + hm / 2 + .03; mousse.visible = S.mousse > .01; dome.visible = S.biere + S.mousse > .9; dome.position.y = Math.min(G, hb + hm) + .02; dome.scale.y = Math.max(.05, (S.biere + S.mousse - .85) * 1.6);
      filet.visible = S.coule; const y0 = H + 1.42, y1 = H + .06 + hb + hm; filet.scale.set(1 + Math.sin(t * 40) * .12, Math.max(.05, y0 - y1), 1); filet.position.set(0, (y0 + y1) / 2, .06); coulures.forEach((m, i) => { m.visible = S.deborde; m.position.y = G - ((t * .5 + i * .23) % 1) * G; }); verre.position.x = tj < .35 && n ? 1.4 * (1 - tj / .35) : 0;
      servi.forEach((s, i) => { const v = S.servis[i]; s.g.visible = v !== undefined; if (v === undefined) return; const bon = v > .7, h1 = v === 0 ? G * .9 : bon ? G * .8 : G * .5, h2 = bon ? G * .18 : G * .12; s.bi.scale.y = h1; s.bi.position.y = h1 / 2; s.mo.scale.y = h2; s.mo.position.y = h1 + h2 / 2; s.g.position.y = H + .02 + (i === n - 1 && tj < .3 ? Math.sin((tj / .3) * Math.PI) * .3 : 0); });
      const content = tj < 1 && (S.servis.at(-1) ?? 0) > .7; file.a.forEach((q, i) => { q.up = content && i < 4 ? 1 : Math.sin(t * .5 + i * 1.9) > .97 ? .6 : 0; }); file.update(t);
    },
    liberer() { liberer(scene); },
  };
}
