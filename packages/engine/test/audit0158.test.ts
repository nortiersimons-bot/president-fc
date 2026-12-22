import { describe, expect, it } from 'vitest';
import { avancerVite, carteProvince, createPyramid, exigences, nouvellePartie, takeoverCandidates, type Partie } from '../src/index.ts';

function partie(level: number, mode: 'president' | 'total' = 'president'): Partie {
  const pyramid = createPyramid('finitions');
  const s = Object.values(pyramid.series).find((x) => x.level === level)!;
  const clubId = takeoverCandidates(pyramid, s.id)[0]!.id;
  return nouvellePartie({ seed: 'finitions', presidentNom: 'T', titre: 'Président', clubId, mode, bacASable: true, pyramid, guide: false });
}

describe('Finitions de l’audit', () => {
  it('chaque installation n’apparaît qu’une fois dans les exigences de licence', () => {
    const p = partie(2);
    for (let l = 1; l <= 5; l++) {
      const noms = exigences(p, l).map((e) => e.quoi.split(' : ')[0]);
      expect(new Set(noms).size).toBe(noms.length);
    }
  });

  it('aucune distance n’est inventée pour les clubs sans position connue', () => {
    expect(carteProvince(partie(9)).every((c) => c.km === null)).toBe(true);
    expect(carteProvince(partie(4)).some((c) => c.km !== null)).toBe(true);
  });

  it('avancer vite signale les compositions complétées par l’entraîneur', () => {
    const p = partie(9, 'total');
    if (p.terrain) p.terrain.titulaires = p.terrain.titulaires.map(() => '');
    let completees = 0;
    for (let i = 0; i < 6; i++) completees += avancerVite(p, 'mois').completees;
    expect(completees).toBeGreaterThan(0);
  });
});
