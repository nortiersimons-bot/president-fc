import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { createSeason, simulateWholeSeason } from '../src/competition/season.ts';

/** La feuille de match raconte un seul et même match : score, événements, statistiques et notes concordent. */
describe('cohérence des feuilles de match', () => {
  it('score, buteurs, tirs, xG, cartons, possession et notes concordent sur une saison complète', () => {
    const world = generateWorld({ seed: 'coherence', seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
    const season = createSeason(world);
    simulateWholeSeason(world, season);
    const errors: string[] = [];
    for (const f of season.fixtures) {
      const r = f.result;
      if (!r) continue;
      for (const side of ['home', 'away'] as const) {
        const st = r.stats[side];
        const g = side === 'home' ? r.homeGoals : r.awayGoals;
        const goals = r.events.filter((e) => e.type === 'goal' && e.side === side);
        if (st.goals !== g) errors.push(`${f.id} stats.goals`);
        if (!r.extraTime && goals.length !== g) errors.push(`${f.id} buts`);
        if (!r.extraTime && r.players.filter((p) => p.side === side).reduce((a, p) => a + p.goals, 0) !== g) errors.push(`${f.id} buteurs`);
        if (st.shotsOnTarget < g || st.shots < st.shotsOnTarget) errors.push(`${f.id} tirs`);
        if (goals.reduce((a, e) => a + (e.type === 'goal' ? e.xg : 0), 0) > st.xg + 0.01) errors.push(`${f.id} xG`);
        if (r.events.filter((e) => e.type === 'yellow' && e.side === side).length !== st.yellowCards) errors.push(`${f.id} jaunes`);
        if (r.events.filter((e) => e.type === 'red' && e.side === side).length !== st.redCards) errors.push(`${f.id} rouges`);
      }
      if (r.stats.home.possession + r.stats.away.possession !== 100) errors.push(`${f.id} possession`);
      if (r.players.some((p) => !(p.rating >= 1 && p.rating <= 10))) errors.push(`${f.id} notes`);
    }
    expect(errors.slice(0, 5)).toEqual([]);
  });
});
