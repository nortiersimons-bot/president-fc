/** La boîte à chaussures posée sur le comptoir, et trois papiers pliés que l'on ouvre du doigt. */
import { Builder, clair, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatPapiers { couleurs: [string, string]; gens: Quelquun[]; moi: Quelquun; mots: string[] }
export interface MondePapiers extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => number | null; regler: (r: { ouverts: number[]; choisi: number | null; issue: 'oui' | 'non' | null }) => void }
const feuille = (mot: string) => { const c = document.createElement('canvas'); c.width = 420; c.height = 520; const x = c.getContext('2d')!; x.fillStyle = '#fbf5e2'; x.fillRect(0, 0, 420, 520); x.strokeStyle = '#bcd3e2'; x.lineWidth = 2; for (let y = 60; y < 520; y += 46) { x.beginPath(); x.moveTo(0, y); x.lineTo(420, y); x.stroke(); } x.strokeStyle = '#e0a49a'; x.beginPath(); x.moveTo(48, 0); x.lineTo(48, 520); x.stroke(); x.fillStyle = '#24405e'; x.font = "italic 700 66px 'Barlow Condensed', sans-serif"; let l = '', y = 118; for (const m of mot.split(' ')) { if (x.measureText(`${l} ${m}`).width > 330 && l) { x.fillText(l, 66, y); y += 74; l = m; } else l = l ? `${l} ${m}` : m; } x.fillText(l, 66, y); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
export function creerPapiers(e: EtatPapiers): MondePapiers {
  const { scene, b } = depart(e.couleurs, '#2a211a', 9), [c1] = e.couleurs; piece(b, 11, 7, e.couleurs, '#e6d6b8', ['#8a6a4a', '#7d5f42'], 4.2); b.block('#7a5133', 0, 0, .55, 5.4, 1.12, 1.15).block('#4f331f', 0, 1.12, .55, 5.7, .1, 1.35).block(c1, 0, .4, 1.14, 5.4, .34, .03);
  for (let i = 0; i < 7; i++) b.add('cyl', ['#5b3417', '#274a2c', '#3f2a14'][i % 3]!, -2.2 + i * .7, 2.5, -3.2, .18, .55, .18); b.block('#6d4c33', 0, 2.15, -3.2, 5.6, .08, .5);
  b.block('#c98b52', 0, 1.22, .18, 1.3, .62, .62).block('#a96f3c', 0, 1.84, .18, 1.38, .09, .7).block('#1c1713', 0, 1.93, .18, .7, .012, .07); scene.add(b.mesh()); poser(scene, textPlane('VOS IDÉES', 1.05, .3, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), 0, 1.53, .5);
  const gens = e.gens.map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs); q.g.scale.setScalar(1.18); poser(scene, q.g, [-1.75, 1.8, -2.9][i]!, 0, [-.7, -.8, -1.6][i]!, [.35, -.35, .5][i]!); return q; }), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.18); poser(scene, moi.g, 0, 0, -.75, 0);
  const papiers = e.mots.map((mot, i) => { const g = new T.Group(), plie = new Builder().block('#f4ecd4', 0, 0, 0, .52, .05, .4).block('#d9cfb2', 0, .05, .02, .5, .015, .02).mesh(), ouvert = new T.Mesh(new T.PlaneGeometry(.98, 1.2), new T.MeshStandardMaterial({ map: feuille(mot), side: T.DoubleSide, roughness: .95, emissive: '#fff', emissiveIntensity: .06 })), z = new T.Mesh(new T.BoxGeometry(1, .75, .8), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z.userData.i = i; z.position.y = .2; ouvert.scale.set(1, .01, 1); g.add(plie, ouvert, z); g.position.set((i - 1) * 1.08, 1.23, .92); g.rotation.y = (i - 1) * -.14; scene.add(g); return { g, plie, ouvert, z, k: 0 }; }), zones = papiers.map((x) => x.z);
  let R = { ouverts: [] as number[], choisi: null as number | null, issue: null as 'oui' | 'non' | null };
  return {
    scene, at: {}, vues: { bar: { t: [0, 1.72, .3], az: 0, el: .2, p: 4.5, l: 9 } }, viser(ray) { const h = ray.intersectObjects(zones)[0]; return h ? h.object.userData.i as number : null; }, regler(x) { R = x; },
    update(dt, t) {
      papiers.forEach((x, i) => { const o = R.ouverts.includes(i), devant = R.choisi === i, range = R.issue === 'non' || (R.issue === 'oui' && !devant); x.k += ((o ? 1 : 0) - x.k) * Math.min(1, dt * 7); x.plie.visible = x.k < .35; x.ouvert.visible = x.k > .1; x.ouvert.scale.set(devant ? 1.22 : .82, x.k * (devant ? 1.22 : .82), 1); x.ouvert.rotation.x = -.18; x.ouvert.position.y = .5 * x.k + (devant ? .12 : 0); x.g.position.set((i - 1) * (devant ? .82 : 1.12), 1.23, range ? -.3 : devant ? 1.35 : .92 + (o ? 0 : Math.max(0, Math.sin(t * 3 - i)) * .02)); x.g.visible = !range; });
      gens.forEach((q, i) => { q.tete.rotation.set(R.issue === 'non' ? .25 : .12, Math.sin(t * .7 + i * 2) * .25, R.issue === 'oui' ? Math.sin(t * 6 + i) * .08 : 0); q.bras[1].rotation.x = R.issue === 'oui' ? -2.5 + Math.sin(t * 8 + i) * .4 : i ? -.2 : -1.1; q.g.position.y = R.issue === 'oui' ? Math.abs(Math.sin(t * 6 + i)) * .07 : 0; }); moi.tete.rotation.set(.32, R.choisi === null ? 0 : (R.choisi - 1) * .3, 0); moi.bras[0].rotation.x = moi.bras[1].rotation.x = R.choisi !== null && !R.issue ? -.95 : -.25;
    },
    liberer() { liberer(scene); },
  };
}
