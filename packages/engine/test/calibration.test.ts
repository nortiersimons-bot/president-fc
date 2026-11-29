/**
 * Porte du jalon 1 : plus de 10 000 matchs de D1 simulés doivent rester dans
 * des fourchettes encadrant les statistiques réelles du championnat belge.
 *
 * Repères relevés le 29/11/2026 :
 * - futbol24.com, Jupiler Pro League 2024-25 (315 matchs, play-offs probablement inclus) :
 *   2,77 buts/match, 43,8 % victoires à domicile, 28,6 % nuls, 27,6 % victoires à l'extérieur, 8,9 % de 0-0.
 * - fbref.com, 2024-25 (échantillon de 80 matchs) : 26,6 tirs, 2,81 xG, 4,18 jaunes, 0,14 à 0,19 rouge par match.
 * - footystats.org, 2025-26 (240 matchs) : 2,62 buts/match.
 * Les fourchettes laissent une marge, car ces repères varient d'une saison à l'autre.
 */
import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { createSeason, simulateWholeSeason, standingsFor } from '../src/competition/season.ts';

describe('Calibrage du moteur sur le championnat belge', () => {
  it('reste dans les fourchettes réalistes sur plus de 10 000 matchs', () => {
    let matches = 0, goals = 0, home = 0, draws = 0, away = 0, nil = 0, shots = 0, yellows = 0, reds = 0;
    let topScorerMax = 0;
    const championPts: number[] = [];
    for (let s = 0; matches < 10_000; s++) {
      const world = generateWorld({ seed: `porte-j1-${s}`, seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
      const season = createSeason(world);
      simulateWholeSeason(world, season);
      const scorers = new Map<string, number>();
      for (const f of season.fixtures) {
        if (!f.competitionId.startsWith('D1')) continue;
        const r = f.result!;
        matches++;
        goals += r.homeGoals + r.awayGoals;
        if (r.homeGoals > r.awayGoals) home++; else if (r.homeGoals < r.awayGoals) away++; else draws++;
        if (r.homeGoals + r.awayGoals === 0) nil++;
        shots += r.stats.home.shots + r.stats.away.shots;
        yellows += r.stats.home.yellowCards + r.stats.away.yellowCards;
        reds += r.stats.home.redCards + r.stats.away.redCards;
        for (const e of r.events) if (e.type === 'goal') scorers.set(e.playerId, (scorers.get(e.playerId) ?? 0) + 1);
      }
      topScorerMax = Math.max(topScorerMax, ...scorers.values());
      championPts.push(standingsFor(season, season.competitions[0]!.id)[0]!.points);
    }
    const rate = (x: number) => x / matches;
    expect(rate(goals)).toBeGreaterThan(2.5);
    expect(rate(goals)).toBeLessThan(2.95);
    expect(rate(home)).toBeGreaterThan(0.4);
    expect(rate(home)).toBeLessThan(0.48);
    expect(rate(draws)).toBeGreaterThan(0.23);
    expect(rate(draws)).toBeLessThan(0.31);
    expect(rate(away)).toBeGreaterThan(0.25);
    expect(rate(away)).toBeLessThan(0.33);
    expect(rate(nil)).toBeGreaterThan(0.06);
    expect(rate(nil)).toBeLessThan(0.11);
    expect(rate(shots)).toBeGreaterThan(23);
    expect(rate(shots)).toBeLessThan(30);
    expect(rate(yellows)).toBeGreaterThan(3.6);
    expect(rate(yellows)).toBeLessThan(4.8);
    expect(rate(reds)).toBeGreaterThan(0.1);
    expect(rate(reds)).toBeLessThan(0.3);
    // Pas de saison absurde : champion entre 55 et 95 points sur 34 journées (médiane simulée ≈ 69), buteur sous 45 buts.
    for (const pts of championPts) {
      expect(pts).toBeGreaterThanOrEqual(55);
      expect(pts).toBeLessThanOrEqual(95);
    }
    expect(topScorerMax).toBeLessThan(45);
  }, 120_000);
});
