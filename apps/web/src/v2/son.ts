/**
 * Sons du match, fabriqués à la volée (Web Audio, aucun fichier à télécharger) :
 * sifflet de l'arbitre, clameur sur un but, « oh ! » du public sur une grosse occasion.
 */
const CLE = 'pfc2-son';

export function sonActif(): boolean {
  try { return localStorage.getItem(CLE) !== 'non'; } catch { return true; }
}
export function reglerSon(oui: boolean): void {
  try { localStorage.setItem(CLE, oui ? 'oui' : 'non'); } catch { /* sans gravité */ }
}

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (!sonActif()) return null;
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Coups de sifflet (1 = faute, 2 = mi-temps, 3 = fin). */
export function sifflet(coups = 1): void {
  const c = audio();
  if (!c) return;
  for (let i = 0; i < coups; i++) {
    const t = c.currentTime + i * 0.38;
    const long = i === coups - 1 && coups > 1 ? 0.55 : 0.22;
    const o = c.createOscillator();
    const lfo = c.createOscillator();
    const lg = c.createGain();
    const g = c.createGain();
    o.type = 'square';
    o.frequency.value = 2900;
    lfo.frequency.value = 38; // le roulement de la bille
    lg.gain.value = 180;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.02);
    g.gain.setValueAtTime(0.06, t + long - 0.04);
    g.gain.linearRampToValueAtTime(0, t + long);
    o.connect(g).connect(c.destination);
    o.start(t); lfo.start(t);
    o.stop(t + long + 0.02); lfo.stop(t + long + 0.02);
  }
}

/** Bruit de foule filtré : clameur (but) ou murmure qui retombe (occasion). */
function foule(duree: number, fort: number, freq: number): void {
  const c = audio();
  if (!c) return;
  const n = Math.floor(c.sampleRate * duree);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 0.7;
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(fort, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, t + duree);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

/** Clameur d'un but : plus forte si c'est nous qui marquons. */
export function clameur(nous: boolean): void { foule(nous ? 3.2 : 1.6, nous ? 0.5 : 0.18, nous ? 900 : 600); }
/** « Ohhh » sur une grosse occasion. */
export function occasion(): void { foule(1.4, 0.16, 500); }
/** La tribune siffle : plusieurs sifflets de doigts, mal accordés. */
export function huees(): void {
  foule(2.6, 0.2, 420);
  const c = audio(); if (!c) return;
  for (let i = 0; i < 7; i++) {
    const t = c.currentTime + i * 0.27, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1500 + (i % 3) * 260, t); o.frequency.linearRampToValueAtTime(2100 + (i % 4) * 180, t + 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.06); g.gain.linearRampToValueAtTime(0, t + 0.6);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.62);
  }
}
