/** Le bureau du directeur : un tableau de la semaine, trois ballons aimantés, et un regard par-dessus les lunettes. */
import { Builder, clair, hasard, liberer, melange, T, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatHoraires { graine: number; couleurs: [string, string]; ecole: string; cours: string[]; jours: readonly string[]; lui: Quelquun; moi: Pick<Quelquun, 'traits' | 'habit'> }
export interface MondeHoraires extends MondeSalle { vues: Record<string, Vue>; casesA: V3[]; regler: (r: { mis: number[]; humeur: number; fini: boolean }) => void }
const W = 3.9, HT = 2, MZ = -3.2, Y = 2.35;
const PALE: Record<string, string> = { Maths: '#f2c4b4', Français: '#f2c4b4', Sciences: '#f4d9b0', Néerlandais: '#f4d9b0', Histoire: '#f3ecc2', Géo: '#f3ecc2', Dessin: '#cfe6c4', Étude: '#cfe6c4', Gym: '#cfe6c4' };
export function creerHoraires(e: EtatHoraires): MondeHoraires {
  const { scene, b } = depart(e.couleurs, '#1f2226', 8), r = hasard(e.graine), [c1] = e.couleurs; piece(b, 8.6, 6.4, ['#4a5a66', '#c9ced0'], '#dfe0d6', ['#9a8468', '#927c61'], 4.5);
  b.block('#6d4a2f', .1, Y - HT / 2 - .1, MZ + .05, W + .3, HT + .2, .08); b.block('#7a5636', .1, .95, -.75, 3.6, .1, 1.05).block('#6d4a2f', .1, 0, -.3, 3.4, .95, .08); b.block('#fdfcf7', -.5, 1.05, -.7, .5, .06, .66, .1).block('#fdfcf7', -.42, 1.11, -.72, .5, .04, .66, -.05).block('#c43c2f', .3, 1.05, -.6, .06, .03, .5, .4).add('cyl', '#2b333a', 1.3, 1.17, -.85, .22, .24, .22).add('ball', '#3f7fae', -1.4, 1.42, -.85, .52, .52, .52).add('cyl', '#8a6440', -1.4, 1.1, -.85, .3, .08, .3);
  b.block('#6d4a2f', -3.7, 0, -2.6, .9, 3.2, .8); for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) b.block(['#7a3f34', '#3f5566', '#5e7a5a', '#c79a4e'][Math.floor(r() * 4)]!, -3.98 + k * .11, .25 + i * .75, -2.18, .09, .42 + r() * .14, .1); scene.add(b.mesh());
  const c = document.createElement('canvas'); c.width = 1040; c.height = Math.round(1040 * HT / W); const g = c.getContext('2d')!, tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8; const plan = new T.Mesh(new T.PlaneGeometry(W, HT), new T.MeshStandardMaterial({ map: tex, roughness: .8 })); poser(scene, plan, .1, Y, MZ + .1); const u = c.width / W, tete = .56, cw = W / 5, ch = (HT - tete) / 2;
  g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.fillStyle = '#3a4650'; g.fillRect(0, 0, c.width, .27 * u); g.fillStyle = '#fff'; g.font = "700 52px 'Barlow Condensed',sans-serif"; g.fillText(e.ecole.toUpperCase(), c.width / 2, .2 * u); g.font = "700 50px 'Barlow Condensed',sans-serif"; g.fillStyle = '#24303a'; e.jours.forEach((j, i) => g.fillText(j, (i + .5) * cw * u, .48 * u, cw * u - 12)); e.cours.forEach((k, i) => { const x = Math.floor(i / 2) * cw * u, y = (tete + (i % 2) * ch) * u; g.fillStyle = PALE[k] ?? '#eee'; g.fillRect(x + 5, y + 5, cw * u - 10, ch * u - 10); g.fillStyle = '#24303a'; g.font = "700 46px 'Barlow Condensed',sans-serif"; g.fillText(k, x + cw * u / 2, y + 50, cw * u - 22); g.font = "500 30px 'Barlow Condensed',sans-serif"; g.fillStyle = '#6a757c'; g.fillText(i % 2 ? 'après-midi' : 'matin', x + cw * u / 2, y + ch * u - 18); });
  const centre = (i: number): V3 => [.1 - W / 2 + (Math.floor(i / 2) + .5) * cw, Y + HT / 2 - tete - (i % 2 + .54) * ch, MZ + .2], ballons = [0, 1, 2].map((i) => { const m = new Builder().add('ball', '#f7f6f0', 0, 0, 0, .34, .34, .16).add('ball', clair(c1) ? '#22282b' : c1, 0, 0, .06, .16, .16, .08).mesh(); poser(scene, m, 1.6 + i * .3, 1.16, -.5); return m; });
  const lui = personnage(e.lui.traits, e.lui.habit, e.couleurs), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); lui.g.scale.setScalar(1.3); moi.g.scale.setScalar(1.3); poser(scene, lui.g, -2.2, 0, -1.9, .5); poser(scene, moi.g, 2.4, 0, -1.75, -.5); const lampe = new T.PointLight('#fff0d4', 18, 11, 1.7); lampe.position.set(.4, 3.9, .3); scene.add(lampe); let R = { mis: [] as number[], humeur: 1, fini: false }; void melange;
  return {
    scene, at: {}, casesA: e.cours.map((_, i) => centre(i)), vues: { tableau: { t: [.08, 1.95, -2], az: .02, el: .05, p: 4.8, l: 4.9 } },
    regler(q) { R = q; },
    update(dt, t) {
      ballons.forEach((m, i) => { const k = R.mis[i], [x, y, z] = k === undefined ? [.75 + i * .4, 1.2, -.5] as V3 : centre(k), v = 1 - Math.exp(-dt * 8); m.position.x += (x - m.position.x) * v; m.position.y += (y - m.position.y) * v; m.position.z += (z - m.position.z) * v; m.rotation.z = Math.sin(t + i) * .1; });
      const non = R.mis.length > 0 && R.humeur < .5; lui.tete.rotation.set(R.fini ? Math.sin(t * 5) * .12 + .05 : .12, R.fini ? .2 : non ? .2 + Math.sin(t * 6) * .25 : .35 + Math.sin(t * .6) * .15, 0); lui.bras.forEach((m, k) => { m.rotation.set(R.fini ? (k ? -1.3 : -.1) : -1.05, 0, (k ? 1 : -1) * (R.fini ? .1 : -.4)); }); moi.tete.rotation.set(-.05, -.25, 0); moi.bras[0].rotation.set(R.fini ? -1.3 : R.mis.length ? -1.8 : -.4, 0, -.1); moi.bras[1].rotation.set(-.1, 0, .1);
    },
    liberer() { tex.dispose(); liberer(scene); },
  };
}
