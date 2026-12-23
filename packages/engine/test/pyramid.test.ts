import { describe, expect, it } from 'vitest';
import { createPyramid, surveyedProvinces, takeoverCandidates } from '../src/pyramid/build.ts';
import { applySeasonMoves } from '../src/pyramid/moves.ts';
import { lastRoundDate, playLightUntil, scheduleSeason, seasonOver, seriesTable } from '../src/pyramid/season.ts';

// Le bas de chaque province absorbe les écarts (elle monte ou perd un club de plus que prévu) : sa taille est vérifiée à part.
type Pyr = ReturnType<typeof createPyramid>;
const bas = (p: Pyr, prov?: string) => Math.max(...Object.values(p.series).filter((s) => s.province === prov).map((s) => s.level));
const sizes = (p: Pyr) =>
  Object.fromEntries(Object.values(p.series).filter((s) => !(s.province && s.level === bas(p, s.province)) && !(s.wing === 'FFA' && (s.level === 4 || s.level === 5))).map((s) => [s.id, s.clubIds.length]));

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

  it('relève les dix provinces, du sommet au bas, et chaque équipe B a son équipe première', () => {
    const p = createPyramid('dix');
    expect(surveyedProvinces(p).sort()).toEqual(['ANT', 'BW', 'HT', 'LG', 'LIM', 'LX', 'NA', 'OVL', 'VBR', 'WVL']);
    for (const prov of surveyedProvinces(p)) expect(bas(p, prov)).toBe(prov === 'LX' || prov === 'BW' ? 8 : 9);
    const niveau = new Map(Object.values(p.series).flatMap((s) => s.clubIds.map((id) => [id, s.level] as const)));
    for (const c of Object.values(p.clubs)) if (c.reserveOf && niveau.has(c.reserveOf)) expect(niveau.get(c.id)! + (niveau.get(c.id) === bas(p, c.province) ? 1 : 0), c.name).toBeGreaterThan(niveau.get(c.reserveOf)!);
    for (const c of Object.values(p.clubs)) if (/ B$/.test(c.name)) expect(p.clubs[c.reserveOf ?? ''], c.name).toBeTruthy();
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
      for (const s of Object.values(p.series)) if (s.province) expect(s.clubIds.length, s.id).toBeGreaterThanOrEqual(8);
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
