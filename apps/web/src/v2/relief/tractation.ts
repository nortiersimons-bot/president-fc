/** Trois cafés, une feuille et un chiffre : un autre président voudrait repartir avec votre entraîneur. */
import { Builder, clair, liberer, T, textPlane, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatTractation { couleurs: [string, string]; siens: [string, string]; club: string; lui: Quelquun; coach: Quelquun; moi: Quelquun }
/** `aise` : 1, il est tranquille ; 0, il va se lever. */
export interface MondeTractation extends MondeSalle { vues: Record<string, Vue>; regler: (r: { somme: string; tour: number; aise: number; issue: 'vendu' | 'garde' | 'parti' | 'refus' | null }) => void }
export function creerTractation(e: EtatTractation): MondeTractation {
  const { scene, b } = depart(e.couleurs, '#241b14', 9), [c1] = e.couleurs; piece(b, 8.2, 6.4, e.couleurs, '#dcc79c', ['#8f7c62', '#87745b']); b.block('#6d4c33', 0, .78, .55, 2.9, .09, 1.35).block('#543a27', 0, 0, .55, .3, .78, .3).block('#543a27', 0, 0, .55, 1.2, .07, .8); for (const [x, z] of [[-1.62, .2], [0, -.75], [1.62, .2]] as const) b.block('#7a5133', x, .4, z, .62, .08, .6).block('#7a5133', x, 0, z, .5, .4, .46);
  b.block('#38505c', 2.1, 1.7, -3.08, 1.9, 1.5, .06).block('#f3f1e6', 2.1, 1.62, -3.06, 2.1, .08, .12).block('#f3f1e6', 2.1, 1.7, -3.03, .06, 1.5, .04); for (const [x, z] of [[-.95, .85], [.18, .1], [.98, .85]] as const) b.add('cyl', '#fbfaf4', x, .84, z, .32, .025, .32).add('cyl', '#fbfaf4', x, .91, z, .17, .14, .17).add('cyl', '#3a2418', x, .985, z, .14, .01, .14); scene.add(b.mesh()); poser(scene, textPlane('LA BUVETTE', 2.4, .46, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), -1.3, 3, -3.03);
  const lui = personnage(e.lui.traits, { ...e.lui.habit, echarpe: true }, e.siens, true), coach = personnage(e.coach.traits, e.coach.habit, e.couleurs, true), moi = personnage(e.moi.traits, e.moi.habit, e.couleurs, true); for (const x of [lui, coach, moi]) x.g.scale.setScalar(1.2); poser(scene, lui.g, -1.62, -.12, .1, .95); poser(scene, coach.g, 0, -.12, -.72, 0); poser(scene, moi.g, 1.62, -.12, .1, -.95);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const x = cv.getContext('2d')!, tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const feuille = new T.Mesh(new T.PlaneGeometry(1.25, .73), new T.MeshStandardMaterial({ map: tx, roughness: .9, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .3 })); feuille.rotation.x = -Math.PI / 2 + .62; scene.add(feuille);
  let rayes: string[] = [], somme = ''; const ecrire = () => { x.fillStyle = '#fbf8ef'; x.fillRect(0, 0, 512, 300); x.textAlign = 'center'; x.fillStyle = '#9aa3a6'; x.font = "600 44px 'Barlow Condensed',sans-serif"; rayes.slice(-2).forEach((s, i, l) => { const X = 256 + (i - (l.length - 1) / 2) * 200; x.fillText(s, X, 74, 190); x.fillRect(X - 88, 58, 176, 5); }); x.fillStyle = '#22313a'; x.font = "700 128px 'Barlow Condensed',sans-serif"; x.fillText(somme, 256, 218, 480); x.strokeStyle = '#c8322b'; x.lineWidth = 7; x.beginPath(); x.moveTo(110, 252); x.quadraticCurveTo(256, 236, 402, 254); x.stroke(); tx.needsUpdate = true; };
  const gouttes = [0, 1, 2].map(() => { const m = new T.Mesh(new T.SphereGeometry(.06, 8, 8), new T.MeshStandardMaterial({ color: '#a9dcf0', roughness: .1 })); m.scale.y = 1.5; scene.add(m); return m; }), l = new T.PointLight('#ffd9a2', 24, 11, 1.6); l.position.set(0, 3.5, 2); scene.add(l);
  let R = { somme: '', tour: 0, aise: 1, issue: null as 'vendu' | 'garde' | 'parti' | 'refus' | null }, k = 0, glisse = 1, debout = 0;
  return {
    scene, at: {}, vues: { table: { t: [0, 1.25, .2], az: 0, el: .24, p: 4.7, l: 9 } },
    regler(q) { if (q.somme !== somme) { if (somme) rayes = [...rayes, somme]; somme = q.somme; glisse = 0; ecrire(); } R = q; },
    update(dt, t) {
      glisse = Math.min(1, glisse + dt * 1.6); const gl = glisse < .5 ? glisse * 2 : 2 - glisse * 2; feuille.position.set(-gl * .55, 1.06, .72 + gl * .02); feuille.rotation.z = gl * .25; k += ((R.issue ? 1 : R.aise) - k) * Math.min(1, dt * 4); const part = R.issue === 'parti' || R.issue === 'refus'; debout += ((part ? 1 : 0) - debout) * Math.min(1, dt * 2.5);
      const n = 1 - k; lui.g.position.set(-1.62 - debout * .55, -.12 + debout * .42, .1 - debout * .15); lui.g.rotation.set(-n * .12, .95 - debout * 1.5, 0); lui.bras[0].rotation.x = glisse < 1 ? -1.1 : -.25 - n * .3; lui.bras[1].rotation.x = -.3 + (n > .45 && !R.issue ? Math.sin(t * 11) * .16 - .3 : 0); lui.tete.rotation.set(R.issue === 'vendu' ? Math.sin(t * 5) * .12 : n * .12, Math.sin(t * .7) * .15, n > .7 && !R.issue ? Math.sin(t * 6) * .05 : 0);
      gouttes.forEach((m, i) => { const f = (t * .55 + i / 3) % 1; m.visible = !R.issue && n > .3 + i * .22; m.position.set(lui.g.position.x + .5 - i * .3, 2.5 - f * .6, .62); });
      const va = Math.sin(t * .8); coach.tete.rotation.set(R.issue === 'refus' || R.issue === 'parti' ? .42 : 0, R.issue === 'garde' ? -.1 : va * .62, 0); coach.bras[0].rotation.x = R.issue === 'garde' ? -1.9 : -.3; coach.bras[1].rotation.x = R.issue === 'vendu' ? -1.2 : -.3; moi.bras[1].rotation.x = R.issue === 'vendu' ? -1.2 + Math.sin(t * 8) * .1 : glisse < .5 ? -1 : -.3; moi.tete.rotation.set(0, Math.sin(t * .6) * .15, R.issue === 'garde' ? Math.sin(t * 5) * .05 : 0);
    },
    liberer() { liberer(scene); },
  };
}
