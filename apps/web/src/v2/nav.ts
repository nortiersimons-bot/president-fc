/** Demande d'ouverture d'un onglet précis, lue par l'écran au moment où il s'affiche. */
let demande: string | null = null;

export function demanderOnglet(onglet: string | undefined): void {
  demande = onglet ?? null;
}

export function prendreOnglet<T extends string>(defaut: T, permis: readonly string[]): T {
  const d = demande;
  demande = null;
  return d && permis.includes(d) ? (d as T) : defaut;
}
