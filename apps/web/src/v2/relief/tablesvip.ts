/** Le salon, une heure avant le match : cinq tables, la pelouse allumée derrière la vitre, et vous au milieu. */
import { Builder, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'>;
export interface EtatTablesVip { graine: number; couleurs: [string, string]; moi: Qui; tables: (Qui & { id: string; nom: string; voisins: Qui[] })[] }
export interface MondeTablesVip extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => string | null; regler: (r: { chez: string | null; vues: string[] }) => void }
const LIEUX: [number, number][] = [[-1.55, -1.9], [1.55, -1.9], [0, .1], [-1.6, 2], [1.6, 2]];
export function creerTablesVip(e: EtatTablesVip): MondeTablesVip {
  const [c1, c2] = e.couleurs, { scene, b } = depart(e.couleurs, '#101c26', 11); for (let i = 0; i < 9; i++) b.block(i % 2 ? '#3b4656' : '#354050', -6 + i * 1.5, -.12, 0, 1.5, .12, 11);
  // La baie vitrée et le terrain allumé.
  for (let i = 0; i < 9; i++) b.block(i % 2 ? '#4f9a4a' : '#5aa854', -9.6 + i * 2.4, -1.5, -13, 2.4, .1, 12); b.block('#fbfbf6', 0, -1.39, -13, .14, .02, 12).block('#22303c', 0, -1, -20.5, 24, 3.4, 1.2); for (let k = 0; k < 4; k++) for (let i = 0; i < 26; i++) b.block([c1, c2, '#e8dfc8', '#7a5a44'][(i * 7 + k * 3) % 4]!, -9.8 + i * .78, -.5 + k * .62, -19.8 + k * -.05, .42, .4, .2); for (const x of [-7, 7]) b.block('#8b949c', x, -1.4, -18.5, .22, 6.6, .22).block('#fffbe0', x, 5, -18.3, 2.2, 1.1, .2); for (let i = 0; i < 6; i++) b.block('#c7ccd0', -6 + i * 2.4, 0, -4.4, .09, 4.2, .09); b.block('#c7ccd0', 0, 0, -4.4, 13, .16, .16).block('#2b3644', 0, 4.1, -4.4, 13, .5, .3).block(c1, 0, 4.22, -4.22, 13, .14, .04);
  scene.add(b.mesh()); const pieds = LIEUX.map(([x, z]) => { const b = new Builder(); b.add('cyl', '#fdfbf4', x, .74, z, 1.22, .06, 1.22).add('cyl', '#eee7d6', x, .38, z, 1.12, .7, 1.12).add('ball', '#5b9a4a', x, .92, z, .2, .26, .2).add('ball', c1, x + .05, 1.02, z + .04, .12, .12, .12); for (const [a, d] of [[.36, .1], [-.36, .1], [0, .4]] as const) b.add('cyl', '#ffffff', x + a, .785, z + d, .3, .02, .3).add('cyl', '#8c2f3a', x + a * .7 + .16, .87, z + d - .1, .08, .17, .08); const m = b.mesh(); scene.add(m); return m; });
  const gens = e.tables.map((q, i) => { const [x, z] = LIEUX[i]!, G = new T.Group(), m = personnage(q.traits, q.habit, e.couleurs, true); m.g.position.set(0, -.02, -.82); G.add(m.g); const v = q.voisins.map((n, k) => { const y = personnage(n.traits, n.habit, e.couleurs, true); y.g.position.set(k ? .86 : -.86, -.02, -.1); y.g.rotation.y = k ? -1.35 : 1.35; G.add(y.g); return y; }); const c = textPlane(q.nom, 1.15, .25, { bg: '#fffdf6', fg: '#24303a' }); c.position.set(0, .56, .64); c.rotation.x = -.15; G.add(c); const a = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 2, 10), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); a.position.y = 1; a.userData.table = q.id; G.add(a); const ok = new Builder().add('ball', '#8ecb63', 0, 0, 0, .2, .2, .2).mesh(); ok.position.set(.62, .62, .66); ok.visible = false; G.add(ok); poser(scene, G, x, 0, z); return { q, G, m, v, ok, x, z, pied: pieds[i]! }; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.position.set(0, 0, 3.3); scene.add(moi.g); const l = new T.PointLight('#ffe2b0', 26, 14, 1.5); l.position.set(0, 4, 1); scene.add(l); let R = { chez: null as string | null, vues: [] as string[] };
  const vues: Record<string, Vue> = { salle: { t: [0, .7, -.2], az: 0, el: .52, p: 5.6, l: 12 } }; gens.forEach((g) => { vues[g.q.id] = { t: [g.x + .1, 1.05, g.z - .2], az: g.x > 0 ? -.2 : .2, el: .24, p: 3.1, l: 7.2 }; });
  return {
    scene, at: {}, vues, viser(ray) { const h = ray.intersectObjects(gens.map((g) => g.G), true).find((x) => x.object.userData.table); return h ? h.object.userData.table as string : null; }, regler(z) { R = z; },
    update(dt, t) {
      const c = gens.find((g) => g.q.id === R.chez), tx = c ? c.x + (c.x > 0 ? -1.15 : 1.15) : 0, tz = c ? c.z + .85 : 3.3, dx = tx - moi.g.position.x, dz = tz - moi.g.position.z, d = Math.hypot(dx, dz), va = d > .06; if (va) { const v = Math.min(d, dt * 4.4); moi.g.position.x += dx / d * v; moi.g.position.z += dz / d * v; moi.g.position.y = Math.abs(Math.sin(t * 12)) * .04; } const but = va ? Math.atan2(dx, dz) : c ? (c.x > 0 ? 1.7 : -1.7) + (c.x > 0 ? .5 : -.5) : Math.PI, a = Math.atan2(Math.sin(but - moi.g.rotation.y), Math.cos(but - moi.g.rotation.y)); moi.g.rotation.y += a * Math.min(1, dt * 7); moi.bras[1].rotation.x = va ? Math.sin(t * 9) * .5 : c ? -1.1 + Math.sin(t * 2) * .2 : -.1; moi.bras[0].rotation.x = va ? -Math.sin(t * 9) * .5 : -.1;
      gens.forEach((g, i) => { const ici = g === c; g.G.visible = !c || ici || g.z < c.z - .5; g.pied.visible = g.G.visible; g.ok.visible = R.vues.includes(g.q.id); g.m.bras[1].rotation.x = ici ? -1.2 + Math.sin(t * 3.4) * .35 : -.45 + Math.sin(t * 1.2 + i) * .1; g.m.bras[0].rotation.x = -.45; g.m.tete.rotation.y = ici ? (g.x > 0 ? -.5 : .5) : Math.sin(t * .7 + i * 2) * .4; g.v.forEach((y, k) => { y.bras[0].rotation.x = -.4 + Math.sin(t * 1.4 + i + k * 2) * .2; y.tete.rotation.y = Math.sin(t * .9 + i * 3 + k) * .35; }); });
    },
    liberer() { liberer(scene); },
  };
}
