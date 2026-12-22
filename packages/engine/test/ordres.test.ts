import { describe, expect, it } from 'vitest';
import { assurerSupporters, assurerVie, continuer, createPyramid, nouvellePartie, ordresPossibles, reglerOrdres, takeoverCandidates, type MatchJoue, type Partie } from '../src/index.ts';

function apresMatch(level: number): { p: Partie; m: MatchJoue } {
  const pyramid = createPyramid('ordres');
  const s = Object.values(pyramid.series).find((x) => x.level === level)!;
  const p = nouvellePartie({ seed: 'ordres', presidentNom: 'T', titre: 'Président', clubId: takeoverCandidates(pyramid, s.id)[0]!.id, mode: 'president', bacASable: false, pyramid, guide: false });
  for (let i = 0; i < 90; i++) { const m = continuer(p).match; if (m && m.homeId === p.clubId) return { p, m }; }
  throw new Error('aucun match à domicile');
}

describe('Ordres du président pendant le match', () => {
  it('changent la caisse et l’humeur, jamais le score, et une seule fois', () => {
    const { p, m } = apresMatch(8), score = JSON.stringify(m.result), caisse = assurerVie(p).caisse;
    assurerSupporters(p).humeur = 70;
    expect(ordresPossibles(p, m).map((o) => o.id)).toEqual(['comptoir', 'chants', 'tombola']);
    const l = reglerOrdres(p, m, ['comptoir', 'chants', 'tombola']);
    expect(l.length).toBeGreaterThanOrEqual(2);
    expect(assurerVie(p).caisse).not.toBe(caisse);
    expect(assurerSupporters(p).humeur).not.toBe(70);
    expect(JSON.stringify(m.result)).toBe(score);
    const apres = JSON.stringify(p);
    expect(reglerOrdres(p, m, ['tombola'])).toEqual([]);
    expect(JSON.stringify(p)).toBe(apres);
  });
  it('rien en déplacement ; le traiteur garde ses bars en Pro League', () => {
    const { p, m } = apresMatch(1);
    expect(ordresPossibles(p, { ...m, homeId: m.awayId, awayId: m.homeId })).toEqual([]);
    expect(ordresPossibles(p, m).find((o) => o.id === 'comptoir')!.possible).toBe(false);
  });
});
