import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { createSeason, endSeasonAndStartNext, simulateWholeSeason } from '../src/competition/season.ts';
import { contTable } from '../src/competition/continental.ts';
import { bindWorld } from '../src/world/context.ts';

const setup = (country: string, seed = `cont2-${country}`) => {
  const world = createCareerWorld(seed, 2026, country);
  bindWorld(world);
  return { world, season: createSeason(world) };
};

describe('coupes continentales secondaires (0.58)', () => {
  it('Sudamericana, ACL Two et Confédération CAF avec leurs engagés', () => {
    const arg = setup('ARG').season;
    expect(arg.continental2?.comp).toBe('SUD');
    expect(arg.continental2!.runs).toHaveLength(6);
    const libIds = new Set(arg.continental!.runs.map((r) => r.clubId));
    expect(arg.continental2!.runs.every((r) => !libIds.has(r.clubId))).toBe(true);
    expect(setup('JPN').season.continental2!.runs.map((r) => r.clubId)).toEqual(['jpn-machida']);
    expect(setup('MAR').season.continental2!.runs.map((r) => `${r.clubId}:${r.entry}`)).toEqual(['mar-raja:P2', 'mar-as-far:P2']);
    expect(setup('MEX').season.continental2).toBeUndefined();
    expect(setup('NZL').season.continental2).toBeUndefined();
  });

  it('Sudamericana jouée en entier : barrage des 2es, 1ers en huitièmes, vainqueur et places suivantes', () => {
    const { world, season } = setup('ARG');
    simulateWholeSeason(world, season);
    const sud = season.continental2!;
    expect(sud.winnerId).toBeDefined();
    expect(sud.drawn.KPO).toHaveLength(16);
    expect(sud.drawn.R16).toHaveLength(16);
    // Les premiers de groupe ne jouent pas le barrage, les deuxièmes oui.
    for (let g = 0; g < 8; g++) {
      const [first, second] = contTable(sud, 'groups', g);
      expect(sud.drawn.KPO).not.toContain(first!.id);
      expect(sud.drawn.KPO).toContain(second!.id);
      expect(sud.drawn.R16).toContain(first!.id);
    }
    // Un club argentin premier de son groupe va directement en huitièmes.
    for (const r of sud.runs) {
      const g = [...Array(8).keys()].find((k) => contTable(sud, 'groups', k).some((x) => x.id === r.clubId))!;
      const rank = contTable(sud, 'groups', g).findIndex((x) => x.id === r.clubId);
      if (rank === 0) expect(r.history[0]).toMatch(/huitièmes/);
      if (rank === 1) expect(r.history[0]).toMatch(/barrages/);
    }
    expect(sud.runs.some((r) => r.prizeEuros > 0)).toBe(true);
    const { next } = endSeasonAndStartNext(world, season);
    expect(next.continental2?.runs).toHaveLength(6);
    const lib = new Set(next.continental!.runs.map((r) => r.clubId));
    expect(next.continental2!.runs.every((r) => !lib.has(r.clubId))).toBe(true);
    if (sud.teams[sud.winnerId!]?.pack) expect(lib.has(sud.winnerId!)).toBe(true);
  });

  it('ACL Two et Confédération CAF vont jusqu’à la finale', () => {
    for (const c of ['JPN', 'MAR']) {
      const { world, season } = setup(c);
      simulateWholeSeason(world, season);
      expect(season.continental2!.winnerId).toBeDefined();
      expect(season.continental2!.runs.every((r) => r.history.length > 0)).toBe(true);
      const { next } = endSeasonAndStartNext(world, season);
      expect(next.continental2!.runs.length).toBe(c === 'JPN' ? 1 : 2);
    }
  });
});
