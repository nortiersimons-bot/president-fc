/** Le local technique pendant une panne : le tableau électrique, le président devant, et par la fenêtre la pelouse et ses quatre mâts. */
import { Builder, liberer, T, textPlane } from './kit.ts';
import { personnage } from './personnage.ts';
import { poser } from './salles.ts';
import type { MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatTableau { couleurs: [string, string]; moi: Quelquun; noms: string[] }
export interface VueTableau { leviers: boolean[]; mats: boolean[]; saute: boolean; /** Change à chaque court-circuit. */ etincelle: number }
export interface MondeTableau extends MondeSalle { montrer: (v: VueTableau) => void }

export function creerTableau(e: EtatTableau): MondeTableau {
  const scene = new T.Scene(), b = new Builder(), mur = '#8f958d'; scene.background = new T.Color('#070b12');
  const hemi = new T.HemisphereLight('#8ea2c0', '#1c1a18', .55), lampe = new T.PointLight('#ffd9a0', 0, 12, 1.6), torche = new T.SpotLight('#fff3d2', 26, 14, .5, .6, 1.4);
  torche.position.set(1.4, 2.3, 3.2); torche.target.position.set(1.55, 1.9, -1.4); lampe.position.set(.6, 4, .8); scene.add(hemi, lampe, torche, torche.target);
  // Le mur, ouvert à gauche sur le terrain
  b.block('#5f625c', 0, -.12, 0, 9, .12, 4.4).block(mur, 2.1, 0, -1.6, 4.6, 4.6, .2).block(mur, -4.1, 0, -1.6, .9, 4.6, .2).block(mur, -1.95, 0, -1.6, 3.5, 1.05, .2).block(mur, -1.95, 3.5, -1.6, 3.5, 1.1, .2);
  b.block('#e6e0d0', -1.95, 1.02, -1.55, 3.6, .09, .36).block('#e6e0d0', -1.95, 1.1, -1.58, .07, 2.4, .12).block(e.couleurs[0], 2.1, 4.1, -1.48, 4.6, .2, .03);
  // Le coffret
  b.block('#c9cec9', 1.55, .85, -1.42, 2.7, 2.5, .22).block('#3a4144', 1.55, .97, -1.3, 2.46, 2.26, .03).block('#c9cec9', 3.2, .85, -1.05, .06, 2.5, .8, .5);
  for (const x of [.5, 1.2, 1.9, 2.6]) b.block('#2c3033', x, 3.35, -1.44, .06, 1.2, .06);
  b.block('#8a6240', 3.6, 0, -1, .8, .9, .7).add('cyl', '#c0392b', 3.5, 1.15, -1, .24, .5, .24);
  scene.add(b.mesh());
  const leviers = e.noms.map((nom, i) => {
    const x = .62 + (i % 4) * .62, y = i < 4 ? 2.35 : 1.45, f = new Builder().block('#e8ebe6', 0, -.3, 0, .46, .6, .05).block('#202426', 0, -.2, .03, .18, .4, .03).mesh(); poser(scene, f, x, y, -1.27);
    const m = new T.Mesh(new T.BoxGeometry(.13, .2, .14), new T.MeshStandardMaterial({ color: '#f2f2ec', roughness: .5 })); poser(scene, m, x, y + .08, -1.17);
    const l = new T.Mesh(new T.SphereGeometry(.04, 10, 8), new T.MeshStandardMaterial({ color: '#333', emissive: '#5dff72', emissiveIntensity: 0 })); poser(scene, l, x + .16, y + .2, -1.23);
    const t = textPlane(nom.toUpperCase(), .5, .13, { bg: '#f4f1e6', fg: '#1b2420' }); poser(scene, t, x, y - .4, -1.25); return { m, l, y };
  });
  // Dehors : la pelouse, les gradins dans l'ombre et les mâts
  const d = new Builder(); d.block('#26421f', -4, -.4, -24, 70, .2, 34).block('#1a2230', -4, 0, -40, 60, 3.4, 4).block('#232d3d', -4, 3.4, -42, 60, 1, 2);
  for (let i = 0; i < 5; i++) d.block(i % 2 ? '#2c4a23' : '#274120', -24 + i * 10, -.19, -24, 10, .02, 34);
  const mats = [[-4.2, -14, 2.55], [.0, -13, 2.5], [-4.9, -34, 3.25], [.6, -35, 3.3]].map(([x, z, h]) => {
    d.block('#5d656c', x!, 0, z!, .14, h!, .14); const v = new T.Mesh(new T.BoxGeometry(1.15, .55, .2), new T.MeshStandardMaterial({ color: '#8f979d', emissive: '#fff8df', emissiveIntensity: 0 })); poser(scene, v, x!, h! + .2, z!, .15);
    const halo = new T.Mesh(new T.CircleGeometry(1.1, 24), new T.MeshBasicMaterial({ color: '#fff3cf', transparent: true, opacity: 0, depthWrite: false })); poser(scene, halo, x!, h! + .2, z! + .3); return { v, halo, k: 0 };
  });
  scene.add(d.mesh());
  const jour = new T.DirectionalLight('#eaf2ff', 0); jour.position.set(-8, 20, -10); jour.target.position.set(-5, 0, -26); scene.add(jour, jour.target);
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.2); poser(scene, moi.g, 3.35, 0, .35, Math.PI + .75);
  const eclat = new T.PointLight('#bfe0ff', 0, 7, 1.2); eclat.position.set(1.5, 2, -.7); scene.add(eclat);
  let v: VueTableau = { leviers: e.noms.map(() => true), mats: [false, false, false, false], saute: true, etincelle: 0 }, flash = 0;
  return {
    scene, at: {}, vues: { salle: { t: [.55, 1.95, -1.3], az: .1, el: .07, p: 5.4, l: 9.4 }, coffret: { t: [1.35, 1.95, -1.3], az: .02, el: .04, p: 3.7, l: 7.6 }, dehors: { t: [-1.5, 2.1, -1.5], az: 0, el: .05, p: 4.7, l: 8.6 } },
    montrer(n) { if (n.etincelle !== v.etincelle) flash = 1; v = n; },
    update(dt, t) {
      flash = Math.max(0, flash - dt * 2.4); eclat.intensity = flash * 60 * (.5 + .5 * Math.sin(t * 90));
      leviers.forEach((q, i) => { const on = v.leviers[i]!, y = q.y + (on ? .09 : -.09); q.m.position.y += (y - q.m.position.y) * Math.min(1, dt * 16); (q.l.material as T.MeshStandardMaterial).emissiveIntensity = on && !v.saute ? 1.6 : 0; });
      let n = 0;
      // Une lampe de stade ne s'allume pas d'un coup : elle monte.
      mats.forEach((q, i) => { q.k += ((v.mats[i] ? 1 : 0) - q.k) * Math.min(1, dt * (v.mats[i] ? 1.3 : 12)); n += q.k; (q.v.material as T.MeshStandardMaterial).emissiveIntensity = q.k * 3; (q.halo.material as T.MeshBasicMaterial).opacity = q.k * .2; });
      jour.intensity = n * .75; hemi.intensity = .55 + n * .12; lampe.intensity = v.saute ? 0 : 16; torche.intensity = v.saute ? 26 : 8;
      moi.bras[1].rotation.x = -1.35 + Math.sin(t * 1.7) * .08; moi.bras[0].rotation.x = v.saute ? -1.1 : -.2; moi.tete.rotation.y = Math.sin(t * .8) * .12;
    },
    liberer() { liberer(scene); },
  } as MondeTableau;
}
