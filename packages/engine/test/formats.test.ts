import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { bindWorld, displayIso } from '../src/world/context.ts';
import { createSeason, endSeasonAndStartNext, halfStandings, simulateWholeSeason, standingsFor } from '../src/competition/season.ts';
import { roundTies, tieWinner } from '../src/competition/cup.ts';
import { isWindowOpen } from '../src/transfer/market.ts';
import type { PackCountry } from '../src/world/packs.ts';

function play(country: PackCountry, seed = 'fmt') {
  const world = createCareerWorld(`${seed}-${country}`, 2026, country);
  bindWorld(world);
  const season = createSeason(world);
  simulateWholeSeason(world, season);
  return { world, season };
}

describe('Formats réels des packs (0.47)', () => {
  it('Argentine : Apertura et Clausura de 15 journées, clásicos, phases finales à 16, deux relégués', () => {
    const { world, season } = play('ARG');
    const league = season.competitions.find((c) => c.kind === 'league')!;
    const fx = season.fixtures.filter((f) => f.competitionId === league.id);
    expect(fx.length).toBe(30 * 30 / 2);
    // Chaque club joue 30 matchs, dont un deuxième contre son rival (journée 23).
    for (const id of league.clubIds) expect(fx.filter((f) => f.homeId === id || f.awayId === id).length).toBe(30);
    const derby = fx.find((f) => f.round === 23 && [f.homeId, f.awayId].includes('arg-boca'))!;
    expect([derby.homeId, derby.awayId].sort()).toEqual(['arg-boca', 'arg-river']);
    expect(halfStandings(season, league.id, 0).every((r) => r.played === 15)).toBe(true);
    expect(season.knockouts!.length).toBe(2);
    for (const ko of season.knockouts!) {
      expect(ko.seeds.length).toBe(16);
      expect(ko.winnerId).toBeTruthy();
      // Demi-finales et finale sur terrain neutre, un seul match par tour.
      expect(roundTies(season.fixtures, ko, 2).every((legs) => legs.length === 1 && legs[0]!.neutral)).toBe(true);
    }
    // Saison réelle 2027 : tout se joue sur l'année civile.
    const last = season.fixtures.reduce((m, f) => (f.date > m ? f.date : m), '');
    expect(displayIso(last).slice(0, 4)).toBe('2027');
    const annual = standingsFor(season, league.id);
    const { summary } = endSeasonAndStartNext(world, season);
    expect(summary.titles!.map((t) => t.name)).toEqual(['Apertura', 'Clausura']);
    expect(summary.champions.D1).toBe(annual[0]!.clubId);
    expect(summary.relegated.length).toBe(2);
    expect(summary.relegated.map((m) => m.clubId)).toContain(annual.at(-1)!.clubId);
    expect(summary.promoted.length).toBe(2);
    expect(world.divisions.find((d) => d.level === 1)!.clubIds.length).toBe(30);
    expect(world.leagueRecords?.[annual[0]!.clubId]?.[0]?.played).toBe(30);
  });

  it('Mexique : Liguilla des 8 premiers à chaque phase, pas de relégation', () => {
    const { world, season } = play('MEX');
    for (const ko of season.knockouts!) {
      expect(ko.seeds.length).toBe(8);
      expect(ko.winnerId).toBeTruthy();
      for (const legs of roundTies(season.fixtures, ko, 0)) {
        expect(legs.length).toBe(2);
        // Le mieux classé reçoit au retour et passe en cas d'égalité.
        expect(legs[1]!.seedFavorite).toBe(legs[1]!.homeId);
        expect(tieWinner(legs)).toBeTruthy();
      }
    }
    const { summary } = endSeasonAndStartNext(world, season);
    expect(summary.relegated.length).toBe(0);
    expect(summary.champions.D1).toBe(season.knockouts![1]!.winnerId);
  });

  it('Ligue 1 et Botola : barrages contre la division inférieure', () => {
    for (const [country, pairs] of [['FRA', 1], ['MAR', 2]] as const) {
      const { world, season } = play(country);
      const bar = season.barrages!;
      expect(bar.done).toBe(true);
      expect(bar.pairs.length).toBe(pairs);
      const rows = standingsFor(season, season.competitions.find((c) => c.kind === 'league')!.id);
      expect(bar.pairs[0]!.upper).toBe(rows[country === 'FRA' ? 15 : 12]!.clubId);
      const lost = bar.outcomes.filter((o) => o.winner === o.lower).length;
      const { summary } = endSeasonAndStartNext(world, season);
      expect(summary.relegated.length).toBe(2 + lost);
      expect(summary.promoted.length).toBe(2 + lost);
    }
  });

  it('J1 : trois relégués et trois promus', () => {
    const { world, season } = play('JPN');
    const { summary } = endSeasonAndStartNext(world, season);
    expect(summary.relegated.length).toBe(3);
    expect(summary.promoted.length).toBe(3);
  });

  it('mercato : périodes propres à chaque ligue', () => {
    const fra = createCareerWorld('w-fra', 2026, 'FRA');
    bindWorld(fra);
    expect(isWindowOpen('2026-09-01')).toBe(true);
    expect(isWindowOpen('2026-09-02')).toBe(false);
    const jpn = createCareerWorld('w-jpn', 2026, 'JPN');
    bindWorld(jpn);
    expect(isWindowOpen('2027-02-15')).toBe(true);
    expect(isWindowOpen('2027-01-15')).toBe(false);
    const bel = createCareerWorld('w-bel', 2026);
    bindWorld(bel);
    expect(isWindowOpen('2026-09-06')).toBe(true);
    expect(isWindowOpen('2026-09-07')).toBe(false);
  });

  it('trois saisons de suite sans blocage, tailles des divisions conservées', () => {
    for (const country of ['ARG', 'MEX', 'MAR', 'FRA', 'JPN', 'NZL'] as const) {
      const world = createCareerWorld(`multi-${country}`, 2026, country);
      bindWorld(world);
      const size = world.divisions.map((d) => d.clubIds.length);
      let season = createSeason(world);
      for (let y = 0; y < 3; y++) {
        simulateWholeSeason(world, season);
        season = endSeasonAndStartNext(world, season).next;
        expect(world.divisions.map((d) => d.clubIds.length)).toEqual(size);
      }
    }
  }, 300_000);

  it('coupes nationales réelles (0.48) : vainqueur, terrain neutre en Argentine, pas de coupe au Mexique', () => {
    for (const country of ['FRA', 'ARG', 'MAR', 'JPN', 'NZL'] as const) {
      const { world, season } = play(country, 'cup');
      const cup = season.cup;
      expect(cup.rounds.length).toBeGreaterThanOrEqual(3);
      expect(cup.winnerId).toBeTruthy();
      expect(cup.rounds.at(-1)!.name).toBe('Finale');
      // Les tours se suivent dans l'ordre.
      const dates = cup.rounds.map((r) => r.dates[0]!);
      expect([...dates].sort()).toEqual(dates);
      const fx = season.fixtures.filter((f) => f.competitionId === cup.id);
      if (country === 'ARG') expect(fx.every((f) => f.neutral && f.noExtraTime)).toBe(true);
      if (country === 'FRA') expect(fx.filter((f) => f.noExtraTime).length).toBe(fx.length - 1);
      const d1 = world.divisions.find((d) => d.level === 1)!;
      for (const id of d1.clubIds) expect(cup.participants!.includes(id) || cup.byes.includes(id)).toBe(true);
    }
    const mex = createCareerWorld('cup-MEX', 2026, 'MEX');
    bindWorld(mex);
    expect(createSeason(mex).cup.rounds.length).toBe(0);
  }, 120_000);

  it('aucun club ne joue deux matchs à moins de deux jours d’intervalle', () => {
    for (const country of ['FRA', 'ARG', 'MAR', 'JPN', 'NZL', 'MEX'] as const) {
      const { season } = play(country, 'gap');
      const byClub = new Map<string, string[]>();
      for (const f of season.fixtures) for (const id of [f.homeId, f.awayId]) byClub.set(id, [...(byClub.get(id) ?? []), f.date]);
      const clashes: string[] = [];
      for (const [id, dates] of byClub) {
        const d = [...dates].sort();
        for (let i = 1; i < d.length; i++) if ((Date.parse(d[i]!) - Date.parse(d[i - 1]!)) / 86_400_000 < 2) clashes.push(`${country} ${id} ${d[i - 1]} ${d[i]}`);
      }
      expect(clashes).toEqual([]);
    }
  }, 120_000);
});
