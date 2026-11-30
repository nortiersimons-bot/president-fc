import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { advanceOneDay, createSeason, endSeasonAndStartNext, simulateWholeSeason } from '../src/competition/season.ts';
import { createIntercontinental, intercontinentalDaily, icWinner } from '../src/competition/intercontinental.ts';
import { bindWorld, displayIso } from '../src/world/context.ts';

describe('Coupe intercontinentale (0.53)', () => {
  it('le vainqueur de la Libertadores joue le Derby des Amériques en décembre, puis la suite jusqu’à la finale', () => {
    const world = createCareerWorld('ic-arg', 2026, 'ARG');
    bindWorld(world);
    const season = createSeason(world);
    // Les adversaires deviennent très faibles : le club argentin gagne la Libertadores.
    for (const t of Object.values(season.continental!.teams)) if (!t.pack) t.level = 1;
    simulateWholeSeason(world, season);
    const ic = world.intercontinental!;
    expect(ic).toBeDefined();
    expect(ic.packClubId).toBe(season.continental!.winnerId);
    const derby = ic.matches.find((m) => m.stage === 'DERBY')!;
    expect(displayIso(derby.date)).toBe('2027-12-10');
    let s = season;
    for (let d = 0; d < 400 && !ic.winnerId; d++) {
      if (world.currentDate >= `${s.year + 1}-06-30`) s = endSeasonAndStartNext(world, s).next;
      else advanceOneDay(world, s);
    }
    expect(ic.winnerId).toBeDefined();
    expect(ic.matches.map((m) => m.stage).sort()).toEqual(['AAP', 'CHAL', 'DERBY', 'F', 'R1']);
    expect(ic.history.length).toBeGreaterThan(1);
    expect(ic.prizeEuros).toBeGreaterThan(0);
  });

  it('premier tour chez le vainqueur asiatique, puis Coupe Afrique-Asie-Pacifique', () => {
    const world = createCareerWorld('ic-jpn', 2026, 'JPN');
    bindWorld(world);
    world.currentDate = '2027-06-01';
    const ic = createIntercontinental(world, 'ACL', 'jpn-kashima', 2027)!;
    const r1 = ic.matches.find((m) => m.stage === 'R1')!;
    expect(r1.homeId).toBe('jpn-kashima');
    expect(r1.neutral).toBe(false);
    expect(r1.date).toBe('2027-09-23');
    expect(Object.values(ic.teams).map((t) => t.slot).sort()).toEqual(['ACL', 'CAF', 'CCC', 'LIB', 'OFC', 'UEFA']);
    world.currentDate = r1.date;
    intercontinentalDaily(world, ic);
    const aap = ic.matches.find((m) => m.stage === 'AAP')!;
    expect([aap.homeId, aap.awayId]).toContain(icWinner(r1));
    expect(createIntercontinental(world, 'OFC', 'jpn-kashima', 2027)).toBeUndefined();
  });
});
