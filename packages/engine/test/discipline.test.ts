import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { applyMatchConsequences } from '../src/competition/season.ts';
import { DEFAULT_LEAGUE_RULES, type Fixture } from '../src/competition/types.ts';
import type { MatchEvent, MatchResult } from '../src/match/types.ts';

const world = generateWorld({ seed: 'discipline', seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
const [h, a] = world.divisions[0]!.clubIds as [string, string];
const fixture: Fixture = { id: 'f', competitionId: 'D1-2026', round: 1, date: '2026-08-01', homeId: h, awayId: a };
const pid = world.clubs[h]!.playerIds[4]!;

function result(events: MatchEvent[], seed = 's'): MatchResult {
  return { seed, homeGoals: 0, awayGoals: 0, extraTime: false, penalties: null, events, players: [], stats: {} as never, lineups: {} as never };
}

describe('Discipline', () => {
  it('suspend 1 match au 5e jaune et 2 matchs au 9e', () => {
    const p = world.players[pid]!;
    p.yellowCards = 4; p.suspensionMatches = 0;
    applyMatchConsequences(world, fixture, result([{ minute: 10, type: 'yellow', side: 'home', playerId: pid }]), DEFAULT_LEAGUE_RULES);
    expect(p.yellowCards).toBe(5);
    expect(p.suspensionMatches).toBe(1);
    p.yellowCards = 8; p.suspensionMatches = 0;
    applyMatchConsequences(world, fixture, result([{ minute: 10, type: 'yellow', side: 'home', playerId: pid }]), DEFAULT_LEAGUE_RULES);
    expect(p.suspensionMatches).toBe(2);
    p.yellowCards = 6; p.suspensionMatches = 0;
    applyMatchConsequences(world, fixture, result([{ minute: 10, type: 'yellow', side: 'home', playerId: pid }]), DEFAULT_LEAGUE_RULES);
    expect(p.suspensionMatches).toBe(0);
  });

  it('sanctionne un double jaune d’un match, sans compter le second jaune dans le cumul', () => {
    const p = world.players[pid]!;
    p.yellowCards = 0; p.suspensionMatches = 0;
    applyMatchConsequences(world, fixture, result([
      { minute: 20, type: 'yellow', side: 'home', playerId: pid },
      { minute: 70, type: 'yellow', side: 'home', playerId: pid },
      { minute: 70, type: 'red', side: 'home', playerId: pid, secondYellow: true },
    ]), DEFAULT_LEAGUE_RULES);
    expect(p.yellowCards).toBe(1);
    expect(p.suspensionMatches).toBe(1);
  });

  it('donne 1 à 3 matchs pour un rouge direct, de façon reproductible', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const p = world.players[pid]!;
      p.suspensionMatches = 0;
      applyMatchConsequences(world, fixture, result([{ minute: 30, type: 'red', side: 'home', playerId: pid, secondYellow: false }], `r${i}`), DEFAULT_LEAGUE_RULES);
      expect(p.suspensionMatches).toBeGreaterThanOrEqual(1);
      expect(p.suspensionMatches).toBeLessThanOrEqual(3);
      seen.add(p.suspensionMatches);
    }
    expect(seen.size).toBe(3);
  });
});
