/** Parties arrêtées un jour de match à domicile, pour le parcours « jour de match ». Usage : node --experimental-strip-types … <dossier> */
import { writeFileSync } from 'node:fs';
import { assurerVie, continuer, createPyramid, grandMatchDuJour, jourDeMatch, nouvellePartie, prochainRendezVous, takeoverCandidates } from '../../../packages/engine/src/index.ts';

const dossier = process.argv[2]!;
for (const [nom, niv, mode, grand] of [['village', 8, 'president', true], ['total', 6, 'total', false], ['pro', 1, 'president', true]] as const) {
  graines: for (const g of ['a', 'b', 'c', 'd']) {
    const pyramid = createPyramid(`jdm-${g}`), s = Object.values(pyramid.series).find((x) => x.level === niv)!;
    const p = nouvellePartie({ seed: `jdm-${g}`, presidentNom: 'Test', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode, bacASable: false, pyramid, guide: false });
    for (let i = 0; i < 200; i++) {
      if (p.matchs.length > 1 && jourDeMatch(p) && prochainRendezVous(p)?.homeId === p.clubId && (!grand || grandMatchDuJour(p))) { const v = assurerVie(p); if (!v.sponsors.some((x) => !x.nature)) v.sponsors.push({ id: 'e2e', nom: 'Boulangerie Test', montant: 500, saison: p.pyramid.year }); writeFileSync(`${dossier}/${nom}.json`, JSON.stringify(p)); break graines; }
      continuer(p);
    }
  }
}
// La veille d'un match de coupe qui finira aux tirs au but.
for (let g = 0; g < 12; g++) {
  const pyramid = createPyramid(`tab-${g}`), s = Object.values(pyramid.series).find((x) => x.level === 8)!, p = nouvellePartie({ seed: `tab-${g}`, presidentNom: 'Test', titre: 'Présidente', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide: false });
  let trouve = false;
  for (let i = 0; i < 40 && !trouve; i++) { const avant = JSON.stringify(p), m = continuer(p).match; if (m?.result.penalties?.kicks) { writeFileSync(`${dossier}/coupe.json`, avant); trouve = true; } }
  if (trouve) break;
}
