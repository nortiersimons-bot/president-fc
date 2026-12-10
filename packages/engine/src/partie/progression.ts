/**
 * Progression du club : ce que chaque palier de la pyramide ouvre (pôles, statut du personnel, licence, football
 * professionnel). Le joueur voit ce qui l'attend sans que les modules dormants encombrent la P4.
 */
import { LEVEL_LABELS } from '../pyramid/build.ts';
import type { Partie } from './types.ts';
import { niveau } from './vie.ts';
import { POLES, POLES_ORDRE } from './responsables.ts';
import { exigences } from './licence.ts';

export interface Palier { niveau: number; nom: string; ouvre: string[]; atteint: boolean; actuel: boolean; licence: string[] }

const PERSONNEL: Record<number, string> = {
  6: 'Les responsables restent bénévoles jusqu’en P1.',
  5: 'Les responsables sont défrayés (D3 et D2 amateurs).',
  3: 'Les responsables deviennent des salariés (D1 amateurs et au-dessus).',
};
const AUTRES: Record<number, string[]> = {
  5: ['Licence nationale : installations exigées et comptes à l’équilibre pour monter.'],
  3: ['Module « Pro » : contrats et salaires des joueurs.'],
  2: ['Licence professionnelle (dossier avant le 16 février).', 'Agents, indemnités de transfert, droits TV, presse.'],
  1: ['Coupes d’Europe pour les meilleurs de Pro League.'],
};

export function progressionClub(p: Partie): Palier[] {
  const actuel = niveau(p);
  const out: Palier[] = [];
  for (let l = 9; l >= 1; l--) {
    const ouvre: string[] = [];
    for (const pole of POLES_ORDRE) if (POLES[pole].ouvert === l && l < 9) ouvre.push(`Pôle ${POLES[pole].nom.toLowerCase()} et son responsable.`);
    if (PERSONNEL[l]) ouvre.push(PERSONNEL[l]!);
    ouvre.push(...(AUTRES[l] ?? []));
    if (l === 9) ouvre.push(`Pôles ouverts dès le départ : ${POLES_ORDRE.filter((x) => POLES[x].ouvert === 9).map((x) => POLES[x].nom.toLowerCase()).join(', ')}.`);
    out.push({
      niveau: l, nom: LEVEL_LABELS[l]!, ouvre, atteint: l >= actuel, actuel: l === actuel,
      licence: l === actuel - 1 ? exigences(p, l).map((e) => `${e.ok ? '✓' : '○'} ${e.quoi}`) : [],
    });
  }
  return out;
}
