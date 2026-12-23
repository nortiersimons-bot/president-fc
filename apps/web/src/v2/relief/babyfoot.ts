/** Le kicker du clubhouse, vu de votre bout : le doigt fait glisser vos barres, la balle fait le reste. */
import { Builder, clair, hasard, liberer, People, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { MANTEAUX } from './pre.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatBabyfoot { graine: number; couleurs: [string, string]; rouge: string; rival: Pick<Quelquun, 'traits' | 'habit'>; force: number }
export interface MondeBabyfoot extends MondeSalle { vues: Record<string, Vue>; glisser: (x: number) => void; regler: (r: { joue: boolean; score: [number, number]; quand: (qui: 0 | 1) => void }) => void }
const LX = 2, LZ = 3.6, CAGE = .82, MOI: [number, number[]][] = [[3.15, [0]], [.95, [-1.05, 0, 1.05]]], LUI: [number, number[]][] = [[-3.15, [0]], [-.95, [-1.05, 0, 1.05]]];
export function creerBabyfoot(e: EtatBabyfoot): MondeBabyfoot {
  const { scene, b } = depart(e.couleurs, '#1f1914', 9), r = hasard(e.graine), [c1] = e.couleurs, S = -2; b.at(0, S, 0); piece(b, 14, 13, e.couleurs, '#d9c49a', ['#94846c', '#8c7c64'], 6.4);
  const bois = '#6d4326'; for (const s of [-1, 1]) for (const t of [-1, 1]) b.block('#2b2f33', s * (LX + .1), 0, t * (LZ - .2), .3, 1.6, .3); b.at(); b.block('#3f8f4a', 0, -.12, 0, LX * 2, .1, LZ * 2); for (let i = 0; i < 6; i++) if (i % 2) b.block('#479a52', 0, -.115, -LZ + .6 + i * 1.2, LX * 2, .1, 1.2);
  for (const s of [-1, 1]) { b.block(bois, s * (LX + .13), -.5, 0, .26, .85, LZ * 2 + .5); const w = (LX - CAGE) / 1; for (const t of [-1, 1]) b.block(bois, t * (CAGE + w / 2), -.5, s * (LZ + .13), w, .85, .26); b.block('#15191c', 0, -.4, s * (LZ + .3), CAGE * 2, .5, .3).block('#f3efe4', 0, .3, s * (LZ + .13), CAGE * 2 + .16, .08, .1); } b.block('#fff', 0, -.018, 0, LX * 2, .01, .05); for (let i = 0; i < 24; i++) b.block('#fff', Math.cos(i * .262) * .6, -.018, Math.sin(i * .262) * .6, .09, .01, .09);
  const mot = textPlane('LE PERDANT PAIE', 3.4, .5, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }); mot.position.set(0, S + 4.7, -6.4); scene.add(mot, b.mesh());
  const barre = ([z, l]: [number, number[]], c: string, moi: boolean) => { const g = new T.Group(), q = new Builder(); q.add('cyl', '#dfe4e6', 0, .36, 0, .07, LX * 2 + 3, .07, 0, 0, Math.PI / 2); for (const s of [moi ? 1 : -1]) q.add('cyl', '#1c2024', s * (LX + 1.25), .36, 0, .2, .55, .2, 0, 0, Math.PI / 2); g.add(q.mesh()); const pions = l.map((x) => { const p = new T.Group(); p.add(new Builder().block(c, 0, -.12, 0, .26, .3, .17).block(clair(c) ? '#2b3338' : '#f3efe4', 0, -.32, 0, .22, .2, .15).add('ball', '#e0b48c', 0, .28, 0, .2, .22, .2).block('#1c2024', 0, -.36, 0, .24, .06, .22).mesh()); p.position.set(x, .36, 0); g.add(p); return p; }); g.position.z = z; scene.add(g); return { g, z, l, pions, x: 0, tir: 9 }; };
  const nous = MOI.map((x) => barre(x, c1, true)), eux = LUI.map((x) => barre(x, e.rouge, false)), balle = new T.Mesh(new T.SphereGeometry(.13, 16, 12), new T.MeshStandardMaterial({ color: '#fffdf2', roughness: .4 })); balle.castShadow = true; scene.add(balle);
  const lui = personnage(e.rival.traits, e.rival.habit, e.couleurs); lui.g.scale.setScalar(1.75); poser(scene, lui.g, 0, S, -5, 0); const foule = new People(8, r, 1.55, true); scene.add(foule.g); foule.a.forEach((q, i) => { foule.dress(i, { shirt: MANTEAUX[(i * 5) % 6]!, hair: i % 3 ? '#4a3a2c' : '#d9d5cc' }); q.on = true; q.y = S; const s = i % 2 ? 1 : -1; q.x = s * (4.1 + (i % 4 > 1 ? .5 : 0)); q.z = -4 + Math.floor(i / 2) * 1.6; q.h = -s * Math.PI / 2; });
  const marques = [0, 1].map((k) => Array.from({ length: 3 }, (_, i) => { const m = new T.Mesh(new T.BoxGeometry(.2, .2, .2), new T.MeshStandardMaterial({ color: k ? e.rouge : c1 })); m.position.set((k ? -1 : 1) * (LX + .13), .46, (k ? -1 : 1) * (2.4 - i * .3)); scene.add(m); return m; }));
  const l = new T.PointLight('#ffe0b0', 60, 14, 1.6); l.position.set(0, 4.6, .5); scene.add(l);
  let joue = false, quand: (q: 0 | 1) => void = () => {}, x = 0, z = 0, vx = 0, vz = 0, cible = 0, attente = 1, but = 9, qui: 0 | 1 = 0, ia = 0, err = 0; const vit = 3.1 + e.force * 1.3;
  const engager = (vers: number) => { x = (r() - .5) * 1.4; z = 0; vx = (r() - .5) * 1.8; vz = vers * vit * .75; attente = .9; };
  engager(1);
  return {
    scene, at: {}, vues: { table: { t: [0, -.2, -.15], az: 0, el: .98, p: 5.7, l: 13 } }, glisser(q) { cible = Math.max(-.85, Math.min(.85, q)); }, regler(q) { joue = q.joue; quand = q.quand; marques.forEach((m, k) => m.forEach((o, i) => { o.visible = i < q.score[k]!; })); },
    update(dt0, t) {
      const dt = Math.min(.05, dt0); but += dt; for (const g of [...nous, ...eux]) g.tir += dt;
      // L'autre suit la balle, plus ou moins vite, et se trompe d'un rien
      ia -= dt; if (ia < 0) { ia = .35 + r() * .3; err = (r() - .5) * (1.25 - e.force) * 2.6; } const garde = Math.max(-.85, Math.min(.85, x + err)); for (const g of eux) { const c = g.l.length > 1 ? Math.max(-.6, Math.min(.6, x + err - [...g.l].sort((a, d) => Math.abs(a - x) - Math.abs(d - x))[0]!)) : garde; g.x += Math.max(-1, Math.min(1, (c - g.x) * 8)) * dt * (.35 + e.force); }
      for (const g of nous) g.x += (cible * (g.l.length > 1 ? .72 : 1) - g.x) * Math.min(1, dt * 18);
      if (joue) {
        attente -= dt; if (attente < 0) for (let k = 0; k < 4; k++) {
          const d = dt / 4, z0 = z; x += vx * d; z += vz * d; if (Math.abs(x) > LX - .13) { x = Math.sign(x) * (LX - .13); vx = -vx * .94; }
          for (const [l0, s] of [[nous, -1], [eux, 1]] as const) for (const g of l0) if (vz * s < 0 && (z0 - g.z) * (z - g.z) <= 0) { const p = g.l.map((a) => a + g.x).find((a) => Math.abs(a - x) < .31); if (p !== undefined) { z = g.z + s * .03; const f = Math.min(1.75, Math.abs(vz) / vit * 1.05); vz = s * vit * Math.max(.95, f) * (s < 0 ? 1.2 : .85); vx = (x - p) * (s < 0 ? 9 : 5) + (r() - .5) * .7; g.tir = 0; } }
          if (Math.abs(z) > LZ - .1) { if (Math.abs(x) < CAGE - .05) { qui = z < 0 ? 0 : 1; but = 0; engager(qui ? -1 : 1); quand(qui); break; } z = Math.sign(z) * (LZ - .1); vz = -vz * .9; }
        }
      }
      balle.position.set(x, .02 + (attente > .35 ? (attente - .35) * 3 : 0), z); balle.rotation.x += vz * dt * 5; for (const g of [...nous, ...eux]) { g.g.position.x = g.x; const s = nous.includes(g) ? -1 : 1; g.pions.forEach((p) => { p.rotation.x = g.tir < .22 ? -s * Math.sin((g.tir / .22) * Math.PI) * 1.1 : 0; }); }
      lui.tete.rotation.set(.35, x * .2, 0); lui.bras[0].rotation.x = lui.bras[1].rotation.x = but < 1.4 && qui === 1 ? -2.8 : -.95; lui.g.position.y = S + (but < 1.4 && qui === 1 ? Math.abs(Math.sin(t * 9)) * .25 : 0); foule.a.forEach((q, i) => { q.up = but < 1.4 ? (qui === 0 || i % 2 ? 1 : 0) : 0; }); foule.update(t);
    },
    liberer() { liberer(scene); },
  };
}
