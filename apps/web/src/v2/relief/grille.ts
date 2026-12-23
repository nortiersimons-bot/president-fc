/** Un club ferme : la grille cadenassée, l'herbe haute, et trois groupes avec leurs sacs. On touche ceux que l'on emmène. */
import type { GroupeOrphelin } from '@president-fc/engine';
import { Builder, clair, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { but, haie, plaine } from './pre.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'>;
export interface EtatGrille { graine: number; couleurs: [string, string]; eux: [string, string]; nom: string; moi: Qui; gamins: Qui[]; joueurs: Qui[]; benevoles: Qui[] }
export interface MondeGrille extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => GroupeOrphelin | null; regler: (r: { choisis: GroupeOrphelin[]; parti: boolean }) => void }
export function creerGrille(e: EtatGrille): MondeGrille {
  const { scene, b, r } = plaine(e.graine, { portee: 11 }), [c1, c2] = e.eux; haie(b, r, -14, 20); but(b, -.4, -11, .06, 3.2, 1.8); b.block('#c4b48f', 0, 0, 2.4, 22, .03, 5.2);
  // L'herbe a gagné, et les lampes sont éteintes.
  for (let i = 0; i < 150; i++) { const x = (r() - .5) * 17, z = -1 - r() * 9, h = .35 + r() * .6; b.add('cone', i % 3 ? '#7f9a4e' : '#a8a55c', x, h / 2, z, .2, h, .2); } for (const x of [-5.4, 5.2]) b.block('#8a9296', x, 0, -6, .14, 5.6, .14).block('#5a6166', x, 5.4, -5.9, .9, .4, .2);
  b.block('#b7a68c', 4.4, 0, -5.4, 3.2, 1.9, 1.8).add('prism', '#6b5a4e', 4.4, 1.9, -5.4, 3.5, .8, 2.2).block('#8b7a5e', 4, .5, -4.46, .9, .8, .05).block('#6e5f48', 4, .86, -4.42, 1, .09, .05, 0).block('#6e5f48', 5.1, 0, -4.46, .8, 1.5, .05);
  for (let i = 0; i < 11; i++) if (Math.abs(-6 + i * 1.2) > 1.5) b.block('#c9c4b4', -6 + i * 1.2, 0, -.6, .1, 1, .1).block(i % 2 ? c1 : c2, -6 + i * 1.2, .9, -.6, 1.2, .1, .08);
  for (const s of [-1, 1]) { b.block('#5f666a', s * 1.5, 0, -.6, .16, 2.9, .16); for (let i = 0; i < 6; i++) b.block('#7b8388', s * (.13 + i * .23), .1, -.6, .05, 1.95, .05); b.block('#7b8388', s * .72, 2, -.6, 1.4, .07, .07).block('#7b8388', s * .72, .14, -.6, 1.4, .07, .07); } b.block('#5f666a', 0, 2.8, -.6, 3.2, .14, .16).add('cyl', '#c9a44a', 0, 1.1, -.5, .2, .1, .2, 0, Math.PI / 2).block('#8a7a4a', 0, 1.25, -.5, .5, .06, .07, .3).block('#8a7a4a', 0, 1.05, -.52, .5, .06, .07, -.25); scene.add(b.mesh());
  const pancarte = textPlane(e.nom, 2.7, .5, { bg: c1, fg: clair(c1) ? '#1d2326' : '#ffffff' }), ferme = textPlane('FERMÉ EN JUIN', 1.15, .26, { bg: '#fbf4df', fg: '#a3271f' }); poser(scene, pancarte, 0, 2.52, -.49); poser(scene, ferme, .1, 1.62, -.53); ferme.rotation.z = -.06;
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.1); poser(scene, moi.g, 1.08, 0, 2.7, Math.PI); const sac = (c: string) => new Builder().add('cyl', c, 0, .16, 0, .3, .62, .3, 0, 0, Math.PI / 2).block('#22282b', 0, .32, 0, .34, .04, .05).mesh();
  const G: Record<GroupeOrphelin, { x: number; l: Qui[]; k: number }> = { gamins: { x: -2.1, l: e.gamins, k: .68 }, joueurs: { x: 0, l: e.joueurs, k: 1.06 }, benevoles: { x: 2.15, l: e.benevoles, k: 1.03 } };
  const groupes = (Object.keys(G) as GroupeOrphelin[]).map((id) => {
    const { x, l, k } = G[id], g = new T.Group(), gens = l.map((q, i) => { const m = personnage(q.traits, q.habit, e.eux); m.g.scale.setScalar(k); m.g.position.set((i - (l.length - 1) / 2) * (k < 1 ? .5 : .68), 0, i % 2 ? .22 : 0); g.add(m.g); return m; }); if (id !== 'benevoles') l.forEach((_, i) => { const s = sac(i % 2 ? c2 : c1); s.position.set((i - (l.length - 1) / 2) * .62 + .2, 0, .5); s.scale.setScalar(k < 1 ? .75 : 1); g.add(s); });
    else { const t = new Builder().block(c1, .15, .14, .75, .5, .26, .62).block('#3a4348', .15, .4, .72, .28, .14, .3); for (const s of [-.28, .58]) for (const z of [.5, 1]) t.add('cyl', '#22282b', s, .13, z, .22, .08, .22, 0, 0, Math.PI / 2); t.block('#8a9296', -.05, .4, .35, .04, .55, .04).block('#8a9296', .35, .4, .35, .04, .55, .04).block('#22282b', .15, .92, .33, .5, .05, .05); g.add(t.mesh()); }
    const z = new T.Mesh(new T.BoxGeometry(1.95, 2.2, 1.6), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = 1; z.userData.groupe = id; g.add(z); const rond = new T.Mesh(new T.RingGeometry(.86, 1, 32), new T.MeshBasicMaterial({ color: '#f5b81f', side: T.DoubleSide })); rond.rotation.x = -Math.PI / 2; rond.position.set(0, .06, .25); g.add(rond); poser(scene, g, x, 0, .7); return { id, g, gens, rond, x };
  });
  let R = { choisis: [] as GroupeOrphelin[], parti: false };
  return {
    scene, at: {}, vues: { grille: { t: [0, 1.35, .2], az: 0, el: .2, p: 6.6, l: 13 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.groupe); return h ? (h.object.userData.groupe as GroupeOrphelin) : null; }, regler(q) { R = q; },
    update(dt, t) {
      for (const q of groupes) { const on = R.choisis.includes(q.id), part = on && R.parti, X = part ? q.x + 9 : q.x, Z = part ? 2.6 : on ? 1.35 : .7, p = q.g.position, v = Math.min(1, dt * (part ? .55 : 4)); p.x += (X - p.x) * v; p.z += (Z - p.z) * Math.min(1, dt * 4); q.rond.visible = !R.parti; (q.rond.material as T.MeshBasicMaterial).color.set(on ? '#f5b81f' : '#fbf6e6'); q.rond.scale.setScalar(on ? 1 + Math.sin(t * 5) * .03 : 1); q.gens.forEach((m, i) => { m.g.rotation.y = part ? Math.PI / 2 : Math.sin(t * .6 + i) * .12; m.g.position.y = part ? Math.abs(Math.sin(t * 9 + i)) * .07 : on ? Math.abs(Math.sin(t * 5 + i)) * .06 : 0; m.tete.rotation.x = on ? -.05 : .28; m.bras[0].rotation.x = on && !part ? -2.4 + Math.sin(t * 7 + i) * .3 : part ? Math.sin(t * 9 + i) * .5 : -.08; m.bras[1].rotation.x = part ? -Math.sin(t * 9 + i) * .5 : -.08; }); }
      moi.bras[1].rotation.x = R.choisis.length && !R.parti ? -1.1 + Math.sin(t * 3) * .12 : -.08; moi.g.rotation.y = R.parti ? Math.PI * .6 : Math.PI + .35;
    },
    liberer() { liberer(scene); },
  };
}
