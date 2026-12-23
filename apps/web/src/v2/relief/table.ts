/** Deux présidents à la même table, un joueur entre eux : les chiffres s'écrivent, le stylo glisse vers celui qu'il préfère. */
import { Builder, clair, hasard, liberer, melange, T, textPlane, type V3, type Vue } from './kit.ts';
import { personnage } from './personnage.ts';
import { depart, piece, poser, type MondeSalle } from './salles.ts';
import type { Quelquun } from './soirees.ts';

export interface EtatTable { graine: number; couleurs: [string, string]; autres: [string, string]; chic: boolean; moi: Pick<Quelquun, 'traits' | 'habit'>; rival: Quelquun; joueur: Quelquun }
export interface ReglageTable { moi: string; lui: string; penche: number; parle: 'lui' | 'joueur'; sorti: boolean; fin?: 'gagne' | 'perdu' }
export interface MondeTable extends MondeSalle { vues: Record<string, Vue>; regler: (r: ReglageTable) => void }
const K = 1.42, H = 1.3;

export function creerTable(e: EtatTable): MondeTable {
  const { scene, b } = depart(e.couleurs, '#1f1a17'), r = hasard(e.graine), bois = e.chic ? '#4a2f22' : '#8a5f3a', mur = e.chic ? '#3d4a45' : '#d6c4a0';
  piece(b, 12, 9, [melange(mur, '#000', .3), melange(mur, '#fff', .2)], mur, e.chic ? ['#5b4030', '#523929'] : ['#9a7c58', '#8f7250']);
  // Lambris, miroir, bouteilles : une arrière-salle de brasserie
  b.block(melange(bois, '#000', .1), 0, -.12, -4.42, 12, 1.5, .1); for (let i = 0; i < 10; i++) b.block(melange(bois, '#000', .28), -5.4 + i * 1.2, .1, -4.36, .9, 1.05, .04);
  b.block('#c9a24d', 0, 1.95, -4.44, 3.3, 1.6, .06).block('#8fa9b3', 0, 2.05, -4.4, 3.1, 1.4, .04);
  b.block(bois, -4.1, 1.9, -4.3, 2.4, .1, .4).block(bois, 4.1, 1.9, -4.3, 2.4, .1, .4);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const c = ['#3f2a14', '#274a2c', '#7a4a1c', '#d8d3c4'][Math.floor(r() * 4)]!; b.add('cyl', c, s * 4.1 - 1 + i * .28, 2.22, -4.3, .16, .46, .16).add('cyl', c, s * 4.1 - 1 + i * .28, 2.52, -4.3, .07, .2, .07); }
  for (const x of [-3.2, 3.2]) b.block('#3b3f42', x, 3.3, -4.3, .06, .3, .1).add('cone', '#e8c66a', x, 3.2, -4.15, .42, .36, .42);
  // La table, la nappe, trois cafés
  b.add('cyl', bois, 0, H - .06, 0, 3.5, .12, 2.5).add('cyl', '#3b3f42', 0, H / 2, 0, .22, H - .1, .22).add('cyl', '#3b3f42', 0, .04, 0, 1.3, .08, 1.1); if (e.chic) b.add('cyl', '#f6f2e8', 0, H + .005, 0, 3.55, .02, 2.55);
  const cafe = (x: number, z: number) => b.add('cyl', '#fbf8f0', x, H + .03, z, .36, .03, .36).add('cyl', '#fbf8f0', x, H + .11, z, .2, .15, .2).add('cyl', '#3b2415', x, H + .19, z, .16, .01, .16);
  cafe(-1.15, -.55); cafe(1.15, -.55); cafe(.5, -.85); b.add('cyl', '#9fb7c1', -.55, H + .2, -.85, .17, .4, .17);
  const chaise = (x: number, z: number, ry: number) => { const f = new Builder(); f.block('#5b3b28', 0, .72, 0, .95, .1, .9).block(melange(bois, '#000', .2), 0, .82, -.42, .95, 1.2, .1); for (const a of [-1, 1]) for (const c of [-1, 1]) f.block('#5b3b28', a * .4, 0, c * .38, .09, .72, .09); poser(scene, f.mesh(), x, 0, z, ry); };
  const places: [number, number, number][] = [[-2.35, .15, Math.PI / 2 - .12], [2.35, .15, -Math.PI / 2 + .12], [0, -1.85, 0]]; for (const [x, z, ry] of places) chaise(x, z, ry);
  scene.add(b.mesh());
  const gens = [personnage(e.moi.traits, e.moi.habit, e.couleurs, true), personnage(e.rival.traits, e.rival.habit, e.autres, true), personnage(e.joueur.traits, e.joueur.habit, e.couleurs, true)] as const; gens.forEach((q, i) => { q.g.scale.setScalar(K); const [x, z, ry] = places[i]!; poser(scene, q.g, x, 0, z, ry); });
  // Les deux feuilles et le stylo
  const pied = new Builder(); for (const s of [-1, 1]) pied.add('box', '#fbf8ee', s * .78, H + .03, .42, 1.12, .02, .78, s * -.1); scene.add(pied.mesh());
  const feuilles: (T.Mesh | null)[] = [null, null], stylo = new Builder().add('box', '#1d2125', 0, 0, 0, .06, .05, .5).add('box', '#d8b24a', 0, 0, .2, .062, .052, .08).mesh(); poser(scene, stylo, 0, H + .06, .5);
  const lampe = new T.PointLight('#ffd9a0', 34, 13, 1.7); lampe.position.set(0, 3.7, 1); scene.add(lampe); const abat = new Builder().add('cone', e.chic ? '#2f4a40' : '#b04a34', 0, 4.15, .2, 1.1, .5, 1.1).block('#22272b', 0, 4.35, .2, .03, 1, .03).mesh(); scene.add(abat);
  let g: ReglageTable = { moi: '', lui: '', penche: 0, parle: 'lui', sorti: false }, avant = ['', ''], pk = 0, tf = 0; const saut = [1, 1];
  const ecrire = (i: 0 | 1, t: string) => { if (avant[i] === t) return; avant[i] = t; const o = feuilles[i]; if (o) { scene.remove(o); liberer(o); } if (!t) { feuilles[i] = null; return; } const c = i ? e.autres[0] : e.couleurs[0], m = textPlane(t, 1.2, .42, { bg: '#fbf8ee', fg: clair(c) ? '#1d2a22' : c }); m.rotation.set(-.5, i ? -.14 : .14, 0, 'YXZ'); m.position.set(i ? .74 : -.74, H + .22, .55); scene.add(m); feuilles[i] = m; saut[i] = 0; };
  const at: Record<string, V3> = { moi: [-1.35, H + .3, .75], lui: [1.35, H + .3, .75], joueur: [0, 3.35, -1.8] };
  return {
    scene, at, vues: { table: { t: [0, 1.75, -.3], az: 0, el: .3, p: 5.7, l: 10.5 }, fin: { t: [0, 1.9, -.9], az: 0, el: .16, p: 3.6, l: 8 } },
    regler(x) { if (x.fin && !g.fin) tf = 0; g = x; ecrire(0, x.moi); ecrire(1, x.sorti ? '—' : x.lui); },
    update(dt, t) {
      tf += dt; pk += (g.penche - pk) * Math.min(1, dt * 2.2); const c = Math.max(-1, Math.min(1, pk / 3)), [a, l, j] = gens;
      saut.forEach((s, i) => { const f = feuilles[i]; if (!f || s >= 1) return; saut[i] = Math.min(1, s + dt * 2.5); const k = 1 + Math.sin(saut[i]! * Math.PI) * .3; f.scale.setScalar(k); f.position.y = H + .22 + (k - 1) * .3; });
      stylo.position.x = -c * .55; stylo.rotation.y = c * .9 + Math.sin(t * .7) * .04;
      // Le joueur se tourne vers celui qui l'emporte, les deux autres se surveillent.
      j.tete.rotation.set(g.fin ? .2 : .05 + Math.sin(t * .8) * .03, -c * .6 + (Math.abs(c) < .25 ? Math.sin(t * .9) * .4 : Math.sin(t * .6) * .1), 0); j.g.position.x = -c * .16; j.g.rotation.y = -c * .18;
      a.tete.rotation.set(.04, -.25 + Math.sin(t * .5) * .12, 0); l.tete.rotation.set(g.sorti ? .25 : .03, (g.parle === 'lui' && !g.sorti ? .1 : .35) + Math.sin(t * .45) * .1, 0);
      const parle = g.parle === 'lui' && !g.fin && !g.sorti ? Math.max(0, Math.sin(t * 3.4)) * .35 : 0; l.bras[0].rotation.x = -.08 - parle; l.bras[1].rotation.x = g.sorti ? .15 : -.1; a.bras.forEach((q) => { q.rotation.x = -.1; });
      j.bras.forEach((q, i) => { q.rotation.x = g.fin === 'gagne' && i === 0 ? -.3 + Math.sin(t * 9) * .05 * (tf < 3 ? 1 : 0) : -.12; }); if (g.fin === 'gagne') { stylo.position.set(-.3, H + .16, -.75); } 
      gens.forEach((q, i) => { q.g.scale.y = K * (1 + Math.sin(t * 1.5 + i * 2) * .004); }); lampe.intensity = 34 + Math.sin(t * 7) * .4;
    },
    liberer() { liberer(scene); },
  };
}
