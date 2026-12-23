/** La séance photo : trois rangs devant le but, qu'on range soi-même avant le clic. */
import type { PosePhoto } from '@president-fc/engine';
import { rangsPhoto } from '@president-fc/engine';
import { Builder, C, clamp, hasard, liberer, T, type V3 } from './kit.ts';
import { lumieres } from './lieux.ts';
import { personnage, type Habit, type Personnage, type Traits } from './personnage.ts';
import type { MondeSalle } from './salles.ts';

export interface EtatPhoto { graine: number; couleurs: [string, string]; gens: { id: string; traits: Traits; habit: Habit }[] }
export interface MondePhoto extends MondeSalle {
  /** Où va chacun ; ils y marchent. */ ranger: (ordre: string[]) => void;
  poser: (p: PosePhoto) => void; choisir: (id: string | null) => void;
  viser: (r: T.Raycaster) => string | null; clic: () => void; tete: (id: string) => V3;
}
export function creerPhoto(e: EtatPhoto): MondePhoto {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), n = e.gens.length; lumieres(scene, '#b9d6e4', 2.4, 12);
  for (let i = 0; i < 11; i++) b.block(i % 2 ? '#5f9447' : '#6aa04f', -22 + i * 4.4, -.2, 4, 4.4, .2, 40);
  for (let i = 0; i < 26; i++) { const x = -23 + i * 1.9, h = 2.6 + r() * 2.6; b.block(C.wood, x, 0, -14 - r() * 2, .3, 1.4, .3).add('ball', C.leaf[i % 4]!, x, 1.2 + h / 2, -14.5, 2.8, h, 2.4); }
  for (const x of [-3.66, 3.66]) b.block(C.white, x, 0, -5, .14, 2.6, .14); b.block(C.white, 0, 2.5, -5, 7.46, .14, .14);
  for (let i = 0; i <= 14; i++) b.block('#dfe6e2', -3.6 + i * .514, 0, -6.3, .025, 2.4, .025); for (let i = 0; i <= 5; i++) b.block('#dfe6e2', 0, i * .48, -6.3, 7.2, .025, .025);
  const [bas, milieu, haut] = rangsPhoto(n), large = Math.max(bas, milieu, haut) * .74;
  b.block('#8a6240', 0, .14, 0, milieu * .74 + .4, .1, .6).block('#8a6240', 0, .74, -1, haut * .74 + .4, .1, .6); for (const s of [-1, 1]) { b.block('#5e6468', s * milieu * .33, 0, 0, .1, .14, .5); b.block('#5e6468', s * haut * .33, 0, -1, .1, .74, .5); }
  scene.add(b.mesh());
  const place = (i: number): { p: T.Vector3; assis: boolean } => i < bas ? { p: new T.Vector3((i - (bas - 1) / 2) * .8, -.42, 1.15), assis: true } : i < bas + milieu ? { p: new T.Vector3((i - bas - (milieu - 1) / 2) * .74, .24, 0), assis: false } : { p: new T.Vector3((i - bas - milieu - (haut - 1) / 2) * .74, .84, -1), assis: false };
  // Chacun existe debout et assis : on montre l'un ou l'autre selon le rang.
  const gens = e.gens.map((x, k) => {
    const g = new T.Group(), debout = personnage(x.traits, x.habit, e.couleurs), assis = personnage(x.traits, x.habit, e.couleurs, true), k0 = .94 + r() * .1; g.add(debout.g, assis.g); g.scale.setScalar(k0); g.userData.id = x.id; scene.add(g);
    const q = place(k); g.position.copy(q.p); return { id: x.id, g, debout, assis, but: q.p.clone(), siege: q.assis, ph: r() * 6 };
  });
  let pose: PosePhoto = 'serieux', sel: string | null = null, vif = 0;
  const de = (id: string) => gens.find((x) => x.id === id)!, eclair = new T.PointLight('#ffffff', 0, 30, .8); eclair.position.set(0, 2.4, 8); scene.add(eclair);
  const bras = (q: Personnage, k: number, t: number, ph: number, assis: boolean) => { for (const i of [0, 1] as const) { const s = i ? 1 : -1; q.bras[i].rotation.z = assis ? 0 : k * s * 2.7 + s * .06 + (k ? Math.sin(t * 5 + ph) * .12 : 0); } };
  return {
    scene, at: {}, vues: { salle: { t: [0, 1.35, 0], az: 0, el: .13, p: large + .7, l: large + 5 }, declic: { t: [0, 1.4, 0], az: 0, el: .09, p: large + .2, l: large + 2.4 } },
    ranger(l) { l.forEach((id, i) => { const x = de(id), q = place(i); if (!x) return; x.but.copy(q.p); x.siege = q.assis; }); },
    poser(p) { pose = p; }, choisir(id) { sel = id; }, clic() { vif = 1; },
    viser(ray) { const h = ray.intersectObjects(gens.map((x) => x.g), true)[0]; let o: T.Object3D | null = h?.object ?? null; while (o && !o.userData.id) o = o.parent; return (o?.userData.id as string | undefined) ?? null; },
    tete(id) { const x = de(id); return [x.g.position.x, x.g.position.y + (x.siege ? 2 : 2.2), x.g.position.z]; },
    update(dt, t) {
      vif = Math.max(0, vif - dt * 2.5); eclair.intensity = vif * 60;
      for (const x of gens) {
        const d = x.but.distanceTo(x.g.position), bouge = d > .02, haut2 = sel === x.id ? .1 + Math.abs(Math.sin(t * 4)) * .08 : 0;
        if (bouge) { const k = Math.min(1, (dt * 3.4) / d); x.g.position.lerp(x.but, k); } else x.g.position.copy(x.but);
        const assis = x.siege && !bouge; x.debout.g.visible = !assis; x.assis.g.visible = assis;
        const q = assis ? x.assis : x.debout, g = pose === 'grimace';
        q.g.position.y = haut2 + (bouge ? Math.abs(Math.sin(t * 11 + x.ph)) * .08 : 0);
        q.g.rotation.y = bouge ? clamp((x.but.x - x.g.position.x) * 3, -1.2, 1.2) : 0;
        bras(q, pose === 'bras' && !bouge ? 1 : 0, t, x.ph, assis); q.langue.visible = g && Math.sin(x.ph * 7) > -.3;
        q.tete.rotation.z = g ? Math.sin(t * 2.4 + x.ph) * .35 : Math.sin(t * .7 + x.ph) * .03; q.tete.rotation.y = pose === 'serieux' ? Math.sin(t * .5 + x.ph) * .12 : Math.sin(t * 1.3 + x.ph) * .25;
      }
    },
    liberer() { liberer(scene); },
  };
}
