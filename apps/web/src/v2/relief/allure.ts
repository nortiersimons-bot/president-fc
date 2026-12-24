/** La reprise : elle court, vous pédalez à côté, et son cœur dit si c'est trop vite. Avant cela, le jour où elle l'annonce. */
import { Builder, clamp, hasard, liberer, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatAllure { graine: number; mode: 'annonce' | 'course'; couleurs: [string, string]; elle: Quelquun; moi: Quelquun }
export interface MondeAllure extends MondeSalle { vues: Record<string, Vue>; regler: (r: { vitesse: number; pouls: number; issue: 'oui' | 'non' | null }) => void }
export function creerAllure(e: EtatAllure): MondeAllure {
  const { scene, b, r } = plaine(e.graine, { portee: 11 }), [c1, c2] = e.couleurs, course = e.mode === 'course'; if (!course) haie(b, r, -11, 22);
  if (course) b.block('#c9785a', 0, -.06, 0, 70, .09, 3.6).block('#f4ece4', 0, .035, 1.75, 70, .01, .08).block('#f4ece4', 0, .035, -.05, 70, .01, .06).block('#f4ece4', 0, .035, -1.75, 70, .01, .08); else b.block('#8a6240', -.1, .42, -.8, 3.2, .1, .55).block('#54606a', -1.3, 0, -.8, .1, .42, .45).block('#54606a', 1.1, 0, -.8, .1, .42, .45);
  scene.add(b.mesh()); const q = hasard(e.graine + 9);
  // Ce qui défile : des arbres, des poteaux, des panneaux aux couleurs du club, et des repères sur la piste
  const L = 30, defile = course ? Array.from({ length: 22 }, (_, i) => { const d = new Builder(); if (i < 9) { d.add('ball', ['#4f8f45', '#6aa84a', '#3f7d4a'][i % 3]!, 0, 1.9, 0, 3.4, 3.8 + q(), 3); } else if (i < 14) d.block(i % 2 ? c1 : c2, 0, 0, 0, 3.6, .85, .1).block('#f4f1e6', 0, .3, .06, 2.6, .22, .02); else d.block('#f4ece4', 0, .036, 0, .1, .01, 3.4); const m = d.mesh(); m.position.set(i < 9 ? i * L / 9 : i < 14 ? (i - 9) * L / 5 : (i - 14) * L / 8, 0, i < 9 ? -8 - q() * 2 : i < 14 ? -4 : 0); scene.add(m); return m; }) : [];
  const elle = personnage(e.elle.traits, e.elle.habit, e.couleurs, !course), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs, true); for (const x of [elle, moi]) x.g.scale.setScalar(1.3); if (course) scene.add(elle.g); else { poser(scene, elle.g, -.62, -.12, -.72, .3); poser(scene, moi.g, .62, -.12, -.72, -.3); }
  const velo = new T.Group(), roues: T.Group[] = []; if (course) { const f = new Builder(); f.add('cyl', c1, .1, .92, 0, .07, 1.05, .07, 0, 0, Math.PI / 2).add('cyl', c1, .28, .62, 0, .07, .86, .07, 0, 0, -.75).add('cyl', c1, -.36, .66, 0, .07, .62, .07, 0, 0, .35).add('cyl', '#3a4348', .72, .84, 0, .06, .95, .06, 0, 0, .3).block('#20242a', -.46, 1, 0, .4, .08, .2).block('#20242a', .6, 1.26, 0, .08, .06, .7); velo.add(f.mesh()); for (const x of [-.78, .88]) { const g = new T.Group(), w = new Builder(); for (let i = 0; i < 6; i++) w.add('box', '#c9d0d2', 0, 0, 0, .02, .74, .02, 0, 0, i * Math.PI / 6); g.add(w.mesh(), new T.Mesh(new T.TorusGeometry(.4, .045, 8, 24), new T.MeshStandardMaterial({ color: '#20242a' }))); g.position.set(x, .42, 0); velo.add(g); roues.push(g); } moi.g.rotation.y = Math.PI / 2; moi.g.position.set(-.5, .28, 0); velo.add(moi.g); poser(scene, velo, .72, 0, -.95); }
  // Le ventre, sous le maillot, le jour de l'annonce ; un cœur au-dessus d'elle pendant la course
  if (!course) elle.g.add(new Builder().add('sph', e.elle.habit.haut, 0, .98, .16, .44, .4, .36).mesh());
  const coeur = new Builder().add('ball', '#e0503f', -.13, .04, 0, .34, .34, .2).add('ball', '#e0503f', .13, .04, 0, .34, .34, .2).add('cone', '#e0503f', 0, -.2, 0, .46, .46, .2, 0, Math.PI).mesh(); scene.add(coeur); coeur.visible = course; const gouttes = [0, 1, 2].map(() => { const m = new T.Mesh(new T.SphereGeometry(.05, 8, 8), new T.MeshStandardMaterial({ color: '#a9dcf0' })); m.visible = false; scene.add(m); return m; });
  let R = { vitesse: .4, pouls: 130, issue: null as 'oui' | 'non' | null }, v = .4, ph = 0, bat = 0, roue = 0; const M = coeur.material as T.MeshStandardMaterial; if (course) coeur.material = M.clone();
  return {
    scene, at: {}, vues: { scene: course ? { t: [.05, 1.4, -.3], az: 0, el: .13, p: 5.1, l: 10 } : { t: [0, 1.25, -.5], az: 0, el: .13, p: 4.1, l: 9 } }, regler(x) { R = x; },
    update(dt, t) {
      if (!course) { elle.bras[0].rotation.x = .12; elle.bras[1].rotation.x = R.issue === 'oui' ? -.75 + Math.sin(t * 6) * .15 : .12; elle.tete.rotation.set(R.issue === 'non' ? .4 : .1 + Math.sin(t * .9) * .06, R.issue === 'non' ? -.2 : .45, 0); moi.tete.rotation.set(0, -.45, R.issue === 'oui' ? Math.sin(t * 5) * .06 : 0); moi.bras[0].rotation.x = R.issue === 'oui' ? -.6 : 0; return; }
      const fin = !!R.issue; v += ((fin ? 0 : R.vitesse) - v) * Math.min(1, dt * 2.2); const pas = v * 7.5; ph += dt * (4 + v * 9) * (v > .03 ? 1 : 0); defile.forEach((m) => { m.position.x -= dt * pas; if (m.position.x < -L / 2) m.position.x += L; }); roue -= dt * pas / .4; roues.forEach((g) => { g.rotation.z = roue; });
      const s = Math.sin(ph), leve = v > .03 ? 1 : 0; elle.g.position.set(-.72 + Math.sin(t * .4) * .12, Math.abs(s) * .11 * leve, .75); elle.g.rotation.set(0, Math.PI / 2 - .5, 0); elle.g.rotation.x = .05 + v * .1; elle.bras[0].rotation.x = leve ? s * 1.05 : -.6; elle.bras[1].rotation.x = leve ? -s * 1.05 : -.6; elle.tete.rotation.set(R.pouls > 158 ? -.2 : 0, fin ? .3 : 0, Math.sin(ph) * .04); moi.bras[0].rotation.x = moi.bras[1].rotation.x = -.12; moi.tete.rotation.set(0, -.55 + Math.sin(t * .8) * .15, 0); velo.position.y = Math.abs(Math.sin(t * 9)) * .012 * v;
      bat = (bat + dt * R.pouls / 60) % 1; const k = 1 + Math.exp(-bat * 7) * .35; coeur.position.set(elle.g.position.x, 2.95, .75); coeur.scale.setScalar(.9 * k * clamp(R.pouls / 140, .75, 1.35)); (coeur.material as T.MeshStandardMaterial).color.set(R.pouls > 155 ? '#ff6a50' : R.pouls < 118 ? '#9db4c4' : '#ffffff'); gouttes.forEach((m, i) => { const f = (t * 1.2 + i / 3) % 1; m.visible = !fin && R.pouls > 155; m.position.set(elle.g.position.x - .3 - f * .6, 2.4 - f * f * .7, .8 + (i - 1) * .2); });
    },
    liberer() { liberer(scene); },
  };
}
