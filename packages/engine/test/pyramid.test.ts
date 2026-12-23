import { describe, expect, it } from 'vitest';
import { createPyramid, takeoverCandidates } from '../src/pyramid/build.ts';
import { applySeasonMoves } from '../src/pyramid/moves.ts';
import { lastRoundDate, playLightUntil, scheduleSeason, seasonOver, seriesTable } from '../src/pyramid/season.ts';

// Limite connue : aucune province flamande n'est encore relevée, la D3 VV ne peut se compléter que depuis un réservoir
// presque vide. Sa taille peut baisser d'un club ; elle est vérifiée à part (au moins 14).
const sizes = (p: ReturnType<typeof createPyramid>) =>
  Object.fromEntries(Object.values(p.series).filter((s) => s.level < 9 && !(s.level === 5 && s.wing === 'VV') && !(s.wing === 'FFA' && (s.level === 4 || s.level === 5))).map((s) => [s.id, s.clubIds.length]));

describe('pyramide belge 2026-27', () => {
  it('contient les niveaux 1 à 9 et des clubs uniques', () => {
    const p = createPyramid('t');
    const levels = new Set(Object.values(p.series).map((s) => s.level));
    expect([...levels].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const all = Object.values(p.series).flatMap((s) => s.clubIds);
    expect(new Set(all).size).toBe(all.length);
    expect(all.every((id) => p.clubs[id])).toBe(true);
    expect(p.series['LG-P4A']!.clubIds.length).toBe(15);
    expect(takeoverCandidates(p, 'HT-P4D').every((c) => !c.reserveOf)).toBe(true);
  });

  it.each(['cinq', 'a', 'b', 'c', 'd', 'e', 'f', 'g'])('joue cinq saisons (graine %s) en gardant la taille des séries et les règles des équipes B', (seed) => {
    const p = createPyramid(seed);
    const before = sizes(p);
    const total = Object.values(p.series).reduce((n, s) => n + s.clubIds.length, 0);
    for (let y = 0; y < 5; y++) {
      scheduleSeason(p, seed);
      playLightUntil(p, lastRoundDate(p), seed);
      expect(seasonOver(p)).toBe(true);
      const champion = seriesTable(p, 'LG-P1')[0]!.clubId;
      const moves = applySeasonMoves(p, seed);
      expect(moves.length).toBeGreaterThan(20);
      if (!p.clubs[champion]!.reserveOf) expect(moves.some((m) => m.clubId === champion && m.kind === 'montée')).toBe(true);
      expect(sizes(p)).toEqual(before);
      // Depuis la réforme : deux séries de D2 et trois de D3, douze clubs partout.
      expect(['D2FFAA', 'D2FFAB', 'D3FFAA', 'D3FFAB', 'D3FFAC'].map((id) => p.series[id]?.clubIds.length)).toEqual([12, 12, 12, 12, 12]); expect(p.series.D2FFA).toBeUndefined();
      for (const s of Object.values(p.series)) if (s.level === 5 && s.wing === 'VV') expect(s.clubIds.length).toBeGreaterThanOrEqual(14);
      const now = Object.values(p.series).reduce((n, s) => n + s.clubIds.length, 0) + Object.values(p.reservoir).reduce((n, r) => n + (r?.length ?? 0), 0);
      expect(now).toBe(total);
      const level = new Map(Object.values(p.series).flatMap((s) => s.clubIds.map((id) => [id, s.level] as const)));
      for (const [id, l] of level) {
        const parent = p.clubs[id]!.reserveOf;
        if (parent && level.has(parent)) expect(l).toBeGreaterThan(level.get(parent)!);
      }
    }
    expect(p.year).toBe(2031);
  });
});
