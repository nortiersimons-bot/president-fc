import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { createSeason, endSeasonAndStartNext, simulateWholeSeason } from '../src/competition/season.ts';

const SEASONS = 50;

describe('Enchaînement de saisons', () => {
  it(`joue ${SEASONS} saisons d'affilée sans blocage et garde un monde cohérent`, () => {
    const world = generateWorld({ seed: 'multi', seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
    let season = createSeason(world);
    const champions: string[] = [];
    for (let s = 0; s < SEASONS; s++) {
      simulateWholeSeason(world, season);
      const { summary, next } = endSeasonAndStartNext(world, season);
      champions.push(summary.champions.D1!);
      expect(summary.cupWinnerId).not.toBeNull();
      expect(summary.promoted).toHaveLength(4);
      expect(summary.relegated).toHaveLength(4);
      // Les clubs montés jouent bien dans leur nouvelle division.
      for (const m of summary.promoted) expect(world.clubs[m.clubId]!.divisionId).toBe(m.to);
      for (const m of summary.relegated) expect(world.clubs[m.clubId]!.divisionId).toBe(m.to);
      expect(world.divisions.map((d) => d.clubIds.length)).toEqual([18, 16, 6]);
      expect(world.seasonYear).toBe(2027 + s);
      // Effectifs reconstitués, sans joueur fantôme ni doublon.
      const seen = new Set<string>();
      for (const club of Object.values(world.clubs)) {
        expect(club.playerIds.length).toBeGreaterThanOrEqual(18);
        expect(club.playerIds.length).toBeLessThanOrEqual(26);
        const gk = club.playerIds.filter((id) => world.players[id]!.position === 'GK').length;
        expect(gk).toBeGreaterThanOrEqual(2);
        for (const id of club.playerIds) {
          expect(seen.has(id)).toBe(false);
          seen.add(id);
          const p = world.players[id]!;
          expect(p.clubId).toBe(club.id);
          expect(p.yellowCards).toBe(0);
        }
      }
      expect(next.year).toBe(world.seasonYear);
      season = next;
    }
    expect(champions).toHaveLength(SEASONS);
  }, 600_000);
});
