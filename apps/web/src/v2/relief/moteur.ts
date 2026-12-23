/**
 * Le moteur d'affichage : une seule surface de dessin pour tout le jeu, déplacée d'un écran à l'autre.
 * Il s'arrête quand on ne le voit pas, dessine moins souvent au repos et cherche la meilleure finesse que l'appareil
 * tient sans saccade. Cette finesse est retenue d'une partie à l'autre.
 */
import { clamp, Rig, T, type V3, type Vue } from './kit.ts';
import { animationsReduites, ecrireFinesse, lireFinesse, lireReglages } from '../reglages.ts';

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
  /** Un doigt posé sans glisser : le point du sol touché. */
  toucher?: (x: number, z: number) => void;
  /** Un doigt posé sur quelqu'un : la scène cherche qui. */
  viser?: (r: T.Raycaster) => void;
  /** Un doigt qui glisse sur le sol (la vue ne tourne plus) : `debut` au premier contact. */
  glisser?: (x: number, z: number, debut: boolean) => void;
}
export interface Prise { voler: (v: Vue, d?: number) => void; changer: (m: Partial<Montage>) => void; demonter: () => void }

let renderer: T.WebGLRenderer | null = null, rig: Rig | null = null, observateur: ResizeObserver | null = null;
const pile: Montage[] = [];
let actif: Montage | null = null, visible = true, W = 1, H = 1, avant = 0, temps = 0, image = 0, boucle = 0, mesures: number[] = [], finesse = 1, palier = 1, repos = 0;
/** Du plus fin au plus léger : points dessinés par pixel, et ombres ou non. */
const PALIERS = [{ f: 2.5, ombres: true }, { f: 1.75, ombres: true }, { f: 1.25, ombres: true }, { f: 1, ombres: false }, { f: .7, ombres: false }];
const DERNIER = PALIERS.length - 1;
/** Au-delà de cet écart moyen entre deux images (ms), on voit des saccades. */
const SACCADE = 26;
let tourAvant = 0, dessine = false, fluide = 0, plafond = 0, essai = false, essaiPlafond = false;
/** Palier et cadence avant d'alléger : si alléger ne change rien, le dessin n'y est pour rien. */
let origine: { palier: number; ms: number } | null = null, inutile = false;

function initialiser(): T.WebGLRenderer {
  if (renderer) return renderer;
  const c = document.createElement('canvas');
  c.className = 'relief-vue'; c.setAttribute('aria-hidden', 'true');
  const leger = lireReglages().relief === 'leger';
  renderer = new T.WebGLRenderer({ canvas: c, antialias: !leger, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = !leger; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.debug.checkShaderErrors = false; // attendre le verdict de chaque programme fige l'écran
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const su = lireFinesse();
  if (leger) palier = plafond = 3;
  else if (su) { palier = Math.min(DERNIER, su.palier); plafond = su.teste ? palier : 0; essaiPlafond = su.teste; }
  finesse = finesseDe(palier);
  rig = new Rig(new T.PerspectiveCamera(26, 1, 1, 1200));
  gestes(c);
  observateur = new ResizeObserver(mesurer);
  document.addEventListener('visibilitychange', reveiller);
  return renderer;
}
const finesseDe = (n: number) => Math.min(PALIERS[n]!.f, Math.max(1, window.devicePixelRatio || 1));
function ombres(m: Monde, oui: boolean) {
  m.scene.traverse((o) => {
    const l = o as T.DirectionalLight; if (!l.isDirectionalLight) return;
    l.userData.ombre ??= l.castShadow; l.castShadow = oui && !!l.userData.ombre;
  });
}
function changerPalier(n: number) {
  palier = Math.max(0, Math.min(DERNIER, n)); finesse = finesseDe(palier);
  if (actif) ombres(actif.monde, PALIERS[palier]!.ombres);
  if (renderer) renderer.shadowMap.needsUpdate = true;
  mesures = []; fluide = 0; image = 0;
  mesurer();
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
  let ecart = 0, tape: { x: number; y: number; t: number } | null = null;
  c.addEventListener('pointerdown', (e) => { tape = doigts.size ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp }; doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (e.pointerType === 'mouse' || actif?.glisser) c.setPointerCapture(e.pointerId); ecart = 0; if (actif?.glisser && doigts.size === 1) glisserSol(e.clientX, e.clientY, true); });
  c.addEventListener('pointermove', (e) => {
    const d = doigts.get(e.pointerId), g = rig!; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
    if (doigts.size === 1 && actif?.glisser) { glisserSol(e.clientX, e.clientY, false); return; }
    if (doigts.size === 1) { g.az -= dx * .006; tourne = performance.now(); if (e.pointerType === 'mouse' && !actif?.toucher) g.el = clamp(g.el + dy * .004, .2, 1.25); }
    else { const [a, b] = [...doigts.values()]; const n = Math.hypot(a!.x - b!.x, a!.y - b!.y); if (ecart) zoomer(ecart / n); ecart = n; }
    bouger();
  });
  const fin = (e: PointerEvent) => { doigts.delete(e.pointerId); ecart = 0; };
  c.addEventListener('pointerup', (e) => {
    if (tape && doigts.size === 1 && e.timeStamp - tape.t < 450 && Math.hypot(e.clientX - tape.x, e.clientY - tape.y) < 9) toucherSol(e.clientX, e.clientY);
    tape = null; fin(e);
  }); c.addEventListener('pointercancel', fin); c.addEventListener('lostpointercapture', fin);
  // La molette fait défiler la page ; avec Ctrl (ou un pincement sur pavé tactile), elle rapproche.
  c.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoomer(Math.exp(e.deltaY * .01)); bouger(); }, { passive: false });
}
/** Dernier geste qui a tourné la vue (ms). */
let tourne = -1e9;
export const depuisGeste = () => (performance.now() - tourne) / 1000;
function toucherSol(cx: number, cy: number) {
  if ((!actif?.toucher && !actif?.viser) || !renderer) return;
  const b = renderer.domElement.getBoundingClientRect(), rayon = new T.Raycaster(), sol = new T.Vector3();
  rayon.setFromCamera(new T.Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), rig!.cam);
  if (actif.viser) actif.viser(rayon);
  if (!actif.toucher) return;
  if (rayon.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), sol) && sol.distanceTo(rig!.t) < 400) actif.toucher(sol.x, sol.z);
}
function glisserSol(cx: number, cy: number, debut: boolean) {
  if (!actif?.glisser || !renderer) return;
  const b = renderer.domElement.getBoundingClientRect(), rayon = new T.Raycaster(), sol = new T.Vector3();
  rayon.setFromCamera(new T.Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), rig!.cam);
  if (rayon.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), sol) && sol.distanceTo(rig!.t) < 400) actif.glisser(sol.x, sol.z, debut);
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
/** L'appareil peine : moins fin, puis sans ombres, puis moins souvent. S'il est à l'aise un moment, on remonte d'un cran. */
function ajuster(ms: number) {
  // Les captures automatiques gardent la même qualité ; un essai mesure lui-même.
  if ('reliefFixe' in window || essai) return;
  if (ms > SACCADE && palier < DERNIER && !inutile) {
    origine ??= { palier, ms };
    if (palier - origine.palier >= 2 && ms > origine.ms * .88) { inutile = true; changerPalier(origine.palier); return; }
    // Le cran que l'appareil ne tient pas n'est plus essayé pendant cette visite.
    plafond = Math.max(plafond, Math.min(DERNIER, palier + 1));
    changerPalier(palier + (ms > SACCADE * 3 ? 2 : 1));
    if (!essaiPlafond && lireReglages().relief === 'auto') ecrireFinesse({ palier, teste: false });
    return;
  }
  fluide = ms < 19 ? fluide + 1 : 0;
  if (fluide >= 16 && palier > plafond && finesseDe(palier - 1) > finesse) {
    origine = null; changerPalier(palier - 1);
    if (!essaiPlafond) ecrireFinesse({ palier, teste: false });
  }
}
/** Un écran à 120 images par seconde n'en a pas besoin d'autant : au-delà de soixante, le téléphone chauffe et finit par ralentir. */
const SOIXANTE = 10.5;
/** La cadence ordinaire : un hoquet isolé (une sauvegarde, un décor qui se construit) ne fait pas perdre en finesse. */
export function cadenceTypique(l: readonly number[]): number { const t = [...l].sort((a, b) => a - b).slice(2, -4); return t.reduce((a, x) => a + x, 0) / Math.max(1, t.length); }
/** Les mondes dont la carte graphique connaît déjà toutes les matières. */
const prets = new WeakSet<Monde>(), enPreparation = new WeakSet<Monde>();
/** La carte graphique apprend les matières pendant que l'écran reste vivant ; la scène paraît quand tout est su. */
function preparer(m: Monde) {
  if (enPreparation.has(m)) return;
  enPreparation.add(m);
  const suite = () => { if (prets.has(m)) return; prets.add(m); if (actif?.monde === m) reveiller(); };
  // Un décor peut changer pendant qu'on attend : une matière jetée entre-temps n'a plus de programme, on ne l'attend plus.
  const r = renderer!, su = r.properties as unknown as { get: (x: T.Material) => { currentProgram?: { isReady: () => boolean } } };
  try {
    const reste = r.compile(m.scene, rig!.cam) as unknown as Set<T.Material>;
    const voir = () => { if (prets.has(m)) return; for (const x of reste) if (su.get(x).currentProgram?.isReady() ?? true) reste.delete(x); if (reste.size) setTimeout(voir, 10); else suite(); };
    setTimeout(voir, 10);
  } catch { suite(); return; }
  setTimeout(suite, 2500); // au pire, on l'apprend en dessinant
}
function tour(now: number) {
  boucle = 0;
  // Temps réel entre deux passages juste après un dessin : le processeur et la puce graphique comptent tous les deux.
  const passe = now - tourAvant; tourAvant = now;
  // Les toutes premières images préparent la scène : elles ne disent rien de l'appareil.
  if (dessine && passe < 400 && image > 6) mesures.push(passe);
  dessine = false;
  if (mesures.length >= 30) { const m = cadenceTypique(mesures); mesures = []; ajuster(m); }
  if (!actif || !visible || document.hidden || !renderer) return;
  if (!prets.has(actif.monde)) { preparer(actif.monde); return; }
  const calme = animationsReduites() && !actif.vif;
  const pas = actif.vif || essai ? (palier === DERNIER ? 40 : SOIXANTE) : rig!.vole ? SOIXANTE : palier === DERNIER ? 160 : palier > 2 ? 60 : 31;
  if (now - avant < pas) { boucle = requestAnimationFrame(tour); return; }
  const dt = Math.min(.1, avant ? (now - avant) / 1000 : .016); avant = now;
  if (!calme) temps += dt;
  repos += dt;
  actif.suivre?.(rig!, dt);
  actif.monde.update(calme ? 0 : dt, temps);
  rig!.update(dt, W, H, actif.marge?.() ?? [0, 0]);
  const brume = actif.monde.scene.fog; // la brume reste derrière le terrain, quelle que soit la distance de la caméra
  if (brume instanceof T.Fog) { brume.near = rig!.dist + 130; brume.far = rig!.dist + 620; }
  if (image++ % (actif.vif ? 2 : 6) === 0) renderer.shadowMap.needsUpdate = true;
  renderer.render(actif.monde.scene, rig!.cam);
  renderer.domElement.style.visibility = '';
  placer();
  dessine = true;
  if (calme && repos > 1.2 && !rig!.vole) return;
  boucle = requestAnimationFrame(tour);
}
function reveiller() { if (!boucle && actif && !document.hidden) { avant = 0; tourAvant = 0; dessine = false; boucle = requestAnimationFrame(tour); } }

function activer(m: Montage | null) {
  if (actif) { observateur?.unobserve(actif.hote); voir.unobserve(actif.hote); }
  actif = m;
  if (!m) { renderer?.domElement.remove(); return; }
  const r = initialiser();
  r.domElement.style.visibility = 'hidden'; // jamais l'image de la pièce précédente
  m.hote.prepend(r.domElement);
  ombres(m.monde, PALIERS[palier]!.ombres);
  visible = true; image = 0; mesures = []; repos = 0;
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
const attendre = (ms: number) => new Promise<void>((f) => { setTimeout(f, ms); });
/** Cadence moyenne (ms entre deux passages) pendant un moment. */
function cadence(ms: number): Promise<number> {
  return new Promise((f) => {
    let debut = 0, n = 0;
    const pas = (t: number) => { if (!debut) debut = t; else n++; if (t - debut < ms) requestAnimationFrame(pas); else f((t - debut) / Math.max(1, n)); };
    requestAnimationFrame(pas);
  });
}
export interface ResultatEssai { palier: number; images: number }
/** Essaie les finesses de la plus belle à la plus légère sur la scène affichée, et garde la première qui reste fluide. */
export async function essayer(progres: (palier: number) => void): Promise<ResultatEssai | null> {
  if (essai || !actif || !renderer) return null;
  const m = actif, depart = palier;
  essai = true;
  let ms = 0, tenu = DERNIER;
  try {
    for (let n = 0; n <= DERNIER; n++) {
      if (n && finesseDe(n) === finesseDe(n - 1) && PALIERS[n]!.ombres === PALIERS[n - 1]!.ombres) continue;
      progres(n); changerPalier(n); reveiller();
      await attendre(500);
      ms = await cadence(1300);
      // L'écran a été quitté ou l'appli mise de côté : la mesure ne vaut rien.
      if (actif !== m || document.hidden) { changerPalier(depart); return null; }
      if (ms <= 21) { tenu = n; break; }
    }
  } finally { essai = false; }
  changerPalier(tenu);
  plafond = tenu; essaiPlafond = true; origine = null; inutile = false;
  ecrireFinesse({ palier: tenu, teste: true });
  return { palier: tenu, images: Math.round(1000 / ms) };
}
/** Pour les essais automatiques : nombre de triangles et palier de finesse. */
export const etatMoteur = () => ({ triangles: renderer?.info.render.triangles ?? 0, appels: renderer?.info.render.calls ?? 0, palier, W, H });
