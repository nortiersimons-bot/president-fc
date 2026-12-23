/** La cabine de la webradio : un micro sur une planche, la pelouse derrière la vitre, et trois voix qui veulent essayer. */
import { Builder, liberer, melange, T, textPlane, type V3 } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser } from './salles.ts';
import type { MondeSoiree, Quelquun } from './soirees.ts';

export interface EtatAntenne { couleurs: [string, string]; club: string; voix: Quelquun[]; pro: boolean }
/** Réponses : 0 à 2, celui qui parle au micro ; +10 quand il est choisi. */
export function creerAntenne(e: EtatAntenne): MondeSoiree {
  const { scene, b } = depart(e.couleurs, '#1c2126', 9), bois = e.pro ? '#3c444b' : '#96683f', [c1, c2] = e.couleurs;
  piece(b, 9, 5.6, e.couleurs, e.pro ? '#39434b' : '#d9c7a0', e.pro ? ['#4a5258', '#525b61'] : ['#8f7752', '#99805a'], 4.6);
  // La vitre et le terrain
  b.block('#f3efe4', 0, 1.35, -2.72, 6.6, 2.35, .08).block('#a9cfe0', 0, 1.45, -2.66, 6.4, 2.15, .04).block('#5a9743', 0, 1.45, -2.62, 6.4, .95, .02).block('#f4f3ea', 0, 1.9, -2.6, 6.4, .04, .02).block('#8b949c', -2.4, 2.15, -2.6, .05, 1.1, .02).block('#8b949c', 2.4, 2.15, -2.6, .05, 1.1, .02).block('#e8ecee', -2.4, 3.15, -2.59, .4, .2, .02).block('#e8ecee', 2.4, 3.15, -2.59, .4, .2, .02);
  b.block('#f3efe4', 0, 1.4, -2.58, .1, 2.3, .06); for (let i = 0; i < 9; i++) b.block(i % 2 ? c1 : melange(c2, '#777', .2), -2.7 + i * .66, 2.4, -2.6, .5, .16, .02);
  // La planche, le micro, l'ordinateur, le thermos
  b.block(bois, 0, 1.02, -1.95, 6.4, .1, .95); for (const x of [-3, 3]) b.block(bois, x, 0, -1.95, .12, 1.02, .8);
  b.block('#22272b', -1.5, 1.12, -2, .95, .04, .6).add('box', '#22272b', -1.5, 1.42, -2.3, .95, .62, .04, 0, -.2).add('box', '#6fc3e8', -1.5, 1.43, -2.27, .85, .52, .02, 0, -.2);
  b.add('cyl', '#22272b', .2, 1.14, -1.8, .34, .05, .34).add('cyl', '#555c61', .2, 1.42, -1.8, .05, .55, .05).add('ball', '#2a2e31', .2, 1.76, -1.72, .24, .3, .24).add('cyl', c1, .2, 1.62, -1.74, .2, .06, .2);
  b.add('cyl', '#b03a2e', 1.7, 1.32, -2, .2, .42, .2).add('cyl', '#eee9dc', 1.7, 1.57, -2, .15, .1, .15).block('#2d3438', 2.3, 1.12, -1.9, .7, .16, .5); for (let i = 0; i < 4; i++) b.add('cyl', ['#f2c230', '#e0584a', '#58b368', '#f2f2ec'][i]!, 2.08 + i * .15, 1.31, -1.8, .06, .05, .06);
  scene.add(b.mesh());
  poser(scene, textPlane(`RADIO ${e.club}`.toUpperCase(), 3.4, .44, { bg: c1, fg: c2 }), 0, 4.05, -2.6);
  const direct = new T.Mesh(new T.BoxGeometry(.95, .3, .08), new T.MeshStandardMaterial({ color: '#5a1a14', emissive: '#ff4a30', emissiveIntensity: 0 })); poser(scene, direct, 3.6, 3.7, -2.6); poser(scene, textPlane('EN DIRECT', .85, .2, { bg: '#7a2018', fg: '#fff' }), 3.6, 3.7, -2.54);
  const K = 1.22, base: [number, number, number][] = [[-2.15, .55, .35], [0, .75, 0], [2.15, .55, -.35]], gens = e.voix.map((v, i) => { const m = personnage(v.traits, v.habit, e.couleurs); m.g.scale.setScalar(K); poser(scene, m.g, base[i]![0], 0, base[i]![1], base[i]![2]); const c = new Builder().add('cyl', '#23282b', -.23, .22, 0, .07, .17, .17, 0, 0, Math.PI / 2).add('cyl', '#23282b', .23, .22, 0, .07, .17, .17, 0, 0, Math.PI / 2).block('#23282b', 0, .44, 0, .46, .05, .08).mesh(); c.visible = false; m.tete.add(c); return { m, c }; });
  const l = new T.PointLight('#ffdca6', 15, 10, 1.7); l.position.set(0, 3.9, 1.2); scene.add(l);
  let n: number | null = null, tn = 0;
  return {
    scene, at: Object.fromEntries(base.map(([x, z], i) => [`v${i}`, [x, 2.85, z] as V3])), vues: { salle: { t: [0, 1.65, -.4], az: 0, el: .1, p: 6.3, l: 10.4 }, reponse: { t: [.1, 1.75, -.9], az: .12, el: .08, p: 5, l: 8.4 } },
    jouer(k) { if (k !== n) { n = k; tn = 0; } },
    update(dt, t) {
      tn += dt; const qui = n === null ? -1 : n % 10, choisi = n !== null && n >= 10, u = Math.min(1, tn * 1.8);
      (direct.material as T.MeshStandardMaterial).emissiveIntensity = qui >= 0 ? 1.4 + Math.sin(t * 5) * .4 : 0;
      gens.forEach(({ m, c }, i) => {
        const [x, z, ry] = base[i]!, parle = i === qui, ici = choisi && parle; c.visible = parle;
        m.g.position.set(ici ? x + (.2 - x) * u : choisi ? x * (1 + .45 * u) : x, 0, ici ? z + (-.75 - z) * u : z); m.g.rotation.y = ici ? .35 * u : ry; m.g.scale.setScalar(K);
        m.bras.forEach((a, k) => a.rotation.set(parle ? -.75 - Math.abs(Math.sin(t * 4.2 + k * 1.5)) * .9 : 0, 0, (k ? 1 : -1) * (.08 + Math.sin(t * 1.3 + i) * .02)));
        m.tete.rotation.set(parle ? Math.sin(t * 7) * .08 : 0, parle ? Math.sin(t * 2) * .2 : qui >= 0 ? Math.sign(base[qui]![0] - x) * .5 : Math.sin(t * .6 + i * 2) * .2, 0);
      });
    },
    liberer() { liberer(scene); },
  };
}
