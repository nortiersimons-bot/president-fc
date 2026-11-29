import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { answerInterview, giveFreeInterview, lunchWith, pressOf, relationFeeFactor, relationWith, rivalsOf } from '../src/press.ts';
import { imageOf } from '../src/imagePresident.ts';

function start(clubId = 'standard'): Career {
  return newCareer({ world: createCareerWorld('presse'), clubId, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
}

function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.kind === 'staff-poach' ? 'refuse' : p.options[0]!.id } : { action: 'accept' });
}

describe('Presse et relations', () => {
  it('derbies réels et relation de départ plus froide avec un rival', () => {
    const c = start();
    expect(rivalsOf('standard').sort()).toEqual(['anderlecht', 'charleroi']);
    expect(relationWith(c, 'anderlecht')).toBe(35);
    expect(relationWith(c, 'genk')).toBe(50);
  });

  it('interview de présentation : la réponse change l’image', () => {
    const c = start();
    advance(c, { kind: 'day' });
    const iv = pressOf(c).interviews.find((i) => i.kind === 'presentation')!;
    expect(iv.status).toBe('pending');
    const before = imageOf(c).sponsors;
    answerInterview(c, iv.id, 'prudence');
    expect(imageOf(c).sponsors).toBe(before + 3);
    expect(() => answerInterview(c, iv.id, 'prudence')).toThrow();
  });

  it('sans réponse en trois jours, le club ne commente pas', () => {
    const c = start();
    for (let i = 0; i < 5; i++) { advance(c, { kind: 'day' }); resolveAll(c); }
    expect(pressOf(c).interviews.find((i) => i.kind === 'presentation')!.status).toBe('silent');
  });

  it('déjeuners plafonnés et effet borné sur les transferts', () => {
    const c = start();
    expect(lunchWith(c, 'genk')).toContain('56/100');
    expect(lunchWith(c, 'genk')).toContain('déjà déjeuné');
    pressOf(c).relations['genk'] = 100;
    expect(relationFeeFactor(c, 'genk')).toBeCloseTo(1.1);
    pressOf(c).relations['genk'] = 0;
    expect(relationFeeFactor(c, 'genk')).toBeCloseTo(0.9);
    expect(giveFreeInterview(c, 'supporters')).toContain('Ultras +3');
    expect(giveFreeInterview(c, 'supporters')).toContain('prochaine interview');
  });

  it('revue de presse tirée des matchs joués', () => {
    const c = start();
    for (let g = 0; g < 200 && c.world.currentDate < '2026-10-15'; g++) {
      const r = advance(c, { kind: 'date', date: '2026-10-15' });
      if (r.stoppedBecause === 'decision') resolveAll(c);
    }
    const review = pressOf(c).review;
    expect(review.length).toBeGreaterThan(5);
    expect(review.some((x) => /Standard de Liège/.test(x.text))).toBe(true);
  });
});
