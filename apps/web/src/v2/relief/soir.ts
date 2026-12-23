/** Le dernier soir du mercato : le bureau de nuit, l'horloge qui avance, deux téléphones qui sonnent en même temps. */
import { creerBureau, type EtatBureau } from './bureau.ts';
import { Builder, T, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatSoir { bureau: EtatBureau; aide: Quelquun }
export interface ReglageSoir { /** Minutes depuis midi. */ minutes: number; fixe: boolean; mobile: boolean; ligne: 'fixe' | 'mobile' | null; fini: boolean }
export interface MondeSoir extends MondeSalle { vues: Record<string, Vue>; regler: (r: ReglageSoir) => void }

export function creerSoir(e: EtatSoir): MondeSoir {
  const bureau: EtatBureau = { ...e.bureau, appels: 0, photos: [], nuit: true }, m = creerBureau(bureau), { scene, moi } = m, H = 1.3, Z = .3;
  scene.traverse((o) => { if (o instanceof T.HemisphereLight || o instanceof T.DirectionalLight || o instanceof T.AmbientLight) { o.intensity *= .5; } });
  const chaud = new T.PointLight('#ffcf8a', 26, 9, 1.6); chaud.position.set(-1.25, 2.9, 1.1); scene.add(chaud);
  // L'horloge
  const horloge = new T.Group(), cad = new Builder(); cad.add('cyl', '#23272b', 0, 0, 0, 1.75, .1, 1.75).add('cyl', '#fbf8ee', 0, .06, 0, 1.55, .02, 1.55); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; cad.add('box', '#23272b', Math.sin(a) * .64, .08, -Math.cos(a) * .64, i % 3 ? .04 : .07, .02, i % 3 ? .1 : .2, -a); }
  const aiguille = (l: number, w: number, c: string) => { const g = new T.Group(); g.add(new Builder().add('box', c, 0, 0, -l / 2 + .06, w, .02, l).mesh()); return g; }, hA = aiguille(.42, .07, '#1d2125'), mA = aiguille(.62, .05, '#1d2125'), sA = aiguille(.64, .02, '#d43c2e'); hA.position.y = .09; mA.position.y = .11; sA.position.y = .13; horloge.add(cad.mesh(), hA, mA, sA); horloge.rotation.x = Math.PI / 2; poser(scene, horloge, -.75, 2.8, -4.64); horloge.rotation.set(Math.PI / 2, 0, 0);
  // Le mobile, posé sur les papiers
  const mob = new T.Group(), verre = new T.MeshStandardMaterial({ color: '#0f1418', emissive: '#8fd0ff', emissiveIntensity: 0 }); mob.add(new Builder().add('box', '#15181b', 0, 0, 0, .36, .05, .66).mesh()); const ecran = new T.Mesh(new T.PlaneGeometry(.31, .59).rotateX(-Math.PI / 2), verre); ecran.position.y = .027; mob.add(ecran); poser(scene, mob, .72, H + .06, Z + .72, -.3);
  const ondes = [0, 1].map(() => { const o = new T.Mesh(new T.RingGeometry(.42, .48, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, toneMapped: false })); o.visible = false; poser(scene, o, .72, H + .025, Z + .72); return o; });
  // Celui qui encode les papiers, dans la lueur de son écran
  const b = new Builder(); b.block('#8a5f3a', 3.95, 1.12, 1.9, 1.3, .1, 1.7).block('#6b4a30', 4.45, 0, 1.2, .1, 1.12, .1).block('#6b4a30', 4.45, 0, 2.6, .1, 1.12, .1).block('#6b4a30', 3.45, 0, 1.2, .1, 1.12, .1).block('#6b4a30', 3.45, 0, 2.6, .1, 1.12, .1).add('box', '#2b3035', 3.95, 1.25, 1.9, .5, .04, .7).add('box', '#2b3035', 3.68, 1.5, 1.9, .05, .5, .75).block('#6b4f36', 5, .72, 1.9, .9, .1, .9).block('#6b4f36', 5.42, .8, 1.9, .1, 1, .9);
  scene.add(b.mesh()); const lueur = new T.Mesh(new T.PlaneGeometry(.68, .42), new T.MeshBasicMaterial({ color: '#bfe2ff', toneMapped: false })); poser(scene, lueur, 3.712, 1.5, 1.9, Math.PI / 2); const pl = new T.PointLight('#a9d4ff', 5, 4, 1.8); pl.position.set(4.2, 1.9, 1.9); scene.add(pl);
  const aide = personnage(e.aide.traits, e.aide.habit, e.bureau.couleurs, true); aide.g.scale.setScalar(1.42); poser(scene, aide.g, 5, 0, 1.9, -Math.PI / 2);
  // Ce qu'on tient à l'oreille
  const comb = new Builder().add('box', '#1d2125', 0, 0, 0, .09, .46, .11).mesh(); comb.position.set(.33, 1.52, .12); comb.rotation.z = -.12; comb.visible = false; moi.g.add(comb);
  let g: ReglageSoir = { minutes: 360, fixe: true, mobile: true, ligne: null, fini: false }, now = 360; const maj = m.update;
  return {
    ...m, at: { ...m.at, mobile: [.72, H + .6, Z + .72], horloge: [-.75, 3.9, -4.5] },
    vues: { salle: { t: [-.35, 2.05, -.8], az: .1, el: .24, p: 6.3, l: 13 }, ligne: { t: [0, 2.05, -1.2], az: .16, el: .1, p: 4.6, l: 9.5 }, fin: { t: [-.7, 2.4, -2.4], az: .06, el: .12, p: 6, l: 12 } },
    regler(x) { if (now > x.minutes) now = x.minutes; g = x; bureau.appels = x.fixe && !x.ligne && !x.fini ? 1 : 0; comb.visible = !!x.ligne && !x.fini; mob.visible = x.ligne !== 'mobile'; },
    update(dt, t) {
      maj(dt, t); now += (g.minutes - now) * Math.min(1, dt * 1.6); hA.rotation.y = -(now / 720) * Math.PI * 2; mA.rotation.y = -(now / 60) * Math.PI * 2; sA.rotation.y = -(Math.floor(t) / 60) * Math.PI * 2;
      const vibre = g.mobile && !g.ligne && !g.fini, ph = t % 1.9; mob.position.x = .72 + (vibre && ph < 1 ? Math.sin(t * 70) * .012 : 0); verre.emissiveIntensity = vibre ? (ph < 1 ? 1.5 : .7) : 0; ondes.forEach((o, i) => { const k = ph - i * .3; o.visible = vibre && k > 0 && k < 1; if (o.visible) { o.scale.setScalar(.7 + k); (o.material as T.MeshBasicMaterial).opacity = 1 - k; } });
      if (g.ligne && !g.fini) { moi.bras[1].rotation.set(-1.5, 0, .5); moi.bras[1].scale.setScalar(.8); moi.tete.rotation.set(.02 + Math.max(0, Math.sin(t * 2.2)) * .06, .1 + Math.sin(t * .5) * .1, .06); } else { moi.bras[1].rotation.set(0, 0, 0); moi.bras[1].scale.setScalar(1); }
      aide.tete.rotation.set(.12, Math.sin(t * .3) * .1, 0); aide.bras.forEach((q, i) => { q.rotation.x = -.7 + Math.sin(t * 11 + i * 2) * .06; });
    },
  };
}
