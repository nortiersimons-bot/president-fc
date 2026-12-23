/** La salle d'analyse : trois ingénieurs à leurs postes, et un mur d'images qui montre ce qu'on leur a demandé. */
import { hasard, liberer, T, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export type TravailCellule = 'adversaires' | 'recrues' | 'blessures';
export interface EtatCellule {
  graine: number; couleurs: [string, string]; gens: Quelquun[]; moi: Quelquun;
  /** Le prochain adversaire, ses couleurs. */ contre: { nom: string; couleurs: [string, string] };
  /** Les noms affichés au mur pour les deux autres missions, avec une part de 0 à 1. */
  lignes: Record<'recrues' | 'blessures', { nom: string; part: number }[]>;
}
export interface MondeCellule extends MondeSalle { atG: V3[]; regler: (mission: TravailCellule, content: boolean) => void }

const K = 1.34, H = 1.02, MZ = -4.6, L = 768, HAUT = 384, POLICE = "'Barlow Condensed',sans-serif";
/** Qui travaille le plus sur quoi : le premier prépare les matchs, le deuxième suit les recrues, le troisième les corps. */
const AU_TRAVAIL: Record<TravailCellule, number> = { adversaires: 0, recrues: 1, blessures: 2 };

export function creerCellule(e: EtatCellule): MondeCellule {
  const { scene, b } = depart(e.couleurs, '#141b20'), r = hasard(e.graine), [c1, c2] = e.couleurs;
  piece(b, 10.8, 9.2, e.couleurs, '#39444c', ['#4b5359', '#444c52']);
  // Le mur d'images et son cadre
  b.block('#11181d', 0, 1.62, MZ + .1, 6.7, 3, .12); for (const s of [-1, 1]) b.block('#11181d', s * 4.4, 2, MZ + .1, 1.5, 1.1, .1).block(s < 0 ? '#2f6f8f' : '#8f5a2f', s * 4.4, 2.08, MZ + .16, 1.34, .94, .02);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.block('#e9f2f4', s * 4.4 - .5 + i * .24, 2.16, MZ + .18, .13, .16 + r() * .6, .02);
  const toile = document.createElement('canvas'); toile.width = L; toile.height = HAUT; const x = toile.getContext('2d')!, image = new T.CanvasTexture(toile); image.colorSpace = T.SRGBColorSpace;
  const mur = new T.Mesh(new T.PlaneGeometry(6.4, 2.75), new T.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: image, emissiveIntensity: .95 })); poser(scene, mur, 0, 3.12, MZ + .18);
  // Trois postes en arc, la machine à café et le tableau blanc couvert de flèches
  const places = [{ x: -2.75, z: -.9, ry: .32 }, { x: 0, z: -1.5, ry: 0 }, { x: 2.75, z: -.9, ry: -.32 }];
  places.forEach((q, i) => {
    b.at(q.x, 0, q.z, q.ry).block('#d8dcdd', 0, H - .08, .95, 2.15, .08, 1).block('#8b949a', -.95, 0, .95, .08, H - .08, .8).block('#8b949a', .95, 0, .95, .08, H - .08, .8);
    // L'ordinateur est décalé : on voit les visages
    b.block('#20282d', -.62, H, 1.1, .7, .04, .46).block('#20282d', -.62, H + .02, 1.32, .7, .44, .04).block(i % 2 ? c1 : c2, -.62, H + .18, 1.345, .16, .12, .01).block('#fdfcf7', .5, H, 1.05, .36, .02, .48, .2).add('cyl', i % 2 ? c2 : c1, .82, H + .1, .85, .15, .2, .15);
    b.block('#262f35', 0, .62, 0, .8, .1, .74).block('#262f35', 0, .7, -.38, .8, 1, .08).add('cyl', '#59646b', 0, .3, 0, .1, .6, .1).add('cyl', '#59646b', 0, .05, 0, .7, .08, .7).at();
  });
  b.block('#59646b', -4.7, 0, 1.4, .9, 1.05, 1.1).block('#20282d', -4.75, 1.05, 1.4, .5, .62, .46).add('cyl', '#f4efe2', -4.4, 1.13, 1.15, .14, .17, .14);
  scene.add(b.mesh());
  const gens = e.gens.slice(0, 3).map((g, i) => { const q = personnage(g.traits, g.habit, e.couleurs, true), o = places[i]!; q.g.scale.setScalar(K); poser(scene, q.g, o.x, 0, o.z, o.ry); return { q, ph: r() * 6 }; });
  const moi = personnage(e.moi.traits, e.moi.habit, e.couleurs); moi.g.scale.setScalar(K); poser(scene, moi.g, 4.35, 0, 1.15, -2.5);
  const lampe = new T.PointLight('#cfe6ee', 26, 14, 1.7); lampe.position.set(0, 4.2, 1.4); scene.add(lampe); const lueur = new T.PointLight('#7fd0ff', 9, 8, 1.8); lueur.position.set(0, 2.6, -3.4); scene.add(lueur);

  let mission: TravailCellule = 'adversaires', content = false, depuis = 9, tc = 0;
  const pions = Array.from({ length: 22 }, (_, i) => ({ nous: i < 11, x: .08 + (Math.floor((i % 11) / 4) * .13 + .06) + (i < 11 ? 0 : .44), y: .14 + ((i % 11) % 4) * .24, ph: r() * 6 }));
  const titre = (t: string) => { x.fillStyle = '#ffc72c'; x.font = `700 44px ${POLICE}`; x.textAlign = 'left'; x.fillText(t, 28, 50, L - 56); };
  const peindre = (t: number) => {
    x.fillStyle = '#0c2029'; x.fillRect(0, 0, L, HAUT);
    if (mission === 'adversaires') {
      titre(e.contre.nom.toUpperCase()); const T0 = 68, w = L - 56, h = HAUT - T0 - 22; x.strokeStyle = '#4f8ea3'; x.lineWidth = 3; x.strokeRect(28, T0, w, h); x.beginPath(); x.moveTo(L / 2, T0); x.lineTo(L / 2, T0 + h); x.stroke(); x.beginPath(); x.arc(L / 2, T0 + h / 2, 42, 0, 7); x.stroke(); x.strokeRect(28, T0 + h * .25, 80, h * .5); x.strokeRect(L - 108, T0 + h * .25, 80, h * .5);
      // La zone à attaquer, qui bat doucement
      x.fillStyle = `rgba(255,96,72,${.28 + Math.sin(t * 2.4) * .12})`; x.beginPath(); x.ellipse(L * .78, T0 + h * (e.graine % 2 ? .24 : .76), 92, 52, 0, 0, 7); x.fill();
      for (const p of pions) { x.fillStyle = p.nous ? c1 : e.contre.couleurs[0]; x.beginPath(); x.arc(28 + (p.x + Math.sin(t * .7 + p.ph) * .028) * w, T0 + (p.y + Math.cos(t * .9 + p.ph) * .05) * h, 12, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.stroke(); }
      x.strokeStyle = '#ffc72c'; x.lineWidth = 7; x.setLineDash([18, 12]); x.lineDashOffset = -t * 40; x.beginPath(); x.moveTo(L * .42, T0 + h * .5); x.quadraticCurveTo(L * .6, T0 + h * (e.graine % 2 ? .1 : .9), L * .78, T0 + h * (e.graine % 2 ? .24 : .76)); x.stroke(); x.setLineDash([]);
    } else {
      titre(mission === 'recrues' ? 'LES RECRUES SUIVIES' : 'LES JAMBES DU GROUPE'); const l = e.lignes[mission].slice(0, 5); x.font = `600 38px ${POLICE}`;
      if (!l.length) { x.fillStyle = '#cfe0e5'; x.fillText('Personne à suivre pour le moment', 28, 150, L - 56); }
      l.forEach((q, i) => { const y = 84 + i * 58, part = Math.min(q.part, Math.max(0, depuis * 1.2 - i * .12)); x.fillStyle = '#eef6f7'; x.textAlign = 'left'; x.fillText(q.nom, 28, y + 36, 300); x.fillStyle = '#1e3a45'; x.fillRect(350, y + 8, 390, 32); x.fillStyle = mission === 'recrues' ? '#58d07c' : q.part > .66 ? '#ff6048' : q.part > .4 ? '#ffc72c' : '#58d07c'; x.fillRect(350, y + 8, 390 * part, 32); });
    }
    image.needsUpdate = true;
  };
  peindre(0);
  const atG: V3[] = places.map((q) => [q.x, 2.75, q.z]);
  return {
    scene, atG, at: { mur: [0, 4, MZ] }, vues: { salle: { t: [0, 1.85, -1.7], az: .1, el: .2, p: 7.1, l: 11.4 }, mur: { t: [0, 2.75, -4], az: 0, el: .04, p: 6.3, l: 8.6 } },
    regler(m, ok) { if (m !== mission) { mission = m; depuis = 0; } content = ok; },
    update(dt, t) {
      depuis += dt; tc += dt; if (tc > .09) { tc = 0; peindre(t); }
      gens.forEach(({ q, ph }, i) => { const actif = AU_TRAVAIL[mission] === i, s = Math.sin(t * 1.4 + ph), tape = Math.sin(t * (actif ? 11 : 5) + ph) * .07; q.tete.rotation.set((actif ? .12 : .2) + s * .03 - (content && depuis < 2.4 ? Math.max(0, Math.sin(t * 6)) * .16 : 0), s * .1, 0); q.bras[0].rotation.set(-.62 + tape, 0, .1); q.bras[1].rotation.set((content && actif && depuis < 2.4 ? -2.4 : -.62) - tape, 0, -.1); });
      moi.tete.rotation.set(-.06, .35 + Math.sin(t * .5) * .2, 0); moi.bras[0].rotation.x = -.05; moi.bras[1].rotation.x = -.1 + Math.sin(t * .8) * .04; lueur.intensity = 9 + Math.sin(t * 3) * 1.2;
    },
    liberer() { image.dispose(); liberer(scene); },
  };
}
