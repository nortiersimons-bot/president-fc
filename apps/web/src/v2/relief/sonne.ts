/** Au bord du terrain : un joueur sonné assis sur la glacière, le soigneur et sa lampe, l'arbitre qui attend, et le tableau au fond. */
import { Builder, clamp, liberer, People, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatSonne { graine: number; couleurs: [string, string]; affiche: string; score: string; joueur: Quelquun; soigneur: Quelquun; moi: Quelquun; grave: boolean }
export interface MondeSonne extends MondeSalle { vues: Record<string, Vue>; regler: (r: { test: 'lieu' | 'score' | 'doigt' | null; lampeRate: boolean; issue: 'sort' | 'reste' | null }) => void }
export function creerSonne(e: EtatSonne): MondeSonne {
  const { scene, b, r } = plaine(e.graine, { ciel: '#bcd6e2', portee: 9, sol: false }), [c1, c2] = e.couleurs; for (let i = 0; i < 12; i++) b.block(i % 2 ? '#5fa04a' : '#69ab53', -33 + i * 6, -.2, 0, 6, .2, 70); b.block('#f4f3ea', 0, .005, -.9, 60, .02, .12); haie(b, r, -19, 22); but(b, -6.5, -14, .3); b.block('#2f8fc4', 0, 0, .1, .95, .5, .62).block('#f3f6f4', 0, .5, .1, 1, .09, .66).block('#d23c32', 1.25, 0, .35, .62, .42, .4).block('#fff', 1.25, .16, .56, .26, .09, .02).block('#fff', 1.25, .08, .56, .09, .26, .02);
  // Le tableau d'affichage : l'adversaire et le score, pour qui pense à le regarder
  b.block('#20262b', 0, 0, -13.2, .3, 2, .3).block('#20262b', 0, 1.9, -13.2, 4.7, 2.5, .25); scene.add(b.mesh()); poser(scene, textPlane(e.affiche, 4.4, .7, { bg: '#20262b', fg: '#f3efe4' }), 0, 3.95, -13.04); poser(scene, textPlane(e.score, 2.7, 1.2, { bg: '#20262b', fg: '#ffc72c' }), 0, 2.85, -13.04);
  const lui = personnage(e.joueur.traits, e.joueur.habit, e.couleurs, true), so = personnage(e.soigneur.traits, e.soigneur.habit, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(1.12); so.g.scale.setScalar(1.12); moi.g.scale.setScalar(1.12); poser(scene, lui.g, 0, -.05, .1, 0); poser(scene, so.g, -1.02, 0, .55, 1.15); poser(scene, moi.g, 1.25, 0, -.15, -.75);
  const lampe = new T.Mesh(new T.SphereGeometry(.06, 10, 8), new T.MeshBasicMaterial({ color: '#fff6c8' })), halo = new T.PointLight('#fff0b0', 0, 3, 1.5); scene.add(lampe, halo); const etoiles = Array.from({ length: 5 }, (_, i) => { const m = new Builder().add('ball', i % 2 ? '#ffc72c' : '#fff6c8', 0, 0, 0, .1, .1, .1).mesh(); scene.add(m); return m; });
  const gens = new People(6, r, 1.12, true); scene.add(gens.g); gens.a.forEach((q, i) => { gens.dress(i, i === 0 ? { shirt: '#1d1f22', shorts: '#1d1f22', socks: '#1d1f22' } : { shirt: i % 2 ? c1 : '#dfe3e6', shorts: i % 2 ? c2 : '#39434a', socks: i % 2 ? c1 : '#dfe3e6' }); q.on = true; q.x = [2.5, -2.6, -3.5, 3.4, -1.9, 4.3][i]!; q.z = [-2.2, -3.4, -4.6, -4.4, -6, -6.4][i]!; q.h = Math.atan2(-q.x, -q.z) * .8; });
  let R = { test: null as 'lieu' | 'score' | 'doigt' | null, lampeRate: false, issue: null as 'sort' | 'reste' | null }, retard = 0, ti = 0;
  return {
    scene, at: {}, vues: { bord: { t: [0, 1.75, -1], az: .1, el: .1, p: 4.6, l: 10 }, pres: { t: [-.15, 1.35, .1], az: .12, el: .09, p: 2.7, l: 6 } }, regler(x) { if (x.issue !== R.issue) ti = 0; R = x; },
    update(dt, t) {
      ti += dt; const d = R.test === 'doigt' && !R.issue, x = Math.sin(t * 1.9) * .62; lampe.visible = d; halo.intensity = d ? 3 : 0; lampe.position.set(x, 1.72, .98); halo.position.copy(lampe.position); so.bras[1].rotation.set(d ? -1.75 : -.5, 0, d ? -.3 - x * .25 : .15); so.bras[0].rotation.x = -.55; so.g.rotation.x = .14; so.tete.rotation.y = .1; so.tete.rotation.x = .15;
      const cible = d ? (R.lampeRate ? Math.sin((t - .75) * 1.9) * .35 + (Math.sin(t * 5) > .7 ? -.3 : 0) : x * .95) : Math.sin(t * .7) * (e.grave ? .22 : .12); retard += (cible - retard) * Math.min(1, dt * (R.lampeRate && d ? 3 : 9)); lui.tete.rotation.set(d ? 0 : R.issue ? .1 : .16, retard, e.grave ? Math.sin(t * 1.1) * .05 : 0); lui.bras[0].rotation.x = -.45; lui.bras[1].rotation.set(R.test || R.issue ? -.45 : -2.35, 0, R.test || R.issue ? 0 : -.45);
      etoiles.forEach((m, i) => { const a = t * 2.2 + i * 1.257; m.visible = !R.test && !R.issue; m.position.set(Math.cos(a) * .42, 2.5 + Math.sin(t * 3 + i) * .04, .1 + Math.sin(a) * .42); }); moi.tete.rotation.x = .2; moi.bras[0].rotation.x = -.15; moi.bras[1].rotation.x = R.issue ? -1.25 : -.15;
      const k = R.issue === 'sort' ? clamp(ti / 1.6) : 0; lui.g.position.x = 0; lui.g.rotation.y = k * -.6; const j = gens.a[0]!; j.up = R.issue ? 1 : 0; gens.update(t);
    },
    liberer() { liberer(scene); },
  };
}
