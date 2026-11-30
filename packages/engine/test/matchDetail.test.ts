import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { simulateMatch } from '../src/match/engine.ts';

/** Phase 5 : le détail du direct (tirs, pression) ne change jamais le résultat. */
describe('détail du match (phase 5)', () => {
  const world = generateWorld({ seed: 'detail', seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
  const ids = Object.keys(world.clubs);
  it('même résultat avec ou sans détail, et tirs cohérents avec les statistiques', () => {
    for (let i = 0; i < 40; i++) {
      const home = world.clubs[ids[i % ids.length]!]!;
      const away = world.clubs[ids[(i + 3) % ids.length]!]!;
      const players = () => JSON.parse(JSON.stringify(world.players)) as typeof world.players;
      const plain = simulateMatch({ seed: `d-${i}`, home, away, players: players() });
      const rich = simulateMatch({ seed: `d-${i}`, home, away, players: players(), detail: true });
      const { pressure, ...richCore } = rich;
      expect({ ...richCore, events: richCore.events.filter((e) => e.type !== 'shot') }).toEqual(plain);
      expect(plain.events.some((e) => e.type === 'shot')).toBe(false);
      for (const side of ['home', 'away'] as const) {
        const shots = rich.events.filter((e) => e.type === 'shot' && e.side === side);
        const goals = side === 'home' ? rich.homeGoals : rich.awayGoals;
        expect(shots.length + goals).toBe(rich.stats[side].shots);
        expect(shots.filter((e) => e.type === 'shot' && e.onTarget).length + goals).toBe(rich.stats[side].shotsOnTarget);
      }
      expect(pressure!.length).toBe(rich.extraTime ? 24 : 18);
      for (const v of pressure!) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(1);
    }
  });
});
