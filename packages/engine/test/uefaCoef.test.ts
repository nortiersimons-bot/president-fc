import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { createSeason, endSeasonAndStartNext, simulateWholeSeason } from '../src/competition/season.ts';
import { accessList, assocCoefficient, entriesForRank, homeRank, leagueRankBonus, seasonClubPoints } from '../src/competition/uefaCoef.ts';
import { bindWorld } from '../src/world/context.ts';

describe('coefficients UEFA évolutifs (0.57)', () => {
  it('bonus de phase de ligue du barème réel', () => {
    expect(leagueRankBonus('UCL', 1)).toBe(12);
    expect(leagueRankBonus('UCL', 30)).toBe(6);
    expect(leagueRankBonus('UEL', 1)).toBe(6);
    expect(leagueRankBonus('UEL', 24)).toBe(0.25);
    expect(leagueRankBonus('UECL', 1)).toBe(4);
    expect(leagueRankBonus('UECL', 9)).toBe(2);
  });

  it('liste d’accès selon le rang et place de la coupe', () => {
    const count = (r: number, c: string) => [...accessList(r).league, accessList(r).cup].filter((s) => s.comp === c).length;
    expect([count(6, 'UCL'), count(6, 'UEL'), count(6, 'UECL')]).toEqual([3, 2, 1]);
    expect([count(7, 'UCL'), count(7, 'UEL'), count(7, 'UECL')]).toEqual([2, 2, 1]);
    // Vainqueur de coupe déjà qualifié : sa place revient au club le mieux classé non qualifié.
    const t = ['a', 'b', 'c', 'd', 'e', 'f'];
    expect(entriesForRank(8, t, 'a').map((x) => `${x.clubId}:${x.comp}:${x.stage}`)).toEqual(['a:UCL:league', 'b:UCL:Q3', 'c:UEL:PO', 'd:UEL:Q2', 'e:UECL:Q2']);
    expect(entriesForRank(7, t, 'f')[0]).toEqual({ clubId: 'f', comp: 'UEL', stage: 'league' });
    // Place de performance européenne : une place de plus en phase de ligue de C1.
    expect(entriesForRank(8, t, 'f', true).filter((x) => x.comp === 'UCL' && x.stage === 'league')).toHaveLength(2);
  });

  it('une saison jouée compte pour le coefficient et le rang de la Belgique', () => {
    const world = createCareerWorld('uefa-bel', 2026);
    bindWorld(world);
    const season = createSeason(world);
    simulateWholeSeason(world, season);
    const pts = seasonClubPoints(season.europe!);
    expect(Object.keys(pts).length).toBe(season.europe!.runs.length);
    expect(Object.values(pts).every((p) => p >= 0)).toBe(true);
    const { next } = endSeasonAndStartNext(world, season);
    const avg = Object.values(pts).reduce((a, b) => a + b, 0) / Object.keys(pts).length;
    expect(world.uefa!.assoc[2026]).toBeCloseTo(avg, 2);
    // 2027-28 : places du rang réel (8e).
    expect(next.europe!.runs.length).toBe(5);
    // Fin 2026-27 : rang calculé avec les points joués.
    expect(assocCoefficient(world, 'Belgique', 2026)).toBeCloseTo(14.2 + 14.4 + 15.65 + 11.4 + world.uefa!.assoc[2026]!, 2);
    const rank = homeRank(world, 2026);
    expect(rank).toBeGreaterThanOrEqual(5);
    expect(rank).toBeLessThanOrEqual(15);
    // Le coefficient d'un club engagé tient compte de la saison.
    const id = season.europe!.runs.map((r) => r.clubId).find((x) => next.europe!.teams[x])!;
    expect(world.uefa!.clubs[id]).toBeGreaterThan(0);
    expect(next.europe!.teams[id]!.coefficient).toBeGreaterThanOrEqual(world.uefa!.clubs[id]! - 0.001);
  });
});
