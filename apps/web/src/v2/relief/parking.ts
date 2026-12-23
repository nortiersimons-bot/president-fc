/** Le parking du dimanche matin : trois voitures, ceux qui attendent avec leur sac, et on répartit. */
import type { Conducteur } from '@president-fc/engine';
import { Builder, C, hasard, lerp, liberer, People, smooth, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatParking { graine: number; couleurs: [string, string]; club: string; voitures: { conducteur: Conducteur; lui: Quelquun['traits'] }[]; passagers: Quelquun['traits'][] }
export interface MondeParking extends MondeSalle { vues: Record<string, Vue>; regler: (places: (number | null)[], choisi: number | null, parti: boolean) => void; atV: V3[]; atP: (i: number) => V3 }
const ZV = [-6.4, -3.3, -.2], K = 1.15;
export function creerParking(e: EtatParking): MondeParking {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), ciel = '#bcd8e6'; scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 30, 70); scene.add(new T.HemisphereLight('#f4fbff', '#6d7c62', 1.7)); const s = new T.DirectionalLight('#ffe9c4', 2.9); s.position.set(-9, 13, 9); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 }); s.shadow.normalBias = .04; scene.add(s);
  b.block('#79807f', 0, -.12, 0, 60, .12, 17).block('#6b9a52', 0, -.14, -16, 80, .12, 18); for (const z of [-7.95, -4.85, -1.75, 1.35]) b.block('#e9ebe6', 0, .002, z, 7.4, .012, .1); b.block('#d9d4c4', 0, 0, -8.7, 60, .16, .5);
  b.block('#e6dcc6', -4.6, 0, -11.6, 7, 2.9, 3.4).block('#8c4a34', -4.6, 2.9, -11.6, 7.5, .3, 3.9).block('#5b3d2a', -2.6, 0, -9.88, 1, 2.1, .06).block('#bfe0ee', -5.6, 1, -9.88, 2.4, 1.1, .06); for (let i = 0; i < 8; i++) b.add('ball', C.leaf[i % 4]!, 1 + i * 3, 2.2, -12 - r() * 2.5, 4, 5, 4); for (let i = 0; i < 5; i++) b.add('ball', C.leaf[i % 4]!, -10 - i * 3, 2.2, -12, 4, 5, 4); scene.add(b.mesh());
  poser(scene, textPlane(e.club.toUpperCase(), 3.6, .6, { bg: e.couleurs[0], fg: '#fff' }), -4.6, 2.55, -9.84);
  const verre = new T.MeshStandardMaterial({ color: '#cfe6ef', transparent: true, opacity: .28, roughness: .1 }), couleurs: Record<Conducteur, string> = { fou: '#d23b32', retard: '#4f8f86', musique: '#e0a92e', calme: '#8f9aa6' };
  const autos = e.voitures.map((v, i) => {
    const g = new T.Group(), c = couleurs[v.conducteur], q = new Builder(), roues: T.Mesh[] = []; q.block(c, 0, .38, 0, 4.3, .55, 1.75).block(c, -1.72, .9, 0, .85, .16, 1.6).block('#2b3136', 0, .32, 0, 4.4, .16, 1.65).block('#3a4148', .35, .72, 0, 2.7, .26, 1.45).block('#f5efda', -2.17, .62, .55, .06, .2, .34).block('#f5efda', -2.17, .62, -.55, .06, .2, .34).block('#c4302a', 2.17, .62, .6, .06, .2, .26).block('#c4302a', 2.17, .62, -.6, .06, .2, .26);
    for (const z of [-.8, .8]) for (const x of [-1.15, .4, 1.75]) q.block(c, x, .92, z, .09, 1.02, .07); q.block(c, .3, 1.92, -.8, 3, .08, .09).block(c, .3, 1.92, .8, 3, .08, .09).block(c, -1.15, 1.92, 0, .09, .08, 1.6).block(c, 1.75, 1.92, 0, .09, .08, 1.6).block('#22282b', -.45, .98, -.36, .42, .5, .5).block('#22282b', -.05, .98, 0, .12, .75, 1.4).block('#22282b', 1.3, .98, 0, .12, .75, 1.4);
    if (v.conducteur === 'musique') q.block('#22282b', 1.95, 2, 0, .3, .4, 1.1).add('cyl', '#e8ecee', 1.78, 2.2, .3, .34, .06, .34, 0, 0, 1.57).add('cyl', '#e8ecee', 1.78, 2.2, -.3, .34, .06, .34, 0, 0, 1.57); if (v.conducteur === 'fou') q.block('#ffffff', 0, .934, .35, 4.31, .01, .2).block('#22282b', 2.1, 1.05, 0, .4, .06, 1.7); if (v.conducteur === 'calme') q.block('#6b4a30', .3, 1.98, 0, 1.9, .28, 1); if (v.conducteur === 'retard') q.block('#c9ab72', 1.95, .92, 0, .4, .3, .9);
    g.add(q.mesh()); const toit = new T.Mesh(new T.BoxGeometry(2.85, .04, 1.55), verre); toit.position.set(.3, 1.95, 0); g.add(toit); for (const x of [-1.4, 1.4]) for (const z of [-.86, .86]) { const w = new Builder().add('cyl', '#1c2024', 0, 0, 0, .74, .2, .74, 0, Math.PI / 2).add('cyl', '#c9d0d3', 0, 0, 0, .4, .22, .4, 0, Math.PI / 2).mesh(); w.position.set(x, .37, z); g.add(w); roues.push(w); }
    const pilote = personnage(v.lui, { type: 'training', haut: e.couleurs[0], bas: '#2b333a' }, e.couleurs, true); pilote.g.scale.setScalar(.92); pilote.g.position.set(-.4, .22, .36); pilote.g.rotation.y = -Math.PI / 2; g.add(pilote.g); poser(scene, g, 0, 0, ZV[i]!); return { g, roues, pilote, c: v.conducteur };
  });
  const gens = e.passagers.map((t, i) => { const q = personnage(t, { type: 'training', haut: e.couleurs[0], bas: '#2b333a' }, e.couleurs); q.g.scale.setScalar(K); const sac = new Builder().add('box', e.couleurs[1] === '#ffffff' ? '#39434a' : e.couleurs[1], 0, .2, 0, .62, .38, .34).mesh(); poser(scene, sac, -2.75 + i * 1.38 + .42, 0, 3.25, .3); poser(scene, q.g, -2.75 + i * 1.38, 0, 3, .05); return { ...q, sac, x: -2.75 + i * 1.38, u: 0, de: [-2.75 + i * 1.38, 3] as [number, number], v: null as number | null, assis: personnage(t, { type: 'training', haut: e.couleurs[0], bas: '#2b333a' }, e.couleurs, true) }; }); gens.forEach((q) => { q.assis.g.scale.setScalar(.92); q.assis.g.rotation.y = -Math.PI / 2; q.assis.g.visible = false; });
  const vieux = new People(1, r, 1.1, true); vieux.dress(0, { shirt: '#7a5c3a', shorts: '#39434a', hair: '#e8e6df' }); Object.assign(vieux.a[0]!, { on: true, x: -3.9, z: -8.9, h: .5 }); scene.add(vieux.g);
  let places: (number | null)[] = gens.map(() => null), choisi: number | null = null, parti = false, tp = 0;
  const siege = (i: number): [number, number] => { const v = places[i]!, n = places.slice(0, i).filter((x) => x === v).length; return [.72, n ? -.38 : .38]; };
  return {
    scene, at: {}, atV: autos.map((_, i) => [-2.35, 1.1, ZV[i]!] as V3), atP: (i) => [gens[i]!.x, 2.75, 3], vues: { tout: { t: [0, .9, -1.9], az: .04, el: .58, p: 7.9, l: 15 }, depart: { t: [-1, 1, -3], az: .3, el: .36, p: 9, l: 17 } },
    regler(p, c, d) { places = p; choisi = c; if (d && !parti) tp = 0; parti = d; },
    update(dt, t) {
      tp += dt; autos.forEach((a, i) => { const ret = a.c === 'retard' ? 1.6 : a.c === 'fou' ? .1 : .7, u = parti ? Math.max(0, tp - ret - i * .5) : 0, x = -(a.c === 'fou' ? 7 : a.c === 'calme' ? 2.2 : 4) * u * u * .5; a.g.position.x = Math.max(-40, x); a.g.position.y = parti ? Math.abs(Math.sin(t * 22)) * .012 : a.c === 'musique' ? Math.abs(Math.sin(t * 5)) * .035 : 0; a.roues.forEach((w) => { w.rotation.z = -x * 2.4; }); a.pilote.tete.rotation.set(a.c === 'musique' ? Math.sin(t * 10) * .18 : 0, Math.sin(t * .7 + i) * .4 + .5, 0); a.pilote.bras.forEach((q, k) => q.rotation.set(a.c === 'fou' && !parti ? -.3 + Math.sin(t * 9 + k) * .12 : -.15, 0, 0)); });
      gens.forEach((q, i) => {
        const v = places[i] ?? null; if (v !== q.v) { q.v = v; q.u = 0; } q.u = Math.min(1, q.u + dt * 2.2); const enRoute = v !== null; if (enRoute && q.u >= 1) { const [x, z] = siege(i), a = autos[v]!; if (q.assis.g.parent !== a.g) a.g.add(q.assis.g); q.assis.g.position.set(x, .22, z); q.assis.g.visible = true; q.assis.tete.rotation.y = .5 + Math.sin(t * .8 + i) * .4; q.g.visible = false; q.sac.visible = false; return; }
        q.assis.g.visible = false; q.g.visible = true; q.sac.visible = !enRoute; const u = smooth(q.u), cz = enRoute ? ZV[v]! + 1.1 : 3; q.g.position.set(lerp(q.x, enRoute ? .9 : q.x, u), Math.abs(Math.sin(t * (enRoute ? 14 : 2) + i)) * (enRoute ? .1 : .012) + (choisi === i ? Math.abs(Math.sin(t * 5)) * .16 : 0), lerp(3, cz, u)); q.g.rotation.y = enRoute ? Math.PI : .05; q.tete.rotation.set(0, choisi === i ? 0 : Math.sin(t * .6 + i * 2) * .35, 0); q.bras.forEach((w, k) => w.rotation.set(choisi === i && k ? -2.6 : -.06, 0, (k ? 1 : -1) * .1));
      }); vieux.a[0]!.up = parti ? 1 : 0; vieux.update(t);
    },
    liberer() { verre.dispose(); liberer(scene); },
  };
}
