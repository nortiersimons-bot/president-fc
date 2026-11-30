/**
 * Phase 5 : option « nouvelle interface » (choix de Simon, 30/11). Désactivée par défaut ; stockée sur l'appareil,
 * jamais dans la sauvegarde. Deux directions artistiques à comparer : A « Soir de match », B « Salle du conseil ».
 * Un paramètre d'adresse ?ui=a|b|classic force le choix (captures et recette) et le mémorise.
 */
export type UiMode = 'classic' | 'a' | 'b';
const KEY = 'pfc-ui';

const valid = (v: string | null): v is UiMode => v === 'classic' || v === 'a' || v === 'b';

export function uiMode(): UiMode {
  try {
    const q = new URLSearchParams(location.search).get('ui');
    if (valid(q)) {
      localStorage.setItem(KEY, q);
      return q;
    }
    const v = localStorage.getItem(KEY);
    return valid(v) ? v : 'classic';
  } catch {
    return 'classic';
  }
}

export function setUiMode(m: UiMode): void {
  try {
    if (m === 'classic') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, m);
  } catch {
    /* stockage indisponible : le choix vaut pour la session */
  }
}

export const UI_LABEL: Record<UiMode, string> = { classic: 'Actuelle', a: 'Nouvelle · A « Soir de match »', b: 'Nouvelle · B « Salle du conseil »' };
