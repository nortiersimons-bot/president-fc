/**
 * Banc : force des clubs sur dix saisons, division du joueur comprise.
 * Usage : node --experimental-strip-types --no-warnings scripts/derive-adversaires.ts [niveaux=1,2,3,5,7,9] [graines=3] [saisons=10]
 *
 * Pour chaque niveau de départ : force moyenne des adversaires (moyenne des effectifs réels) comparée à la moyenne de
 * la même division au départ, puis écart entre le plus fort et le plus faible, âge moyen et taille des noyaux.
 */
import { createPyramid } from '../src/pyramid/build.ts';
import { continuer, nouvellePartie, squadStrength } from '../src/partie/core.ts';
import { ageDe } from '../src/partie/mercato.ts';

const NIVEAUX = (process.argv[2] ?? '1,2,3,5,7,9').split(',').map(Number);
const GRAINES = Number(process.argv[3] ?? 3), SAISONS = Number(process.argv[4] ?? 10);
const moy = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : NaN);

for (const niveau of NIVEAUX) {
  const ecarts: number[][] = Array.from({ length: SAISONS + 1 }, () => []);
  const largeur: number[][] = Array.from({ length: SAISONS + 1 }, () => []);
  let fin = '';
  for (let g = 0; g < GRAINES; g++) {
    const seed = `derive-${g}`, pyramid = createPyramid(seed);
    const force: Record<number, number> = {};
    for (let l = 1; l <= 9; l++) force[l] = moy(Object.values(pyramid.series).filter((s) => s.level === l).flatMap((s) => s.clubIds.map((i) => pyramid.clubs[i]!.strength)));
    const s = Object.values(pyramid.series).find((x) => x.level === niveau && x.clubIds.filter((i) => !pyramid.clubs[i]!.reserveOf && !pyramid.clubs[i]!.u23).length > 6)!;
    const clubId = s.clubIds.filter((i) => !pyramid.clubs[i]!.reserveOf && !pyramid.clubs[i]!.u23)[5]!;
    const p = nouvellePartie({ seed, presidentNom: 'Banc', titre: 'Président', clubId, mode: 'president', bacASable: true, pyramid });
    for (let a = 0; a <= SAISONS; a++) {
      const serie = p.pyramid.series[p.seriesId]!;
      const f = serie.clubIds.filter((i) => i !== p.clubId).map((i) => squadStrength(p, i));
      ecarts[a]!.push(moy(f) - force[serie.level]!);
      largeur[a]!.push(Math.max(...f) - Math.min(...f));
      if (a === SAISONS) {
        const ids = serie.clubIds.filter((i) => i !== p.clubId).map((i) => p.squads[i] ?? []);
        fin += ` [niv ${serie.level}, nous ${squadStrength(p, p.clubId).toFixed(1)}, eux ${moy(f).toFixed(1)}, âge ${moy(ids.flat().map((i) => ageDe(p.players[i]!, p.date))).toFixed(1)}, noyau ${moy(ids.map((x) => x.length)).toFixed(0)}]`;
        break;
      }
      const y = p.pyramid.year;
      for (let i = 0; i < 600 && p.pyramid.year === y; i++) continuer(p);
    }
  }
  console.log(`niveau ${niveau} dérive ${ecarts.map((x) => moy(x).toFixed(2)).join(' ')}\n   écart fort-faible ${largeur.map((x) => moy(x).toFixed(1)).join(' ')}\n  ${fin}`);
}
