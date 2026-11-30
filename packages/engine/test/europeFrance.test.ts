import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { createSeason, endSeasonAndStartNext, simulateWholeSeason } from '../src/competition/season.ts';
import { frenchEntries } from '../src/competition/europe.ts';
import { homeTopSeason } from '../src/competition/uefaCoef.ts';
import { bindWorld } from '../src/world/context.ts';

describe('coupes d’Europe des clubs français (0.54)', () => {
  it('les sept clubs français de 2026-27 jouent leur phase de ligue avec leur effectif', () => {
    const world = createCareerWorld('eu-fra', 2026, 'FRA');
    bindWorld(world);
    const season = createSeason(world);
    const eu = season.europe!;
    expect(eu.runs.map((r) => r.clubId).sort()).toEqual(['fra-lens', 'fra-lille', 'fra-lyon', 'fra-marseille', 'fra-monaco', 'fra-psg', 'fra-rennes']);
    expect(eu.runs.find((r) => r.clubId === 'fra-psg')!.comp).toBe('UCL');
    // Aucun doublon : PSG n'existe pas aussi comme club étranger.
    expect(Object.values(eu.teams).filter((t) => t.name === 'Paris Saint-Germain')).toHaveLength(1);
    expect(eu.teams['fra-psg']!.country).toBe('France');
    simulateWholeSeason(world, season);
    for (const c of ['UCL', 'UEL', 'UECL'] as const) {
      expect(eu.comps[c].league).toHaveLength(36);
      expect(eu.comps[c].winnerId).toBeDefined();
    }
    expect(eu.runs.every((r) => r.prizeEuros > 0)).toBe(true);
    const { next, summary } = endSeasonAndStartNext(world, season);
    const table = summary.tables.D1!.map((r) => r.clubId);
    const runs = next.europe!.runs;
    // Places du rang réel de la France (5e) ; une place de plus en C1 si la France a fini parmi les deux meilleures associations.
    const extra = homeTopSeason(world, 2026) ? 1 : 0;
    expect(runs.filter((r) => r.comp === 'UCL' && r.stage === 'league').map((r) => r.clubId).sort()).toEqual(table.slice(0, 3 + extra).sort());
    expect(runs.find((r) => r.clubId === table[3 + extra])!.stage).toBe('Q3');
    expect(next.continental).toBeUndefined();
  });

  it('places françaises : coupe hors du top 5 en C3, sinon le 6e prend sa place', () => {
    const t = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    expect(frenchEntries(t, 'h').map((x) => `${x.clubId}:${x.comp}:${x.stage}`)).toEqual(['h:UEL:league', 'a:UCL:league', 'b:UCL:league', 'c:UCL:league', 'd:UCL:Q3', 'e:UEL:league', 'f:UECL:PO']);
    expect(frenchEntries(t, 'b').map((x) => `${x.clubId}:${x.comp}:${x.stage}`).slice(4)).toEqual(['e:UEL:league', 'f:UEL:league', 'g:UECL:PO']);
  });
});
