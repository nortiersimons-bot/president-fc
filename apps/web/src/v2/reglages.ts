/** Réglages d'affichage (appareil) : taille du texte, contraste renforcé, animations réduites. */
export interface Reglages { texte: 1 | 1.15 | 1.3; contraste: boolean; calme: boolean; /** Monde en relief : selon l'appareil, allégé ou remplacé par des dessins. */ relief: 'auto' | 'leger' | 'non'; /** Présentations, inaugurations et fêtes en plein écran. */ moments: boolean; /** Vibrations du téléphone : coupées, douces, franches. */ vibre: 0 | 1 | 2 }
const CLE = 'pfc2-affichage';

export function lireReglages(): Reglages {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Partial<Reglages>;
    return { texte: r.texte ?? 1, contraste: !!r.contraste, calme: !!r.calme, relief: r.relief ?? 'auto', moments: r.moments ?? true, vibre: r.vibre ?? 2 };
  } catch {
    return { texte: 1, contraste: false, calme: false, relief: 'auto', moments: true, vibre: 2 };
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

/** Finesse du relief que cet appareil tient sans saccade ; `teste` : mesurée à la demande du joueur. */
export interface Finesse { palier: number; teste: boolean }
const CLE_FINESSE = 'pfc2-relief-finesse';
export function lireFinesse(): Finesse | null {
  try {
    const f = JSON.parse(localStorage.getItem(CLE_FINESSE) ?? 'null') as Partial<Finesse> | null;
    return f && Number.isInteger(f.palier) && f.palier! >= 0 ? { palier: f.palier!, teste: !!f.teste } : null;
  } catch { return null; }
}
export function ecrireFinesse(f: Finesse): void {
  try { localStorage.setItem(CLE_FINESSE, JSON.stringify(f)); } catch { /* sans gravité */ }
}
