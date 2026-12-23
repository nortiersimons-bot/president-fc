/** La fan-zone : une place devant le stade, cinq emplacements, et les gens qui passent d'un stand à l'autre avant d'entrer. */
import type { Meteo, PlanZone, Stand } from '@president-fc/engine';
import { Builder, C, clair, clamp, goTo, hasard, liberer, melange, People, T, textPlane, type V3, type Vue } from './kit.ts';
import { poser } from './salles.ts';

export interface EtatPlace { graine: number; couleurs: [string, string]; club: string; pro: boolean; meteo: Meteo }
export interface MondePlace { scene: T.Scene; at: Record<string, V3>; vues: Record<string, Vue>; plan: (p: PlanZone) => void; foule: (part: number, sens: number) => void; update: (dt: number, t: number) => void; liberer: () => void }

/** Les cinq emplacements : x, z et orientation (la vitrine regarde la place). */
const LIEUX: [number, number, number][] = [[-6.1, -4.6, .5], [0, -6.4, 0], [6.1, -4.6, -.5], [-6.6, 2.1, 1.25], [6.6, 2.1, -1.25]];
const NOMS: Record<Stand, string> = { bar: 'BAR', musique: 'MUSIQUE', jeux: 'JEUX', frites: 'FRITES', burger: 'BURGERS', gaufres: 'GAUFRES' };
const TEINTE: Partial<Record<Stand, [string, string]>> = { frites: ['#f2c230', '#c8372d'], burger: ['#2d4a3e', '#f3efe4'], gaufres: ['#e79ab0', '#6b3f2a'] };
const GENS = 64;

export function creerPlace(e: EtatPlace): MondePlace {
  const scene = new T.Scene(), b = new Builder(), r = hasard(e.graine), [c1, c2] = e.couleurs, gris = e.meteo === 'pluie' || e.meteo === 'neige', ciel = gris ? '#8d9aa3' : e.meteo === 'soleil' ? '#a9d3e6' : '#b7ccd6';
  scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 45, 100);
  const sol = new T.HemisphereLight('#eaf3f7', '#5c6b48', gris ? 1.25 : 1.5), jour = new T.DirectionalLight(gris ? '#dfe7ec' : '#fff0d2', gris ? 1.1 : 2.7); jour.position.set(-14, 22, 16); jour.castShadow = true; jour.shadow.mapSize.set(1024, 1024); Object.assign(jour.shadow.camera, { left: -18, right: 18, top: 18, bottom: -16, far: 60 }); scene.add(sol, jour);
  const pave = e.pro ? '#a7a59c' : '#c1ab84', neige = e.meteo === 'neige';
  b.block(neige ? '#e9eef0' : '#6a9a4a', 0, -.3, 0, 120, .2, 90).block(gris ? melange(pave, '#4a4a4a', .25) : pave, 0, -.1, .5, 24, .1, 22);
  for (let i = 0; i < 9; i++) b.block(melange(pave, '#000', .12), -12 + i * 3, 0, .5, .06, .012, 22);
  // Le stade derrière, sa grille et son nom
  const H = e.pro ? 10 : 4.6; b.block(melange(c1, '#1a1a1a', .15), -11, 0, -13, 16, H, 2).block(melange(c1, '#1a1a1a', .15), 11, 0, -13, 16, H, 2).block(c2, -11, H * .62, -11.95, 16, .5, .06).block(c2, 11, H * .62, -11.95, 16, .5, .06).block('#454b57', 0, H, -13, 40, .35, 3.4);
  for (let i = 0; i < 9; i++) b.block('#3a4148', -2.6 + i * .65, 0, -12.6, .07, 2.6, .07); b.block('#3a4148', 0, 2.55, -12.6, 5.4, .1, .1);
  for (const [x, z, k] of [[-13.5, -4, 1], [13.6, -7, 1.2], [-14, 6, .9], [14, 5, 1.05], [-16, -9, 1.3]] as const) b.add('cyl', C.wood, x, 1.1 * k, z, .4, 2.4 * k, .4).add('ball', neige ? '#dfe7e4' : C.leaf[Math.floor(r() * 4)]!, x, 3.4 * k, z, 3.2 * k, 3 * k, 3.2 * k);
  // Tables hautes au milieu
  const TABLES: [number, number][] = [[-2.3, -.7], [2.3, -.6], [0, 2.3]];
  for (const [x, z] of TABLES) b.add('cyl', '#efe9da', x, 1.12, z, 1.05, .08, 1.05).add('cyl', '#5a6066', x, .56, z, .12, 1.12, .12).add('cyl', c1, x, 1.2, z, .16, .2, .16).add('cyl', c2, x + .25, 1.2, z + .12, .16, .2, .16);
  // Les guirlandes, d'un mât à l'autre
  for (const [x, z] of [[-9.5, -8.6], [9.5, -8.6], [-9.5, 6], [9.5, 6]] as const) b.add('cyl', '#5a6066', x, 2.6, z, .14, 5.2, .14);
  const fil = (x0: number, z0: number, x1: number, z1: number) => { for (let i = 1; i < 14; i++) { const k = i / 14, y = 5.1 - Math.sin(k * Math.PI) * .9; b.add('box', [c1, c2, '#f3efe4'][i % 3]!, x0 + (x1 - x0) * k, y - .2, z0 + (z1 - z0) * k, .38, .4, .03, 0, 0, Math.PI / 4); } };
  fil(-9.5, -8.6, 9.5, -8.6); fil(-9.5, -8.6, -9.5, 6); fil(9.5, -8.6, 9.5, 6);
  scene.add(b.mesh());
  poser(scene, textPlane(e.club.toUpperCase(), e.pro ? 9 : 5.6, e.pro ? 1.6 : 1, { bg: c1, fg: clair(c1) ? '#16201a' : '#fff' }), 0, H + (e.pro ? .9 : .65), -11.2);

  // Les emplacements vides, tracés au sol
  const vides = LIEUX.map(([x, z, ry]) => { const m = new Builder(); for (const [a, c, w, d] of [[0, -1.2, 3.8, .1], [0, 1.2, 3.8, .1], [-1.9, 0, .1, 2.4], [1.9, 0, .1, 2.4]] as const) m.block('#fdfbf2', a, .01, c, w, .02, d); return poser(scene, m.mesh(), x, 0, z, ry); });
  const enseigne = (g: T.Group, s: Stand, bg: string, y: number, z: number, w = 2.4) => { const t = textPlane(NOMS[s], w, .5, { bg, fg: clair(bg) ? '#16201a' : '#fff' }); t.position.set(0, y, z); g.add(t); };
  const batir = (s: Stand): T.Group => {
    const g = new T.Group(), m = new Builder(), t = TEINTE[s];
    if (t) {
      const [a, z] = t;
      m.block(a, 0, .55, -.2, 3.7, 2.15, 1.8).block(z, 0, 2.7, -.2, 3.8, .14, 1.9).block(z, 0, .55, .72, 3.7, .3, .04).block('#20262b', -.2, 1.35, .72, 2.5, .95, .05).block('#f6d98a', -.2, 1.42, .74, 2.35, .8, .03).block('#efe9da', -.2, 1.22, .95, 2.6, .08, .5);
      m.add('box', z, -.2, 2.5, 1.15, 2.7, .06, .95, 0, .28).block('#33404f', -1.88, 1.2, -.2, .06, .9, 1.4); for (const x of [-1.2, 1.2]) for (const w of [-1, .6]) m.add('cyl', '#22272b', x, .36, w, .72, .24, .72, 0, Math.PI / 2);
      if (s === 'frites') { m.add('cone', '#c8372d', 0, 3.1, -.2, .9, .75, .9, 0, Math.PI); for (let i = 0; i < 6; i++) m.add('box', '#f6d043', -.25 + i * .1, 3.62 + (i % 2) * .12, -.2, .09, .7, .09, 0, 0, (i - 2.5) * .08); }
      else if (s === 'burger') m.add('cyl', '#d99a4a', 0, 2.95, -.2, 1.2, .22, 1.2).add('cyl', '#6a3a22', 0, 3.12, -.2, 1.25, .16, 1.25).add('cyl', '#6fae46', 0, 3.24, -.2, 1.35, .08, 1.35).add('ball', '#dfa251', 0, 3.34, -.2, 1.2, .7, 1.2);
      else { m.add('box', '#d99a4a', 0, 3.4, -.2, 1.2, 1.2, .24, 0, 0, .12); for (let i = -1; i < 2; i++) m.add('box', '#a9672c', i * .34, 3.4, -.06, .07, 1.05, .03, 0, 0, .12).add('box', '#a9672c', 0, 3.4 + i * .34, -.06, 1.05, .07, .03, 0, 0, .12); }
      enseigne(g, s, z, 2.98, .78, 1.9);
    } else if (s === 'bar') {
      for (const x of [-1.8, 1.8]) for (const z of [-1, 1]) m.block('#e9ece8', x, 0, z, .09, 2.5, .09);
      for (let i = 0; i < 6; i++) m.add('box', i % 2 ? c2 : c1, -1.55 + i * .62, 2.62, 0, .62, .1, 2.4); m.block(melange(c1, '#1c120a', .1), 0, 0, .6, 3.5, 1.05, .6).block('#8a6240', 0, 1.05, .62, 3.7, .1, .8).add('cyl', '#c9ced2', -.9, 1.4, .5, .14, .6, .14).add('cyl', '#c9ced2', -.55, 1.4, .5, .14, .6, .14);
      for (let i = 0; i < 7; i++) m.add('cyl', '#f0c04a', .1 + i * .22, 1.24, .6 + (i % 2) * .16, .15, .26, .15); enseigne(g, s, c1, 2.95, 1.22);
    } else if (s === 'musique') {
      m.block('#5a4030', 0, 0, 0, 3.8, .45, 2.4).block('#2b3036', 0, .45, -1.1, 3.8, 2.6, .08); for (const x of [-1.55, 1.55]) m.block('#1b1f23', x, .45, .4, .65, 1.6, .6).add('cyl', '#4a5157', x, 1.55, .72, .42, .06, .42, 0, Math.PI / 2).add('cyl', '#4a5157', x, .95, .72, .52, .06, .52, 0, Math.PI / 2);
      if (e.pro) m.block('#20262b', 0, .45, .15, 1.7, .95, .6).add('cyl', '#8b949c', -.4, 1.43, .15, .5, .05, .5).add('cyl', '#8b949c', .4, 1.43, .15, .5, .05, .5); else m.add('cyl', c1, 0, .95, -.45, .95, .6, .95).add('cyl', '#f3efe4', 0, 1.27, -.45, .97, .05, .97);
      enseigne(g, s, c2, 3.3, -1, 2.6);
    } else {
      m.block('#e2574a', 0, 0, 0, 3.6, .5, 2.6).block('#f2c230', 0, .5, -1.15, 3.6, 1.7, .4); for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.1]) m.add('cyl', '#4a8fd0', x, 1.15, z, .55, 1.6, .55).add('cone', '#e2574a', x, 2.3, z, .8, .8, .8);
      m.block('#fff', -.8, .5, -.9, .08, 1.2, .08).block('#fff', .8, .5, -.9, .08, 1.2, .08).block('#fff', 0, 1.65, -.9, 1.7, .08, .08).add('ball', '#fff', .3, .72, .5, .34, .34, .34); enseigne(g, s, '#4a8fd0', 2.6, -.9);
    }
    g.add(m.mesh()); return g;
  };
  const stands = LIEUX.map(() => new Map<Stand, T.Group>()); let actuel: PlanZone = [null, null, null, null, null];
  const nes = LIEUX.map(() => 1);
  const plan = (p: PlanZone) => p.slice(0, 5).forEach((s, i) => {
    if (s === actuel[i]) return; const l = stands[i]!; for (const g of l.values()) g.visible = false; vides[i]!.visible = !s; actuel = actuel.map((x, k) => (k === i ? s : x));
    if (!s) return; let g = l.get(s); if (!g) { g = batir(s); const [x, z, ry] = LIEUX[i]!; poser(scene, g, x, 0, z, ry); l.set(s, g); } g.visible = true; nes[i] = 0;
  });

  // Trois musiciens, et le public
  const troupe = new People(3, r, 1.15), gens = new People(GENS, r, 1.18); scene.add(troupe.g, gens.g); troupe.a.forEach((_, i) => troupe.dress(i, { shirt: i % 2 ? c2 : c1, shorts: '#22303a' }));
  const buts = gens.a.map((q, i) => { gens.dress(i, { shirt: r() < .5 ? c1 : r() < .3 ? c2 : ['#33404f', '#8a4a3a', '#5b6b7b', '#3d5a45', '#c9b28a'][Math.floor(r() * 5)]!, shorts: ['#2b3442', '#4a4236', '#33404f'][Math.floor(r() * 3)]! }); q.taille = i % 7 === 3 ? .66 : 1; return { x: 0, z: 0, ou: -1, sorti: false }; });
  let part = 0, sens = 1;
  const devant = (k: number, i: number): [number, number] => { const [x, z, ry] = LIEUX[k]!, d = 1.9 + (i % 4) * .75, l = ((i * 7) % 5 - 2) * .62; return [x + Math.sin(ry) * d + Math.cos(ry) * l, z + Math.cos(ry) * d - Math.sin(ry) * l]; };
  const libre = (i: number): [number, number] => { const [x, z] = TABLES[i % 3]!, a = i * 1.9; return [x + Math.cos(a) * 1.05, z + Math.sin(a) * 1.05]; };
  return {
    scene, at: Object.fromEntries(LIEUX.map(([x, z], i) => [`l${i}`, [x, z < 0 ? 4.1 : 3.4, z] as V3])),
    vues: { place: { t: [0, .6, -2], az: 0, el: .5, p: 19, l: 32 }, film: { t: [0, 1, -2.4], az: .22, el: .3, p: 14.5, l: 27 } },
    plan, foule(x, s) { part = x; sens = s; },
    update(dt, t) {
      const actifs = actuel.flatMap((s, i) => (s ? [i] : [])), veut = actifs.length ? Math.round(clamp(part / .6) * GENS) : 0;
      nes.forEach((n, i) => { if (n >= 1) return; nes[i] = Math.min(1, n + dt * 3); const g = actuel[i] ? stands[i]!.get(actuel[i]!) : null; g?.scale.setScalar(.6 + .4 * nes[i]! + Math.sin(nes[i]! * Math.PI) * .12); });
      gens.a.forEach((q, i) => {
        const o = buts[i]!, la = i < veut;
        if (la && (!q.on || o.sorti)) { if (!q.on) { q.on = true; q.x = i % 2 ? 13 : -13; q.z = 7 + r() * 4; } o.sorti = false; o.ou = -1; }
        if (!q.on) return;
        if (!la && !o.sorti) { o.sorti = true; [o.x, o.z] = sens < 0 ? [(r() - .5) * 4, -12] : [i % 2 ? 14 : -14, 9]; }
        if (o.sorti) { q.up = 0; if (goTo(q, o.x, o.z, 4.5, dt)) q.on = false; return; }
        if (o.ou < 0 || (o.ou < 5 && !actuel[o.ou])) { o.ou = i % 4 === 0 ? 5 : actifs[i % actifs.length]!; [o.x, o.z] = o.ou === 5 ? libre(i) : devant(o.ou, i); q.wait = 4 + r() * 7; }
        if (goTo(q, o.x, o.z, 3.2, dt)) { const [cx, cz] = o.ou === 5 ? TABLES[i % 3]! : LIEUX[o.ou]!; q.h = Math.atan2(cx - q.x, cz - q.z); q.up = actuel[o.ou] === 'musique' && Math.sin(t * .9 + i) > .1 ? 1 : 0; q.wait -= dt; if (q.wait < 0) { o.ou = (i + Math.floor(t)) % 3 === 0 ? 5 : actifs[Math.floor(r() * actifs.length)]!; [o.x, o.z] = o.ou === 5 ? libre(i) : devant(o.ou, i); q.wait = 5 + r() * 8; } } else q.up = 0;
      });
      const k = actuel.indexOf('musique'); troupe.a.forEach((q, i) => { q.on = k >= 0 && (!e.pro || i === 0); if (!q.on) return; const [x, z, ry] = LIEUX[k]!, d = e.pro ? -.45 : .35, l = e.pro ? 0 : (i - 1) * .8; q.x = x + Math.sin(ry) * d + Math.cos(ry) * l; q.z = z + Math.cos(ry) * d - Math.sin(ry) * l; q.y = .45; q.h = ry; q.up = Math.sin(t * 3 + i * 2) > .4 ? 1 : 0; });
      gens.update(t); troupe.update(t);
    },
    liberer() { liberer(scene); },
  };
}
