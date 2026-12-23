/** Le téléphone vibre avec le jeu : un but, le poteau, une signature, un appel. Se règle ou se coupe dans l'affichage. */
import { lireReglages } from './reglages.ts';

const MOTIFS = {
  but: [70, 45, 70, 45, 260], contre: [160], poteau: [16, 34, 110], rouge: [90, 70, 180], signature: [10, 22, 10, 22, 60], telephone: [380, 260, 380], toc: [14], bon: [24], rate: [80], victoire: [40, 40, 40, 40, 40, 40, 280],
} as const;
export type Vibration = keyof typeof MOTIFS;
export const vibrationPossible = (): boolean => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
export function vibrer(quoi: Vibration, force = lireReglages().vibre): void {
  if (!force || !vibrationPossible()) return;
  // Un nombre sur deux est une pause : on ne raccourcit que les secousses.
  try { navigator.vibrate(MOTIFS[quoi].map((x, i) => (i % 2 ? x : Math.max(8, Math.round(x * (force === 1 ? .5 : 1)))))); } catch { /* sans gravité */ }
}
