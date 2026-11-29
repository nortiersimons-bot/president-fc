import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { createSeason, simulateWholeSeason } from '../src/competition/season.ts';
import { roundTies, tieWinner } from '../src/competition/cup.ts';
import { weekday } from '../src/world/dates.ts';

describe('Coupe nationale', () => {
  for (const seed of ['coupe-a', 'coupe-b', 'coupe-c']) {
    it(`désigne un vainqueur unique en respectant le format (${seed})`, () => {
      const world = generateWorld({ seed, seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
      const season = createSeason(world);
      simulateWholeSeason(world, season);
      const cup = season.cup;
      const cupFixtures = season.fixtures.filter((f) => f.competitionId === cup.id);
      // 34 clubs : 2 matchs préliminaires, 16 + 8 + 4 matchs, 2 demi-finales aller-retour, 1 finale.
      expect(cupFixtures).toHaveLength(2 + 16 + 8 + 4 + 4 + 1);
      expect(cup.entrants.map((e) => e.length)).toEqual([4, 32, 16, 8, 4, 2]);
      for (const f of cupFixtures) expect(weekday(f.date)).toBe(3);
      // Les 4 préliminaires viennent de D2.
      for (const id of cup.entrants[0]!) expect(world.clubs[id]!.divisionId).toBe('D2');

      // Un club éliminé ne rejoue plus.
      for (let r = 1; r < cup.rounds.length; r++) {
        const qualified = new Set(roundTies(season.fixtures, cup, r - 1).map((legs) => tieWinner(legs)));
        for (const id of cup.entrants[r]!) {
          if (r === 1 && !cup.entrants[0]!.includes(id)) continue; // exemptés
          expect(qualified.has(id)).toBe(true);
        }
      }

      const final = cupFixtures.find((f) => f.round === cup.rounds.length)!;
      expect(final.result!.lineups).toBeDefined();
      expect(cup.winnerId).toBe(tieWinner([final]));

      // Demi-finales : la prolongation n'a lieu qu'au retour, et pas de règle des buts à l'extérieur.
      for (const legs of roundTies(season.fixtures, cup, 4)) {
        expect(legs).toHaveLength(2);
        expect(legs[0]!.result!.extraTime).toBe(false);
        expect(legs[0]!.result!.penalties).toBeNull();
        const [l1, l2] = legs as [typeof legs[0], typeof legs[0]];
        const homeAgg = l2.result!.homeGoals + l1.result!.awayGoals;
        const awayAgg = l2.result!.awayGoals + l1.result!.homeGoals;
        const regular = l2.result!.events.filter((e) => e.type === 'goal' && e.minute <= 90);
        void regular;
        if (homeAgg === awayAgg) expect(l2.result!.penalties).not.toBeNull();
        else expect(l2.result!.penalties).toBeNull();
      }
    });
  }

  it('va aux tirs au but quand un match sec reste nul après prolongation', () => {
    let shootouts = 0;
    for (const seed of ['tab-1', 'tab-2', 'tab-3', 'tab-4']) {
      const world = generateWorld({ seed, seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
      const season = createSeason(world);
      simulateWholeSeason(world, season);
      for (const f of season.fixtures.filter((x) => x.competitionId === season.cup.id && !x.id.endsWith('-L1'))) {
        const r = f.result!;
        if (!f.id.endsWith('-L2')) {
          if (r.homeGoals === r.awayGoals) {
            expect(r.extraTime).toBe(true);
            expect(r.penalties).not.toBeNull();
            expect(r.penalties!.home).not.toBe(r.penalties!.away);
            shootouts++;
          } else {
            expect(r.penalties).toBeNull();
          }
        }
      }
    }
    expect(shootouts).toBeGreaterThan(0);
  });
});
