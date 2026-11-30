import { describe, expect, it } from 'vitest';
import { advance, closeSeason, createCareerWorld, newCareer } from '../src/career.ts';
import { boardOf } from '../src/board.ts';
import { presidencyOf, presidencySeasonReview } from '../src/presidency.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

const start = () => newCareer({ world: createCareerWorld('bilan'), clubId: 'mechelen', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function toSeasonEnd(c: ReturnType<typeof start>) {
  for (let g = 0; g < 400 && c.phase === 'season'; g++) {
    advance(c, { kind: 'date', date: '2027-07-01' });
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  }
}

describe('bilan de présidence', () => {
  it('juge le classement par rapport à l’objectif, pas dans l’absolu', () => {
    const a = start(), b = start();
    for (const c of [a, b]) advance(c, { kind: 'date', date: '2026-10-15' });
    boardOf(a).objective.position = 3;
    boardOf(b).objective.position = 16;
    const ra = presidencySeasonReview(a), rb = presidencySeasonReview(b);
    expect(ra.position).toBe(rb.position);
    expect(rb.criteria.find((k) => k.key === 'sport')!.score).toBeGreaterThan(ra.criteria.find((k) => k.key === 'sport')!.score);
  });

  it('dresse un bilan en six volets à la fin de la saison et tient le livre du club', () => {
    const c = start();
    toSeasonEnd(c);
    expect(c.phase).toBe('season-end');
    const p = presidencyOf(c);
    const r = p.reviews[0]!;
    expect(r.criteria.map((k) => k.key).sort()).toEqual(['finances', 'formation', 'gouvernance', 'image', 'sport', 'territoire']);
    for (const k of r.criteria) { expect(k.score).toBeGreaterThanOrEqual(0); expect(k.score).toBeLessThanOrEqual(100); expect(k.text.length).toBeGreaterThan(10); }
    expect(r.overall).toBeGreaterThanOrEqual(0);
    expect(c.inbox.find((m) => m.kind === 'season-end')!.body).toMatch(/bilan de président/);
    expect(p.records.bestFinish).toBeDefined();
    expect(p.records.attendance).toBeDefined();
    expect(p.book[0]!.text).toMatch(/2026-27/);
    closeSeason(c);
    expect(p.start?.year).toBe(2026);
    advance(c, { kind: 'date', date: '2027-07-10' });
    expect(presidencyOf(c).start!.year).toBe(2027);
  });
});
