/** Outils de dessin en relief : formes simples colorées par sommet, foule, personnages, caméra. */
import { traduire } from '../pays.ts';
import * as T from 'three';

export { T };
export type V3 = [number, number, number];

export const C = {
  white: '#f3efe4', brick: '#a4573f', brick2: '#8d4a38', roof: '#454b57', roof2: '#7a3b30', concrete: '#b9b4a6', concrete2: '#938f84',
  wood: '#8a6240', steel: '#8b949c', road: '#55575a', path: '#c4b48f',
  leaf: ['#4f7a35', '#5f8a3c', '#3f6a33', '#74933f'], skin: ['#f0c8a0', '#e0ab7e', '#b97e52', '#7d5033', '#5a3826'], hair: ['#2a1d15', '#4a3020', '#7b5a34', '#1b1918', '#b08a4c'],
};
/** Tirage stable : le même club est toujours dessiné de la même façon. */
export function hasard(graine: number): () => number {
  let s = (Math.abs(Math.floor(graine)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const choix = <X>(a: readonly X[], r: () => number): X => a[Math.floor(r() * a.length)]!;
export const melange = (a: string, b: string, t: number) => `#${new T.Color(a).lerp(new T.Color(b), t).getHexString()}`;
export const clair = (c: string) => { const k = new T.Color(c); return k.r * 0.3 + k.g * 0.59 + k.b * 0.11 > 0.45; };

const box = new T.BoxGeometry(1, 1, 1).toNonIndexed();
const flat = (g: T.BufferGeometry) => { const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); return h; };
// Toit à deux pans, base 1x1, hauteur 1, faîte selon x.
const prism = (() => {
  const p = [[-.5, 0, .5], [.5, 0, .5], [.5, 1, 0], [-.5, 0, .5], [.5, 1, 0], [-.5, 1, 0], [.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, 0], [.5, 0, -.5], [-.5, 1, 0], [.5, 1, 0],
    [.5, 0, .5], [.5, 0, -.5], [.5, 1, 0], [-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, 0]];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3));
  g.computeVertexNormals();
  return g;
})();
const FORMES = {
  box, prism, cone: flat(new T.ConeGeometry(.5, 1, 4)), cyl: flat(new T.CylinderGeometry(.5, .5, 1, 10)), ball: flat(new T.IcosahedronGeometry(.5, 1)),
  sph: new T.SphereGeometry(.5, 14, 10).toNonIndexed(), hex: flat(new T.CylinderGeometry(.5, .5, 1, 6)), rock: flat(new T.IcosahedronGeometry(.5, 0)),
};
export type Forme = keyof typeof FORMES;

export const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
/** Fenêtres et enseignes : éclairées le soir. */
export const glow = new T.MeshStandardMaterial({ color: '#6d8796', roughness: .3, emissive: '#ffc46b', emissiveIntensity: 0 });
export const lamp = new T.MeshStandardMaterial({ color: '#e8ecee', emissive: '#fff6dc', emissiveIntensity: 0 });

/** Assemble beaucoup de formes en un seul maillage. */
export class Builder {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  m = new T.Matrix4();
  at(x = 0, y = 0, z = 0, ry = 0): this {
    this.m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(1, 1, 1));
    return this;
  }
  add(forme: Forme, color: string, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rx = 0, rz = 0): this {
    const g = FORMES[forme];
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), new T.Vector3(w, h, d)).premultiply(this.m);
    const nm = new T.Matrix3().getNormalMatrix(m), c = new T.Color(color), v = new T.Vector3();
    const P = g.getAttribute('position'), N = g.getAttribute('normal');
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  /** Boîte posée au sol (y = base). */
  block(color: string, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0): this { return this.add('box', color, x, y + h / 2, z, w, h, d, ry); }
  mesh(mat: T.Material = solid, shadow = true): T.Mesh {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    const o = new T.Mesh(g, mat);
    o.castShadow = shadow;
    o.receiveShadow = true;
    return o;
  }
}

export function textPlane(text: string, w: number, h: number, { bg = '#fff', fg = '#fff', px = 96 }: { bg?: string; fg?: string; px?: number } = {}): T.Mesh {
  text = traduire(text);
  const c = document.createElement('canvas');
  c.height = px;
  c.width = Math.round((px * w) / h);
  const x = c.getContext('2d')!;
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = px * .74;
  x.font = `700 ${s}px 'Barlow Condensed', sans-serif`;
  const tw = x.measureText(text).width;
  if (tw > c.width * .9) { s *= (c.width * .9) / tw; x.font = `700 ${s}px 'Barlow Condensed', sans-serif`; }
  x.fillText(text, c.width / 2, c.height * .54);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .7, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .12 }));
}

/** Public assis ou debout : saute sur un but, dans le shader (rien à recalculer). */
export const crowdU = { uT: { value: 0 }, uJump: { value: 0 } };
const crowdMat = new T.MeshStandardMaterial({ roughness: .9 });
crowdMat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, crowdU);
  s.vertexShader = 'uniform float uT;uniform float uJump;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float ph = instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7;
  transformed.y += abs(sin(uT*7.+ph))*uJump*.9 + sin(uT*1.6+ph)*.04;`);
};
export interface Foule { g: T.Group; total: number; fill: (n: number) => void }
export function crowd(places: T.Vector3[], club: [string, string], r: () => number, S = 1.45): Foule {
  const spots = places.map((p) => [r(), p] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const body = new T.InstancedMesh(new T.BoxGeometry(.5, .75, .34), crowdMat, spots.length);
  const head = new T.InstancedMesh(new T.IcosahedronGeometry(.21, 0), crowdMat, spots.length);
  const m = new T.Matrix4(), col = new T.Color();
  const pal = [club[0], club[0], club[0], club[1], '#33404f', '#20262e', '#5b6b7b', '#8a7a5c', '#3d5a45'];
  spots.forEach((p, i) => {
    m.makeScale(S, S, S).setPosition(p.x, p.y + .45 * S, p.z);
    body.setMatrixAt(i, m); body.setColorAt(i, col.set(choix(pal, r)));
    m.setPosition(p.x, p.y + 1.02 * S, p.z);
    head.setMatrixAt(i, m); head.setColorAt(i, col.set(r() < .2 ? club[0] : choix(C.skin, r)));
  });
  body.castShadow = spots.length < 1500;
  body.frustumCulled = head.frustumCulled = false;
  const g = new T.Group();
  g.add(body, head);
  const fill = (n: number) => { body.count = head.count = Math.round(clamp(n, 0, spots.length)); };
  fill(0);
  return { g, total: spots.length, fill };
}

export interface Perso { x: number; y: number; z: number; h: number; v: number; ph: number; on: boolean; up: number; tx?: number; tz?: number; wait: number; leg: number; path: [number, number][]; dive: number; /** Échelle de la personne (1 : adulte). */ taille?: number }
export interface Tenue { shirt?: string; shorts?: string; skin?: string; hair?: string; socks?: string }

/** Personnages animés (joueurs, bénévoles, public qui marche). */
export class People {
  a: Perso[];
  g = new T.Group();
  private torso; private hips; private head; private hair; private legs; private arms;
  private b = new T.Matrix4(); private m = new T.Matrix4(); private q = new T.Quaternion(); private e = new T.Euler();
  private v = new T.Vector3(); private s = new T.Vector3(); private one = new T.Vector3(1, 1, 1);
  private yeux: T.InstancedMesh | null = null;
  /** `visage` : des yeux, pour les gens vus de près. */
  constructor(n: number, private r: () => number, private S = 1.9, visage = false) {
    this.a = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, h: 0, v: 0, ph: r() * 6, on: false, up: 0, wait: 0, leg: 0, path: [], dive: 0 }));
    const M = (g: T.BufferGeometry, k = n) => {
      const o = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: .85 }), k);
      o.castShadow = true; o.frustumCulled = false;
      for (let i = 0; i < k; i++) o.setColorAt(i, new T.Color('#fff'));
      return o;
    };
    const limb = (w: number, h: number) => new T.BoxGeometry(w, h, w * 1.15).translate(0, -h / 2, 0);
    this.torso = M(new T.BoxGeometry(.5, .62, .28));
    this.hips = M(new T.BoxGeometry(.46, .26, .3));
    this.head = M(new T.IcosahedronGeometry(.19, 1));
    this.hair = M(new T.SphereGeometry(.205, 8, 5, 0, 6.3, 0, 1.5));
    this.legs = M(limb(.17, .78), n * 2);
    this.arms = M(limb(.13, .58), n * 2);
    this.g.add(this.torso, this.hips, this.head, this.hair, this.legs, this.arms);
    if (visage) { this.yeux = M(new T.BoxGeometry(.045, .06, .03), n * 2); for (let i = 0; i < n * 2; i++) this.yeux.setColorAt(i, new T.Color('#1d1a18')); this.yeux.castShadow = false; this.g.add(this.yeux); }
  }
  dress(i: number, t: Tenue = {}): Perso {
    const shirt = t.shirt ?? '#667', shorts = t.shorts ?? '#334', c = new T.Color();
    this.torso.setColorAt(i, c.set(shirt)); this.hips.setColorAt(i, c.set(shorts));
    this.head.setColorAt(i, c.set(t.skin ?? choix(C.skin, this.r))); this.hair.setColorAt(i, c.set(t.hair ?? choix(C.hair, this.r)));
    for (const k of [0, 1]) { this.legs.setColorAt(i * 2 + k, c.set(t.socks ?? shorts)); this.arms.setColorAt(i * 2 + k, c.set(shirt)); }
    for (const o of this.tous()) o.instanceColor!.needsUpdate = true;
    return this.a[i]!;
  }
  private tous() { return [this.torso, this.hips, this.head, this.hair, this.legs, this.arms]; }
  private put(o: T.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0) {
    this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(rx, 0, 0)), this.one).premultiply(this.b);
    o.setMatrixAt(i, this.m);
  }
  update(t: number) {
    this.a.forEach((p, i) => {
      const S = p.on ? this.S * (p.taille ?? 1) : 0, sw = Math.min(p.v / 5, 1.1) * .85, w = Math.sin(t * (5 + p.v * .75) + p.ph) * sw;
      const bob = Math.abs(w) * .06 + (p.up ? Math.abs(Math.sin(t * 7 + p.ph)) * .5 : 0);
      this.b.compose(this.v.set(p.x, p.y, p.z), this.q.setFromEuler(this.e.set(0, p.h, 0)), this.s.set(S, S, S));
      this.put(this.torso, i, 0, 1.24 + bob, 0, p.v * .02); this.put(this.hips, i, 0, .85 + bob, 0);
      this.put(this.head, i, 0, 1.74 + bob, .02); this.put(this.hair, i, 0, 1.76 + bob, 0);
      if (this.yeux) { this.put(this.yeux, i * 2, -.07, 1.73 + bob, .2); this.put(this.yeux, i * 2 + 1, .07, 1.73 + bob, .2); }
      this.put(this.legs, i * 2, -.13, .8 + bob, 0, w); this.put(this.legs, i * 2 + 1, .13, .8 + bob, 0, -w);
      this.put(this.arms, i * 2, -.33, 1.5 + bob, 0, p.up ? 2.9 : -w); this.put(this.arms, i * 2 + 1, .33, 1.5 + bob, 0, p.up ? 2.9 : w);
    });
    for (const o of this.tous()) o.instanceMatrix.needsUpdate = true;
    if (this.yeux) this.yeux.instanceMatrix.needsUpdate = true;
  }
}

/** Point de vue : cible, azimut, élévation, largeur visible (m) en portrait et en paysage. */
export interface Vue { t: V3; az: number; el: number; p: number; l: number; /** Ouverture de l'objectif (degrés) : large pour se promener, serrée pour la maquette. */ f?: number }

/** Caméra de maquette. */
export class Rig {
  t = new T.Vector3(); az = .6; el = .7; w = 150; off: [number, number] = [0, 0]; dist = 200; f = 26;
  private goal: { a: { t: T.Vector3; az: number; el: number; w: number }; b: { t: T.Vector3; az: number; el: number; w: number }; k: number; d: number } | null = null;
  constructor(public cam: T.PerspectiveCamera) {}
  get vole() { return !!this.goal; }
  width(v: Vue) { return this.cam.aspect < 1 ? v.p : v.l; }
  set(v: Vue) { this.t.set(...v.t); this.az = v.az; this.el = v.el; this.w = this.width(v); this.f = v.f ?? 26; this.goal = null; }
  fly(v: Vue, d = 1.4) {
    if (!d) { this.set(v); return; }
    this.f = v.f ?? 26;
    this.goal = { a: { t: this.t.clone(), az: this.az, el: this.el, w: this.w }, b: { t: new T.Vector3(...v.t), az: v.az, el: v.el, w: this.width(v) }, k: 0, d };
  }
  update(dt: number, W: number, H: number, pad: [number, number]) {
    if (this.goal) {
      const g = this.goal, k = smooth(g.k = Math.min(1, g.k + dt / g.d));
      this.t.lerpVectors(g.a.t, g.b.t, k); this.az = lerp(g.a.az, g.b.az, k); this.el = lerp(g.a.el, g.b.el, k); this.w = lerp(g.a.w, g.b.w, k);
      if (g.k >= 1) this.goal = null;
    }
    this.off[0] = lerp(this.off[0], pad[0], Math.min(1, dt * 6)); this.off[1] = lerp(this.off[1], pad[1], Math.min(1, dt * 6));
    const c = this.cam;
    c.aspect = W / H; c.fov = this.f;
    const d = this.dist = this.w / 2 / (Math.tan((c.fov * Math.PI) / 360) * c.aspect), ce = Math.cos(this.el);
    c.position.set(this.t.x + Math.sin(this.az) * ce * d, this.t.y + Math.sin(this.el) * d, this.t.z + Math.cos(this.az) * ce * d);
    c.lookAt(this.t);
    c.near = this.f > 40 ? .6 : Math.max(.5, d * .25); c.far = d + 900;
    c.setViewOffset(W, H, this.off[0] / 2, this.off[1] / 2, W, H);
    c.updateProjectionMatrix();
  }
}

/** Libère la mémoire de la carte graphique (sauf les matières et formes partagées). */
export function liberer(o: T.Object3D) {
  const partages = new Set<unknown>([solid, glow, lamp, crowdMat]);
  o.traverse((x) => {
    const m = x as T.Mesh;
    if (!m.isMesh && !(x as T.LineSegments).isLineSegments) return;
    m.geometry.dispose();
    if (x instanceof T.InstancedMesh) x.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (!partages.has(mat)) { (mat as T.MeshStandardMaterial).map?.dispose(); mat.dispose(); }
  });
}

export function goTo(p: Perso, tx: number, tz: number, sp: number, dt: number): boolean {
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
  if (d < .35) { p.v = 0; return true; }
  const st = Math.min(sp * dt, d);
  p.x += (dx / d) * st; p.z += (dz / d) * st; p.h = Math.atan2(dx, dz); p.v = sp;
  return false;
}
