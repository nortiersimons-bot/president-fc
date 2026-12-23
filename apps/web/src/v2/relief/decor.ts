/** Les aménagements du président et le village en fête, dessinés dans le décor du club. */
import type { IdFete, ThemeFresque } from '@president-fc/engine';
import type { Obstacle } from './balade.ts';
import { Builder, C, choix, clair, glow, hasard, melange, People, T, textPlane } from './kit.ts';

type Deux = [string, string];
const toile = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const affiche = (c: HTMLCanvasElement, w: number, h: number) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, roughness: .95 })); m.receiveShadow = true; return m; };

/* ---------- Plaine de jeux ---------- */
export function plaineDeJeux(scene: T.Scene, x: number, z: number, [c1, c2]: Deux, r: () => number): { murs: Obstacle[]; update: (dt: number, t: number, jour: boolean) => void } {
  const b = new Builder().at(x, 0, z), bois = '#a5794e';
  b.block('#d9c48e', 0, .02, 0, 30, .12, 17).block(bois, 0, 0, 8.5, 30, .5, .4).block(bois, 0, 0, -8.5, 30, .5, .4).block(bois, 15, 0, 0, .4, .5, 17).block(bois, -15, 0, 0, .4, .5, 17);
  // Tour et toboggan
  for (const [a, q] of [[-11, -4], [-7, -4], [-11, 0], [-7, 0]] as const) b.block(bois, a, 0, q, .4, 6.4, .4);
  b.block(bois, -9, 2.8, -2, 4.6, .3, 4.6).add('cone', c1, -9, 7.4, -2, 7.4, 2.6, 7.4, Math.PI / 4).block(c2, -9, 3.1, -4.1, 4.2, 1.2, .2).block(c2, -11.1, 3.1, -2, .2, 1.2, 4.2);
  b.add('box', '#f0c33c', -9, 1.5, 3.4, 1.7, .2, 7.6, 0, .4).add('box', c1, -9.9, 1.8, 3.4, .2, .7, 7.6, 0, .4).add('box', c1, -8.1, 1.8, 3.4, .2, .7, 7.6, 0, .4);
  for (let i = 0; i < 5; i++) b.block('#e9e6dc', -5.6 + i * .3, .1, -2, .2, 2.8 - i * .56, 1.6);
  // Portique
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.add('box', c1, 2.5 + s * 4.6, 2.7, -3 + q * 1.1, .3, 5.6, .3, 0, -q * .38);
  b.block(c1, 2.5, 5.2, -3, 9.6, .3, .3);
  // Bac à sable, jeu à ressort, bancs
  b.block(bois, 10.5, .1, 3.6, 6.4, .5, 6.4).block('#ecd79c', 10.5, .2, 3.6, 5.8, .5, 5.8).add('cone', '#ecd79c', 11.4, 1.1, 2.6, 2, 1.2, 2, .4).block('#c92b2b', 9.4, .7, 4.4, .6, .6, .6);
  b.add('cyl', '#444', 10.8, .5, -4.6, .5, .8, .5).block('#3f8fc4', 10.8, .9, -4.6, 1, 1.1, 2.4).block('#3f8fc4', 10.8, 1.9, -5.4, .8, 1, .7);
  for (const a of [-3, 4]) b.block(bois, a, .5, 7, 3.6, .25, 1).block(bois, a, .8, 7.5, 3.6, .9, .2).block('#444', a - 1.4, 0, 7, .2, .5, .9).block('#444', a + 1.4, 0, 7, .2, .5, .9);
  scene.add(b.mesh());
  const sieges = [0, 1].map((i) => { const g = new T.Group(), q = new Builder(); q.block('#2b3640', 0, -4.2, 0, 1.3, .16, .6).block('#8b949c', -.6, -4.2, 0, .05, 4.2, .05).block('#8b949c', .6, -4.2, 0, .05, 4.2, .05); g.add(q.mesh()); g.position.set(x + .6 + i * 3.8, 5.2, z - 3); scene.add(g); return g; });
  const gens = new People(9, r); scene.add(gens.g);
  gens.a.forEach((p, i) => { gens.dress(i, { shirt: choix([c1, '#f0c33c', '#d9534a', '#4b9ad1', '#7fbf6a', '#e8e2d0'], r), shorts: '#39424c' }); p.taille = i < 7 ? .55 + r() * .12 : 1; p.x = x + (r() - .5) * 24; p.z = z + (r() - .5) * 12; });
  return {
    murs: [{ x: x - 9, z: z - 1, w: 6, d: 12, h: 8 }, { x: x + 2.5, z: z - 3, w: 10, d: 2.6, h: 5 }],
    update(dt, t, jour) {
      sieges.forEach((s, i) => { s.rotation.x = jour ? Math.sin(t * 2 + i * 1.7) * .55 : 0; });
      gens.a.forEach((p, i) => {
        p.on = jour; if (!jour) return;
        if (i > 6) { p.x = x - 3 + (i - 7) * 7; p.z = z + 5.8; p.h = Math.PI; p.v = 0; return; }
        if (i < 2) { p.x = x + .6 + i * 3.8; p.z = z - 3 + Math.sin(t * 2 + i * 1.7) * 2.2; p.y = 1.1 + Math.abs(Math.sin(t * 2 + i * 1.7)) * .7; p.h = 0; p.v = 0; return; }
        if (p.wait > 0) { p.wait -= dt; p.v = 0; return; }
        if (p.tx === undefined) { p.tx = x + (r() - .5) * 26; p.tz = z + 1 + r() * 6; }
        const dx = p.tx - p.x, dz = p.tz! - p.z, d = Math.hypot(dx, dz), v = 5.5;
        if (d < .4) { delete p.tx; p.wait = r() * 2.5; return; }
        p.x += (dx / d) * v * dt; p.z += (dz / d) * v * dt; p.h = Math.atan2(dx, dz); p.v = v;
      });
      gens.update(t);
    },
  };
}

/* ---------- Terrasse ---------- */
export function terrasse(b: Builder, x: number, z: number, t: { tables: number; parasols: boolean; barbecue: boolean }, [c1, c2]: Deux): Obstacle[] {
  const murs: Obstacle[] = [];
  b.block('#b08a5c', x + 4, .05, z + 5.6, 15, .14, 18);
  for (let i = 0; i < t.tables; i++) {
    const a = x + (i % 2) * 7.4, q = z + Math.floor(i / 2) * 5.6;
    b.block(C.wood, a, .95, q, 3.4, .2, 1.7).block(C.wood, a, 0, q, .3, 1, 1.2).block('#9a7048', a, .5, q + 1.5, 3.4, .16, .6).block('#9a7048', a, .5, q - 1.5, 3.4, .16, .6);
    for (const s of [-1, 1]) b.block('#444', a + s * 1.3, 0, q + 1.5, .16, .5, .5).block('#444', a + s * 1.3, 0, q - 1.5, .16, .5, .5).add('cyl', '#e8b23a', a + s * .8, 1.35, q + .2 * s, .22, .4, .22);
    if (t.parasols) b.block('#e9e6dc', a, 1, q, .16, 3.8, .16).add('cone', i % 2 ? '#f4efe2' : c1, a, 5, q, 6, 1.5, 6, Math.PI / 4);
    murs.push({ x: a, z: q, w: 3.4, d: 3.6, h: t.parasols ? 5 : 1 });
  }
  if (t.barbecue) {
    const a = x + 3.7, q = z + 13.6;
    b.block('#2b2f33', a, .9, q, 3.2, .9, 1.6).block('#8b949c', a, 1.8, q, 3, .08, 1.5).block('#2b2f33', a - 1.3, 0, q, .2, 1, 1.3).block('#2b2f33', a + 1.3, 0, q, .2, 1, 1.3).block('#e0762b', a, 1.62, q, 2.8, .14, 1.3);
    for (let i = 0; i < 6; i++) b.block(i % 2 ? '#8a4a2c' : '#a5562f', a - 1.1 + i * .44, 1.88, q + (i % 3 - 1) * .35, .32, .14, .5);
    b.block('#6d757c', a + 2.6, 0, q, 1.2, 1.2, 1.2);
    murs.push({ x: a, z: q, w: 5, d: 2, h: 2 });
  }
  return murs;
}

/* ---------- Fresque ---------- */
export function dessinFresque(theme: ThemeFresque, nom: string, [c1, c2]: Deux, l: number, h: number, graine: number): HTMLCanvasElement {
  const H = 256, W = Math.round((H * l) / h), c = toile(W, H), x = c.getContext('2d')!, r = hasard(graine + 31), encre = clair(c1) ? '#1b2a22' : '#fff';
  const trait = clair(c2) ? '#1b2a22' : '#fff';
  x.fillStyle = theme === 'village' ? '#f2a65a' : c1; x.fillRect(0, 0, W, H);
  if (theme === 'ecusson') {
    x.fillStyle = c2; x.globalAlpha = .55; for (let i = -H; i < W; i += 90) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + 38, H); x.lineTo(i + 38 + H, 0); x.lineTo(i + H, 0); x.fill(); } x.globalAlpha = 1;
    const m = W / 2; x.beginPath(); x.moveTo(m - 78, 22); x.lineTo(m + 78, 22); x.lineTo(m + 78, 130); x.quadraticCurveTo(m + 70, 205, m, 240); x.quadraticCurveTo(m - 70, 205, m - 78, 130); x.closePath(); x.fillStyle = c1; x.fill(); x.lineWidth = 11; x.strokeStyle = '#f7f3e8'; x.stroke();
    x.fillStyle = encre; x.textAlign = 'center'; x.font = "800 96px 'Barlow Condensed',sans-serif"; x.fillText(nom.split(/\s+/).map((s) => s[0]).join('').slice(0, 3).toUpperCase(), m, 142);
  } else if (theme === 'joueurs') {
    x.fillStyle = melange(c1, '#ffffff', .22); x.beginPath(); x.arc(W / 2, H * 1.1, H * 1.15, 0, 7); x.fill();
    const n = Math.max(7, Math.min(11, Math.round(W / 74)));
    for (let i = 0; i < n; i++) {
      const a = ((i + .5) * W) / n, t = 1 + (i % 2) * .1, y = 60 + (i % 3) * 7;
      x.fillStyle = choix(C.skin, r); x.beginPath(); x.arc(a, y, 17 * t, 0, 7); x.fill(); x.fillStyle = choix(C.hair, r); x.beginPath(); x.arc(a, y - 4, 18 * t, Math.PI, 0); x.fill();
      x.fillStyle = c2; x.fillRect(a - 25 * t, y + 19, 50 * t, 74); x.fillStyle = c1; x.fillRect(a - 7, y + 19, 14, 74); x.fillStyle = '#f7f3e8'; x.fillRect(a - 22 * t, y + 93, 44 * t, 32);
      x.fillStyle = c2; x.fillRect(a - 18, y + 125, 13, 60); x.fillRect(a + 5, y + 125, 13, 60);
    }
  } else if (theme === 'village') {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5b3f6b'); g.addColorStop(.5, '#e0764f'); g.addColorStop(1, '#f7c873'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#ffe9a8'; x.beginPath(); x.arc(W * .3, H * .62, 46, 0, 7); x.fill();
    x.fillStyle = '#2c2438'; for (let a = -10; a < W; a += 46 + r() * 20) { const w = 42 + r() * 18, q = H * .62 + r() * 26; x.fillRect(a, q, w, H); x.beginPath(); x.moveTo(a - 6, q); x.lineTo(a + w / 2, q - 30); x.lineTo(a + w + 6, q); x.fill(); }
    x.fillRect(W * .64, 70, 44, H); x.beginPath(); x.moveTo(W * .64 - 8, 72); x.lineTo(W * .64 + 22, 4); x.lineTo(W * .64 + 52, 72); x.fill();
    x.fillStyle = '#ffd86b'; for (let i = 0; i < 26; i++) x.fillRect(r() * W, H * .74 + r() * 40, 7, 9);
    x.fillStyle = c1; x.fillRect(0, H - 34, W, 34); x.fillStyle = c2; x.fillRect(0, H - 40, W, 6);
  } else {
    for (let k = 0; k < 4; k++) for (let i = 0; i < W / 40; i++) {
      const a = i * 40 + (k % 2) * 20, y = 74 + k * 48, bras = r() < .45;
      x.fillStyle = [c1, c2, '#20262e', '#f7f3e8'][Math.floor(r() * 4)]!; x.fillRect(a - 14, y + 13, 29, 50);
      x.fillStyle = choix(C.skin, r); x.beginPath(); x.arc(a, y, 13, 0, 7); x.fill();
      if (bras) { x.strokeStyle = choix(C.skin, r); x.lineWidth = 8; x.beginPath(); x.moveTo(a - 12, y + 20); x.lineTo(a - 22, y - 24); x.moveTo(a + 13, y + 20); x.lineTo(a + 22, y - 24); x.stroke(); x.fillStyle = c2; x.fillRect(a - 28, y - 36, 56, 13); x.fillStyle = trait === '#fff' ? '#fff' : c1; x.fillRect(a - 8, y - 36, 16, 13); }
    }
  }
  if (theme !== 'ecusson') { x.textAlign = 'center'; x.font = "800 40px 'Barlow Condensed',sans-serif"; x.lineWidth = 9; x.strokeStyle = '#12211b'; x.lineJoin = 'round'; const y = theme === 'village' ? H - 5 : H - 14; x.strokeText(nom.toUpperCase(), W / 2, y, W * .94); x.fillStyle = '#fff'; x.fillText(nom.toUpperCase(), W / 2, y, W * .94); }
  // La peinture vit : coulures et briques.
  x.globalAlpha = .1; x.fillStyle = '#000'; for (let y = 0; y < H; y += 13) x.fillRect(0, y, W, 1.5); for (let i = 0; i < 40; i++) x.fillRect(r() * W, r() * H, 2, 8 + r() * 26);
  return c;
}
export function fresque(scene: T.Scene, theme: ThemeFresque, nom: string, club: Deux, graine: number, ou: { x: number; y: number; z: number; ry: number; l: number; h: number }): void {
  const m = affiche(dessinFresque(theme, nom, club, ou.l, ou.h, graine), ou.l, ou.h); m.position.set(ou.x, ou.y, ou.z); m.rotation.y = ou.ry; scene.add(m);
}

/* ---------- Le nom du club dans les sièges ---------- */
/** Pour chaque rang (du bas vers le haut), les sièges de la seconde couleur. */
export function sieges(motif: string, texte: string | null, rangs: number, n: number): Uint8Array[] {
  const l = Array.from({ length: rangs }, (_, i) => { const u = new Uint8Array(n); for (let k = 0; k < n; k++) u[k] = motif === 'rangs' ? +(i % 5 === 4) : motif === 'bandes' ? +(Math.floor(k / 8) % 2 === 1) : motif === 'damier' ? +((Math.floor(k / 6) + Math.floor(i / 3)) % 2 === 1) : 0; return u; });
  if (texte && rangs >= 8) {
    const h = Math.min(rangs - 2, 14), c = toile(n, h), x = c.getContext('2d', { willReadFrequently: true })!; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
    let s = h * 1.28; x.font = `800 ${s}px 'Barlow Condensed',sans-serif`; const w = x.measureText(texte).width; if (w > n - 6) { s *= (n - 6) / w; x.font = `800 ${s}px 'Barlow Condensed',sans-serif`; }
    x.fillText(texte, n / 2, h * .54);
    const d = x.getImageData(0, 0, n, h).data, bas = Math.floor((rangs - h) / 2);
    for (let i = 0; i < h; i++) for (let k = 0; k < n; k++) l[bas + h - 1 - i]![k] = d[(i * n + k) * 4 + 3]! > 110 ? 1 : 0;
  }
  return l;
}

/* ---------- Le village en fête ---------- */
export function fete(scene: T.Scene, id: IdFete, x: number, z: number, club: Deux, nomClub: string, stand: boolean, r: () => number): { update: (dt: number, t: number, jour: boolean) => void } {
  const b = new Builder(), w = new Builder(), [c1, c2] = club, VIFS = ['#e0483e', '#f0c33c', '#3f8fc4', '#5fae4b', '#b05bb5', '#f08a1c'], anime: ((dt: number, t: number) => void)[] = [];
  const echoppe = (a: number, q: number, c: string, d: string, toit = 'cone') => {
    b.block('#8a6240', a, 0, q, 5.4, 1.4, 3).block('#f3efe4', a, 1.4, q - 1.3, 5.4, 2.2, .2); for (const s of [-1, 1]) b.block('#e9e6dc', a + s * 2.5, 0, q + 1.3, .2, 3.7, .2);
    if (toit === 'cone') for (let i = 0; i < 6; i++) b.add('box', i % 2 ? c : d, a - 2.5 + i, 3.9, q + .3, 1, .16, 4.2, 0, .16);
    else b.add('prism', '#eef3f6', a, 3.6, q, 6.2, 1.8, 4.6).block('#8a6240', a, 3.4, q, 5.8, .3, 4);
    w.block('#fff', a, 2.2, q - 1.16, 3.6, .7, .06);
  };
  for (let i = 0; i < 28; i++) w.add('ball', '#ffdf9a', x - 17 + i * 1.26, 6.2 - Math.sin((i % 7) / 7 * Math.PI) * 1.1, z + 9, .42, .42, .42);
  for (let i = 0; i <= 4; i++) b.block(C.wood, x - 17 + i * 8.8, 0, z + 9, .25, 6.4, .25);
  const tourne = (g: T.Object3D, v: number, axe: 'y' | 'z') => { anime.push((dt) => { g.rotation[axe] += v * dt; }); };
  if (id === 'kermesse') {
    // Grande roue
    const g = new T.Group(), q = new Builder(), nac: T.Mesh[] = [];
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; q.add('box', '#f3efe4', Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0, 8.4, .22, .22, 0, 0, a).add('box', '#e0483e', Math.cos(a + .314) * 8.1, Math.sin(a + .314) * 8.1, 0, .26, 5.2, .26, 0, 0, a + .314); }
    g.add(q.mesh()); g.position.set(x - 10, 10.6, z - 1); scene.add(g); tourne(g, .22, 'z');
    for (let i = 0; i < 10; i++) { const k = new Builder(); k.block(VIFS[i % 6]!, 0, -1.8, 0, 1.7, 1.1, 1.5).add('cone', VIFS[(i + 2) % 6]!, 0, .1, 0, 2.3, .7, 2.3, .785); const m = k.mesh(); scene.add(m); nac.push(m); }
    anime.push(() => nac.forEach((m, i) => { const a = g.rotation.z + (i / 10) * Math.PI * 2; m.position.set(x - 10 + Math.cos(a) * 8.4, 10.6 + Math.sin(a) * 8.4, z - 1); }));
    for (const s of [-1, 1]) for (const e of [-1, 1]) b.add('box', '#3f8fc4', x - 10 + s * 2.4, 5.3, z - 1 + e * 1.4, .4, 11.4, .4, 0, 0, s * .42);
    // Manège
    const m = new T.Group(), k = new Builder(); k.add('cyl', '#f3efe4', 0, .4, 0, 8.4, .5, 8.4).add('cyl', '#f0c33c', 0, 2.4, 0, .8, 4, .8).add('hex', '#e0483e', 0, 4.4, 0, 9, .5, 9).add('cone', '#f0c33c', 0, 5.7, 0, 8.6, 2.2, 8.6);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; k.block('#e9e6dc', Math.cos(a) * 3.2, .6, Math.sin(a) * 3.2, .12, 3.8, .12).add('box', VIFS[i]!, Math.cos(a) * 3.2, 2, Math.sin(a) * 3.2, .7, .8, 1.7, -a); }
    m.add(k.mesh()); m.position.set(x + 3, 0, z); scene.add(m); tourne(m, .55, 'y');
    echoppe(x + 11.5, z + 3, '#e0483e', '#f3efe4'); echoppe(x + 11.5, z - 4, '#3f8fc4', '#f3efe4');
  } else if (id === 'carnaval') {
    for (let i = 0; i < 3; i++) {
      const g = new T.Group(), k = new Builder(), c = VIFS[i * 2]!;
      k.block('#5a5148', 0, .7, 0, 8, .5, 4).block(c, 0, 1.2, 0, 8, 1.3, 4.1).block(VIFS[i * 2 + 1]!, 0, 1.7, 0, 8.1, .3, 4.2); for (const a of [-2.8, 2.8]) for (const e of [-1, 1]) k.add('cyl', '#222', a, .6, e * 2, 1.2, .3, 1.2, 0, Math.PI / 2);
      if (i === 0) k.add('sph', '#f0c8a0', 0, 5, 0, 4.4, 4.6, 4).add('ball', '#e0483e', 1.9, 4.9, 1.2, 1.1, 1.1, 1.1).add('cone', '#3f8fc4', 0, 8.4, 0, 3.4, 3.4, 3.4).add('ball', '#1d1a18', 1.6, 5.8, .4, .6, .6, .6);
      else if (i === 1) k.add('sph', '#5fae4b', 0, 4, 0, 5.6, 3.4, 3).add('sph', '#5fae4b', 3.2, 6, 0, 2.4, 2.2, 2.2).add('cone', '#f0c33c', -1, 6.2, 0, 1.6, 1.8, .6).add('cone', '#f0c33c', .8, 6.2, 0, 1.6, 1.8, .6).add('ball', '#fff', 3.9, 6.5, .8, .6, .6, .6);
      else k.add('ball', '#f7f3e8', 0, 4.6, 0, 4, 4, 4).add('hex', '#1d1a18', 0, 4.6, 1.75, 1.4, .9, 1.4, 0, Math.PI / 2).add('hex', '#1d1a18', 1.8, 5, 0, 1.2, .9, 1.2, 0, 0, Math.PI / 2).add('cone', '#f0c33c', 0, 7.4, 0, 2.6, 1.6, 2.6);
      g.add(k.mesh()); g.position.set(x - 14 + i * 13, 0, z - 1); scene.add(g); anime.push((_d, t) => { g.position.x = x - 16 + ((i * 12.5 + t * .8) % 36); g.position.y = Math.abs(Math.sin(t * 2.2 + i)) * .16; g.rotation.z = Math.sin(t * 1.4 + i) * .02; });
    }
    const N = 160, conf = new T.InstancedMesh(new T.PlaneGeometry(.45, .3), new T.MeshBasicMaterial({ side: T.DoubleSide }), N), o = new T.Object3D(), col = new T.Color(), P = Array.from({ length: N }, (_, i) => { conf.setColorAt(i, col.set(VIFS[i % 6]!)); return [x - 18 + r() * 36, r() * 11, z - 5 + r() * 12, r() * 6] as const; });
    conf.frustumCulled = false; scene.add(conf);
    anime.push((_d, t) => { P.forEach(([a, y, q, f], i) => { o.position.set(a + Math.sin(t + f), 11 - ((11 - y + t * 1.6) % 11), q); o.rotation.set(t * 2 + f, t + f, 0); o.updateMatrix(); conf.setMatrixAt(i, o.matrix); }); conf.instanceMatrix.needsUpdate = true; });
  } else {
    for (let i = 0; i < 4; i++) echoppe(x - 14 + i * 7.6 + (i > 1 ? 4 : 0), z - 3 + (i % 2) * 1.2, '', '', 'chalet');
    b.block('#6a4c33', x + .8, 0, z, 1, 2, 1); for (let i = 0; i < 4; i++) b.add('cone', i % 2 ? '#2f5a38' : '#366840', x + .8, 3.4 + i * 2.4, z, 8 - i * 1.7, 4, 8 - i * 1.7, i * .4);
    for (let i = 0; i < 46; i++) { const h = i / 46, a = i * 2.4, q = 3.6 * (1 - h) + .3; w.add('ball', '#fff', x + .8 + Math.cos(a) * q, 2.4 + h * 9.4, z + Math.sin(a) * q, .42, .42, .42); }
    w.add('rock', '#fff', x + .8, 13, z, 1.5, 1.5, 1.5);
  }
  if (stand) { echoppe(x + 17, z + 5, c1, c2); const t = textPlane(nomClub.toUpperCase(), 5.4, 1, { bg: c1, fg: clair(c1) ? '#1d2a22' : '#fff' }); t.position.set(x + 17, 4.9, z + 7.5); scene.add(t); }
  scene.add(b.mesh(), w.mesh(glow, false));
  const gens = new People(26, r); scene.add(gens.g);
  gens.a.forEach((p, i) => { gens.dress(i, { shirt: id === 'carnaval' ? choix(VIFS, r) : stand && i % 4 === 0 ? c1 : choix(['#e8e2d0', '#41566b', '#5a6b4a', '#8a6b45', '#a0573f'], r), shorts: id === 'carnaval' ? choix(VIFS, r) : '#2c3440' }); p.x = x - 16 + r() * 34; p.z = z + 3 + r() * 7; if (i % 5 === 0) p.taille = .62; });
  return {
    update(dt, t, jour) {
      for (const f of anime) f(jour ? dt : 0, t);
      gens.a.forEach((p) => {
        p.on = jour; if (!jour) return; if (p.wait > 0) { p.wait -= dt; p.v = 0; return; }
        if (p.tx === undefined) { p.tx = x - 17 + r() * 36; p.tz = z + 4 + r() * 6; }
        const dx = p.tx - p.x, dz = p.tz! - p.z, d = Math.hypot(dx, dz); if (d < .4) { delete p.tx; p.wait = 1 + r() * 6; p.h = Math.PI; return; }
        p.x += (dx / d) * 3 * dt; p.z += (dz / d) * 3 * dt; p.h = Math.atan2(dx, dz); p.v = 3;
      });
      gens.update(t);
    },
  };
}
