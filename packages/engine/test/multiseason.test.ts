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
      const sizes = world.divisions.map((d) => d.clubIds.length);
      const d1Before = new Set(world.divisions.find((d) => d.level === 1)!.clubIds);
      const { summary, next } = endSeasonAndStartNext(world, season);
      champions.push(summary.champions.D1!);
      expect(summary.cupWinnerId).not.toBeNull();
      expect(summary.promoted.length).toBeGreaterThanOrEqual(4);
      // Un club privé de licence descend directement en D1 amateur : les divisions gardent leur taille.
      expect(world.divisions.map((d) => d.clubIds.length)).toEqual(sizes);
      // Montée en D1 : le champion éligible et le vainqueur des barrages, jamais une équipe U23.
      const upToD1 = summary.promoted.filter((m) => m.to === 'D1').map((m) => m.clubId);
      // Deux montées, plus une par club de D1 privé de licence (sa place revient à la D2).
      const refusedD1 = Object.entries(season.licences ?? {}).filter(([id, l]) => d1Before.has(id) && l.outcome !== 'D1').length;
      expect(upToD1.length).toBeGreaterThanOrEqual(2);
      expect(upToD1.length).toBeLessThanOrEqual(2 + refusedD1);
      // Le vainqueur des barrages monte s'il a la licence de D1 (stade : voir licence.ts).
      const po = season.playoff!.winnerId!;
      if (season.licences?.[po]?.outcome === 'D1' || !season.licences?.[po]) expect(upToD1).toContain(po);
      for (const id of upToD1) expect(season.licences?.[id]?.outcome ?? 'D1').toBe('D1');
      for (const id of upToD1) expect(world.clubs[id]!.reserveOf).toBeUndefined();
      for (const c of Object.values(world.clubs)) {
        if (!c.reserveOf) continue;
        const lvl = (id: string) => world.divisions.find((d) => d.clubIds.includes(id))!.level;
        // Exception : un club parent tombé dans la dernière division (il n'y a rien en dessous).
        if (lvl(c.reserveOf) === Math.max(...world.divisions.map((d) => d.level))) continue;
        expect(lvl(c.id)).toBeGreaterThan(lvl(c.reserveOf));
      }
      // Les clubs montés jouent bien dans leur nouvelle division.
      for (const m of summary.promoted) expect(world.clubs[m.clubId]!.divisionId).toBe(m.to);
      for (const m of summary.relegated) expect(world.clubs[m.clubId]!.divisionId).toBe(m.to);
      expect(world.divisions.map((d) => d.clubIds.length)).toEqual([18, 15, 12]);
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
