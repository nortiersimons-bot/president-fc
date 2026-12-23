/** Un but, un ballon, une personne qui s'élance : les tirs au but, et le supporter qui tire du rond central. */
import { Builder, clamp, crowd, crowdU, hasard, liberer, melange, T, textPlane, type V3 } from './kit.ts';
import { lumieres } from './lieux.ts';
import { personnage, type Personnage } from './personnage.ts';
import type { MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

type Deux = [string, string];
export interface EtatTirs { mode: 'point' | 'milieu'; couleurs: Deux; club: string; public: number; pro: boolean }
export interface TirRelief {
  cle: string; tireur: Quelquun; couleurs: Deux; /** Échelle (enfant). */ taille?: number; gardien: (Quelquun & { couleurs: Deux }) | null;
  issue: 'but' | 'arret' | 'dehors'; cote: -1 | 1;
  /** La tribune est contente de cette issue. */ joie: boolean;
  /** Montrer tout de suite la fin du geste. */ direct?: boolean;
  /** Il attend le signal. */ attend?: boolean;
  fini?: () => void;
}
export interface MondeTirs extends MondeSalle { tirer: (x: TirRelief | null) => void }

const COURSE = 1, ELAN = .75;
export function creerTirs(e: EtatTirs): MondeTirs {
  const scene = new T.Scene(), b = new Builder(), r = hasard(71), [c1, c2] = e.couleurs, loin = e.mode === 'milieu', ZT = loin ? 40 : 11, VOL = loin ? 1.7 : .5;
  lumieres(scene, e.pro ? '#16202e' : '#8fb4c4', e.pro ? 2.3 : 2.5, loin ? 34 : 20);
  // La pelouse, tondue en bandes, et ses lignes
  for (let i = 0; i < 16; i++) b.block(i % 2 ? '#5f9a47' : '#68a54f', 0, -.2, -6 + i * 5, 74, .2, 5);
  const trait = (x: number, z: number, l: number, p: number) => b.block('#f5f7f0', x, 0, z, l, .012, p);
  trait(0, 0, 70, .12); trait(0, 5.5, 18.32, .12); trait(0, 16.5, 40.3, .12); for (const s of [-1, 1]) { trait(s * 9.16, 2.75, .12, 5.5); trait(s * 20.15, 8.25, .12, 16.5); } b.add('cyl', '#f5f7f0', 0, .01, 11, .28, .02, .28);
  for (let i = -4; i <= 4; i++) { const a = i * .11; b.add('box', '#f5f7f0', Math.sin(a) * 9.15, .006, 11 + Math.cos(a) * 9.15, 1.02, .012, .12, a); }
  if (loin) { trait(0, 40, 70, .12); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; b.add('box', '#f5f7f0', Math.sin(a) * 9.15, .006, 40 + Math.cos(a) * 9.15, 1.45, .012, .12, a); } }
  // Le but et son filet
  for (const s of [-1, 1]) b.add('cyl', '#fdfdfb', s * 3.72, 1.22, 0, .13, 2.5, .13).add('cyl', '#c9cfd2', s * 3.72, 1.1, -1.9, .06, 2.2, .06); b.add('cyl', '#fdfdfb', 0, 2.5, 0, .13, 7.56, .13, 0, 0, Math.PI / 2);
  for (let i = 0; i <= 24; i++) { const x = -3.7 + i * .308; b.block('#e6ebea', x, 0, -1.9, .018, 2.15, .018).add('box', '#e6ebea', x, 2.32, -.95, .018, .018, 1.93, 0, -.17); }
  for (let j = 0; j < 8; j++) { b.block('#e6ebea', 0, j * .3, -1.9, 7.4, .018, .018); for (const s of [-1, 1]) b.block('#e6ebea', s * 3.72, j * .3, -.95, .018, .018, 1.9); }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.block('#e6ebea', s * 3.72, 0, -.3 - i * .3, .018, 2.25, .018);
  // La main courante ou les panneaux, et du monde derrière
  if (e.pro) for (let i = 0; i < 9; i++) b.block(i % 2 ? c1 : melange(c1, '#0c1418', .45), -28 + i * 7, 0, -4.6, 6.9, .95, .14);
  else { b.block('#eef0ea', 0, 1, -4.6, 70, .09, .09); for (let i = 0; i < 24; i++) b.block('#eef0ea', -34 + i * 3, 0, -4.6, .09, 1, .09); }
  const rangs = e.pro ? 11 : 3, places: T.Vector3[] = [];
  for (let k = 0; k < rangs; k++) { const y = k * (e.pro ? .62 : .42), z = -6.4 - k * 1.05; b.block(k % 2 ? '#9aa1a4' : '#8b9296', 0, 0, z, 64, y + .02, 1.05); for (let i = 0; i < 74; i++) places.push(new T.Vector3(-31 + i * .85 + (r() - .5) * .3, y, z)); }
  if (!e.pro) for (let i = 0; i < 15; i++) { const x = -34 + i * 5 + r() * 2, z = -13 - r() * 5, h = 5 + r() * 4; b.block('#6b4a30', x, 0, z, .4, 2, .4).add('ball', r() < .5 ? '#4f7f3f' : '#5b8f49', x, h * .6, z, 4.6, h, 4.2); }
  const F = crowd(places, e.couleurs, r, 1.25); F.fill(clamp(e.public, .15, 1) * places.length); scene.add(F.g);
  const calicot = textPlane(`ALLEZ ${e.club}`.toUpperCase(), 9, 1, { bg: c1, fg: c2 }); calicot.position.set(-9, e.pro ? .5 : .95, -4.5); scene.add(calicot);
  scene.add(b.mesh());
  const balle = new T.Mesh(new T.IcosahedronGeometry(.17, 2), new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .2 })); balle.castShadow = true; scene.add(balle);
  const mancheur = (q: Personnage | null) => { if (q) { scene.remove(q.g); liberer(q.g); } };

  let x: TirRelief | null = null, tireur: Personnage | null = null, gardien: Personnage | null = null, cle = '', t0 = 0, parti = false, liesse = 0;
  const X0 = -.5;
  const cible = (): V3 => { const s = x!.cote; return x!.issue === 'but' ? [s * (loin ? 1.3 : 2.5), loin ? .6 : 1.1, -1.55] : x!.issue === 'arret' ? [s * 2.1, .95, .45] : loin ? [s * 1.5, .17, 6] : [s * 4.7, 1.9, -4]; };
  const pose = (dt: number) => {
    if (!x || !tireur) { balle.position.set(0, .17, ZT); return; }
    const g = tireur.g, k = clamp((t0 - COURSE) / ELAN), v = clamp((t0 - COURSE - ELAN) / VOL), apres = t0 - COURSE - ELAN - VOL, pas = k > 0 && k < 1 ? Math.sin(t0 * 15) : 0;
    g.position.set(X0 * (1 - k * .55), Math.abs(pas) * .07, ZT + 2.7 - k * 2.3); g.rotation.x = k > 0 && k < 1 ? -.08 : 0; g.rotation.y = Math.PI - .15;
    tireur.bras.forEach((q, i) => { q.rotation.x = pas * (i ? 1 : -1) * .9; q.rotation.z = (i ? 1 : -1) * .09; });
    const [cx, cy, cz] = cible();
    if (v <= 0) balle.position.set(0, .17, ZT);
    else if (apres <= 0) balle.position.set(cx * v, .17 + (cy - .17) * v + Math.sin(v * Math.PI) * (loin ? 7 : .35), ZT + (cz - ZT) * v);
    else if (x.issue === 'arret') balle.position.set(cx + x.cote * apres * 2.4, Math.max(.17, cy + apres * 1.6 - apres * apres * 5), cz + apres * 2.4);
    else if (x.issue === 'but') balle.position.set(cx, Math.max(.17, cy - apres * apres * 5), cz + Math.min(.3, apres * .3));
    else balle.position.set(cx + (loin ? x.cote * Math.min(.8, apres) : 0), Math.max(.17, cy - apres * apres * 4), cz - Math.min(loin ? 1.5 : 2, apres * 6));
    balle.rotation.x -= dt * (v > 0 && apres < .8 ? 14 : 0);
    if (gardien) {
      const d = clamp((t0 - COURSE - ELAN - .05) / .42), s = x.issue === 'arret' ? x.cote : -x.cote; const q = gardien.g;
      q.position.set(Math.sin(t0 * 5) * .16 * (1 - d) + s * d * 1.45, d > 0 ? Math.sin(d * Math.PI) * .45 + d * .22 : Math.abs(Math.sin(t0 * 5)) * .05, .35); q.rotation.z = -s * d * 1.3;
      gardien.bras.forEach((z, i) => { z.rotation.z = (i ? 1 : -1) * (.75 + d * 2); });
    }
    if (apres > 0) {
      const joie = x.issue === 'but';
      if (joie) { g.position.y = Math.abs(Math.sin(apres * 6)) * .28; tireur.bras.forEach((q, i) => { q.rotation.x = -2.9; q.rotation.z = (i ? 1 : -1) * .35; }); g.rotation.y = Math.PI - .15 + Math.min(1, apres * 2) * 2.4; }
      else { tireur.tete.rotation.x = Math.min(.5, apres); tireur.bras.forEach((q, i) => { q.rotation.x = -2.2; q.rotation.z = (i ? -1 : 1) * .5; }); }
    }
  };
  return {
    scene, at: { tireur: [X0, 2.6, ZT + 2.7] } as Record<string, V3>,
    vues: loin ? { salle: { t: [0, 1.5, 34], az: .07, el: .17, p: 7, l: 24, f: 50 }, but: { t: [0, 1.6, 0], az: .22, el: .13, p: 9.5, l: 22, f: 34 } } : { salle: { t: [0, .9, 4], az: .13, el: .2, p: 9, l: 20 }, but: { t: [0, 1.2, 2], az: .2, el: .13, p: 8.8, l: 17 } },
    tirer(y) {
      if (!y || y.cle === cle) { if (y && x) { x.issue = y.issue; x.cote = y.cote; x.joie = y.joie; x.attend = !!y.attend; if (y.fini) x.fini = y.fini; if (y.direct && !y.attend && !parti) t0 = 9; } return; }
      cle = y.cle; x = y; t0 = y.direct && !y.attend ? 9 : 0; parti = false; liesse = 0;
      mancheur(tireur); mancheur(gardien); gardien = null;
      tireur = personnage(y.tireur.traits, y.tireur.habit, y.couleurs); tireur.g.scale.setScalar(y.taille ?? 1); scene.add(tireur.g);
      if (y.gardien) { gardien = personnage(y.gardien.traits, y.gardien.habit, y.gardien.couleurs); scene.add(gardien.g); }
      pose(0);
    },
    update(dt, t) {
      crowdU.uT.value = t; liesse = Math.max(0, liesse - dt * .5); crowdU.uJump.value = liesse;
      if (x && !x.attend) { t0 += dt; if (!parti && t0 >= COURSE + ELAN + VOL) { parti = true; if (x.joie) liesse = 1; const f = x.fini; x.fini = undefined as never; f?.(); } }
      pose(dt);
    },
    liberer() { crowdU.uJump.value = 0; liberer(scene); },
  };
}
