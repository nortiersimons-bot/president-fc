/** Parties pour le parcours « programme » : un nouveau président de P4, puis un village, un club de D2 et un de D1. Usage : node --experimental-strip-types … <dossier> */
import { writeFileSync } from 'node:fs';
import { continuer, createPyramid, invitationsSemaine, nouvellePartie, takeoverCandidates } from '../../../packages/engine/src/index.ts';

const dossier = process.argv[2]!;
for (const [nom, niv, guide, jusqua] of [['nouveau', 9, true, '2026-07-26'], ['village', 9, false, '2026-10-15'], ['national', 4, false, '2026-10-15'], ['pro', 1, false, '2026-10-15']] as const) {
  const pyramid = createPyramid('programme'), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
  const p = nouvellePartie({ seed: 'programme', presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide });
  for (let i = 0; i < 200 && (p.date < jusqua || (niv !== 9 || !guide) && !invitationsSemaine(p).length); i++) continuer(p);
  writeFileSync(`${dossier}/${nom}.json`, JSON.stringify(p));
}
