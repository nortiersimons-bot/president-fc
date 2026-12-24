/** Six joueurs, six téléphones, un banc : l'un des écrans ne montre pas ce que montrent les autres. */
import { hasard, liberer, T, type Vue } from './kit.ts';
import { Builder } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatTelephones { graine: number; couleurs: [string, string]; joueurs: Quelquun[]; moi: Quelquun; parieur: number }
export interface MondeTelephones extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { faux: number[]; trouve: boolean; seul: boolean }) => void }
type Vu = 'jeu' | 'photo' | 'film' | 'message' | 'cotes';
function dessin(quoi: Vu, i: number): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 120; c.height = 200; const x = c.getContext('2d')!, f = (k: string, a: number, b: number, l: number, h: number) => { x.fillStyle = k; x.fillRect(a, b, l, h); };
  if (quoi === 'jeu') { f('#2d1b52', 0, 0, 120, 200); for (let j = 0; j < 30; j++) f(['#f25f5c', '#ffe066', '#50c9b0', '#7a86ff'][(j * 7 + i) % 4]!, 10 + (j % 5) * 20, 50 + Math.floor(j / 5) * 22, 17, 18); }
  if (quoi === 'photo') { f('#8ec7e8', 0, 0, 120, 90); f('#e8cf98', 0, 90, 120, 110); x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(88, 34, 16, 0, 7); x.fill(); f('#e05a5a', 26, 96, 40, 60); x.fillStyle = '#e6b088'; x.beginPath(); x.arc(46, 82, 16, 0, 7); x.fill(); }
  if (quoi === 'film') { f('#3f9a4a', 0, 0, 120, 200); f('#e9f7e6', 0, 98, 120, 4); x.strokeStyle = '#e9f7e6'; x.lineWidth = 4; x.beginPath(); x.arc(60, 100, 26, 0, 7); x.stroke(); for (let j = 0; j < 8; j++) f(j % 2 ? '#fff' : '#d23c32', 12 + (j * 37) % 96, 20 + (j * 53) % 160, 9, 12); }
  if (quoi === 'message') { f('#e8efe9', 0, 0, 120, 200); for (let j = 0; j < 6; j++) f(j % 2 ? '#a8e0a0' : '#ffffff', j % 2 ? 42 : 8, 14 + j * 30, 70, 20); }
  if (quoi === 'cotes') { f('#101820', 0, 0, 120, 200); f('#ffd12e', 0, 0, 120, 30); x.fillStyle = '#101820'; x.font = '700 22px sans-serif'; x.textAlign = 'center'; x.fillText('1  X  2', 60, 23); x.font = '700 18px sans-serif'; for (let j = 0; j < 5; j++) for (let k = 0; k < 3; k++) { f(j === 1 && k === 0 ? '#38d06a' : '#2c3a46', 6 + k * 38, 40 + j * 31, 33, 24); x.fillStyle = '#fff'; x.fillText(['1.85', '3.40', '4.10', '2.05', '3.10'][(j + k * 2) % 5]!, 23 + k * 38, 58 + j * 31); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
const X = [-1.42, -.48, .46], Z = [-1.55, .1];
export function creerTelephones(e: EtatTelephones): MondeTelephones {
  const { scene, b } = depart(e.couleurs, '#14181b', 9), [c1] = e.couleurs, r = hasard(e.graine); piece(b, 7.2, 6.4, e.couleurs, '#6f7a80', ['#565f63', '#4e575b']); for (let i = 0; i < 7; i++) b.block('#8a6240', -3 + i, 2.55, -3, .06, .5, .3).block('#7a5638', -3 + i, 3.05, -3, 1, .06, .4).add('box', i % 2 ? c1 : '#f1eee6', -2.5 + i * .92, 2.7, -2.98, .42, .5, .12);
  b.block('#4a5257', -.48, 0, Z[0]! + .05, 3.7, .84, 1.5).block('#8a6240', -.48, 1.24, Z[0]! - .1, 3.5, .1, .5).block('#5b4030', -2, .84, Z[0]! - .1, .1, .42, .4).block('#5b4030', 1.05, .84, Z[0]! - .1, .1, .42, .4).block('#8a6240', -.48, .42, Z[1]! - .1, 3.5, .1, .5).block('#5b4030', -2, 0, Z[1]! - .1, .1, .42, .4).block('#5b4030', 1.05, 0, Z[1]! - .1, .1, .42, .4); scene.add(b.mesh());
  const jeux: Vu[] = ['jeu', 'photo', 'film', 'message'], eux = e.joueurs.map((x, i) => {
    const m = personnage(x.traits, x.habit, e.couleurs, true); m.g.scale.setScalar(1.05); poser(scene, m.g, X[i % 3]! + (i > 2 ? .08 : 0), i < 3 ? .72 : -.12, Z[i < 3 ? 0 : 1]! - .05, 0);
    // L'écran est tourné vers nous, comme dans un reflet : on voit ce qu'il regarde
    const g = new T.Group(), l = Array.from({ length: 4 }, (_, k) => dessin(jeux[(i + k * (1 + i % 2)) % 4]!, i)), cotes = dessin('cotes', i), mat = new T.MeshBasicMaterial({ map: l[0]! }), ec = new T.Mesh(new T.PlaneGeometry(.36, .6), mat); ec.position.z = .032; g.add(new Builder().add('box', '#0d1114', 0, 0, 0, .42, .68, .05).mesh(), ec); g.position.set(m.g.position.x, m.g.position.y + 1.32, m.g.position.z + .62); scene.add(g); const lueur = new T.PointLight('#cfe6ff', 1.6, 2.4, 2); lueur.position.set(g.position.x, g.position.y + .2, g.position.z + .1); scene.add(lueur);
    const z = new T.Mesh(new T.BoxGeometry(.9, 1.25, .5), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.position.set(g.position.x, m.g.position.y + 1.45, g.position.z); z.userData.i = i; scene.add(z); return { m, g, l, cotes, mat, lueur, d: r() * 5, cache: 0 };
  });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.12); poser(scene, moi.g, 1.62, 0, -1.2, -.7); scene.children.filter((x): x is T.Light => (x as T.Light).isLight && !(x as T.PointLight).isPointLight).forEach((x) => { x.intensity *= .62; }); const lampe = new T.PointLight('#ffe2b4', 13, 10, 1.6); lampe.position.set(.6, 3.6, 1.6); scene.add(lampe);
  let R = { faux: [] as number[], trouve: false, seul: false };
  return {
    scene, at: {}, vues: { banc: { t: [-.1, 1.75, -.6], az: 0, el: .14, p: 3.95, l: 9.5 }, lui: { t: [eux[e.parieur]!.m.g.position.x + .25, eux[e.parieur]!.m.g.position.y + 1.35, eux[e.parieur]!.m.g.position.z], az: 0, el: .1, p: 2.9, l: 5 } }, viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.i !== undefined); return h ? h.object.userData.i as number : null; }, regler(x) { R = x; },
    update(dt, t) {
      eux.forEach((q, i) => { const lui = i === e.parieur, range = R.faux.includes(i) || R.trouve; q.cache += ((range ? 1 : 0) - q.cache) * Math.min(1, dt * 5); const cyc = (t + q.d) % (lui ? 4.6 : 6.4), map = lui && (cyc < 1.25 || R.trouve) ? q.cotes : q.l[Math.floor((t + q.d) / (lui ? 4.6 : 6.4)) % 4]!; if (q.mat.map !== map) { q.mat.map = map; q.mat.needsUpdate = true; } const y = q.m.g.position.y; q.g.position.y = y + 1.32 - q.cache * (lui && R.trouve ? 0 : .72); q.g.rotation.x = -.12; q.g.visible = q.cache < .9 || (lui && R.trouve); q.lueur.intensity = q.g.visible ? 1.6 : 0;
        q.m.g.visible = !(R.seul && !lui && Math.floor(i / 3) === 1 && Math.floor(e.parieur / 3) === 0); q.m.bras[0].rotation.x = q.m.bras[1].rotation.x = -.62 + q.cache * .3; q.m.tete.rotation.set(range && !lui ? -.05 : R.trouve ? .42 : .2, range && !lui ? .5 * Math.sign(1.9 - q.m.g.position.x) : Math.sin(t * .5 + i * 2) * .12, 0); });
      moi.tete.rotation.set(.1, R.trouve ? -.2 : Math.sin(t * .7) * .35, 0); moi.bras[1].rotation.x = R.trouve ? -.6 : -.15; moi.bras[0].rotation.x = -.15;
    },
    liberer() { eux.forEach((q) => { q.l.forEach((x) => x.dispose()); q.cotes.dispose(); }); liberer(scene); },
  };
}
