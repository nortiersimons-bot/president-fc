/** Deux fauteuils, une plante, et une sphère qui respire : la séance du préparateur mental. */
import { Builder, clamp, hasard, liberer, melange, T, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatDivan { graine: number; couleurs: [string, string]; lui: Quelquun['traits']; doc: Quelquun }
export interface MondeDivan extends MondeSalle { vues: Record<string, Vue>; regler: (ph: 'choix' | 'souffle' | 'fin', calme: number) => void; /** Expirer : juste si la sphère est au plus large. */ souffler: () => boolean | null; quandPasse: (f: (faits: boolean[]) => void) => void }
const N = 5, CYCLE = 3.6;
export function creerDivan(e: EtatDivan): MondeDivan {
  const { scene, b } = depart(e.couleurs, '#1c2326'), r = hasard(e.graine); piece(b, 10, 8, ['#4d6b66', '#c9b48f'], '#d5dcd3', ['#a98a68', '#a08260']); b.add('cyl', '#c9b9a0', 0, .012, -1.4, 5.6, .024, 4.2).add('cyl', '#b5a48a', 0, .026, -1.4, 4.7, .02, 3.4);
  for (const [x, c, ry] of [[-1.55, '#4d6b66', .55], [1.55, '#8a5f4a', -.55]] as const) b.at(x, 0, -1.7, ry).block(c, 0, .12, 0, 1.25, .45, 1.1).block(c, 0, .3, -.5, 1.25, 1.35, .28).block(melange(c, '#000', .12), -.62, .12, .02, .22, .8, 1.1).block(melange(c, '#000', .12), .62, .12, .02, .22, .8, 1.1); b.at();
  b.add('cyl', '#b8694a', 3.9, .35, -3, .8, .7, .8); for (let i = 0; i < 9; i++) b.add('ball', ['#4f8a4a', '#5f9a55'][i % 2]!, 3.9 + (r() - .5) * .9, 1.1 + i * .2, -3 + (r() - .5) * .7, .7, .5, .7); b.block('#8a6a4a', -3.6, 0, -3.6, 1.7, 1.1, .6); for (let i = 0; i < 9; i++) b.block(['#3f6b8c', '#a8483a', '#c9963c'][i % 3]!, -4.3 + i * .16, 1.1, -3.55, .12, .4 + r() * .12, .25); b.block('#fbfaf5', .2, 2.1, -3.97, 1.5, 1.1, .06).add('ball', '#e0a15c', .2, 2.55, -3.93, .55, .55, .04).block('#7ba6b5', .2, 2.12, -3.92, 1.4, .32, .04); b.block('#a9743f', 0, 0, -2.6, .7, .55, .5).add('cyl', '#bfe0ee', .1, .65, -2.55, .14, .22, .14); scene.add(b.mesh());
  const lui = personnage(e.lui, { type: 'training', haut: e.couleurs[0], bas: '#2b333a' }, e.couleurs, true), doc = personnage(e.doc.traits, { type: 'veste', haut: '#5d6b78', bas: '#39434a' }, ['#5d6b78', '#fff'], true); lui.g.scale.setScalar(1.3); doc.g.scale.setScalar(1.3); poser(scene, lui.g, -1.45, -.2, -1.6, .55); poser(scene, doc.g, 1.45, -.2, -1.6, -.55);
  const mat = new T.MeshStandardMaterial({ color: '#8fd3c8', emissive: '#5fb8ab', emissiveIntensity: .6, transparent: true, opacity: .75, roughness: .3 }), sphere = new T.Mesh(new T.IcosahedronGeometry(.5, 3), mat), anneau = new T.Mesh(new T.TorusGeometry(.78, .025, 8, 48), new T.MeshBasicMaterial({ color: '#ffc72c' })); poser(scene, sphere, 0, 2.35, -1); poser(scene, anneau, 0, 2.35, -1); const lueur = new T.PointLight('#8fe0d3', 6, 7, 1.6); lueur.position.set(0, 2.4, -.6); scene.add(lueur); const lampe = new T.PointLight('#ffdcae', 20, 12, 1.7); lampe.position.set(1, 3.9, .8); scene.add(lampe);
  let ph: 'choix' | 'souffle' | 'fin' = 'choix', calme = 0, tt = 0, faits: boolean[] = [], dernier = -1, passe: ((f: boolean[]) => void) | null = null, eclat = 0;
  const large = (t: number) => .5 - .5 * Math.cos((t / CYCLE) * Math.PI * 2);
  const noter = (k: number, ok: boolean) => { dernier = k; faits.push(ok); passe?.([...faits]); };
  return {
    scene, at: { lui: [-1.45, 2.6, -1.6] as V3 }, vues: { piece: { t: [0, 1.6, -1.6], az: .05, el: .13, p: 5.4, l: 10 }, souffle: { t: [-.35, 1.85, -1.4], az: .08, el: .07, p: 4.3, l: 8 } },
    regler(p, c) { calme = c; if (p !== ph) { ph = p; if (p === 'souffle') { tt = 0; faits = []; dernier = -1; } } },
    souffler() { if (ph !== 'souffle' || faits.length >= N) return null; const k = Math.floor(tt / CYCLE); if (k === dernier) return null; const ok = large(tt) > .82; noter(k, ok); eclat = ok ? 1 : 0; return ok; }, quandPasse(f) { passe = f; },
    update(dt, t) {
      let v = .35 + Math.sin(t * .8) * .06; if (ph === 'souffle') { tt += dt; const k = Math.floor(tt / CYCLE); if (k > dernier + 1 && faits.length < N) noter(k - 1, false); v = large(tt); } eclat = Math.max(0, eclat - dt * 1.4);
      sphere.scale.setScalar(.45 + v * 1.1); mat.emissiveIntensity = .4 + v * .7 + eclat * 2; mat.color.set(eclat > .1 ? '#ffe08a' : '#8fd3c8'); anneau.visible = ph === 'souffle'; sphere.visible = ph !== 'fin'; lueur.intensity = 4 + v * 7; const tendu = clamp(1 - calme);
      lui.g.position.y = -.2 + v * .02; lui.tete.rotation.set(ph === 'fin' ? (calme > .5 ? -.08 : .25) : .3 * tendu - v * .08, .35 + (ph === 'choix' ? Math.sin(t * 1.4) * .25 * tendu : 0), 0); lui.bras.forEach((q, i) => q.rotation.set(-.15 + Math.sin(t * 13 + i) * .03 * tendu, 0, (i ? 1 : -1) * (.1 + v * .05))); doc.tete.rotation.set(.05 + Math.sin(t * .9) * .05, -.25, 0); doc.bras[1].rotation.x = ph === 'souffle' ? -.2 - v * .5 : -.15;
    },
    liberer() { mat.dispose(); passe = null; liberer(scene); },
  };
}
