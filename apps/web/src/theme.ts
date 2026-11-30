/** Thème d'affichage (phase 4, choix de Simon : sombre et clair). « auto » suit le réglage du téléphone. */
export type ThemePref = 'auto' | 'dark' | 'light';
const KEY = 'pfc-theme';
const BG = { dark: '#0b1118', light: '#f3f5f8' } as const;

export function themePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'dark' || v === 'light' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function effectiveTheme(pref: ThemePref = themePref()): 'dark' | 'light' {
  if (pref !== 'auto') return pref;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyTheme(pref: ThemePref = themePref()): void {
  const root = document.documentElement;
  if (pref === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', pref);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BG[effectiveTheme(pref)]);
}

export function setThemePref(pref: ThemePref): void {
  try {
    if (pref === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, pref);
  } catch {
    /* stockage indisponible : le choix vaut pour la session */
  }
  applyTheme(pref);
}

/** À appeler au démarrage : applique le choix enregistré et suit le téléphone en mode automatique. */
export function initTheme(): void {
  applyTheme();
  if (typeof matchMedia === 'undefined') return;
  matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { if (themePref() === 'auto') applyTheme('auto'); });
}

export function reducedMotion(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
