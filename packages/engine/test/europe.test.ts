import { describe, expect, it } from 'vitest';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from '../src/world/generate.ts';
import { createSeason, endSeasonAndStartNext, simulateWholeSeason } from '../src/competition/season.ts';
import { belgianEntries, belgianLevel, leagueTable } from '../src/competition/europe.ts';
import { levelFromSkill } from '../src/world/belgium.ts';
import { UEFA_PRIZES } from '../src/world/europeData.ts';
import { daysBetween } from '../src/world/dates.ts';

describe('Coupes d’Europe', () => {
  const world = generateWorld({ seed: 'europe-test', seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
  const season = createSeason(world);
  const eu = season.europe!;

  it('reprend les parcours réels des clubs belges en 2026-27', () => {
    expect(eu.runs.map((r) => `${r.clubId}:${r.comp}:${r.stage}`)).toEqual([
      'club-brugge:UCL:league', 'union-sg:UCL:Q3', 'anderlecht:UEL:Q2', 'sint-truiden:UEL:PO', 'gent:UECL:Q2',
    ]);
    const unionQ3 = eu.matches.filter((m) => m.id.includes('UCL-Q3-union-sg'));
    expect(unionQ3.map((m) => eu.teams[m.homeId === 'union-sg' ? m.awayId : m.homeId]!.name)).toEqual(['Bodø/Glimt', 'Bodø/Glimt']);
  });

  it('met les clubs belges sur la même échelle de niveau que la note footballtransfers', () => {
    expect(Math.abs(belgianLevel(world, 'club-brugge', 'x') - levelFromSkill(65.8))).toBeLessThan(1);
  });

  it('joue toute la saison : 36 clubs par phase de ligue, un vainqueur, des primes UEFA réelles', () => {
    simulateWholeSeason(world, season);
    for (const c of ['UCL', 'UEL', 'UECL'] as const) {
      expect(new Set(eu.comps[c].league).size).toBe(36);
      const perTeam = c === 'UECL' ? 6 : 8;
      for (const r of leagueTable(eu, c)) expect(r.played).toBe(perTeam);
      expect(eu.comps[c].winnerId).toBeTruthy();
    }
    const all = new Set<string>();
    for (const c of ['UCL', 'UEL', 'UECL'] as const) for (const id of eu.comps[c].league) { expect(all.has(id)).toBe(false); all.add(id); }
    const brugge = eu.runs.find((r) => r.clubId === 'club-brugge')!;
    expect(brugge.prizeEuros).toBeGreaterThanOrEqual(UEFA_PRIZES.UCL.start);
    const ledger = world.ledger['club-brugge']!.filter((t) => t.category === 'uefa-prize');
    expect(ledger.reduce((s, t) => s + t.cash, 0)).toBe(brugge.prizeEuros * 100);
  });

  it('ne fait jamais jouer un club belge en championnat dans les deux jours suivant un match européen', () => {
    for (const m of eu.matches) for (const id of [m.homeId, m.awayId]) {
      if (!eu.teams[id]?.belgian) continue;
      for (const f of season.fixtures) if ((f.homeId === id || f.awayId === id) && f.competitionId.startsWith('D1')) {
        const gap = daysBetween(m.date, f.date);
        expect(gap === 1 || gap === 2).toBe(false);
      }
    }
  });

  it('qualifie les clubs belges de la saison suivante selon la liste d’accès', () => {
    expect(belgianEntries(['a', 'b', 'c', 'd', 'e'], 'f')).toEqual([
      { clubId: 'f', comp: 'UEL', stage: 'PO' }, { clubId: 'a', comp: 'UCL', stage: 'league' }, { clubId: 'b', comp: 'UCL', stage: 'Q3' },
      { clubId: 'c', comp: 'UEL', stage: 'Q2' }, { clubId: 'd', comp: 'UECL', stage: 'Q2' },
    ]);
    const { next } = endSeasonAndStartNext(world, season);
    expect(next.europe?.runs.length).toBe(5);
    expect(next.europe?.runs.some((r) => r.comp === 'UCL' && r.stage === 'league')).toBe(true);
  });
});
