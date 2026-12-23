/** La côte de juillet : un chemin raide dans les bois, seize joueurs, un sifflet. On les regarde, et on décide. */
import { Builder, C, clamp, hasard, lerp, liberer, melange, People, smooth, T, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatCote { graine: number; couleurs: [string, string]; joueurs: { peau: string; cheveux: string }[]; coach: Quelquun['traits']; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeCote extends MondeSalle { vues: Record<string, Vue>; /** Une montée de plus ; `f` quand ils sont redescendus. */ monter: (f: () => void) => void; regler: (souffle: number, fin: 'rien' | 'bien' | 'trop' | 'feu') => void }
const H = 5.4;
/** Le profil de la côte : plat en bas à gauche, raide au milieu, plat en haut. */
const hauteur = (x: number) => H * smooth(clamp((x + 4.4) / 9.6));
export function creerCote(e: EtatCote): MondeCote {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), ciel = '#c4e0ea'; scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 26, 60); scene.add(new T.HemisphereLight('#f2fbff', '#5f7a45', 1.7)); const s = new T.DirectionalLight('#ffe7b8', 3); s.position.set(-8, 16, 10); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -14, right: 14, top: 14, bottom: -12, near: 1, far: 50 }); s.shadow.normalBias = .05; scene.add(s);
  for (let i = 0; i < 80; i++) { const x = -22 + i * .55, y = hauteur(x + .27); b.block(i % 2 ? '#79a852' : '#719f4b', x + .27, -9, -4, .56, 9 + y, 22).block(i % 2 ? '#c9a473' : '#c19b69', x + .27, y - .02, 0, .56, .05, 3.6); }
  for (let i = 0; i < 46; i++) { const x = -21 + r() * 42, z = -4.2 - r() * 8, y = hauteur(x), k = .8 + r() * .7; b.add('cyl', '#7a5638', x, y + 1.1 * k, z, .32, 2.2 * k, .32).add('ball', C.leaf[Math.floor(r() * 4)]!, x, y + 3.2 * k, z, 2.6 * k, 3.4 * k, 2.6 * k); } for (let i = 0; i < 16; i++) { const x = -15 + r() * 30; b.add('ball', C.leaf[Math.floor(r() * 4)]!, x, hauteur(x) + .25, 2.2 + r() * .7, .9, .7, .8); }
  for (let i = 0; i < 6; i++) { const x = -3.4 + i * 1.5; b.add('cone', '#f07b2c', x, hauteur(x) + .2, 1.75, .3, .42, .3); } b.block('#a9743f', -8.2, .42, -2.2, 2, .1, .5).block('#6b4a30', -8.9, 0, -2.2, .12, .42, .4).block('#6b4a30', -7.5, 0, -2.2, .12, .42, .4); for (let i = 0; i < 5; i++) b.add('cyl', '#bfe0ee', -8.9 + i * .35, .64, -2.2, .14, .34, .14); scene.add(b.mesh());
  const barbecue = new T.Group(); barbecue.add(new Builder().add('cyl', '#2b3136', 0, .95, 0, 1.1, .35, 1.1).block('#2b3136', -.3, 0, 0, .08, .9, .08).block('#2b3136', .3, 0, 0, .08, .9, .08).add('cyl', '#ff8a3c', 0, 1.13, 0, .95, .03, .95).add('box', '#8c4a34', -.2, 1.18, .1, .4, .09, .1).add('box', '#8c4a34', .15, 1.18, -.12, .4, .09, .1, .5).mesh()); barbecue.visible = false; poser(scene, barbecue, -5.2, 0, .5);
  const n = Math.min(14, Math.max(8, e.joueurs.length)), gens = new People(n, r, 1.02, true), A = gens.a, robuste = A.map((_, i) => (i / n) * .7 + r() * .3), teint = (i: number, f: number) => gens.dress(i, { shirt: e.couleurs[0], shorts: '#2b333a', skin: melange(e.joueurs[i % e.joueurs.length]!.peau, '#d8402f', clamp(f) * .6), hair: e.joueurs[i % e.joueurs.length]!.cheveux }); scene.add(gens.g);
  const pied = (i: number): [number, number] => [-7.6 + (i % 5) * .85, -1.05 + Math.floor(i / 5) * 1]; A.forEach((q, i) => { teint(i, 0); q.on = true; [q.x, q.z] = pied(i); q.h = 1.2; });
  const coach = personnage(e.coach, { type: 'training', haut: e.couleurs[0], bas: '#22282b' }, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); coach.g.scale.setScalar(1.06); moi.g.scale.setScalar(1.06); poser(scene, coach.g, -3.1, hauteur(-3.1), 2.15, -.7); poser(scene, moi.g, -4.3, hauteur(-4.3), 2.35, -.4);
  let sf = 1, fin: 'rien' | 'bien' | 'trop' | 'feu' = 'rien', tm = -1, retour: (() => void) | null = null;
  return {
    scene, at: { coach: [-3.1, 3, 2.1] as V3 }, vues: { cote: { t: [-2.3, 2.3, 0], az: -.1, el: .2, p: 11, l: 18 }, groupe: { t: [-5.7, 1.35, .2], az: .1, el: .14, p: 5.4, l: 11 } },
    monter(f) { if (tm >= 0) return; tm = 0; retour = f; },
    regler(x, f) { sf = x; fin = f; barbecue.visible = f === 'feu'; A.forEach((_, i) => teint(i, (1 - x) * (1.2 - robuste[i]! * .5))); },
    update(dt, t) {
      if (tm >= 0) tm += dt; const fatigue = 1 - sf; let encore = false;
      A.forEach((q, i) => {
        const [px, pz] = pied(i), traine = fatigue * (1 - robuste[i]!) * 1.5; if (tm >= 0) { const d = i * .07, u = (tm - d) / (1.9 + traine), w = (tm - d - 2.1 - traine) / 1.7, cible = 5.2 - (i % 5) * .5, ligne = -1.1 + (i % 4) * .72; if (w < 1) encore = true; const x = u < 1 ? lerp(px, cible, clamp(u)) : lerp(cible, px, smooth(clamp(w))), avant = q.x; q.x = x; q.z = lerp(pz, ligne, clamp(u * 4)) * (w > .75 ? 1 : 1); if (w > .75) q.z = lerp(ligne, pz, (w - .75) * 4); q.h = x >= avant ? Math.PI / 2 : -Math.PI / 2; q.v = Math.abs(x - avant) < .001 ? 0 : Math.max(2.4, 7 - traine * 3); }
        else { const [cx, cz] = fin === 'feu' ? [-5.2 + Math.cos(i * .55 + 2.2) * (1.5 + (i % 2) * .7), .3 - Math.abs(Math.sin(i * .55 + 2.2)) * (1.2 + (i % 2) * .5)] : [px, pz]; q.x += (cx - q.x) * Math.min(1, dt * 2); q.z += (cz - q.z) * Math.min(1, dt * 2); q.v = 0; q.h = fin === 'feu' ? Math.atan2(-5.2 - q.x, .5 - q.z) : .5 + Math.sin(i * 3) * .5; }
        q.y = hauteur(q.x) - (tm < 0 && fatigue > .62 && robuste[i]! < fatigue - .35 ? .42 : 0); q.up = tm < 0 && fin === 'bien' && Math.sin(t * 5 + i) > .2 ? 1 : 0;
      }); if (tm >= 0 && !encore) { tm = -1; const f = retour; retour = null; f?.(); } gens.update(t);
      const siffle = tm >= 0 && tm < .7; coach.bras[1].rotation.set(siffle ? -2.4 : -.4, 0, 0); coach.bras[0].rotation.set(-.5, 0, 0); coach.tete.rotation.y = tm >= 0 ? .9 : -.2; coach.tete.rotation.x = Math.sin(t * .8) * .06; moi.tete.rotation.y = tm >= 0 ? .7 : -.4; moi.bras.forEach((q) => q.rotation.set(-.08, 0, 0));
    },
    liberer() { retour = null; liberer(scene); },
  };
}
