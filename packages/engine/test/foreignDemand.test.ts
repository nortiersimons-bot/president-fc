import { describe, expect, it } from 'vitest';
import { FOREIGN_DEMAND_BY_COUNTRY } from '../src/transfer/market.ts';

describe('ventes à l’étranger par championnat (0.51)', () => {
  it('chaque pays jouable a son propre volume, ordonné comme le réel', () => {
    for (const k of ['BEL', 'FRA', 'ARG', 'MEX', 'JPN', 'MAR', 'NZL']) expect(FOREIGN_DEMAND_BY_COUNTRY[k]).toBeDefined();
    const y = (k: string) => FOREIGN_DEMAND_BY_COUNTRY[k]!.year;
    expect(y('FRA')).toBeGreaterThan(y('BEL'));
    expect(y('BEL')).toBeGreaterThan(y('ARG'));
    expect(y('ARG')).toBeGreaterThan(y('MEX'));
    expect(y('MEX')).toBeGreaterThan(y('JPN'));
    expect(y('JPN')).toBeGreaterThan(y('MAR'));
    expect(y('MAR')).toBeGreaterThan(y('NZL'));
  });
});
