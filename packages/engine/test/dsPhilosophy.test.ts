import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { dsPhilosophy, dsScore, type MarketView } from '../src/transfer/president.ts';

const start = () => newCareer({ world: createCareerWorld('philosophie'), clubId: 'mechelen', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
const view = (o: Partial<MarketView>): MarketView => ({ player: {} as never, clubName: '', age: 26, perceived: 12, value: 0 as never, ask: 1_000_000_00 as never, wage: 0 as never, sellerProbability: 0.8, playerProbability: 0.8, ...o });

describe('philosophie de recrutement du directeur sportif', () => {
  it('deux DS de même niveau mais de caractère différent ne retiennent pas le même joueur', () => {
    const c = start();
    const ds = c.world.staff[c.world.clubs[c.clubId]!.staffIds.DS!]!;
    const star = view({ perceived: 13.5, ask: 3_000_000_00 as never, sellerProbability: 0.5, playerProbability: 0.6 });
    const safe = view({ perceived: 12.4, ask: 800_000_00 as never });
    const kid = view({ perceived: 11.9, age: 19, ask: 600_000_00 as never });
    const budget = 3_500_000_00;
    const pick = () => { const ph = dsPhilosophy(c); return [star, safe, kid].sort((a, b) => dsScore(b, ph, budget) - dsScore(a, ph, budget))[0]; };
    Object.assign(ds.personality, { prudence: 17, riskTolerance: 6, patience: 9, audacity: 8 });
    expect(dsPhilosophy(c).id).toBe('prudent');
    expect(pick()).toBe(safe);
    Object.assign(ds.personality, { prudence: 6, riskTolerance: 17, patience: 8, audacity: 15 });
    expect(dsPhilosophy(c).id).toBe('parieur');
    expect(pick()).toBe(star);
    Object.assign(ds.personality, { prudence: 10, riskTolerance: 10, patience: 18, audacity: 10 });
    expect(dsPhilosophy(c).id).toBe('formateur');
    expect(pick()).toBe(kid);
  });

  it('un DS prudent écarte les dossiers trop incertains que le parieur garde', () => {
    const c = start();
    const ds = c.world.staff[c.world.clubs[c.clubId]!.staffIds.DS!]!;
    Object.assign(ds.personality, { prudence: 17, riskTolerance: 5 });
    const prudent = dsPhilosophy(c).minChance;
    Object.assign(ds.personality, { prudence: 5, riskTolerance: 17 });
    expect(dsPhilosophy(c).minChance).toBeLessThan(prudent);
  });
});
