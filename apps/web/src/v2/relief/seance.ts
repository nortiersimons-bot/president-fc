/** L'entraînement du soir : chacun à son allure sur le second terrain. */
import type { Allure, Seance } from '@president-fc/engine';
import { Builder, goTo, People, T, type Perso, type V3 } from './kit.ts';

export interface JoueurSeance3D { id: string; allure: Allure; peau: string; cheveux: string }
export interface SeanceRelief {
  actif: boolean;
  lancer: (type: Seance, l: JoueurSeance3D[], couleurs: [string, string], coach: { peau: string; cheveux: string }) => void;
  arreter: () => void;
  tete: (id: string) => V3 | null;
  update: (dt: number, t: number) => void;
}
const VITESSE: Record<Allure, number> = { fort: 1.22, normal: 1, traine: .5, soin: .3 };

export function creerSeance(scene: T.Scene, X: number, Z: number, r: () => number): SeanceRelief {
  let monde: People | null = null, liste: JoueurSeance3D[] = [], type: Seance = 'physique', actifs: number[] = [], porteur = 0, prochain = 0;
  let decor: T.Mesh | null = null; const ballons: T.Mesh[] = [], phases: number[] = [];
  const MAX = 34, PER: [number, number][] = [[-20, -26], [20, -26], [20, 26], [-20, 26]], tour = 2 * (40 + 52);
  const surTour = (s: number): [number, number] => { let k = ((s % tour) + tour) % tour; for (let i = 0; i < 4; i++) { const a = PER[i]!, b = PER[(i + 1) % 4]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (k <= l) return [a[0] + ((b[0] - a[0]) * k) / l, a[1] + ((b[1] - a[1]) * k) / l]; k -= l; } return PER[0]!; };
  const balles = (n: number) => { while (ballons.length < n) { const m = new T.Mesh(new T.IcosahedronGeometry(.42, 1), new T.MeshStandardMaterial({ color: '#f7f6f0', roughness: .6 })); m.castShadow = true; scene.add(m); ballons.push(m); } ballons.forEach((m, i) => { m.visible = i < n; m.position.set(X, .5, Z); }); };
  const vers = (p: Perso, x: number, z: number, v: number, dt: number) => goTo(p, X + x, Z + z, v, dt);
  const rouler = (m: T.Mesh, x: number, z: number, v: number, dt: number) => { const dx = x - m.position.x, dz = z - m.position.z, d = Math.hypot(dx, dz), s = Math.min(d, v * dt); if (d > .05) { m.position.x += (dx / d) * s; m.position.z += (dz / d) * s; m.rotation.x += s; } return d < .7; };
  const api: SeanceRelief = {
    actif: false,
    lancer(ty, l, [c1, c2], coach) {
      if (!monde) { monde = new People(MAX, r, 1.9, true); scene.add(monde.g); }
      type = ty; liste = l.slice(0, MAX - 1); actifs = liste.flatMap((x, i) => (x.allure === 'soin' ? [] : [i])); api.actif = true; monde.g.visible = true;
      if (decor) { scene.remove(decor); decor.geometry.dispose(); }
      const b = new Builder().at(X, 0, Z), plot = (x: number, z: number) => b.add('cone', '#f08a1c', x, .5, z, .9, 1, .9);
      if (ty === 'physique') { for (let i = 0; i < 16; i++) plot(...surTour((i / 16) * tour)); for (let i = 0; i < 5; i++) b.block('#f0c33c', -4 + i * 2.4, .7, -4, 1.8, .12, .12).block('#f0c33c', -4.8 + i * 2.4, 0, -4, .12, .8, .12).block('#f0c33c', -3.2 + i * 2.4, 0, -4, .12, .8, .12); }
      else if (ty === 'technique') for (let i = 0; i < 6; i++) { plot(-22, -20 + i * 8); plot(22, -20 + i * 8); }
      else if (ty === 'tactique') { b.block('#e9e6dc', 24, 0, -8, .2, 3.4, .2).block('#e9e6dc', 24, 0, -4, .2, 3.4, .2).block('#2f6b45', 24, 1.5, -6, .2, 2.4, 4.4); for (const [x, z] of [[-14, -20], [14, -20], [-14, 20], [14, 20]] as const) plot(x, z); }
      decor = b.mesh(); scene.add(decor);
      liste.forEach((j, i) => {
        const k = actifs.indexOf(i), p = monde!.dress(i, { shirt: ty === 'opposition' && k % 2 ? '#e8e03c' : j.allure === 'soin' ? '#2f3f56' : c1, shorts: j.allure === 'soin' ? '#2f3f56' : c2, skin: j.peau, hair: j.cheveux });
        p.on = true; p.wait = 0; p.path = []; phases[i] = r() * 6; [p.x, p.z] = [X + (r() - .5) * 30, Z + (r() - .5) * 40];
        if (ty === 'physique' && k >= 0) { p.leg = 0; phases[i] = (j.allure === 'fort' ? 26 : j.allure === 'normal' ? 14 : 0) - (k % 7) * 1.8; [p.x, p.z] = surTour(phases[i]!).map((v, q) => v + (q ? Z : X)) as [number, number]; }
      });
      for (let i = liste.length; i < MAX; i++) monde.a[i]!.on = false;
      const c = monde.dress(MAX - 1, { shirt: '#20262e', shorts: '#20262e', skin: coach.peau, hair: coach.cheveux }); Object.assign(c, { on: true, x: X + 9, z: Z - 9, v: 0 });
      balles(ty === 'technique' ? Math.ceil(actifs.length / 2) : ty === 'opposition' ? 1 : 0); porteur = 0; prochain = 1;
    },
    arreter() { api.actif = false; if (monde) monde.g.visible = false; if (decor) { scene.remove(decor); decor.geometry.dispose(); decor = null; } for (const m of ballons) m.visible = false; },
    tete(id) { const i = liste.findIndex((x) => x.id === id), p = monde?.a[i]; return i >= 0 && p?.on ? [p.x, 4.4, p.z] : null; },
    update(dt, t) {
      if (!api.actif || !monde) return;
      const A = monde.a, n = actifs.length;
      liste.forEach((j, i) => {
        const p = A[i]!, k = actifs.indexOf(i), v = VITESSE[j.allure]; p.up = 0;
        if (k < 0) { const s = Math.sin(t * .12 + phases[i]!) * 20; if (i % 2) vers(p, 27.5, s, 2.4, dt); else { vers(p, 26, -14 + i, 4, dt); if (!p.v) p.h = -Math.PI / 2; } return; }
        if (p.wait > 0) { p.wait -= dt; p.v = 0; return; }
        if (type === 'physique') {
          phases[i]! += 8.6 * v * dt; const [x, z] = surTour(phases[i]!); vers(p, x + ((k % 3) - 1) * 1.7, z, 10.5 * v, dt);
          if (j.allure === 'traine' && r() < dt * .12) p.wait = 2 + r() * 3; // il s'arrête, les mains sur les genoux
        } else if (type === 'technique') {
          const duo = Math.floor(k / 2), cote = k % 2 ? 1 : -1, x = cote * 7 + (duo % 2 ? 10 : -10) * 1, z = -26 + Math.floor(duo / 2) * 9.5;
          vers(p, x + Math.sin(t * 1.4 * v + phases[i]!) * 1.4 * v, z + Math.cos(t * v + phases[i]!) * v, 5 * v, dt); p.h = cote > 0 ? -Math.PI / 2 : Math.PI / 2;
          const m = ballons[duo], q = A[actifs[duo * 2 + 1 - (k % 2)] ?? actifs[k]!]!;
          if (m && (phases[1000 + duo] ?? 0) % 2 === (k % 2)) { if (rouler(m, p.x - cote * 1.1, p.z, 14, dt)) { if (j.allure === 'traine' && r() < .4) { m.position.x += cote * 5; m.position.z += (r() - .5) * 5; p.wait = .4; } else if (r() < dt * 3 * v) phases[1000 + duo] = (phases[1000 + duo] ?? 0) + (q === p ? 2 : 1); } }
        } else if (type === 'tactique') {
          const L = [[0, -24], [-15, -14], [-5, -16], [5, -16], [15, -14], [-10, -3], [0, -5], [10, -3], [-13, 9], [0, 12], [13, 9]] as const, q = L[k % 11]!, dx = Math.sin((t - (1 - v) * 1.6) * .45) * 8, dz = Math.cos((t - (1 - v) * 1.6) * .3) * 6;
          if (vers(p, q[0] + dx + (k > 10 ? 2.4 : 0), q[1] + dz + (k > 10 ? 2.4 : 0), 6.5 * v, dt)) p.h = 0;
        } else if (type === 'opposition') {
          const m = ballons[0]!, eq = k % 2 ? 1 : -1, c = A[actifs[porteur % n]!]!, L = [[-13, 8], [13, 8], [0, 18], [-8, -4], [8, -4], [0, 6], [-17, -12], [17, -12], [0, -14]] as const, q = L[Math.floor(k / 2) % 9]!;
          if (k === porteur % n) vers(p, Math.sin(t * .5) * 12, -eq * 22, 8 * v, dt);
          else if (Math.hypot(m.position.x - p.x, m.position.z - p.z) < 13 && c !== p && (porteur + k) % 2) vers(p, m.position.x - X + eq, m.position.z - Z, 9 * v, dt);
          else vers(p, q[0] + (m.position.x - X) * .35, q[1] * eq + (m.position.z - Z) * .45, 7 * v, dt);
        } else { const a = (k / n) * 6.283, d = 9 + (k % 2) * 2.4; if (vers(p, Math.cos(a) * d - 3, Math.sin(a) * d + 3, 4, dt)) { p.h = Math.atan2(-Math.cos(a), -Math.sin(a)); p.up = j.allure !== 'traine' && Math.sin(t * .7) > .2 ? .01 : 0; } }
      });
      if (type === 'opposition' && n > 1) { const c = A[actifs[porteur % n]!]!, m = ballons[0]!; const pris = rouler(m, c.x + Math.sin(c.h) * 1.2, c.z + Math.cos(c.h) * 1.2, 20, dt); if (pris && (prochain -= dt) < 0) { porteur = (porteur + (r() < .8 ? 2 : 1) * (1 + Math.floor(r() * 4))) % n; prochain = .5 + r() * 1.6; } }
      const co = A[MAX - 1]!; if (vers(co, type === 'tactique' ? 18 : 7 + Math.sin(t * .2) * 5, -8 + Math.cos(t * .17) * 6, 2, dt)) co.v = 0;
      monde.update(t);
    },
  };
  return api;
}
