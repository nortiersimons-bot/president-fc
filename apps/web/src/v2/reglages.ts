/** Réglages d'affichage (appareil) : taille du texte, contraste renforcé, animations réduites. */
export interface Reglages { texte: 1 | 1.15 | 1.3; contraste: boolean; calme: boolean }
const CLE = 'pfc2-affichage';

export function lireReglages(): Reglages {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Partial<Reglages>;
    return { texte: r.texte ?? 1, contraste: !!r.contraste, calme: !!r.calme };
  } catch {
    return { texte: 1, contraste: false, calme: false };
  }
}

export function appliquerReglages(r: Reglages = lireReglages()): void {
  const h = document.documentElement;
  h.style.fontSize = `${r.texte * 100}%`;
  h.classList.toggle('pfc-contraste', r.contraste);
  h.classList.toggle('pfc-calme', r.calme);
}

export function ecrireReglages(r: Reglages): void {
  try { localStorage.setItem(CLE, JSON.stringify(r)); } catch { /* sans gravité */ }
  appliquerReglages(r);
}

/** Animations à réduire : réglage du jeu ou de l'appareil. */
export function animationsReduites(): boolean {
  return lireReglages().calme || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
