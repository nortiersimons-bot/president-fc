/**
 * Phase 5 : option « nouvelle interface » (choix de Simon, 30/11). Par défaut depuis la reconstruction (lot A) ; stockée sur l'appareil,
 * jamais dans la sauvegarde. Direction retenue par Simon (30/11, 15 h 55) : la structure de B « Salle du conseil »
 * avec les chiffres condensés et les plaques de score de A « Soir de match ». L'ancienne valeur « a » mène à « b ».
 * Un paramètre d'adresse ?ui=b|classic force le choix (captures et recette) et le mémorise.
 */
export type UiMode = 'classic' | 'a' | 'b';
const KEY = 'pfc-ui';

const valid = (v: string | null): v is UiMode => v === 'classic' || v === 'a' || v === 'b';
const norm = (v: UiMode): UiMode => (v === 'a' ? 'b' : v);

export function uiMode(): UiMode {
  try {
    const q = new URLSearchParams(location.search).get('ui');
    if (valid(q)) {
      localStorage.setItem(KEY, norm(q));
      return norm(q);
    }
    const v = localStorage.getItem(KEY);
    return valid(v) ? norm(v) : 'b';
  } catch {
    return 'b';
  }
}

export function setUiMode(m: UiMode): void {
  try {
    // Reconstruction (choix de Simon, 30/11) : la nouvelle interface est celle par défaut ; « classic » est mémorisée.
    if (m === 'b') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, m);
  } catch {
    /* stockage indisponible : le choix vaut pour la session */
  }
}

export const UI_LABEL: Record<UiMode, string> = { classic: 'Interface actuelle', a: 'Nouvelle interface', b: 'Nouvelle interface' };
