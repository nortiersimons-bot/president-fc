/** Un ancien revient, accoudé à la main courante : des gamins, la porte du vestiaire, un ballon au milieu. On touche où l'envoyer. */
import type { GesteAncien } from '@president-fc/engine';
import { Builder, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatAccoude { graine: number; couleurs: [string, string]; sac: boolean; lui: Pick<Quelquun, 'traits' | 'habit'>; moi: Pick<Quelquun, 'traits' | 'habit'>; petits: Pick<Quelquun, 'traits' | 'habit'>[] }
export interface MondeAccoude extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => GesteAncien | null; regler: (r: { geste: GesteAncien | null; retour: 'casier' | 'jeunes' | 'non' | null }) => void }
const OU: Record<GesteAncien, { p: [number, number]; z: [number, number, number]; t: [number, number, number] }> = { signer: { p: [-2.35, 1.1], z: [-2.35, .8, 1.9], t: [2.4, 1.9, 1.8] }, vestiaire: { p: [2.7, -2.5], z: [2.9, 1.2, -3.4], t: [2.6, 2.6, 1.8] }, envoi: { p: [-.55, -4.4], z: [-.6, .5, -5], t: [2.6, 1.6, 2.2] } };
export function creerAccoude(e: EtatAccoude): MondeAccoude {
  const { scene, b, r } = plaine(e.graine, { portee: 11 }), [c1, c2] = e.couleurs; haie(b, r, -13, 20); but(b, -.6, -10.4, 0, 3.2, 1.8); b.block('#c4b48f', 0, 0, 1.6, 18, .03, 4.4).block('#fbfbf6', 0, .012, -1.3, 18, .012, .1).block('#fbfbf6', 0, .012, -5, 18, .012, .1).add('cyl', '#fbfbf6', -.6, .012, -5, .2, .02, .2);
  for (let i = 0; i < 10; i++) b.block('#d9d4c4', -5 + i * 1.1, 0, -.5, .09, .86, .09).block(i % 2 ? c2 : c1, -4.45 + i * 1.1, .84, -.5, 1.08, .12, .12);
  b.block('#b98a6e', 3.7, 0, -4.6, 3, 2.3, 2.2).add('prism', '#5b4a44', 3.7, 2.3, -4.6, 3.3, .85, 2.6).block(c1, 2.9, 0, -3.48, .85, 1.75, .06).block('#9fc3d2', 4.3, 1.05, -3.48, .8, .5, .06).block('#fbfaf4', 2.9, 1.84, -3.46, 1, .22, .05); scene.add(b.mesh());
  const lui = personnage(e.lui.traits, e.lui.habit, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(1.12); moi.g.scale.setScalar(1.08); poser(scene, lui.g, .3, 0, .15, .5); poser(scene, moi.g, 1.35, 0, .3, -.7);
  const petits = e.petits.map((q, i) => { const g = personnage(q.traits, q.habit, e.couleurs); g.g.scale.setScalar(.66 + (i % 3) * .05); poser(scene, g.g, -3.3 + i * .62, 0, 1.75 + (i % 2) * .35, .4); return g; });
  const ballon = () => new Builder().add('ball', '#fbfbf6', 0, 0, 0, .34, .34, .34).add('ball', '#22282b', 0, .05, .06, .24, .24, .24).mesh(), centre = ballon(), bal = petits.map((q, i) => { const m = ballon(); m.scale.setScalar(.8); m.position.set(0, -.72, .2); m.visible = i < 3; q.bras[1].add(m); return m; }); poser(scene, centre, -.6, .17, -5); const sac = new Builder().add('cyl', c1, 0, .22, 0, .42, .95, .42, 0, 0, Math.PI / 2).block(c2, 0, .1, .2, .3, .2, .03).block('#22282b', 0, .42, 0, .5, .05, .06).mesh(); sac.visible = e.sac; poser(scene, sac, -.55, 0, .6, .3);
  const feutre = new Builder().block('#22282b', 0, -.72, .1, .04, .22, .04).mesh(); feutre.visible = false; lui.bras[1].add(feutre); const zones = (Object.keys(OU) as GesteAncien[]).map((k) => { const m = new T.Mesh(new T.BoxGeometry(...OU[k].t), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })), s = new T.Mesh(new T.OctahedronGeometry(.17), new T.MeshBasicMaterial({ color: '#f5b81f' })); m.position.set(...OU[k].z); m.userData.geste = k; scene.add(m); s.position.set(OU[k].z[0], OU[k].z[1] + OU[k].t[1] / 2 + .25, OU[k].z[2]); s.visible = !e.sac; scene.add(s); return { m, s, y: s.position.y }; });
  let R = { geste: null as GesteAncien | null, retour: null as 'casier' | 'jeunes' | 'non' | null }, tir = 0;
  return {
    scene, at: {}, vues: { rail: { t: [0, 1.55, -1.2], az: 0, el: .33, p: 7.2, l: 14 }, sac: { t: [.2, 1.35, 0], az: .1, el: .16, p: 3.8, l: 8.5 } },
    viser(ray) { const h = ray.intersectObjects(zones.map((z) => z.m))[0]; return h && !R.geste && !e.sac ? (h.object.userData.geste as GesteAncien) : null; }, regler(q) { R = q; },
    update(dt, t) {
      const g = R.geste, c = R.retour, [bx, bz] = g ? OU[g].p : c === 'casier' ? [2.8, -2.6] : c === 'jeunes' ? OU.signer.p : c === 'non' ? [6.5, 1.6] : [.3, .15], p = lui.g.position, dx = bx - p.x, dz = bz - p.z, d = Math.hypot(dx, dz), la = d < .08; if (!la) { const v = Math.min(d, dt * 2.6); p.x += dx / d * v; p.z += dz / d * v; lui.g.rotation.y = Math.atan2(dx, dz); p.y = Math.abs(Math.sin(t * 9)) * .05; } else { p.y = 0; lui.g.rotation.y = g === 'signer' || c === 'jeunes' ? .1 : g === 'vestiaire' || g === 'envoi' || c === 'casier' ? Math.PI : .5 + Math.sin(t * .7) * .1; }
      const la2 = la && (g === 'vestiaire' || c === 'casier'); lui.g.visible = !la2; sac.visible = e.sac && !(c && la); if (e.sac && c && c !== 'jeunes') { sac.position.x = p.x - .35; sac.position.z = p.z + .1; sac.position.y = .35; } feutre.visible = g === 'signer' && la; lui.bras[1].rotation.x = g === 'signer' && la ? -1.2 + Math.sin(t * 10) * .2 : !g && !c ? -.75 : la ? -.1 : Math.sin(t * 9) * .5; lui.bras[0].rotation.x = !g && !c ? -.75 : la ? -.1 : -Math.sin(t * 9) * .5;
      if (g === 'envoi' && la) { tir = Math.min(2.4, tir + dt); centre.position.set(-.6 + tir * 1.1, .17 + Math.sin(Math.min(1, tir / 2.4) * Math.PI) * 4.4, -5 - tir * 4.6); centre.rotation.x = -tir * 14; }
      petits.forEach((q, i) => { const fete = (g === 'signer' && la) || c === 'jeunes' || (g === 'envoi' && tir > 0); q.g.position.y = fete ? Math.abs(Math.sin(t * 7 + i)) * .16 : 0; q.g.rotation.y = Math.atan2(p.x - q.g.position.x, p.z - q.g.position.z) * (lui.g.visible ? 1 : .3); q.bras[0].rotation.x = fete ? -2.6 : -.1; q.bras[1].rotation.x = i < 3 ? -1.1 : fete ? -2.5 : -.1; bal[i]!.rotation.y = t; }); moi.g.rotation.y = Math.atan2(p.x - 1.35, p.z - .3) * (lui.g.visible ? 1 : 0) + (lui.g.visible ? 0 : Math.PI); moi.bras[0].rotation.x = -.1 + Math.sin(t * 1.6) * .06; zones.forEach((z) => { z.s.visible = !e.sac && !g; z.s.position.y = z.y + Math.sin(t * 3 + z.s.position.x) * .07; z.s.rotation.y = t * 1.5; });
    },
    liberer() { liberer(scene); },
  };
}
