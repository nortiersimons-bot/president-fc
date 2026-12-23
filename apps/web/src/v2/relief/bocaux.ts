/** Dix jetons, quatre bocaux sur l'étagère du trésorier. On touche un bocal, un jeton y tombe. */
import type { Bocal } from '@president-fc/engine';
import { Builder, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatBocaux { graine: number; couleurs: [string, string]; tresorier: Pick<Quelquun, 'traits' | 'habit'>; noms: Record<Bocal, string> }
export interface MondeBocaux extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => Bocal | null; regler: (r: { jetons: Record<Bocal, number>; choisi: Bocal | null; ferme: boolean }) => void }
const L: Bocal[] = ['equipe', 'jeunes', 'stade', 'fetes'], X = [-1.5, -.5, .5, 1.5], N = 10;
export function creerBocaux(e: EtatBocaux): MondeBocaux {
  const { scene, b } = depart(e.couleurs, '#2a241d', 9), [c1, c2] = e.couleurs; piece(b, 7, 5.6, e.couleurs, '#dcd3bf', ['#8d6b4a', '#856443']);
  b.block('#7a5636', 0, .92, .4, 4.6, .1, 1.5).block('#6a4a2e', 0, .8, 1.1, 4.4, .14, .06); for (const x of [-2.1, 2.1]) for (const z of [-.2, 1]) b.block('#5d4129', x, 0, z, .13, .92, .13); b.block('#8a6240', 0, 2.75, -2.6, 4.4, .07, .5); for (let i = 0; i < 13; i++) b.block([c1, '#4b5a6d', c2, '#8a7a4a', '#5e7a5a'][i % 5]!, -2 + i * .19, 2.82, -2.6, .15, .5 + (i % 3) * .07, .32); b.add('cyl', '#c9a44a', 1.3, 2.98, -2.6, .3, .34, .3).add('cyl', '#c9a44a', 1.3, 3.2, -2.6, .42, .16, .42).block('#f4efe2', -1.05, .97, 1, .7, .02, .3, .1).block('#22282b', -1.05, .995, 1, .5, .005, .03, .1).block('#2c3440', 1.75, .97, .95, .42, .06, .3, -.2);
  scene.add(b.mesh());
  const verre = new T.MeshStandardMaterial({ color: '#dff0f4', transparent: true, opacity: .26, roughness: .08, depthWrite: false }), or = new T.CylinderGeometry(.19, .19, .068, 18), mat = new T.MeshStandardMaterial({ color: '#e2ac2c', roughness: .35, metalness: .35 });
  const bocaux = L.map((k, i) => { const g = new T.Group(), v = new T.Mesh(new T.CylinderGeometry(.36, .33, .92, 20, 1, true), verre), fond = new T.Mesh(new T.CylinderGeometry(.33, .33, .03, 20), verre); v.position.y = .46; fond.position.y = .015; const bord = new T.Mesh(new T.TorusGeometry(.36, .025, 8, 24), new T.MeshStandardMaterial({ color: '#f2fafc', roughness: .2 })); bord.rotation.x = Math.PI / 2; bord.position.y = .92; const t = textPlane(e.noms[k], .66, .22, { bg: '#fbf6e6', fg: '#26231f' }); t.position.set(0, .74, .375); const couvercle = new Builder().add('cyl', i % 2 ? c2 : c1, 0, .97, 0, .78, .1, .78).add('ball', '#c9a44a', 0, 1.06, 0, .12, .12, .12).mesh(), z = new T.Mesh(new T.BoxGeometry(.96, 1.5, .95), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.y = .6; z.userData.bocal = k; g.add(v, fond, bord, t, couvercle, z); poser(scene, g, X[i]!, 1.02, .15); return { g, couvercle, bord }; });
  /** Chaque jeton sait où il doit être : en pile devant, ou dans un bocal. */
  const jetons = Array.from({ length: N }, (_, i) => { const m = new T.Mesh(or, mat); m.castShadow = true; m.position.set(-.5 + (i % 5) * .25 + Math.floor(i / 5) * .02, 1.05 + Math.floor(i / 5) * .06, .92); scene.add(m); return { m, ou: null as Bocal | null, rang: 0, k: 1, de: m.position.clone() }; });
  const place = (j: (typeof jetons)[number]): T.Vector3 => { if (!j.ou) return new T.Vector3(-.62 + (j.rang % 5) * .31, 1.05 + Math.floor(j.rang / 5) * .06, .92); const i = L.indexOf(j.ou), a = j.rang * 2.1; return new T.Vector3(X[i]! + Math.cos(a) * .1, 1.09 + j.rang * .076, .15 + Math.sin(a) * .1); };
  const lui = personnage(e.tresorier.traits, e.tresorier.habit, e.couleurs); lui.g.scale.setScalar(1.15); poser(scene, lui.g, 0, 0, -1.35, 0); const l = new T.PointLight('#ffe2b0', 16, 9, 1.5); l.position.set(0, 3.7, 1.6); scene.add(l); let R = { jetons: { equipe: 0, jeunes: 0, stade: 0, fetes: 0 } as Record<Bocal, number>, choisi: null as Bocal | null, ferme: false }, dernier = '';
  return {
    scene, at: {}, vues: { table: { t: [0, 1.5, 0], az: 0, el: .24, p: 4.05, l: 8.6 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.bocal); return h ? (h.object.userData.bocal as Bocal) : null; },
    regler(q) { R = q; const s = JSON.stringify(q.jetons); if (s === dernier) return; dernier = s; const veut = { ...q.jetons }; for (const j of jetons) if (j.ou) { if (veut[j.ou] > 0) veut[j.ou]--; else { j.ou = null; j.de.copy(j.m.position); j.k = 0; } } for (const k of L) while (veut[k] > 0) { const j = [...jetons].reverse().find((x) => !x.ou); if (!j) break; j.ou = k; j.de.copy(j.m.position); j.k = 0; veut[k]--; } const n: Record<string, number> = {}; for (const j of jetons) { const c = j.ou ?? 'pile', r = n[c] ?? 0; if (r !== j.rang && j.k >= 1) { j.de.copy(j.m.position); j.k = .5; } j.rang = r; n[c] = r + 1; } },
    update(dt, t) {
      for (const j of jetons) { j.k = Math.min(1, j.k + dt * 2.2); const p = place(j), k = j.k * j.k * (3 - 2 * j.k); j.m.position.lerpVectors(j.de, p, k); if (Math.abs(j.de.y - p.y) + Math.abs(j.de.x - p.x) > .2) j.m.position.y += Math.sin(k * Math.PI) * 1.15; j.m.rotation.x = (1 - k) * 7; }
      bocaux.forEach((q, i) => { q.couvercle.visible = R.ferme; q.g.position.y = 1.02 + (R.choisi === L[i] ? Math.abs(Math.sin(t * 6)) * .02 : 0); }); lui.tete.rotation.set(R.ferme ? 0 : .3, R.choisi ? -X[L.indexOf(R.choisi)]! * -.35 : Math.sin(t * .7) * .2, 0); lui.bras[0].rotation.x = R.ferme ? -.1 : -.75; lui.bras[1].rotation.x = R.ferme ? -2.2 + Math.sin(t * 6) * .15 : -.75;
    },
    liberer() { liberer(scene); },
  };
}
