/** Un coin d'herbe sous le soleil : le décor de tout ce qui se passe dehors avec les enfants. */
import { Builder, C, hasard, melange, T } from './kit.ts';

export function plaine(graine: number, { ciel = '#bfe0ee', portee = 12, sol = true }: { ciel?: string; portee?: number; sol?: boolean } = {}) {
  const scene = new T.Scene(), b = new Builder(), r = hasard(graine); scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 26, 62); scene.add(new T.HemisphereLight('#f4fbff', '#5f7a45', 1.7));
  const s = new T.DirectionalLight('#fff0cf', 2.9); s.position.set(-8, 13, 9); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -portee, right: portee, top: portee, bottom: -portee, near: 1, far: 42 }); s.shadow.normalBias = .04; scene.add(s);
  if (sol) for (let i = 0; i < 16; i++) b.block(i % 2 ? '#6fae4f' : '#66a448', 0, -.1, -18 + i * 2, 70, .1, 2);
  return { scene, b, r };
}
export const but = (b: Builder, x: number, z: number, ry: number, l = 2.6, h = 1.5) => { b.at(x, 0, z, ry); for (const s of [-1, 1]) b.block('#fbfbf6', s * l / 2, 0, 0, .09, h, .09).block('#dfe6e2', s * l / 2, 0, -.55, .04, h * .8, .04); b.block('#fbfbf6', 0, h - .05, 0, l + .1, .09, .09); for (let i = 1; i < 8; i++) b.block('#dfe6e2', -l / 2 + (i * l) / 8, 0, -.55, .02, h * .8, .02); for (let i = 1; i < 4; i++) b.block('#dfe6e2', 0, i * h * .22, -.55, l, .02, .02); b.at(); };
export const haie = (b: Builder, r: () => number, z: number, l = 20) => { for (let x = -l; x <= l; x += 2.7) b.add('ball', C.leaf[Math.floor(r() * 4)]!, x, 1.7, z - r() * 1.6, 3.3, 3.8 + r(), 3); };
export const MANTEAUX = ['#7a4c5e', '#4b6a7d', '#8a7a4a', '#5e7a5a', '#a0644a', '#3f4c5e'];
/** Une couleur d'équipe qui se voit sur l'herbe, différente de la première. */
export const adverse = ([c1]: [string, string]) => { const k = new T.Color(c1), h = { h: 0, s: 0, l: 0 }; k.getHSL(h); return h.s > .3 && h.h > .05 && h.h < .2 ? '#2f5fa8' : melange('#f0c33c', '#ffffff', .1); };
