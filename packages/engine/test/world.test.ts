import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { abilityAt } from '../src/world/positions.ts';
import { ageAt } from '../src/world/dates.ts';

const spec = { seed: 'test-monde', seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS };

describe('Génération du monde', () => {
  const world = generateWorld(spec);

  it('crée une D1 de 18 clubs, une D2 de 16 clubs et une réserve N1 non simulée', () => {
    expect(world.divisions.map((d) => d.clubIds.length)).toEqual([18, 16, 6]);
    expect(world.divisions.map((d) => d.simulated)).toEqual([true, true, false]);
    expect(Object.keys(world.clubs)).toHaveLength(40);
  });

  it('est identique pour une même graine', () => {
    expect(JSON.stringify(generateWorld(spec))).toBe(JSON.stringify(world));
  });

  it('donne des noms de clubs uniques', () => {
    const names = Object.values(world.clubs).map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('donne à chaque club 20 à 22 joueurs dont 3 gardiens et au moins 2 attaquants', () => {
    for (const club of Object.values(world.clubs)) {
      expect(club.playerIds.length).toBeGreaterThanOrEqual(20);
      expect(club.playerIds.length).toBeLessThanOrEqual(22);
      const positions = club.playerIds.map((id) => world.players[id]!.position);
      expect(positions.filter((p) => p === 'GK')).toHaveLength(3);
      expect(positions.filter((p) => p === 'ST').length).toBeGreaterThanOrEqual(2);
      for (const id of club.playerIds) expect(world.players[id]!.clubId).toBe(club.id);
    }
  });

  it('garde des attributs entre 1 et 20 et des âges entre 16 et 36 ans', () => {
    for (const p of Object.values(world.players)) {
      for (const v of Object.values(p.attributes)) {
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(20);
      }
      const age = ageAt(p.birthDate, world.currentDate);
      expect(age).toBeGreaterThanOrEqual(16);
      expect(age).toBeLessThanOrEqual(36);
      expect(p.potential).toBeGreaterThanOrEqual(abilityAt(p.attributes, p.position) - 0.05);
    }
  });

  it('rend les clubs de D1 plus forts en moyenne que ceux de D2', () => {
    const avg = (divId: string) => {
      const ids = world.divisions.find((d) => d.id === divId)!.clubIds.flatMap((c) => world.clubs[c]!.playerIds);
      return ids.reduce((s, id) => s + abilityAt(world.players[id]!.attributes, world.players[id]!.position), 0) / ids.length;
    };
    expect(avg('D1')).toBeGreaterThan(avg('D2') + 1);
  });
});
