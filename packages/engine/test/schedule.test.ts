import { describe, expect, it } from 'vitest';
import { Rng } from '../src/rng.ts';
import { buildLeagueFixtures, DEFAULT_BREAKS, isBreakSaturday, roundRobinPairs } from '../src/competition/schedule.ts';
import { computeStandings } from '../src/competition/standings.ts';
import { DEFAULT_LEAGUE_RULES, type Fixture } from '../src/competition/types.ts';
import { addDays } from '../src/world/dates.ts';

const clubs = Array.from({ length: 18 }, (_, i) => `c${i + 1}`);

describe('Calendrier aller-retour', () => {
  const rounds = roundRobinPairs(clubs);

  it('compte 34 journées de 9 matchs pour 18 clubs', () => {
    expect(rounds).toHaveLength(34);
    for (const r of rounds) expect(r).toHaveLength(9);
  });

  it('fait jouer chaque club une seule fois par journée', () => {
    for (const r of rounds) {
      const ids = r.flat();
      expect(new Set(ids).size).toBe(18);
    }
  });

  it('fait recevoir chaque adversaire exactement une fois', () => {
    const seen = new Set<string>();
    for (const [h, a] of rounds.flat()) {
      expect(seen.has(`${h}>${a}`)).toBe(false);
      seen.add(`${h}>${a}`);
    }
    expect(seen.size).toBe(18 * 17);
  });

  it('équilibre domicile et extérieur (17 chacun) sans plus de 2 matchs consécutifs au même endroit', () => {
    for (let k = 0; k < 50; k++) {
    const shuffled = Rng.fromSeed(`ordre-${k}`).shuffle(clubs);
    const rounds = roundRobinPairs(shuffled);
    for (const c of clubs) {
      const venues = rounds.map((r) => (r.find(([h]) => h === c) ? 'D' : 'E'));
      expect(venues.filter((v) => v === 'D')).toHaveLength(17);
      expect(venues.join('')).not.toMatch(/DDD|EEE/);
    }
    }
    // 16 clubs (D2) aussi.
    const d2 = roundRobinPairs(clubs.slice(0, 16));
    for (const c of clubs.slice(0, 16)) {
      const venues = d2.map((r) => (r.find(([h]) => h === c) ? 'D' : 'E')).join('');
      expect(venues).not.toMatch(/DDD|EEE/);
    }
  });

  it('place les journées entre fin juillet et fin mai, hors trêves', () => {
    const fixtures = buildLeagueFixtures('D1-2026', clubs, '2026-07-24', Rng.fromSeed('cal'));
    const dates = fixtures.map((f) => f.date).sort();
    expect(dates[0]! >= '2026-07-24').toBe(true);
    expect(dates.at(-1)! <= '2027-05-31').toBe(true);
    const saturdays = new Set(fixtures.map((f) => (f.id.endsWith('-1') ? addDays(f.date, 1) : f.date)));
    for (const f of fixtures) {
      const sat = [addDays(f.date, -1), f.date, addDays(f.date, 1)].find((d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 6)!;
      expect(isBreakSaturday(sat, DEFAULT_BREAKS)).toBe(false);
    }
    expect(saturdays.size).toBeGreaterThan(0);
  });
});

describe('Classement', () => {
  const mk = (id: string, h: string, a: string, hg: number, ag: number): Fixture => ({
    id, competitionId: 'L', round: 1, date: '2026-08-01', homeId: h, awayId: a,
    result: { seed: '', homeGoals: hg, awayGoals: ag, extraTime: false, penalties: null, events: [], players: [],
      stats: { home: {} as never, away: {} as never }, lineups: {} as never },
  });

  it('compte 3 points la victoire, 1 le nul, et départage par le nombre de victoires', () => {
    const fixtures = [mk('1', 'A', 'B', 2, 0), mk('2', 'C', 'A', 0, 0), mk('3', 'B', 'C', 1, 1), mk('4', 'C', 'B', 1, 1), mk('5', 'B', 'A', 1, 0)];
    const table = computeStandings(['A', 'B', 'C'], fixtures, DEFAULT_LEAGUE_RULES);
    expect(table.map((r) => [r.clubId, r.points])).toEqual([['A', 4], ['B', 5], ['C', 3]].sort((x, y) => (y[1] as number) - (x[1] as number)));
    const a = table.find((r) => r.clubId === 'A')!;
    expect(a).toMatchObject({ played: 3, wins: 1, draws: 1, losses: 1, goalsFor: 2, goalsAgainst: 1 });
  });

  it('à égalité de points, le club avec plus de victoires passe devant', () => {
    // X : 1 victoire, 2 défaites (3 pts) ; Y : 3 nuls (3 pts), meilleure différence de buts.
    const fixtures = [mk('1', 'X', 'A', 1, 0), mk('2', 'X', 'B', 0, 1), mk('3', 'A', 'X', 1, 0), mk('4', 'Y', 'A', 0, 0), mk('5', 'Y', 'B', 0, 0), mk('6', 'B', 'Y', 0, 0)];
    const table = computeStandings(['X', 'Y', 'A', 'B'], fixtures, DEFAULT_LEAGUE_RULES);
    const ix = table.findIndex((r) => r.clubId === 'X');
    const iy = table.findIndex((r) => r.clubId === 'Y');
    expect(table[ix]!.points).toBe(table[iy]!.points);
    expect(ix).toBeLessThan(iy);
  });
});
