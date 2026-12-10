import { describe, expect, it } from 'vitest';
import {
  acheterEquipement, applySeasonMoves, assurerStade, assurerVie, createPyramid, emplacementsLibres, exigences, licenceOk, nouvellePartie,
  takeoverCandidates, finDeSaison,
} from '../src/index.ts';

function partie(serie: string) {
  const pyr = createPyramid('licence');
  const c = takeoverCandidates(pyr, serie)[0]!;
  return nouvellePartie({ seed: 'licence', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('licence et équipements', () => {
  it('rien d’exigé en provinciale ; en nationale, éclairage, vestiaires, abris, pas de dettes', () => {
    const p = partie('HT-P1');
    expect(exigences(p, 6)).toEqual([]);
    const ex = exigences(p, 5);
    expect(ex.some((e) => /Abris/.test(e.quoi))).toBe(true);
    const s = assurerStade(p);
    s.installations.eclairage.niveau = 1; s.installations.vestiaires.niveau = 1;
    expect(licenceOk(p)).toBe(false);
    assurerVie(p).caisse = 10_000;
    expect(acheterEquipement(p, 'abris').ok).toBe(true);
    expect(licenceOk(p)).toBe(true);
    assurerVie(p).caisse = -100;
    expect(licenceOk(p)).toBe(false);
  });

  it('le tableau d’affichage ouvre un emplacement de sponsor', () => {
    const p = partie('HT-P3A');
    expect(emplacementsLibres(p)).not.toContain('tableau');
    assurerVie(p).caisse = 10_000;
    acheterEquipement(p, 'tableau');
    expect(emplacementsLibres(p)).toContain('tableau');
  });

  it('champion de P1 sans licence : il reste en P1', () => {
    const p = partie('HT-P1');
    const s = assurerStade(p);
    s.installations.eclairage.niveau = 0;
    // Le club gagne tous ses matchs de la saison (classement forcé).
    const series = p.pyramid.series[p.seriesId]!;
    for (const r of p.pyramid.rounds[p.seriesId] ?? []) for (const m of r.matches) {
      const moi = m[0] === p.clubId ? 0 : m[1] === p.clubId ? 1 : -1;
      if (moi < 0) { m[2] = 1; m[3] = 1; } else { m[2] = moi === 0 ? 3 : 0; m[3] = moi === 0 ? 0 : 3; }
    }
    p.date = `${p.pyramid.year + 1}-06-30`;
    finDeSaison(p);
    expect(p.pyramid.series[p.seriesId]!.level).toBe(series.level);
    expect(p.nouvelles.some((n) => /Licence refusée/.test(n.texte))).toBe(true);
    void applySeasonMoves;
  });
});
