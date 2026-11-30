import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { raceOf } from '../src/race.ts';
import { pendingProposals, decide } from '../src/staff/president.ts';

describe('course au classement (phase 5)', () => {
  it('suit les points cumulés du club et de ses repères', () => {
    const c = newCareer({ world: createCareerWorld('race-test'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
    for (let i = 0; i < 70; i++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options.at(-1)!.id } : { action: 'refuse' });
      for (const m of c.inbox) if (m.blocking) m.blocking = false;
      advance(c, { kind: 'day' });
    }
    const r = raceOf(c);
    expect(r.played).toBeGreaterThan(0);
    const me = r.series.find((s) => s.role === 'moi')!;
    expect(me.points.at(-1)).toBe(r.points);
    expect(me.points).toHaveLength(r.played + 1);
    expect(r.series.some((s) => s.role === 'leader')).toBe(true);
    expect(r.maxPoints).toBeGreaterThanOrEqual(r.points);
    expect(r.remaining + r.played).toBe(r.total);
  });
});

describe('course au classement : dates réelles', () => {
  it('place chaque match à sa date, même reporté', () => {
    const c = newCareer({ world: createCareerWorld('race-test-2'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
    for (let i = 0; i < 50; i++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options.at(-1)!.id } : { action: 'refuse' });
      for (const m of c.inbox) if (m.blocking) m.blocking = false;
      advance(c, { kind: 'day' });
    }
    const r = raceOf(c);
    for (const s of r.series) {
      expect(s.dated).toHaveLength(s.points.length - 1);
      for (let i = 1; i < s.dated.length; i++) expect(s.dated[i]!.date >= s.dated[i - 1]!.date).toBe(true);
      if (s.dated.length) expect(s.dated.at(-1)!.points).toBe(s.points.at(-1));
    }
  });
});
