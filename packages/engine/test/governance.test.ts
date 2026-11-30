import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { boardOf, softConfidence, SOFT_CONFIDENCE_CAP, SOFT_CONFIDENCE_CEILING, objectiveFor } from '../src/board.ts';
import { MIN_SQUAD } from '../src/transfer/president.ts';

const start = (club = 'standard') => newCareer({ world: createCareerWorld('gouvernance'), clubId: club, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('gouvernance : les résultats décident, pas les gestes', () => {
  it('les gestes de bureau pèsent au plus ±2 points par mois et ne portent pas la confiance au-delà de 70', () => {
    const c = start();
    const b = boardOf(c);
    b.confidence = 60;
    let total = 0;
    for (let i = 0; i < 10; i++) total += softConfidence(c, 4);
    expect(total).toBe(SOFT_CONFIDENCE_CAP);
    b.confidence = SOFT_CONFIDENCE_CEILING;
    c.world.currentDate = '2026-09-15';
    expect(softConfidence(c, 2)).toBe(0);
    expect(softConfidence(c, -5)).toBe(-SOFT_CONFIDENCE_CAP);
  });

  it('« se maintenir » veut dire finir hors des deux places de relégation', () => {
    const c = start('la-louviere');
    const o = objectiveFor(c);
    const size = c.world.divisions.find((d) => d.id === c.world.clubs[c.clubId]!.divisionId)!.clubIds.length;
    expect(o.position).toBeLessThanOrEqual(size - 2);
  });

  it('l’actionnaire n’est jamais affiché sous son nom réel', () => {
    const c = start();
    expect(boardOf(c).ownerLabel).toBe('l’actionnaire principal');
    expect(c.inbox.some((m) => /SDL|Angelini/.test(m.body + m.title))).toBe(false);
    expect(MIN_SQUAD).toBe(18);
  });
});
