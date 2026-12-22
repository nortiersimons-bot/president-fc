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
  9: ['Jours de match tenus par les bénévoles (jobistes en renfort si besoin).'],
  5: ['Licence nationale : installations exigées et comptes à l’équilibre pour monter.', 'Jours de match : bénévoles et jobistes.'],
  3: ['Un actionnaire au capital du club.', 'Dossier de licence professionnelle, pour pouvoir monter (avant le 16 février).', 'Jours de match : employés du club et jobistes engagés pour le match.'],
  2: ['Contrats et salaires des joueurs, licence professionnelle obligatoire.', 'Agents, indemnités de transfert, droits TV, presse.', 'Play-offs de montée entre les 2e et 5e.'],
  1: ['Bars confiés à un traiteur, accueil par des stewards ; les bénévoles font l’appoint.', 'Coupes d’Europe pour les meilleurs de Pro League.'],
};

export function progressionClub(p: Partie): Palier[] {
  const actuel = niveau(p);
  const out: Palier[] = [];
  for (let l = 9; l >= 1; l--) {
    const ouvre: string[] = [];
    for (const pole of POLES_ORDRE) if (POLES[pole].ouvert === l && l < 9) ouvre.push(POLES[pole].famille === 'sportif' ? `Staff sportif : ${POLES[pole].titre.toLowerCase()}.` : `Pôle ${POLES[pole].nom.toLowerCase()} et son responsable.`);
    if (PERSONNEL[l]) ouvre.push(PERSONNEL[l]!);
    ouvre.push(...(AUTRES[l] ?? []));
    if (l === 9) ouvre.push(`Pôles ouverts dès le départ : ${POLES_ORDRE.filter((x) => POLES[x].ouvert === 9 && !POLES[x].famille).map((x) => POLES[x].nom.toLowerCase()).join(', ')}.`);
    out.push({
      niveau: l, nom: LEVEL_LABELS[l]!, ouvre, atteint: l >= actuel, actuel: l === actuel,
      licence: l === actuel - 1 ? exigences(p, l).map((e) => `${e.ok ? '✓' : '○'} ${e.quoi}`) : [],
    });
  }
  return out;
}
