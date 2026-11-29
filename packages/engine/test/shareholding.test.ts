import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { Rng } from '../src/rng.ts';
import { boardOf } from '../src/board.ts';
import { COMPARABLES, acceptanceChance, adviseOffer, clubValuation, evMultiple, holdAg, makeInvestorOffer, shareholdingDaily, shareholdingOf } from '../src/shareholding.ts';

const career = (clubId: string, seed = 'sh') => newCareer({ world: createCareerWorld(seed), clubId, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('Actionnariat', () => {
  it('multiples des transactions belges réelles', () => {
    const m = COMPARABLES.map((x) => Math.round(evMultiple(x) * 100) / 100);
    expect(m).toEqual([2.28, 1.41, 2.8]);
  });

  it('valorise le club sur ses derniers comptes publiés', () => {
    const b = clubValuation(career('club-brugge'));
    expect(b.revenueBasis).toContain('comptes publiés');
    expect(b.revenueEuros).toBe(110_801_550 + 115_569_810);
    expect(b.equity.mid).toBeGreaterThan(b.equity.low);
    expect(b.equity.high).toBeGreaterThan(b.equity.mid);
    const s = clubValuation(career('standard'));
    expect(s.equity.mid).toBeLessThan(b.equity.mid);
  });

  it('AG : comptes réels de l’exercice clos et décharge selon la confiance', () => {
    const c = career('standard');
    c.world.currentDate = '2026-10-15';
    const r = holdAg(c);
    expect(r.fiscalYear).toBe('2025-26');
    expect(r.resultEuros).toBe(-9_325_684);
    expect(r.discharge).toBe(true);
    boardOf(c).confidence = 20;
    c.world.currentDate = '2027-10-15';
    expect(holdAg(c).discharge).toBe(false);
  });

  it('offre d’investisseur : avis du président, décision de l’actionnaire à 30 jours', () => {
    const c = career('kortrijk', 'offer');
    const o = makeInvestorOffer(c, Rng.fromSeed('x'));
    const neutral = acceptanceChance(c, o);
    adviseOffer(c, o.id, 'for');
    expect(acceptanceChance(c, o)).toBeGreaterThan(neutral);
    c.world.currentDate = o.decisionDate;
    shareholdingDaily(c);
    expect(shareholdingOf(c).offers[0]!.status).not.toBe('pending');
  });
});
