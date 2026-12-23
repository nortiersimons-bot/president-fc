/** Parties arrêtées un jour de match à domicile, pour le parcours « jour de match ». Usage : node --experimental-strip-types … <dossier> */
import { writeFileSync } from 'node:fs';
import { continuer, createPyramid, grandMatchDuJour, jourDeMatch, nouvellePartie, prochainRendezVous, takeoverCandidates } from '../../../packages/engine/src/index.ts';

const dossier = process.argv[2]!;
for (const [nom, niv, mode, grand] of [['village', 8, 'president', true], ['total', 6, 'total', false], ['pro', 1, 'president', true]] as const) {
  graines: for (const g of ['a', 'b', 'c', 'd']) {
    const pyramid = createPyramid(`jdm-${g}`), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
    const p = nouvellePartie({ seed: `jdm-${g}`, presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode, bacASable: false, pyramid, guide: false });
    for (let i = 0; i < 200; i++) {
      if (p.matchs.length > 1 && jourDeMatch(p) && prochainRendezVous(p)?.homeId === p.clubId && (!grand || grandMatchDuJour(p))) { writeFileSync(`${dossier}/${nom}.json`, JSON.stringify(p)); break graines; }
      continuer(p);
    }
  }
}
