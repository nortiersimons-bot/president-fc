/** Le stade vu d'en haut, sur la table du commissaire : la gare, l'entrée, la tribune, le parking. Un groupe de supporters, une équipe. */
import { Builder, clair, hasard, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';

export interface EtatDispositif { graine: number; couleurs: [string, string]; visiteurs: [string, string]; besoins: number[][]; noms: string[] }
export interface MondeDispositif extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { moment: number; plan: number[]; juge: boolean }) => void }
const L: [number, number][] = [[-4.6, -5.6], [4.6, -5], [-4.4, 4.6], [4.7, 5]], GROUPE = 5;
export function creerDispositif(e: EtatDispositif): MondeDispositif {
  const { scene, b } = plaine(e.graine, { ciel: '#c9dfe8', portee: 14, sol: false }), r = hasard(e.graine), [c1, c2] = e.couleurs; b.block('#79a65a', 0, -.2, 0, 60, .2, 60).block('#c4b48f', 0, -.02, -5.2, 26, .06, 1.6).block('#c4b48f', 0, -.02, 5.6, 26, .06, 1.6).block('#c4b48f', 7.6, -.02, 0, 1.5, .06, 13);
  // Le terrain et sa tribune
  b.block('#5f9f48', 0, 0, .1, 6.6, .05, 5.2); for (let i = 0; i < 6; i += 2) b.block('#6aac50', -2.75 + i * 1.1, .02, .1, 1.1, .04, 5.2); for (const s of [-1, 1]) b.block('#fff', s * 3.1, .06, .1, .07, .02, 4.8).block('#fff', 0, .06, .1 + s * 2.4, 6.2, .02, .07); b.block('#fff', 0, .06, .1, .07, .02, 4.8); for (let i = 0; i < 4; i++) b.block('#b9b4a6', -4.4 - i * .5, 0, 2.6, .5, .3 + i * .32, 5).block(c1, -4.4 - i * .5, .3 + i * .32, 2.6, .3, .08, 4.8);
  // La gare et son train, l'entrée des visiteurs, le parking
  b.block('#8a8d8b', -4.6, 0, -8.4, 12, .05, 1.2).block('#5a5f63', -4.6, .05, -8.65, 12, .06, .1).block('#5a5f63', -4.6, .05, -8.15, 12, .06, .1).block('#e6dcc6', -7.1, 0, -6.6, 2.2, 1.5, 1.6).add('prism', '#7a3b30', -7.1, 1.5, -6.6, 2.5, .8, 1.9).block('#e9ebe6', 7.1, 0, -5, .25, 1.9, .25).block('#e9ebe6', 7.1, 0, -3, .25, 1.9, .25).block(e.visiteurs[0], 7.1, 1.9, -4, .3, .45, 2.4).block('#6f7476', 5, -.01, 7.4, 7, .06, 5.4); for (let i = 0; i < 5; i++) b.block('#e9ebe6', 2.2 + i * 1.4, .05, 8.8, .07, .01, 2.4); for (let i = 0; i < 4; i++) b.block(['#8f9aa6', '#b8574a', '#4f8f86', '#d8b04a'][i]!, 2.9 + i * 1.4, .12, 8.9, .8, .35, 1.5).block('#26313a', 2.9 + i * 1.4, .47, 9, .7, .28, .8); haie(b, r, -11, 16); scene.add(b.mesh());
  const train = new Builder(); for (let i = 0; i < 3; i++) train.block('#f0c33c', -2.3 + i * 2.3, .15, 0, 2.2, .95, .9).block('#26313a', -2.3 + i * 2.3, .6, 0, 2, .32, .92); const rame = train.mesh(); poser(scene, rame, 0, 0, -8.4);
  const anneaux = L.map(([x, z], i) => { const m = new T.Mesh(new T.RingGeometry(1.75, 1.95, 40), new T.MeshBasicMaterial({ color: '#fffdf6', transparent: true, opacity: .9 })); m.rotation.x = -Math.PI / 2; m.position.set(x, .1, z); scene.add(m); const n = textPlane(e.noms[i]!, 3.7, .66, { bg: '#fffdf6', fg: '#24303a' }); n.position.set(x, .12, z + 2.2); n.rotation.x = -1.1; scene.add(n); const zone = new T.Mesh(new T.CylinderGeometry(2.3, 2.3, 1.8, 12), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); zone.position.set(x, .8, z); zone.userData.i = i; scene.add(zone); return m; });
  // Les supporters : des grappes de cinq, faciles à compter ; les policiers, par deux
  const foule = new People(L.length * 4 * GROUPE, r, .62), agents = new People(L.length * 5 * 2, r, .72); scene.add(foule.g, agents.g); foule.a.forEach((q, i) => { foule.dress(i, { shirt: i % 2 ? e.visiteurs[0] : (i % 4 ? c1 : c2) }); q.x = 0; }); agents.a.forEach((_, i) => agents.dress(i, { shirt: '#1f3355', shorts: '#16223a', hair: '#16223a' })); const place: Record<string, V3> = {}; void place; void clair;
  let R = { moment: 0, plan: [0, 0, 0, 0], juge: false }, vu = -1;
  return {
    scene, at: {}, vues: { plan: { t: [0, 0, -.6], az: 0, el: 1.02, p: 15, l: 30 } }, viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.i !== undefined); return h ? h.object.userData.i as number : null; }, regler(x) { R = x; },
    update(dt, t) {
      const n = e.besoins[R.moment] ?? [0, 0, 0, 0], neuf = vu !== R.moment; vu = R.moment; rame.position.x += ((R.moment === 0 ? -4.6 : R.moment === 1 ? -26 : -4.6) - rame.position.x) * Math.min(1, dt * 2);
      foule.a.forEach((q, i) => { const l = Math.floor(i / (4 * GROUPE)), g = Math.floor((i % (4 * GROUPE)) / GROUPE), k = i % GROUPE, [x, z] = L[l]!, an = g * Math.PI / 2 + .5, cx = x + Math.cos(an) * 1.05, cz = z + Math.sin(an) * 1.05, a = k * 1.257; q.on = g < n[l]!; const X = cx + Math.cos(a) * .3, Z = cz + Math.sin(a) * .3; if (neuf) { q.x = X + (r() - .5) * 3; q.z = Z + (r() - .5) * 3; } q.x += (X - q.x) * Math.min(1, dt * 3); q.z += (Z - q.z) * Math.min(1, dt * 3); q.h = Math.atan2(cx - q.x, cz - q.z); q.up = Math.sin(t * 1.4 + i * 2.1) > .85 ? 1 : 0; }); foule.update(t);
      agents.a.forEach((q, i) => { const l = Math.floor(i / 10), g = Math.floor((i % 10) / 2), [x, z] = L[l]!, an = g * 1.1 - .4; q.on = g < (R.plan[l] ?? 0); q.x = x + Math.cos(an) * 1.85 + (i % 2) * .28; q.z = z + Math.sin(an) * 1.85; q.h = Math.atan2(x - q.x, z - q.z); }); agents.update(t);
      anneaux.forEach((m, i) => { const ok = (R.plan[i] ?? 0) >= n[i]!; (m.material as T.MeshBasicMaterial).color.set(!R.juge ? '#fffdf6' : ok ? '#3fae5a' : '#d8433a'); m.scale.setScalar(R.juge && !ok ? 1 + Math.sin(t * 8) * .05 : 1); });
    },
    liberer() { liberer(scene); },
  };
}
