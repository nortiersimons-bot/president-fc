/** La salle de la fédération : un président par pupitre, un carton par avis. On en touche un pour aller lui parler. */
import type { AvisVoix } from '@president-fc/engine';
import { Builder, clair, clamp, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Qui = Pick<Quelquun, 'traits' | 'habit'>;
export interface EtatHemicycle { graine: number; couleurs: [string, string]; moi: Qui; eux: (Qui & { club: string; court: string; couleurs: [string, string] })[] }
export interface MondeHemicycle extends MondeSalle { vues: Record<string, Vue>; viser: (r: T.Raycaster) => string | null; regler: (r: { avis: Record<string, AvisVoix>; choisi: string | null; vote: boolean }) => void }
const TEINTE: Record<AvisVoix, string> = { pour: '#2f9e55', hesite: '#fbf6e6', contre: '#d42f27' };
export function creerHemicycle(e: EtatHemicycle): MondeHemicycle {
  const { scene, b } = depart(e.couleurs, '#20262e', 11); b.block('#4b5a6a', 0, -.12, 1, 24, .12, 22); b.block('#8a9bb0', 0, 0, -4.6, 14, 4.6, .2).block('#2f4a78', 0, 3.7, -4.45, 14, .3, .06); for (let i = 0; i < 12; i++) b.block('#73859c', -6.6 + i * 1.2, 0, -4.47, .06, 3.7, .06);
  b.add('cyl', '#2f4a78', 0, 2.9, -4.4, 1.3, .06, 1.3, 0, Math.PI / 2).add('ball', '#fbfbf6', 0, 2.9, -4.32, .7, .7, .16); for (const [x, y] of [[0, 0], [-.2, .16], [.2, .16], [0, -.24]] as const) b.add('cyl', '#22282b', x, 2.9 + y, -4.22, .15, .05, .15, 0, Math.PI / 2);
  const n = e.eux.length, rangs = [Math.ceil(n * .36), Math.ceil(n * .34), 0]; rangs[2] = n - rangs[0]! - rangs[1]!; const places: [number, number, number][] = [];
  rangs.forEach((k, r) => { for (let i = 0; i < k; i++) places.push([(i - (k - 1) / 2) * (r ? 1.16 : 1.12), r * .62, -.35 - r * 1.35]); if (r) b.block(['', '#5b6b7c', '#506071'][r]!, 0, 0, -.35 - r * 1.35, 9, r * .62, 1.34); });
  scene.add(b.mesh());
  const eux = e.eux.map((q, i) => {
    const [x, y, z] = places[i]!, g = new T.Group(), k = new Builder().block('#8a6240', 0, 0, .42, .98, .62, .1).block('#a07a50', 0, .62, .36, 1.02, .06, .4); g.add(k.mesh()); const plaque = textPlane(q.court, .84, .2, { bg: q.couleurs[0], fg: clair(q.couleurs[0]) ? '#1d2326' : '#ffffff' }); plaque.position.set(0, .4, .48); g.add(plaque); const m = personnage(q.traits, q.habit, q.couleurs); m.g.scale.setScalar(.92); m.g.position.z = -.1; g.add(m.g);
    const mat = new T.MeshStandardMaterial({ color: '#fbf6e6', roughness: .7, emissive: '#ffffff', emissiveIntensity: 0 }), carton = new T.Mesh(new T.BoxGeometry(.3, .38, .03), mat); carton.position.set(0, -.78, .1); carton.rotation.x = Math.PI; m.bras[1].add(carton); const z0 = new T.Mesh(new T.BoxGeometry(1.08, 1.9, .9), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); z0.position.y = .95; z0.userData.voix = q.club; g.add(z0); const rond = new T.Mesh(new T.ConeGeometry(.13, .24, 4), new T.MeshBasicMaterial({ color: '#f5b81f', toneMapped: false })); rond.rotation.x = Math.PI; g.add(rond); poser(scene, g, x, y, z, -x * .05); return { q, g, m, mat, rond, lever: 0, x, z };
  });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(1.05); poser(scene, moi.g, 1.7, 0, 2.05, Math.PI + .5); const pup = new Builder().block('#6d4c33', 0, 0, 0, .62, .92, .4).block('#8a6240', 0, .92, .02, .72, .06, .5).block('#22282b', .1, .98, 0, .03, .3, .03).add('ball', '#22282b', .1, 1.3, 0, .1, .12, .1).mesh(); poser(scene, pup, -1.6, 0, 1.75, -.2);
  let R = { avis: {} as Record<string, AvisVoix>, choisi: null as string | null, vote: false }, d = 0;
  return {
    scene, at: {}, vues: { salle: { t: [0, 1.35, -.4], az: 0, el: .24, p: 5.1, l: 12 } },
    viser(ray) { const h = ray.intersectObjects(scene.children, true).find((x) => x.object.userData.voix); return h ? (h.object.userData.voix as string) : null; }, regler(q) { if (q.vote !== R.vote) d = 0; R = q; },
    update(dt, t) {
      d += dt; eux.forEach((x, i) => { const a = R.avis[x.q.club] ?? 'hesite', on = R.choisi === x.q.club && !R.vote; x.mat.color.set(TEINTE[a]); x.mat.emissive.set(TEINTE[a]); x.mat.emissiveIntensity = .25; const cible = R.vote ? (d > .5 + i * .16 ? 2.75 : .4) : on ? 1.6 : 1.12; x.lever += (cible - x.lever) * Math.min(1, dt * 6); x.m.bras[1].rotation.x = -x.lever; x.m.bras[0].rotation.x = a === 'contre' && !R.vote ? -.9 : on ? -.8 + Math.sin(t * 5) * .25 : -.1; x.m.tete.rotation.set(a === 'contre' ? .14 : 0, a === 'hesite' ? Math.sin(t * 1.5 + i) * .35 : Math.sin(t * .6 + i) * .1, 0); x.rond.visible = on; x.rond.position.y = 2.05 + Math.sin(t * 5) * .05; x.m.g.position.y = on ? .06 : 0; });
      const c = eux.find((x) => x.q.club === R.choisi), v = R.vote ? null : c, X = R.vote ? -1.6 : v ? clamp(v.x, -1.7, 1.7) + (v.x > 0 ? -.55 : .55) : 1.7, Z = R.vote ? 2.3 : v ? 1.15 : 2.05, p = moi.g.position, dx = X - p.x, dz = Z - p.z, D = Math.hypot(dx, dz); if (D > .06) { const k = Math.min(D, dt * 2.8); p.x += dx / D * k; p.z += dz / D * k; moi.g.rotation.y = Math.atan2(dx, dz); p.y = Math.abs(Math.sin(t * 10)) * .05; } else { p.y = 0; const r = v ? Math.atan2(v.x - p.x, v.z - p.z) : Math.PI + (R.vote ? -.35 : .5); moi.g.rotation.y += Math.atan2(Math.sin(r - moi.g.rotation.y), Math.cos(r - moi.g.rotation.y)) * Math.min(1, dt * 6); } moi.bras[0].rotation.x = v ? -1.1 + Math.sin(t * 4) * .25 : R.vote ? -.5 : -.1; moi.bras[1].rotation.x = R.vote ? -2.7 : v ? -.5 : -.1;
    },
    liberer() { liberer(scene); },
  };
}
