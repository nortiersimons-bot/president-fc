import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { chooseDilemma, dilemmasOf, pendingDilemmas, weeklyDilemmas } from '../src/dilemmas.ts';

describe('dilemmes de la semaine', () => {
  it('naissent de la partie, respectent le quota et donnent une suite', () => {
    const c = newCareer({ world: createCareerWorld('dil-test'), clubId: 'standard', presidentName: 'Test', involvement: 'stratege', now: '2026-11-29T00:00:00Z' });
    expect(weeklyDilemmas(c)).toBe(1);
    let seen = 0;
    for (let g = 0; g < 200 && c.phase === 'season'; g++) {
      advance(c, { kind: 'day' }, 1);
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
      expect(dilemmasOf(c).thisWeek).toBeLessThanOrEqual(1);
      for (const d of pendingDilemmas(c)) {
        seen++;
        const o = d.options.find((x) => !x.fx.slot) ?? d.options.at(-1)!;
        expect(chooseDilemma(c, d.id, o.id).length).toBeGreaterThan(0);
      }
    }
    expect(seen).toBeGreaterThan(2);
    expect(dilemmasOf(c).log.some((o) => o.later)).toBe(true);
  });
});
