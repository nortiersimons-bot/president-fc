import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { simulateMatch } from '../src/match/engine.ts';
import { selectLineup } from '../src/match/lineup.ts';
import { Rng } from '../src/rng.ts';

const world = generateWorld({ seed: 'test-match', seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
const [homeId, awayId] = world.divisions[0]!.clubIds;
const home = world.clubs[homeId!]!;
const away = world.clubs[awayId!]!;

describe('Moteur de match', () => {
  it('donne exactement le même match pour la même graine', () => {
    const a = simulateMatch({ seed: 'm1', home, away, players: world.players });
    const b = simulateMatch({ seed: 'm1', home, away, players: JSON.parse(JSON.stringify(world.players)) as typeof world.players });
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('produit un score cohérent avec les événements et les statistiques', () => {
    for (let i = 0; i < 300; i++) {
      const r = simulateMatch({ seed: `coherence-${i}`, home, away, players: world.players });
      const goals = (side: string) => r.events.filter((e) => e.type === 'goal' && e.side === side).length;
      expect(goals('home')).toBe(r.homeGoals);
      expect(goals('away')).toBe(r.awayGoals);
      expect(r.stats.home.shotsOnTarget).toBeGreaterThanOrEqual(r.homeGoals);
      expect(r.stats.home.shots).toBeGreaterThanOrEqual(r.stats.home.shotsOnTarget);
      expect(r.stats.home.possession + r.stats.away.possession).toBe(100);
      const subs = r.events.filter((e) => e.type === 'sub' && e.side === 'home').length;
      expect(subs).toBeLessThanOrEqual(5);
      for (const e of r.events) {
        expect(e.minute).toBeGreaterThanOrEqual(1);
        expect(e.minute).toBeLessThanOrEqual(90);
        if (e.type === 'goal' && e.assistId) expect(e.assistId).not.toBe(e.playerId);
      }
      // Les buteurs étaient bien sur le terrain.
      const onPitch = new Set(r.players.map((l) => l.playerId));
      for (const e of r.events) if (e.type === 'goal') expect(onPitch.has(e.playerId)).toBe(true);
    }
  });

  it('aligne onze titulaires dont un gardien, sans blessé ni suspendu', () => {
    const players = JSON.parse(JSON.stringify(world.players)) as typeof world.players;
    const injured = home.playerIds.slice(0, 3);
    for (const id of injured) players[id]!.injuryDays = 10;
    players[home.playerIds[5]!]!.suspensionMatches = 1;
    const lineup = selectLineup(home, players, Rng.fromSeed('compo'));
    expect(lineup.starters).toHaveLength(11);
    expect(lineup.starters.filter((s) => s.position === 'GK')).toHaveLength(1);
    const all = [...lineup.starters.map((s) => s.playerId), ...lineup.bench];
    expect(new Set(all).size).toBe(all.length);
    for (const id of [...injured, home.playerIds[5]!]) expect(all).not.toContain(id);
  });

  it('fait gagner plus souvent l’équipe la plus forte sans garantir sa victoire', () => {
    const d1 = world.divisions[0]!.clubIds.map((id) => world.clubs[id]!);
    const strong = d1.reduce((a, b) => (a.reputation > b.reputation ? a : b));
    const weak = d1.reduce((a, b) => (a.reputation < b.reputation ? a : b));
    let wins = 0, losses = 0;
    const n = 600;
    for (let i = 0; i < n; i++) {
      const r = simulateMatch({ seed: `force-${i}`, home: strong, away: weak, players: world.players });
      if (r.homeGoals > r.awayGoals) wins++;
      if (r.homeGoals < r.awayGoals) losses++;
    }
    expect(wins / n).toBeGreaterThan(0.55);
    expect(losses).toBeGreaterThan(0);
  });
});
