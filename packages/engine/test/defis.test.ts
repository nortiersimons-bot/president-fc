import { describe, expect, it } from 'vitest';
import { assurerCarriere, assurerDefis, continuer, createPyramid, defisJour, nouvellePartie, takeoverCandidates } from '../src/index.ts';

function partie() {
  const pyr = createPyramid('defis');
  const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
  return nouvellePartie({ seed: 'defis', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: false, pyramid: pyr });
}

describe('défis', () => {
  it('un défi de la semaine est posé le lundi puis jugé', () => {
    const p = partie();
    let n = 0;
    while (!assurerDefis(p).semaine && n++ < 20) continuer(p);
    const s = assurerDefis(p).semaine!;
    expect(s.texte.length).toBeGreaterThan(5);
    while (s.ok === undefined && n++ < 40) continuer(p);
    expect(s.ok).toBeDefined();
  }, 120_000);

  it('défi de carrière : récompense une seule fois', () => {
    const p = partie();
    const k = assurerCarriere(p);
    const rep = k.reputation;
    p.buvette!.cuvee = { nom: 'X', depuis: p.date };
    defisJour(p);
    const apres = k.reputation;
    defisJour(p);
    expect(assurerDefis(p).reussis.biere).toBe(p.date);
    expect(apres).toBeGreaterThanOrEqual(rep + 2);
    expect(k.reputation).toBe(apres);
  });
});
