/** En juin, les recrues de la saison devant la tribune vide : la hauteur du socle dit ce qu'elles ont apporté. */
import { Builder, C, clair, hasard, liberer, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatRecrues { graine: number; couleurs: [string, string]; club: string; gens: { traits: Quelquun['traits']; rang: 0 | 1 | 2 }[] }
export interface MondeRecrues extends MondeSalle { vues: Record<string, Vue> }
export function creerRecrues(e: EtatRecrues): MondeRecrues {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1, c2] = e.couleurs, n = e.gens.length, ciel = '#f0cfa4';
  scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 24, 60); scene.add(new T.HemisphereLight('#ffe9cf', '#5a7a43', 1.5));
  const s = new T.DirectionalLight('#ffd9a0', 2.6); s.position.set(-9, 9, 10); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -10, right: 10, top: 9, bottom: -6, near: 1, far: 40 }); scene.add(s);
  for (let i = 0; i < 10; i++) b.block(i % 2 ? '#6aa14c' : '#619845', -27 + i * 6, -.1, 12, 6, .1, 54); b.block('#eef0e6', 0, .001, 1.9, 60, .01, .12);
  for (let k = 0; k < 6; k++) { b.block('#b9b4a6', 0, 0, -5 - k * 1.05, 34, .5 + k * .5, 1.05); for (let i = 0; i < 42; i++) b.block((i + k) % 9 < 2 ? c2 : c1, -16.6 + i * .81, .5 + k * .5, -5 - k * 1.05, .52, .42, .42); }
  for (let x = -26; x <= 26; x += 2) b.add('ball', C.leaf[Math.floor(r() * 4)]!, x, 2.4, -14 + r(), 3, 5 + r() * 2, 2.4);
  const pas = Math.min(1.5, 9 / Math.max(1, n)), at: Record<string, V3> = {}, vues: Record<string, Vue> = {}, gens = e.gens.map((q, i) => {
    const x = (i - (n - 1) / 2) * pas, z = -.3 * Math.abs(i - (n - 1) / 2), h = [.12, .5, 1][q.rang]!; b.block(['#8b8f92', '#c9ced2', '#e0b23a'][q.rang]!, x, 0, z, pas * .86, h, .95); poser(scene, textPlane(String(i + 1), .34, .3, { bg: ['#8b8f92', '#c9ced2', '#e0b23a'][q.rang]!, fg: '#1d2a22' }), x, Math.max(.16, h * .55), z + .485);
    const g = personnage(q.traits, { type: 'joueur', haut: c1, bas: clair(c1) ? c2 === c1 ? '#22303a' : c2 : '#ffffff' }, e.couleurs); poser(scene, g.g, x, h, z); at[i] = [x, h + 2.35, z]; vues[i] = { t: [x, h + 1.15, z], az: .12, el: .06, p: 2.7, l: 6 }; return { g, h, x, z };
  });
  scene.add(b.mesh()); poser(scene, textPlane(e.club.toUpperCase(), 7, .9, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), 0, 4.5, -10.7);
  vues.tous = { t: [0, 1.35, -.3], az: .04, el: .12, p: Math.max(4.4, n * pas + .7), l: Math.max(10, n * pas + 5) };
  return {
    scene, at, vues,
    update(_d, t) { gens.forEach(({ g, h }, i) => { const q = e.gens[i]!.rang, k = t + i * 1.7; g.g.position.y = h + (q === 2 ? Math.max(0, Math.sin(k * 5)) * .09 : 0); g.bras.forEach((a, j) => { const d = j ? 1 : -1; if (q === 2) a.rotation.set(0, 0, d * (2.55 + Math.sin(k * 5) * .15)); else if (q === 1) a.rotation.set(Math.sin(k) * .05, 0, d * .06); else a.rotation.set(.25, 0, d * -.02); }); g.tete.rotation.set(q === 2 ? -.12 : q === 1 ? .02 : .42, Math.sin(k * .5) * (q ? .25 : .08), 0); }); },
    liberer() { liberer(scene); },
  };
}
