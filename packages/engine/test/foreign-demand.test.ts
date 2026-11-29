import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { createSeason, simulateWholeSeason } from '../src/competition/season.ts';
import { FOREIGN_DEMAND_EUROS } from '../src/transfer/market.ts';

describe('Demande étrangère plafonnée aux montants réels', () => {
  it('ne dépasse pas, sur une fenêtre, ce que l’étranger dépense réellement en Belgique', () => {
    const w = createCareerWorld('demande-etrangere');
    const season = createSeason(w);
    simulateWholeSeason(w, season);
    // La fenêtre d'hiver est la dernière ouverte pendant la saison.
    expect(w.foreignSales?.window).toBe(`${season.year + 1}-hiver`);
    expect(w.foreignSales!.total).toBeLessThanOrEqual(FOREIGN_DEMAND_EUROS.winter * 100);
    expect(w.foreignSales!.total).toBeGreaterThan(0);
  });
});
