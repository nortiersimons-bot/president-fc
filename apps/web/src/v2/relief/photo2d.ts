/** La photo d'équipe dessinée à plat : au mur du clubhouse, dans le bureau et dans l'album. */
import { rangsPhoto, type PhotoEquipe } from '@president-fc/engine';

const TENUES: Record<string, [string, string]> = { costume: ['#28303d', '#28303d'], veste: ['#7b5b3d', '#33455e'], pull: ['#5e7350', '#a8946c'] };
export function dessinerPhoto(x: CanvasRenderingContext2D, L: number, H: number, f: PhotoEquipe): void {
  const [c1, c2] = f.couleurs, u = L / 100;
  const ciel = x.createLinearGradient(0, 0, 0, H * .6); ciel.addColorStop(0, '#9cc3dc'); ciel.addColorStop(1, '#dfe9e6');
  x.fillStyle = ciel; x.fillRect(0, 0, L, H);
  x.fillStyle = '#56794a'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(i * 8 * u, H * .47, (6 + (i * 7) % 5) * u, 0, 7); x.fill(); }
  x.fillStyle = '#6fa04f'; x.fillRect(0, H * .52, L, H); x.fillStyle = '#7bad5a'; for (let i = 0; i < 5; i++) x.fillRect(i * 20 * u, H * .52, 10 * u, H);
  const [bas, milieu, haut] = rangsPhoto(f.gens.length), rangs: [number, number, number][] = [[bas + milieu, haut, H * .50], [bas, milieu, H * .72], [0, bas, H * .94]], n = Math.max(haut, milieu, 5), pas = Math.min(13, 92 / n) * u, k = pas * .8;
  for (const [de, combien, y] of rangs) for (let i = 0; i < combien; i++) {
    const g = f.gens[de + i]!, X = L / 2 + (i - (combien - 1) / 2) * pas, assis = de === 0;
    const [h, b] = g.role === 'joueur' ? [c1, c2] : g.role === 'gardien' ? ['#e0b23a', '#22282b'] : g.role === 'staff' ? ['#2b3a4a', '#2b3a4a'] : g.tenue === 'training' ? [c1, '#22282b'] : TENUES[g.tenue ?? 'costume']!;
    x.strokeStyle = h; x.lineWidth = k * .22; x.lineCap = 'round';
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(X + s * k * .4, y - k * .85); if (f.pose === 'bras' && !assis) x.lineTo(X + s * k * .58, y - k * 1.85); else x.lineTo(X + s * k * .46, y - k * .15); x.stroke(); }
    x.fillStyle = h; x.beginPath(); x.roundRect(X - k * .42, y - k, k * .84, k * 1.05, k * .16); x.fill();
    x.fillStyle = b; if (assis) { x.beginPath(); x.roundRect(X - k * .5, y - k * .05, k, k * .3, k * .1); x.fill(); } else x.fillRect(X - k * .38, y + k * .02, k * .76, H * .2);
    if (g.role === 'president') { x.fillStyle = '#f6f3ea'; x.beginPath(); x.moveTo(X - k * .14, y - k); x.lineTo(X + k * .14, y - k); x.lineTo(X, y - k * .45); x.fill(); }
    if (g.echarpe) for (let i2 = 0; i2 < 4; i2++) { x.fillStyle = i2 % 2 ? c2 : c1; x.fillRect(X + k * .06, y - k * (1 - i2 * .16), k * .2, k * .16); }
    x.save(); x.translate(X, y - k * 1.3); if (f.pose === 'grimace') x.rotate(((de + i) % 3 - 1) * .28);
    x.fillStyle = g.cheveux; x.beginPath(); x.arc(0, -k * .06, k * .37, 0, 7); x.fill();
    x.fillStyle = g.peau; x.beginPath(); x.ellipse(0, k * .04, k * .3, k * .33, 0, 0, 7); x.fill();
    x.fillStyle = '#1d1512'; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * k * .11, 0, k * .04, 0, 7); x.fill(); }
    x.strokeStyle = '#7c2f2a'; x.lineWidth = Math.max(1, k * .05); x.beginPath(); if (f.pose === 'serieux') { x.moveTo(-k * .09, k * .18); x.lineTo(k * .09, k * .18); } else x.arc(0, k * .1, k * .12, .3, 2.8); x.stroke();
    if (f.pose === 'grimace') { x.fillStyle = '#d9636b'; x.fillRect(-k * .05, k * .2, k * .1, k * .13); }
    x.restore();
  }
}
/** Dessine la photo dans un cadre, avec la saison en dessous. */
export function toilePhoto(f: PhotoEquipe, L = 512): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = L; c.height = Math.round(L * .7);
  const x = c.getContext('2d')!, m = L * .035, bas = L * .075;
  x.fillStyle = '#f6f1e4'; x.fillRect(0, 0, c.width, c.height);
  x.save(); x.translate(m, m); x.beginPath(); x.rect(0, 0, L - 2 * m, c.height - m - bas); x.clip(); dessinerPhoto(x, L - 2 * m, c.height - m - bas, f); x.restore();
  x.fillStyle = '#2a241c'; x.textAlign = 'center'; x.font = `700 ${Math.round(L * .055)}px 'Barlow Condensed',sans-serif`; x.fillText(`${f.annee}-${f.annee + 1}`, L / 2, c.height - L * .018);
  return c;
}
