import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { counterSponsor, sponsorTalk } from '../src/staff/commercial.ts';

describe('négociation d’une offre de partenariat', () => {
  it('une demande raisonnable passe, une demande folle fâche', () => {
    const c = newCareer({ world: createCareerWorld('sponsor-talk'), clubId: 'kortrijk', presidentName: 'Test', involvement: 'quotidien', now: '2026-11-29T00:00:00Z' });
    let prop = pendingProposals(c).find((p) => p.kind === 'sponsor-offer');
    for (let g = 0; g < 400 && !prop && c.phase === 'season'; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'day' });
      prop = pendingProposals(c).find((p) => p.kind === 'sponsor-offer');
    }
    expect(prop).toBeDefined();
    const [a, b] = prop!.options.filter((o) => o.id !== 'wait');
    const t0 = sponsorTalk(prop!, a!.id)!;
    expect(counterSponsor(c, prop!.id, a!.id, t0.current * 1.02)).toContain('accepte');
    if (b) {
      const tb = sponsorTalk(prop!, b.id)!;
      counterSponsor(c, prop!.id, b.id, tb.current * 2);
      expect(sponsorTalk(prop!, b.id)!.mood).toBeLessThan(50);
    }
  });
});
