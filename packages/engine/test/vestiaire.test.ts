import { describe, expect, it } from 'vitest';
import { choisirCapitaine, continuer, createPyramid, ficheSituation, nouvellePartie, takeoverCandidates, trancher } from '../src/index.ts';

describe('vestiaire', () => {
  it('capitaine, situations à trancher et absences motivées', () => {
    const pyr = createPyramid('vestiaire');
    const c = takeoverCandidates(pyr, 'HT-P4A')[0]!;
    const p = nouvellePartie({ seed: 'vestiaire', presidentNom: 'T', titre: 'Président', clubId: c.id, mode: 'president', bacASable: true, pyramid: pyr });
    expect(p.vestiaire!.capitaine).toBeTruthy();
    const autre = p.squads[p.clubId]!.find((id) => id !== p.vestiaire!.capitaine)!;
    choisirCapitaine(p, autre);
    expect(p.vestiaire!.capitaine).toBe(autre);
    let tranchees = 0;
    for (let i = 0; i < 40; i++) {
      continuer(p);
      const f = ficheSituation(p);
      if (f) { expect(f.choix.length).toBeGreaterThanOrEqual(2); expect(trancher(p, 0)).toBeTruthy(); tranchees++; }
    }
    expect(tranchees).toBeGreaterThanOrEqual(2);
    expect(p.nouvelles.some((n) => /^Absents : .+\(/.test(n.texte))).toBe(true);
  }, 120_000);
});
