import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { advanceOneDay, createSeason, isSeasonFinished, lastFixtureDate, simulateWholeSeason, standingsFor } from '../src/competition/season.ts';

const spec = { seed: 'test-saison', seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS };

describe('Saison complète', () => {
  it('joue tous les matchs et produit des classements cohérents', () => {
    const world = generateWorld(spec);
    const season = createSeason(world);
    expect(season.fixtures.filter((f) => !f.competitionId.startsWith('CUP'))).toHaveLength(18 * 17 + 15 * 14);
    simulateWholeSeason(world, season);
    expect(isSeasonFinished(season)).toBe(true);
    for (const comp of season.competitions.filter((c) => c.kind === 'league')) {
      const table = standingsFor(season, comp.id);
      const n = comp.clubIds.length;
      for (const row of table) expect(row.played).toBe(2 * (n - 1));
      const goalsFor = table.reduce((s, r) => s + r.goalsFor, 0);
      const goalsAgainst = table.reduce((s, r) => s + r.goalsAgainst, 0);
      expect(goalsFor).toBe(goalsAgainst);
      const points = table.reduce((s, r) => s + r.points, 0);
      const draws = season.fixtures.filter((f) => f.competitionId === comp.id && f.result!.homeGoals === f.result!.awayGoals).length;
      // Points retirés par la Commission des licences (dettes échues au contrôle de mars).
      const penalties = (season.penalties ?? []).filter((x) => x.competitionId === comp.id).reduce((s, x) => s + x.points, 0);
      expect(points).toBe(3 * n * (n - 1) - draws - penalties);
    }
  });

  it('donne exactement la même saison après sauvegarde et rechargement en cours de route', () => {
    const w1 = generateWorld(spec);
    const s1 = createSeason(w1);
    simulateWholeSeason(w1, s1);

    const w2 = generateWorld(spec);
    const s2 = createSeason(w2);
    while (w2.currentDate < '2026-12-01') advanceOneDay(w2, s2);
    // Sauvegarde puis rechargement : on repart d'une copie JSON.
    const w3 = JSON.parse(JSON.stringify(w2));
    const s3 = JSON.parse(JSON.stringify(s2));
    const end = lastFixtureDate(s3);
    while (w3.currentDate < end) advanceOneDay(w3, s3);
    expect(JSON.stringify(s3.fixtures.map((f: { result: unknown }) => f.result))).toBe(
      JSON.stringify(s1.fixtures.map((f) => f.result)),
    );
  });

  it('ne fait jouer aucun joueur blessé ou suspendu', () => {
    const world = generateWorld({ ...spec, seed: 'test-indispos' });
    const season = createSeason(world);
    const end = lastFixtureDate(season);
    let checked = 0;
    while (world.currentDate < end) {
      const nextDate = world.currentDate;
      const before = JSON.parse(JSON.stringify(world.players)) as typeof world.players;
      const played = advanceOneDay(world, season);
      for (const f of played) {
        for (const line of f.result!.lineups.home.starters.concat(f.result!.lineups.away.starters)) {
          const p = before[line.playerId]!;
          // La récupération du jour a lieu avant le match : un jour de blessure restant est encore purgé.
          const suspended = f.competitionId.startsWith('CUP') || f.competitionId.startsWith('PO-') ? p.cupSuspensionMatches : p.suspensionMatches;
          expect(p.injuryDays <= 1 && suspended === 0).toBe(true);
          checked++;
        }
      }
      expect(world.currentDate > nextDate).toBe(true);
    }
    expect(checked).toBeGreaterThan(10_000);
  });
});
