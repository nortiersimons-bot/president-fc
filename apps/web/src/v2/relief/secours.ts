/** Un tapis, un mannequin, des voisins en cercle ; ou, un jour de match, une marche de tribune. Dans les deux cas, garder le rythme. */
import { Builder, clamp, hasard, liberer, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatSecours { graine: number; couleurs: [string, string]; cours: boolean; appareil: boolean; lui: Quelquun; moi: Pick<Quelquun, 'traits' | 'habit'> }
export type PhaseSecours = 'avant' | 'rythme' | 'fin';
export interface MondeSecours extends MondeSalle { vues: Record<string, Vue>; regler: (ph: PhaseSecours) => void; /** Une poussée : juste si elle tombe sur le battement. */ pousser: () => boolean | null; quandPasse: (f: (faits: boolean[]) => void) => void }
const TEMPS = 60 / 105, N = 16, TOL = .15;
export function creerSecours(e: EtatSecours): MondeSecours {
  const [c1] = e.couleurs, r = hasard(e.graine); let scene: T.Scene, b: Builder;
  if (e.cours) { const d = depart(e.couleurs, '#20211d'); scene = d.scene; b = d.b; piece(b, 10, 8.4, e.couleurs, '#e4d3ab', ['#b9ae9a', '#ada28e']); b.block('#3b6ea3', 0, 0, -.5, 3.6, .07, 2.3).block('#f6f3ea', 0, 1.7, -4.12, 2.5, 1.5, .06); const t = textPlane('30 SECONDES, 100 PAR MINUTE', 2.2, .34, { bg: '#f6f3ea', fg: '#a5302a' }); t.position.set(0, 2.9, -4.05); scene.add(t); b.block('#c43c2f', -.35, 2.05, -4.07, .3, .3, .03).block('#c43c2f', .05, 2.05, -4.07, .3, .3, .03).block('#c43c2f', -.15, 1.9, -4.07, .3, .3, .03, 0); }
  else {
    scene = new T.Scene(); b = new Builder(); const ciel = '#c4d3d8'; scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 18, 50); scene.add(new T.HemisphereLight('#f0f6fa', '#6f7a6a', 1.7)); const s = new T.DirectionalLight('#fff1d8', 2.2); s.position.set(-5, 9, 8); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -7, right: 7, top: 7, bottom: -5, near: 1, far: 26 }); s.shadow.normalBias = .04; scene.add(s);
    b.block('#a9aeaa', 0, -.12, .6, 16, .12, 5); for (let i = 0; i < 5; i++) { b.block(i % 2 ? '#a2a7a3' : '#b2b7b3', 0, 0, -2.6 - i * 1.05, 16, .42 * (i + 1), 1.05); for (let x = -7; x <= 7; x++) if (Math.abs(x) > 1 || i > 1) b.block(c1, x * .9, .42 * (i + 1), -2.6 - i * 1.05, .62, .09, .5); } b.block('#d7dbd6', 0, .75, 2.9, 16, .06, .06); for (let x = -7; x <= 7; x += 2) b.block('#d7dbd6', x, 0, 2.9, .06, .8, .06); b.block('#54914a', 0, -.3, 9, 50, .1, 12);
  }
  // L'appareil, ouvert à côté du tapis
  if (e.appareil) { b.block('#2f8f4e', 1.45, e.cours ? .07 : 0, .55, .62, .2, .46, -.3).block('#f2f5ef', 1.45, .28, .52, .5, .02, .36, -.3).add('ball', '#ffd23c', 1.4, .32, .6, .13, .06, .13); } scene.add(b.mesh());
  const sol = e.cours ? .07 : 0, K = 1.3, corps = new T.Group(), lui = personnage(e.lui.traits, e.cours ? { type: 'pull', haut: '#c9cdca', bas: '#8d9490' } : e.lui.habit, e.couleurs); lui.g.scale.setScalar(K); lui.g.rotation.x = -Math.PI / 2; lui.g.position.set(0, .2, 0); corps.add(lui.g); poser(scene, corps, 1.3, sol, -.75, Math.PI / 2);
  // À genoux : les jambes passent sous le sol
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(K); poser(scene, moi.g, -.35, sol - .72, -1.75, 0);
  const gens = new People(e.cours ? 9 : 6, r, 1.25, true); gens.a.forEach((q, i) => { const n = gens.a.length, a = e.cours ? -2.55 + (i / (n - 1)) * 1.98 : 0; gens.dress(i, { shirt: [c1, '#7a4c5e', '#4b6a7d', '#8a7a4a', '#5e7a5a', '#e4e0d4'][i % 6]!, hair: ['#5a4a3a', '#d9d5cc', '#2a211b'][i % 3]! }); if (e.cours) { q.x = Math.cos(a) * 3.1; q.z = -.4 + Math.sin(a) * 2.9; } else { q.x = [-2.5, -1.7, 1.9, 2.7, -3.2, 3.4][i]!; q.z = [-1.9, -2, -2, -1.5, -.8, -.6][i]!; } q.h = Math.atan2(-q.x, -.6 - q.z); q.y = 0; q.on = true; }); scene.add(gens.g);
  const mat = new T.MeshBasicMaterial({ color: '#ffc72c', transparent: true, depthTest: false }), anneau = new T.Mesh(new T.TorusGeometry(.42, .035, 8, 40), mat), coeurM = new T.MeshBasicMaterial({ color: '#e0453a', transparent: true, depthTest: false }), coeur = new T.Mesh(new T.CircleGeometry(.4, 32), coeurM); for (const o of [coeur, anneau]) { o.renderOrder = 5; poser(scene, o, -.35, 3.05, -1.2, 0); }
  let ph: PhaseSecours = 'avant', tt = 0, faits: boolean[] = [], prises = new Set<number>(), passe: ((f: boolean[]) => void) | null = null, appui = 0, eclat = 0, tf = 0; const T0 = TEMPS * 3, fini = () => faits.length >= N;
  const noter = (ok: boolean) => { faits.push(ok); passe?.([...faits]); };
  return {
    scene, at: { lui: [0, 1.5, -.7] as V3 }, vues: { large: { t: [0, 1.25, -1], az: .16, el: .24, p: 5, l: 9.6 }, pres: { t: [-.15, 1.45, -1.1], az: .04, el: .2, p: 3.9, l: 7.6 } },
    regler(x) { if (x !== ph) { ph = x; if (x === 'rythme') { tt = 0; faits = []; prises = new Set(); } if (x === 'fin') tf = 0; } },
    pousser() { if (ph !== 'rythme' || fini()) return null; appui = 1; const k = Math.round((tt - T0) / TEMPS); if (k < 0 || k >= N || prises.has(k)) return null; prises.add(k); const ok = Math.abs(tt - T0 - k * TEMPS) <= TOL; eclat = ok ? 1 : 0; while (faits.length < k) noter(false); noter(ok); return ok; },
    quandPasse(f) { passe = f; },
    update(dt, t) {
      if (ph === 'rythme') { tt += dt; while (!fini() && tt - T0 > (faits.length + .5) * TEMPS) { prises.add(faits.length); noter(false); } } if (ph === 'fin') tf += dt; appui = Math.max(0, appui - dt * 5); eclat = Math.max(0, eclat - dt * 3); const bat = ph === 'rythme' ? 1 - ((tt / TEMPS + 1000 - T0 / TEMPS) % 1) : 0, la = ph === 'rythme';
      anneau.visible = coeur.visible = la; anneau.scale.setScalar(1); mat.color.set(eclat > .1 ? '#8be28f' : '#ffc72c'); const k = 1 - Math.min(1, (1 - bat) * 1), pulse = Math.max(k * k, Math.pow(1 - bat, 14)); coeur.scale.setScalar(.45 + .55 * clamp(pulse)); coeurM.opacity = .55 + .4 * pulse;
      const deb = ph === 'fin' ? clamp(tf * 1.2) : 0; moi.g.rotation.x = la ? .2 + appui * .1 : .08; moi.g.position.y = sol - .72 - appui * .08; moi.bras.forEach((q, i) => q.rotation.set(la ? -.85 - appui * .05 : -.75 + deb * .5, 0, (i ? -1 : 1) * .28)); moi.tete.rotation.set(.3 - deb * .35, ph === 'fin' ? Math.sin(t) * .3 : 0, 0); lui.g.position.y = .2 - appui * .05;
      if (!e.cours && ph === 'fin') { lui.tete.rotation.x = .35 * deb; lui.bras[1].rotation.x = -1.1 * deb; } gens.a.forEach((q, i) => { q.up = ph === 'fin' && e.cours && Math.sin(t * 5 + i) > .2 ? 1 : 0; }); gens.update(t);
    },
    liberer() { mat.dispose(); coeurM.dispose(); passe = null; liberer(scene); },
  };
}
