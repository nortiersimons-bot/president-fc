import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { answerSurprise, pendingSurprise, surprisesOf } from '../src/surprises.ts';

describe('imprévus', () => {
  it('tombent sans prévenir, arrêtent l’avance rapide et se tranchent sur le moment', () => {
    const c = newCareer({ world: createCareerWorld('imprevus'), clubId: 'gent', presidentName: 'Test', involvement: 'quotidien', now: '2026-11-29T00:00:00Z' });
    let stops = 0;
    for (let g = 0; g < 80 && c.phase === 'season'; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      const r = advance(c, { kind: 'date', date: '2027-06-30', stopOnDilemma: true }, 30);
      if (r.stoppedBecause === 'surprise') {
        stops++;
        const s = pendingSurprise(c)!;
        expect(s.date).toBe(c.world.currentDate);
        expect(answerSurprise(c, s.options[0]!.id).length).toBeGreaterThan(0);
        expect(pendingSurprise(c)).toBeNull();
      }
      if (stops >= 3) break;
    }
    expect(stops).toBeGreaterThanOrEqual(3);
    expect(surprisesOf(c).log.length).toBeGreaterThanOrEqual(3);
  });
});
