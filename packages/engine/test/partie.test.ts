import { describe, expect, it } from 'vitest';
import { continuer, nouvellePartie, prochainMatch } from '../src/partie/core.ts';
import { seriesTable } from '../src/pyramid/season.ts';
import { createPyramid, takeoverCandidates } from '../src/pyramid/build.ts';

describe('nouvelle partie', () => {
  it('reprend un club de P4 et joue deux saisons complètes', () => {
    const pyr = createPyramid('p1');
    const club = takeoverCandidates(pyr, 'HT-P4D')[0]!;
    const p = nouvellePartie({ seed: 'p1', presidentNom: 'Simon', titre: 'Président', clubId: club.id, mode: 'president', bacASable: false, pyramid: pyr });
    expect(p.squads[club.id]!.length).toBeGreaterThanOrEqual(22);
    expect(Object.keys(p.squads).length).toBe(14);
    let guard = 0;
    let matchs = 0;
    while (p.historique.length < 2 && guard++ < 400) {
      const a = continuer(p);
      if (a.match) matchs++;
    }
    expect(p.historique.length).toBe(2);
    expect(matchs).toBeGreaterThanOrEqual(2 * 24);
    // Le classement de la série a bien été rempli par le moteur complet.
    const h = p.historique[0]!;
    expect(h.position).toBeGreaterThan(0);
    expect(prochainMatch(p)).not.toBeNull();
    const t = seriesTable(p.pyramid, p.seriesId);
    expect(t.length).toBe(p.pyramid.series[p.seriesId]!.clubIds.length);
  });

  it('refuse une équipe B', () => {
    const pyr = createPyramid('p2');
    const b = pyr.series['LG-P4A']!.clubIds.find((id) => pyr.clubs[id]!.reserveOf)!;
    expect(() => nouvellePartie({ seed: 'p2', presidentNom: 'X', titre: 'Présidente', clubId: b, mode: 'total', bacASable: true, pyramid: pyr })).toThrow();
  });
});
