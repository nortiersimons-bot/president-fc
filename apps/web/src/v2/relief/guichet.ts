/** Un soir au clubhouse : la boîte à biscuits sur la table, et la file de ceux qui viennent prêter leurs économies. */
import { Builder, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatGuichet { couleurs: [string, string]; moi: Quelquun; gens: (Quelquun & { taille: number })[]; retour: boolean }
/** `i` : à qui le tour ; `pris` : ceux dont l'enveloppe est dans la boîte. */
export interface MondeGuichet extends MondeSalle { vues: Record<string, Vue>; regler: (r: { i: number; pris: number[]; fin: boolean }) => void }
export function creerGuichet(e: EtatGuichet): MondeGuichet {
  const { scene, b } = depart(e.couleurs, '#2a211a', 9), [c1, c2] = e.couleurs; piece(b, 11, 9, e.couleurs, '#e4d3b2', ['#8a6a4a', '#7d5f42'], 4.2);
  b.block('#7a5133', 0, .92, 1.1, 3.4, .1, 1.05).block(c1, 0, .5, 1.6, 3.3, .42, .03); for (const s of [-1, 1]) b.block('#4f331f', s * 1.55, 0, 1.1, .12, .92, .9); b.add('cyl', '#efe9da', -1.25, 1.08, 1.2, .2, .2, .2).block('#fbf5e2', .95, 1.02, 1.2, .5, .02, .62).block('#2f5fa8', 1.22, 1.04, 1.2, .03, .03, .4);
  for (let i = 0; i < 3; i++) b.block('#5b3a22', 3.4, 0, -3 + i * 1.6, .9, .55, .9).block(c2, 3.4, .55, -3 + i * 1.6, .8, .08, .8); b.block('#2f3a33', -3.4, 1.5, -4.4, 1.7, 1.2, .06); scene.add(b.mesh()); poser(scene, textPlane(e.retour ? 'ON REND !' : 'ON PRÊTE ?', 1.5, .5, { bg: '#2f3a33', fg: '#ffd84a' }), -3.4, 2.15, -4.34);
  const boite = new Builder().add('cyl', '#b8352a', 0, .17, 0, .78, .34, .78).add('cyl', '#e6c25a', 0, .3, 0, .8, .05, .8).add('cyl', '#1d1613', 0, .35, 0, .68, .01, .68).mesh(); poser(scene, boite, 0, 1.02, 1.1); poser(scene, textPlane('BISCUITS', .56, .16, { bg: '#f4e6b8', fg: '#8a2a20' }), 0, 1.18, 1.5);
  const couvercle = new Builder().add('cyl', '#b8352a', 0, 0, 0, .82, .08, .82).add('sph', '#e6c25a', 0, .08, 0, .14, .12, .14).mesh(); scene.add(couvercle);
  const enveloppe = () => new Builder().block('#f6f0de', 0, 0, 0, .36, .03, .24).block('#d8ceb2', 0, .03, -.03, .3, .008, .012).block('#c8453a', .12, .03, .06, .05, .008, .05).mesh();
  const gens = e.gens.map((n, i) => { const q = personnage(n.traits, n.habit, e.couleurs), env = enveloppe(); q.g.scale.setScalar(1.12 * n.taille); poser(scene, q.g, 0, 0, -1.2 - i * 1.1); scene.add(env); return { q, env, taille: n.taille, vol: 0 }; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs, true); moi.g.scale.setScalar(1.12); poser(scene, moi.g, 1.95, -.1, 1.7, Math.PI + .9); let R = { i: 0, pris: [] as number[], fin: false }; const V = new T.Vector3();
  return {
    scene, at: {}, vues: { table: { t: [.1, 1.45, .2], az: 0, el: .2, p: 5.2, l: 9 } }, regler(x) { R = x; },
    update(dt, t) {
      const k = Math.min(1, dt * 4.5); gens.forEach((g, i) => {
        const passe = i < R.i, la = i === R.i && !R.fin, ok = R.pris.includes(i), rang = i - R.i; if (la) V.set(0, 0, -.05); else if (passe) V.set(ok ? -1.25 - (i % 3) * .5 : 4.9, 0, ok ? -.7 - Math.floor(i / 3) * 1.25 : -1.5); else V.set(.75 + rang * .42, 0, -.75 - rang * 1.02);
        const p = g.q.g.position, d = p.distanceTo(V); p.x += (V.x - p.x) * k; p.z += (V.z - p.z) * k; p.y = d > .25 ? Math.abs(Math.sin(t * 9 + i)) * .07 : R.fin && ok ? Math.abs(Math.sin(t * 5 + i)) * .06 : 0; g.q.g.rotation.y = passe && !ok ? (d > .3 ? 1.5 : 0) : passe ? .55 : 0; g.q.g.visible = !(passe && !ok && p.x > 4.4);
        g.q.bras[1].rotation.x = la ? -1.25 + Math.sin(t * 2) * .06 : passe && ok ? -.3 : -.5; g.q.bras[0].rotation.x = R.fin && ok ? -2.5 : la ? -.9 : 0; g.q.tete.rotation.set(la ? .12 : 0, Math.sin(t * .9 + i * 2) * .22, 0);
        const donne = e.retour ? !passe : passe && ok; g.vol += ((donne ? 1 : 0) - g.vol) * Math.min(1, dt * 5); const v = g.vol, h = .95 * g.taille * 1.12; g.env.visible = e.retour ? passe || la || v > .5 && i - R.i < 1 : la || ok || v > .02; g.env.position.set(p.x + (.26 * (1 - v)) * (1 - v) - p.x * v + (i % 3 - 1) * .1 * v, (h + p.y + .1) * (1 - v) + (1.4 + (i % 4) * .035) * v + Math.sin(v * Math.PI) * .5, (p.z + .55) * (1 - v) + (1.1 + (i % 2) * .08) * v); g.env.rotation.set((1 - v) * 1.1, i * .7 * v, 0);
      });
      couvercle.position.set(R.fin && !e.retour ? 0 : -.95, R.fin && !e.retour ? 1.42 : 1.07, R.fin && !e.retour ? 1.1 : 1.25); couvercle.rotation.y = t * .1; moi.tete.rotation.set(.1, -.25 + Math.sin(t * .8) * .1, 0); moi.bras[0].rotation.x = -.45; moi.bras[1].rotation.x = R.fin ? -.7 : -.4;
    },
    liberer() { liberer(scene); },
  };
}
