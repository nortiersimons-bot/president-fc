/**
 * Le moteur d'affichage : une seule surface de dessin pour tout le jeu, déplacée d'un écran à l'autre.
 * Il s'arrête quand on ne le voit pas, dessine moins souvent au repos et baisse la finesse si l'appareil peine.
 */
import { clamp, Rig, T, type V3, type Vue } from './kit.ts';
import { animationsReduites, lireReglages } from '../reglages.ts';

export interface Monde { scene: T.Scene; update: (dt: number, t: number) => void; liberer: () => void }
export interface PinDom { el: HTMLElement; at: () => V3 | null }
export interface Montage {
  hote: HTMLElement;
  monde: Monde;
  vue: Vue;
  pins: () => PinDom[];
  /** Le match se dessine à pleine cadence, le reste plus calmement. */
  vif?: boolean;
  /** Recentrage (pixels) quand un panneau couvre une partie de la scène. */
  marge?: () => [number, number];
  /** La caméra suit quelque chose (ballon). */
  suivre?: (rig: Rig, dt: number) => void;
}
export interface Prise { voler: (v: Vue, d?: number) => void; changer: (m: Partial<Montage>) => void; demonter: () => void }

let renderer: T.WebGLRenderer | null = null, rig: Rig | null = null, observateur: ResizeObserver | null = null;
const pile: Montage[] = [];
let actif: Montage | null = null, visible = true, W = 1, H = 1, avant = 0, temps = 0, image = 0, boucle = 0, cumul = 0, mesures = 0, finesse = 1, palier = 0, repos = 0;

function initialiser(): T.WebGLRenderer {
  if (renderer) return renderer;
  const c = document.createElement('canvas');
  c.className = 'relief-vue'; c.setAttribute('aria-hidden', 'true');
  const leger = lireReglages().relief === 'leger';
  renderer = new T.WebGLRenderer({ canvas: c, antialias: !leger, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = !leger; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  finesse = leger ? 1 : Math.min(1.75, window.devicePixelRatio || 1);
  if (leger) palier = 3;
  rig = new Rig(new T.PerspectiveCamera(26, 1, 1, 1200));
  gestes(c);
  observateur = new ResizeObserver(mesurer);
  document.addEventListener('visibilitychange', reveiller);
  return renderer;
}
const voir = new IntersectionObserver((l) => { for (const x of l) if (actif && x.target === actif.hote) { visible = x.isIntersecting; if (visible) reveiller(); } });

function mesurer() {
  if (!actif || !renderer) return;
  const b = actif.hote.getBoundingClientRect();
  W = Math.max(1, Math.round(b.width)); H = Math.max(1, Math.round(b.height));
  renderer.setPixelRatio(finesse); renderer.setSize(W, H, false);
  rig!.cam.aspect = W / H;
}
function gestes(c: HTMLCanvasElement) {
  const doigts = new Map<number, { x: number; y: number }>();
  let ecart = 0;
  c.addEventListener('pointerdown', (e) => { doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (e.pointerType === 'mouse') c.setPointerCapture(e.pointerId); ecart = 0; });
  c.addEventListener('pointermove', (e) => {
    const d = doigts.get(e.pointerId), g = rig!; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
    if (doigts.size === 1) { g.az -= dx * .006; if (e.pointerType === 'mouse') g.el = clamp(g.el + dy * .004, .2, 1.25); }
    else { const [a, b] = [...doigts.values()]; const n = Math.hypot(a!.x - b!.x, a!.y - b!.y); if (ecart) zoomer(ecart / n); ecart = n; }
    bouger();
  });
  const fin = (e: PointerEvent) => { doigts.delete(e.pointerId); ecart = 0; };
  c.addEventListener('pointerup', fin); c.addEventListener('pointercancel', fin); c.addEventListener('lostpointercapture', fin);
  // La molette fait défiler la page ; avec Ctrl (ou un pincement sur pavé tactile), elle rapproche.
  c.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoomer(Math.exp(e.deltaY * .01)); bouger(); }, { passive: false });
}
function zoomer(k: number) { if (!actif || !rig) return; const v = actif.vue, w = rig.cam.aspect < 1 ? v.p : v.l; rig.w = clamp(rig.w * k, w * .35, w * 1.5); }
const bouger = () => { repos = 0; reveiller(); };

function placer() {
  const m = actif!, cam = rig!.cam, poses: [number, number, number, number][] = [], v = new T.Vector3();
  // Les repères restent sous le bandeau de chiffres.
  const hud = m.hote.querySelector<HTMLElement>('.relief-hud'), haut = hud ? hud.offsetTop + hud.offsetHeight : 0;
  for (const p of m.pins()) {
    const a = p.at(), s = p.el.style;
    if (!a) { s.visibility = 'hidden'; continue; }
    v.set(...a).project(cam);
    const w = p.el.offsetWidth, h = p.el.offsetHeight;
    let x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H - 10;
    if (v.z > 1 || x < -20 || x > W + 20 || y < -10 || y > H + 10) { s.visibility = 'hidden'; continue; }
    x = clamp(x, w / 2 + 6, W - w / 2 - 6); y = clamp(y, haut + h + 6, H - 6);
    let ok = false;
    for (const d of [0, -1, 1, -2, 2, -3]) {
      const Y = y + d * (h + 6);
      if (Y < haut + h + 4 || Y > H - 4 || poses.some(([a0, b0, w0, h0]) => Math.abs(a0 - x) < (w0 + w) / 2 + 3 && Y > b0 - h0 - 3 && Y - h < b0 + 3)) continue;
      y = Y; ok = true; break;
    }
    s.visibility = ok ? 'visible' : 'hidden';
    if (!ok) continue;
    poses.push([x, y, w, h]);
    s.transform = `translate(${Math.round(x - w / 2)}px, ${Math.round(y - h)}px)`;
  }
}
/** L'appareil peine : moins fin, puis sans ombres, puis moins souvent. */
function alleger() {
  // Les captures automatiques gardent la pleine qualité.
  if ('reliefFixe' in window) return;
  palier++;
  if (palier === 1) finesse = Math.min(finesse, 1.1);
  else if (palier === 2) { finesse = .85; renderer!.shadowMap.enabled = false; actif!.monde.scene.traverse((o) => { const l = o as T.DirectionalLight; if (l.isDirectionalLight) l.castShadow = false; }); }
  else if (palier === 3) finesse = .6;
  mesurer();
}
function tour(now: number) {
  boucle = 0;
  if (!actif || !visible || document.hidden || !renderer) return;
  const calme = animationsReduites() && !actif.vif;
  const pas = actif.vif ? (palier > 2 ? 60 : 14) : rig!.vole ? 14 : palier > 2 ? 160 : 31;
  if (now - avant < pas) { boucle = requestAnimationFrame(tour); return; }
  const dt = Math.min(.1, avant ? (now - avant) / 1000 : .016); avant = now;
  if (!calme) temps += dt;
  repos += dt;
  const t0 = performance.now();
  actif.suivre?.(rig!, dt);
  actif.monde.update(calme ? 0 : dt, temps);
  rig!.update(dt, W, H, actif.marge?.() ?? [0, 0]);
  const brume = actif.monde.scene.fog; // la brume reste derrière le terrain, quelle que soit la distance de la caméra
  if (brume instanceof T.Fog) { brume.near = rig!.dist + 130; brume.far = rig!.dist + 620; }
  if (image++ % (actif.vif ? 2 : 6) === 0) renderer.shadowMap.needsUpdate = true;
  renderer.render(actif.monde.scene, rig!.cam);
  renderer.domElement.style.visibility = '';
  placer();
  // Mesure : temps réel entre deux images quand on veut aller vite, temps de calcul sinon.
  cumul += actif.vif ? dt * 1000 : performance.now() - t0;
  if (++mesures === 24) { const moy = cumul / 24; if (palier < 3 && moy > (actif.vif ? 34 : 24)) alleger(); mesures = 0; cumul = 0; }
  if (calme && repos > 1.2 && !rig!.vole) return;
  boucle = requestAnimationFrame(tour);
}
function reveiller() { if (!boucle && actif && !document.hidden) { avant = 0; boucle = requestAnimationFrame(tour); } }

function activer(m: Montage | null) {
  if (actif) { observateur?.unobserve(actif.hote); voir.unobserve(actif.hote); }
  actif = m;
  if (!m) { renderer?.domElement.remove(); return; }
  const r = initialiser();
  r.domElement.style.visibility = 'hidden'; // jamais l'image de la pièce précédente
  m.hote.prepend(r.domElement);
  if (palier >= 2) m.monde.scene.traverse((o) => { const l = o as T.DirectionalLight; if (l.isDirectionalLight) l.castShadow = false; });
  visible = true; image = 0; mesures = 0; cumul = 0; repos = 0;
  mesurer(); rig!.set(m.vue);
  rig!.off = m.marge?.() ?? [0, 0];
  observateur!.observe(m.hote); voir.observe(m.hote);
  reveiller();
}

export function monter(m: Montage): Prise {
  pile.push(m); activer(m);
  return {
    voler(v, d = 1.2) { m.vue = v; if (actif === m) { rig!.fly(v, animationsReduites() ? 0 : d); bouger(); } },
    changer(x) { Object.assign(m, x); bouger(); },
    demonter() { const i = pile.indexOf(m); if (i >= 0) pile.splice(i, 1); if (actif === m) activer(pile.at(-1) ?? null); },
  };
}
/** Pour les essais automatiques : nombre de triangles et palier de finesse. */
export const etatMoteur = () => ({ triangles: renderer?.info.render.triangles ?? 0, appels: renderer?.info.render.calls ?? 0, palier, W, H });
