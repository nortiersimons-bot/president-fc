/** Le mercredi des filles : elle jongle sans regarder, et le ballon du président, lui, regarde ailleurs. */
import { Builder, clamp, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatJongle { graine: number; couleurs: [string, string]; elle: Quelquun['traits']; taille: number; moi: Pick<Quelquun, 'traits' | 'habit'>; joueuses: number; vestiaire: boolean; maillots: boolean; entraineuse: Quelquun | null }
export interface MondeJongle extends MondeSalle { vues: Record<string, Vue>; regler: (r: { phase: 'pret' | 'jongle' | 'rate' | 'choix' | 'fini'; coup: number; periode: number }) => void }
const PIED = .42;
export function creerJongle(e: EtatJongle): MondeJongle {
  const { scene, b, r } = plaine(e.graine), [c1, c2] = e.couleurs, haut = e.maillots ? c1 : '#8d959a'; haie(b, r, -10); but(b, 0, -7.4, 0, 3, 1.7); b.block('#f3f4ec', 0, .002, -6.9, 12, .01, .1);
  // Le petit bâtiment, avec ou sans leur porte
  b.block('#e9e1cf', -5.2, 0, -5, 3.4, 2.4, 2.4).block('#8a3f30', -5.2, 2.4, -5, 3.8, .2, 2.8).block(e.vestiaire ? c1 : '#7a6a58', -4.7, 0, -3.78, .9, 1.8, .06); for (let i = 0; i < 4; i++) b.add('ball', i % 2 ? '#f7f6f0' : c1, 2.7 + (i % 2) * .34, .16, -1.2 + Math.floor(i / 2) * .34, .3, .3, .3); scene.add(b.mesh());
  if (e.vestiaire) { const t = textPlane('LES FILLES', 1, .3, { bg: '#fff', fg: '#20242a' }); t.position.set(-4.7, 2.05, -3.72); scene.add(t); }
  const elle = personnage(e.elle, { type: 'joueur', haut, bas: '#23303a' }, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); elle.g.scale.setScalar(1.32 * e.taille); elle.tete.scale.setScalar(1 + (1 - e.taille) * .5); moi.g.scale.setScalar(1.32); poser(scene, elle.g, -.95, 0, 0, .3); poser(scene, moi.g, .75, 0, 0, -.2);
  const coach = e.entraineuse ? personnage(e.entraineuse.traits, e.entraineuse.habit, e.couleurs) : null; if (coach) { coach.g.scale.setScalar(1.25); poser(scene, coach.g, 2.5, 0, -2.2, -.5); }
  const n = Math.min(12, Math.max(4, e.joueuses - 1)), gens = new People(n, r, 1.1, true); gens.a.forEach((q, i) => { gens.dress(i, { shirt: haut, shorts: '#2b333a', socks: c2, hair: ['#4a2f1d', '#c79a4e', '#1f1a17', '#8a4a2a'][i % 4]! }); q.on = true; q.taille = .72; const a = -.85 + (i / (n - 1)) * 1.7; q.x = Math.sin(a) * 3.1; q.z = -Math.cos(a) * 3 + .3; q.h = -a; }); scene.add(gens.g);
  const ballon = () => new Builder().add('ball', '#f7f6f0', 0, 0, 0, .34, .34, .34).add('ball', '#22282b', .06, .08, .1, .15, .15, .15).mesh(), sien = ballon(), mien = ballon(); scene.add(sien, mien);
  const rond = new T.Mesh(new T.RingGeometry(.24, .31, 28), new T.MeshBasicMaterial({ color: '#ffc72c', transparent: true, side: T.DoubleSide, depthTest: false })); rond.rotation.x = -.35; rond.renderOrder = 3; poser(scene, rond, .62, PIED, .62);
  let R = { phase: 'pret' as 'pret' | 'jongle' | 'rate' | 'choix' | 'fini', coup: 0, periode: 1.2 }, tp = 0, coup = 0;
  return {
    scene, at: { ballon: [.62, 1.4, .6] } as Record<string, V3>, vues: { duel: { t: [-.05, 1.25, .1], az: 0, el: .1, p: 3.7, l: 7 }, groupe: { t: [0, 1, -1], az: .1, el: .2, p: 5.2, l: 9 } },
    regler(x) { if (x.coup !== coup || x.phase !== R.phase) tp = 0; coup = x.coup; R = x; },
    update(dt, t) {
      tp += dt; const u = tp / R.periode, vole = R.phase === 'jongle'; rond.visible = vole; (rond.material as T.MeshBasicMaterial).opacity = vole ? .35 + .65 * clamp((u - .6) / .2) : 0; rond.scale.setScalar(vole ? 1 + clamp(1 - u) * .9 : 1);
      if (vole) { const w = clamp(u, 0, 1.25); mien.position.set(.62, Math.max(.17, PIED + 4 * 1.75 * w * (1 - w)), .62); } else if (R.phase === 'rate') mien.position.set(.62 + tp * 1.6, .17 + Math.abs(Math.sin(tp * 5)) * .5 * Math.max(0, 1 - tp), .62 - tp * 1.2); else if (R.phase === 'pret') mien.position.set(.95, 1.25, .4); else mien.position.set(1.5, .17, .3); mien.rotation.x -= dt * (vole ? 6 : 0);
      const v = (t * 1.35) % 1; sien.position.set(-.8, PIED * .8 + 4 * .95 * v * (1 - v), .5); sien.rotation.x -= dt * 5; const s2 = v < .12 || v > .9 ? 1 : 0; elle.g.position.y = s2 * .03; elle.g.rotation.x = -.04 + s2 * .07; elle.tete.rotation.set(R.phase === 'jongle' ? 0 : -.1, R.phase === 'jongle' ? .7 : .55, 0); elle.bras.forEach((m, k) => { m.rotation.z = (k ? 1 : -1) * (.5 + s2 * .2); });
      const tape = vole && tp < .16; moi.g.rotation.x = tape ? .1 : -.02; moi.g.position.y = tape ? .05 : 0; moi.tete.rotation.set(vole ? .35 - Math.min(1, 4 * u * (1 - Math.min(1, u))) * .55 : .1, R.phase === 'rate' ? .8 : -.15, 0); moi.bras.forEach((m, k) => { m.rotation.x = R.phase === 'pret' ? (k ? -1.2 : -.1) : R.phase === 'rate' ? -.2 : -.35; m.rotation.z = (k ? 1 : -1) * (vole ? .55 + Math.sin(t * 9) * .1 : .14); });
      gens.a.forEach((q, i) => { q.up = (R.phase === 'fini' || (vole && R.coup > 5)) && Math.sin(t * 7 + i) > .1 ? 1 : 0; }); gens.update(t); if (coach) { coach.tete.rotation.y = Math.sin(t * .6) * .3; coach.bras.forEach((m) => { m.rotation.x = -.7; }); }
    },
    liberer() { liberer(scene); },
  };
}
