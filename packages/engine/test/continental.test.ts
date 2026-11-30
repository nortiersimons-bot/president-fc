import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { createSeason, endSeasonAndStartNext, simulateWholeSeason } from '../src/competition/season.ts';
import { contTable, contTieWinner, foreignLevel } from '../src/competition/continental.ts';
import { CONT_FORMATS, FOREIGN_POOL } from '../src/world/continentalData.ts';
import { bindWorld, displayIso } from '../src/world/context.ts';

const COUNTRIES = { ARG: 'LIB', MEX: 'CCC', JPN: 'ACL', MAR: 'CAF', NZL: 'OFC' } as const;
const setup = (country: string, seed = `cont-${country}`) => {
  const world = createCareerWorld(seed, 2026, country);
  bindWorld(world);
  return { world, season: createSeason(world) };
};

describe('compétitions continentales des packs (0.52)', () => {
  it('chaque pack hors Europe a sa compétition, avec les engagés réels de la première édition', () => {
    for (const [country, comp] of Object.entries(COUNTRIES)) {
      const { season } = setup(country);
      expect(season.continental?.comp).toBe(comp);
      expect(season.continental!.runs.length).toBeGreaterThan(0);
    }
    expect(setup('MEX').season.continental!.runs.map((r) => r.clubId)).toContain('mex-cruz-azul');
    expect(setup('JPN').season.continental!.runs.find((r) => r.clubId === 'jpn-gamba')!.entry).toBe('P');
    expect(setup('NZL').season.continental!.runs.map((r) => r.clubId)).toEqual(['nzl-auckland-city']);
    expect(setup('FRA').season.continental).toBeUndefined();
    expect(setup('BEL').season.continental).toBeUndefined();
  });

  it('les clubs étrangers sont classés comme leurs championnats', () => {
    const lvl = (name: string) => foreignLevel(Object.values(FOREIGN_POOL).flat().find((c) => c.name === name)!);
    expect(lvl('Flamengo')).toBeGreaterThan(lvl('Peñarol'));
    expect(lvl('Peñarol')).toBeGreaterThan(lvl('Bolívar'));
    expect(lvl('Al Ahly')).toBeGreaterThan(lvl('Espérance de Tunis'));
  });

  it('les dates réelles sont respectées après conversion du calendrier', () => {
    const { season } = setup('ARG');
    const g = season.continental!.matches.find((m) => m.stage === 'groups' || m.stage === 'P2')!;
    expect(displayIso(g.date).slice(0, 4)).toBe('2027');
    const j = setup('JPN').season.continental!.matches.find((m) => m.stage === 'P')!;
    expect(j.date).toBe('2026-08-11');
  });

  it('une saison complète va jusqu’au vainqueur, paie les primes et donne les places de la saison suivante', () => {
    for (const country of Object.keys(COUNTRIES)) {
      const { world, season } = setup(country);
      simulateWholeSeason(world, season);
      const c = season.continental!;
      expect(c.winnerId, country).toBeDefined();
      expect(c.matches.every((m) => !!m.result)).toBe(true);
      const last = CONT_FORMATS[c.comp].stages.at(-1)!;
      expect(c.matches.filter((m) => m.stage === last.id).length).toBe(last.legs);
      // Aucun club du pack ne joue en championnat la veille ou le lendemain d'un match continental.
      for (const m of c.matches) {
        for (const id of [m.homeId, m.awayId].filter((x) => c.teams[x]!.pack)) {
          const clash = season.fixtures.find((f) => (f.homeId === id || f.awayId === id) && f.competitionId.startsWith('D1') && Math.abs(Date.parse(f.date) - Date.parse(m.date)) < 2 * 86400000);
          expect(clash, `${country} ${id} ${m.date}`).toBeUndefined();
        }
      }
      const { next, summary } = endSeasonAndStartNext(world, season);
      expect(summary.continental?.runs.length).toBeGreaterThan(0);
      expect(next.continental?.comp).toBe(c.comp);
      const table = summary.tables.D1!.map((r) => r.clubId);
      if (country === 'MAR') expect(next.continental!.runs.map((r) => r.clubId).sort()).toEqual(table.slice(0, 2).sort());
      if (country === 'NZL') expect(next.continental!.runs[0]!.clubId).toBe(table[0]);
      if (country === 'MEX') expect(next.continental!.runs.length).toBe(9);
    }
  });

  it('règle des buts à l’extérieur (CAF) et classements de groupe', () => {
    const legs = [
      { id: 'a', stage: 'P1', round: 1, date: '2026-09-12', homeId: 'A', awayId: 'B', result: { home: 0, away: 0 } },
      { id: 'b', stage: 'P1', round: 2, date: '2026-09-19', homeId: 'B', awayId: 'A', result: { home: 1, away: 1 } },
    ];
    expect(contTieWinner(legs, true)).toBe('A');
    expect(contTieWinner(legs, false)).toBeNull();
    const { world, season } = setup('NZL');
    simulateWholeSeason(world, season);
    const t = contTable(season.continental!, 'groups', 0);
    expect(t).toHaveLength(4);
    expect(t.every((r) => r.played === 3)).toBe(true);
  });
});
