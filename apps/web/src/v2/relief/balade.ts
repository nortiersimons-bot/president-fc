/** Se promener dans son club : le président marche, contourne les bâtiments, et croise les gens présents à cette heure. */
import { Builder, clamp, goTo, People, type Perso, type Rig, type T, type V3 } from './kit.ts';
import { echarpe, tete, type Habit, type Traits } from './personnage.ts';

/** Emprise au sol d'un bâtiment (centre, largeur, profondeur) et sa hauteur. */
export interface Obstacle { x: number; z: number; w: number; d: number; h: number }
export interface Croise { id: string; lieu: string; de: number; a: number; haut: string; bas: string; peau: string; cheveux: string }
export interface Balade {
  actif: boolean;
  /** Des enfants s'entraînent l'après-midi. */ ecole: boolean;
  entrer: (gens: Croise[], moi: { traits: Traits; habit: Habit; couleurs: [string, string] }, h: number, ou?: [number, number]) => void;
  sortir: () => void;
  /** Une nouvelle journée commence : ce ne sont plus les mêmes personnes. */
  gens: (l: Croise[], h: number) => void;
  /** Marcher jusqu'à un point, ou jusqu'à quelqu'un (il attend). */
  aller: (x: number, z: number) => void;
  vers: (id: string) => void;
  ici: () => [number, number];
  tete: (id: string) => V3 | null;
  present: (id: string) => boolean;
  distance: (x: number, z: number) => number;
  /** Prévenu quand le président arrive devant la personne qu'il allait voir. */
  surRencontre: ((id: string) => void) | null;
  parler: (id: string | null) => void;
  camera: (rig: Rig, dt: number, touche: number) => void;
  update: (dt: number, t: number, h: number) => void;
}

const PAS = 2, MAX = 13;
type Point = [number, number];

/** Chemins à pied : une carte à petits carreaux, puis on tend la corde pour marcher droit. */
export function carteAPied(murs: Obstacle[], x0: number, x1: number, z0: number, z1: number) {
  const nx = Math.ceil((x1 - x0) / PAS), nz = Math.ceil((z1 - z0) / PAS), plein = new Uint8Array(nx * nz);
  const dedans = (x: number, z: number, m: number) => murs.some((o) => Math.abs(x - o.x) < o.w / 2 + m && Math.abs(z - o.z) < o.d / 2 + m);
  const px = (i: number) => x0 + ((i % nx) + .5) * PAS, pz = (i: number) => z0 + (Math.floor(i / nx) + .5) * PAS;
  for (let i = 0; i < plein.length; i++) if (dedans(px(i), pz(i), 1)) plein[i] = 1;
  const carreau = (x: number, z: number) => clamp(Math.floor((z - z0) / PAS), 0, nz - 1) * nx + clamp(Math.floor((x - x0) / PAS), 0, nx - 1);
  /** Le carreau libre le plus proche : un doigt posé sur un toit mène au pied du mur. */
  const libre = (x: number, z: number): number => {
    const c = carreau(x, z); if (!plein[c]) return c;
    let mieux = c, d = Infinity;
    for (let i = 0; i < plein.length; i++) if (!plein[i]) { const k = (px(i) - x) ** 2 + (pz(i) - z) ** 2; if (k < d) { d = k; mieux = i; } }
    return mieux;
  };
  const droit = (a: Point, b: Point) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let i = 1; i < n; i++) if (dedans(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, .8)) return false; return true; };
  return {
    pres: (x: number, z: number): Point => { if (!plein[carreau(x, z)] && !dedans(x, z, .9)) return [clamp(x, x0 + 1, x1 - 1), clamp(z, z0 + 1, z1 - 1)]; const i = libre(x, z); return [px(i), pz(i)]; },
    /** Points de passage de a vers b, sans le départ ; vide si on ne peut pas y aller. */
    chemin(a: Point, b: Point): Point[] {
      if (droit(a, b)) return [b];
      const dep = libre(...a), fin = libre(...b), de = new Int32Array(plein.length).fill(-1), file = [dep]; de[dep] = dep;
      for (let k = 0; k < file.length && de[fin] === -1; k++) {
        const c = file[k]!, cx = c % nx, cz = Math.floor(c / nx);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
          const X = cx + dx, Z = cz + dz, n = Z * nx + X;
          if (X < 0 || Z < 0 || X >= nx || Z >= nz || plein[n] || de[n] !== -1 || (dx && dz && (plein[cz * nx + X] || plein[Z * nx + cx]))) continue;
          de[n] = c; file.push(n);
        }
      }
      if (de[fin] === -1) return [];
      const brut: Point[] = [b]; for (let c = fin; c !== dep; c = de[c]!) brut.push([px(c), pz(c)]);
      brut.reverse();
      const l: Point[] = []; let ou = a, i = 0;
      while (i < brut.length) { let j = brut.length - 1; while (j > i && !droit(ou, brut[j]!)) j--; ou = brut[j]!; l.push(ou); i = j + 1; }
      return l;
    },
  };
}

export function creerBalade(scene: T.Scene, murs: Obstacle[], lieux: Record<string, Point[]>, entree: Point, bornes: [number, number, number, number], r: () => number): Balade {
  let carte: ReturnType<typeof carteAPied> | null = null, monde: People | null = null, liste: Croise[] = [], cible: string | null = null, parle: string | null = null, heure = 9, allure: T.Mesh | null = null;
  const places = new Map<string, Point>();
  const moi = () => monde!.a[0]!, de = (id: string) => { const i = liste.findIndex((x) => x.id === id); return i < 0 ? undefined : monde!.a[i + 1]; };
  const la = (c: Croise, h: number) => h >= c.de && h < c.a;
  const suivreChemin = (p: Perso, v: number, dt: number): boolean => { const q = p.path[0]; if (!q) { p.v = 0; return true; } if (goTo(p, q[0], q[1], v, dt)) p.path.shift(); return !p.path.length; };
  const marcher = (p: Perso, x: number, z: number) => { p.path = carte!.chemin([p.x, p.z], [x, z]); };
  const api: Balade = {
    actif: false, ecole: false, surRencontre: null,
    entrer(l, m, h, ou) {
      carte ??= carteAPied(murs, ...bornes);
      if (!monde) { monde = new People(MAX + 1, r, 1.9, true); scene.add(monde.g); }
      monde.g.visible = true; api.actif = true; cible = parle = null;
      const p = monde.dress(0, { shirt: m.habit.haut, shorts: m.habit.bas, skin: m.traits.peau, hair: m.traits.peau });
      // Sa vraie tête et son écharpe, posées sur le personnage qui marche.
      if (allure) { monde.g.remove(allure); allure.geometry.dispose(); }
      const v = new Builder(); tete(v, m.traits, 0, 1.75, .02, .43); if (m.habit.echarpe) echarpe(v, m.couleurs, .02);
      if (m.habit.type === 'costume' || m.habit.type === 'veste') v.add('box', '#f6f3ea', 0, 1.42, .145, .15, .26, .02).add('box', m.habit.type === 'costume' ? m.couleurs[0] : '#8fb0cc', 0, 1.4, .157, .06, .24, .02);
      allure = v.mesh(); monde.g.add(allure);
      [p.x, p.z] = carte.pres(...(ou ?? entree)); p.path = []; p.on = true; p.h = Math.atan2(-p.x, -p.z);
      api.gens(l, h);
    },
    sortir() { api.actif = false; if (monde) monde.g.visible = false; cible = parle = null; },
    gens(l, h) {
      liste = l.slice(0, MAX); heure = h; cible = parle = null; places.clear();
      const pris: Record<string, number> = {};
      for (let i = 0; i < MAX; i++) {
        const c = liste[i], p = monde!.a[i + 1]!; p.path = []; p.on = false; p.v = 0; p.leg = 0;
        if (!c) continue;
        monde!.dress(i + 1, { shirt: c.haut, shorts: c.bas, skin: c.peau, hair: c.cheveux });
        const n = pris[c.lieu] = (pris[c.lieu] ?? -1) + 1, ls = lieux[c.lieu] ?? [entree], q = ls[n % ls.length]!, ou = carte!.pres(q[0] + Math.floor(n / ls.length) * 3, q[1]);
        places.set(c.id, ou);
        if (la(c, h)) { [p.x, p.z] = ou; p.on = true; p.leg = 1; p.h = r() * 6; }
      }
    },
    aller(x, z) { cible = null; if (!api.actif || parle) return; marcher(moi(), ...carte!.pres(x, z)); },
    vers(id) {
      const p = de(id); if (!api.actif || !p?.on || parle) return;
      cible = id; p.path = []; // il a vu qu'on venait : il attend
      const m = moi(), d = Math.hypot(m.x - p.x, m.z - p.z) || 1;
      if (d > 3.4) marcher(m, ...carte!.pres(p.x + ((m.x - p.x) / d) * 2.6, p.z + ((m.z - p.z) / d) * 2.6));
    },
    ici: () => (monde ? [moi().x, moi().z] : entree),
    tete(id) { const p = monde && de(id); return p?.on ? [p.x, 4.3, p.z] : null; },
    present: (id) => !!monde && !!de(id)?.on,
    distance: (x, z) => (monde ? Math.hypot(moi().x - x, moi().z - z) : Infinity),
    parler(id) { parle = id; if (!id) cible = null; },
    camera(rig, dt, touche) {
      const m = moi(), k = Math.min(1, dt * 5), p = parle ? de(parle) : undefined;
      const tx = p ? (m.x + p.x) / 2 : m.x, tz = p ? (m.z + p.z) / 2 : m.z;
      rig.t.x += (tx - rig.t.x) * k; rig.t.y += ((p ? 2.6 : 2.2) - rig.t.y) * k; rig.t.z += (tz - rig.t.z) * k;
      // Derrière l'épaule quand on parle ; dans le dos quand on marche, sauf si on vient de tourner la vue au doigt.
      const vise = p ? Math.atan2(p.x - m.x, p.z - m.z) + Math.PI - .65 : m.v > 1 && touche > 2.5 ? m.h + Math.PI : null;
      if (vise !== null) { let e = (vise - rig.az) % (Math.PI * 2); if (e > Math.PI) e -= Math.PI * 2; if (e < -Math.PI) e += Math.PI * 2; rig.az += e * Math.min(1, dt * (p ? 3.2 : .9)); }
      const l = rig.cam.aspect < 1 ? (p ? 9.5 : 19) : p ? 20 : 40;
      if (p || rig.w < 12) rig.w += (l - rig.w) * k * .7;
      // On monte la caméra juste assez pour voir par-dessus un toit ou une tribune.
      let el = p ? .17 : .27;
      for (; el < 1.2; el += .08) {
        const s = Math.sin(el) * rig.dist, c = Math.cos(el) * rig.dist; let cache = false;
        for (let i = 1; i <= 14 && !cache; i++) { const f = i / 14, x = tx + Math.sin(rig.az) * c * f, y = 2 + s * f, z = tz + Math.cos(rig.az) * c * f; cache = murs.some((o) => y < o.h + 1 && Math.abs(x - o.x) < o.w / 2 + .6 && Math.abs(z - o.z) < o.d / 2 + .6); }
        if (!cache) break;
      }
      rig.el += (el - rig.el) * Math.min(1, dt * 3);
    },
    update(dt, t, h) {
      if (!api.actif || !monde) return;
      const m = moi(), avant = heure; heure = h;
      if (!parle) {
        const reste = m.path.reduce((a, q, i) => a + Math.hypot(q[0] - (i ? m.path[i - 1]![0] : m.x), q[1] - (i ? m.path[i - 1]![1] : m.z)), 0);
        suivreChemin(m, reste > 45 ? 15 : 8, dt);
      } else m.v = 0;
      liste.forEach((c, i) => {
        const p = monde!.a[i + 1]!, ou = places.get(c.id)!;
        if (la(c, h) && !p.leg) { // il arrive : on le voit venir depuis le parking
          [p.x, p.z] = carte!.pres(...entree); p.on = true; p.leg = 1; marcher(p, ...ou);
          if (h - avant > .4) { [p.x, p.z] = ou; p.path = []; }
        } else if (!la(c, h) && p.leg === 1 && parle !== c.id && cible !== c.id) { p.leg = 2; marcher(p, ...carte!.pres(...entree)); }
        if (!p.on) return;
        const d = Math.hypot(m.x - p.x, m.z - p.z);
        if (parle === c.id || cible === c.id) { p.v = 0; if (d < 14) p.h = Math.atan2(m.x - p.x, m.z - p.z); if (parle === c.id) m.h = Math.atan2(p.x - m.x, p.z - m.z); }
        else if (p.path.length) { if (suivreChemin(p, 7, dt) && p.leg === 2) { p.on = false; p.leg = 3; } }
        else if (p.leg === 1) { // quelques pas sur place, et un regard quand on passe
          p.v = 0;
          if (d < 7) p.h = Math.atan2(m.x - p.x, m.z - p.z);
          else if ((p.wait -= dt) < 0) { p.wait = 3 + r() * 7; if (r() < .5) p.path = [carte!.pres(ou[0] + (r() - .5) * 5, ou[1] + (r() - .5) * 5)]; }
        }
      });
      if (cible && !parle) { const p = de(cible); if (!p?.on) cible = null; else if (Math.hypot(m.x - p.x, m.z - p.z) < 4.2 || !m.path.length) { const id = cible; m.path = []; m.v = 0; if (Math.hypot(m.x - p.x, m.z - p.z) < 9) api.surRencontre?.(id); else cible = null; } }
      monde.update(t);
      if (allure) { const pas = Math.sin(t * (5 + m.v * .75) + m.ph) * Math.min(m.v / 5, 1.1) * .85; allure.scale.setScalar(1.9); allure.position.set(m.x, m.y + Math.abs(pas) * .06 * 1.9, m.z); allure.rotation.y = m.h; }
    },
  };
  return api;
}
