import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { academyOf, academyQuality, answerApproach, bestProspect, setAcademyBudget, trainingCompensation } from '../src/academy.ts';
import { academyDaily } from '../src/academy.ts';

describe('Formation', () => {
  it('qualité tirée du classement réel des licences jeunes', () => {
    const w = createCareerWorld('academie');
    expect(academyQuality(w, w.clubs['club-brugge']!)).toMatchObject({ quality: 18, rank: 1 });
    expect(academyQuality(w, w.clubs['club-nxt']!).rank).toBe(1);
    expect(academyQuality(w, w.clubs['lokeren']!).quality).toBe(8);
    expect(academyQuality(w, w.clubs['dender']!).rank).toBeNull();
  });

  it('indemnité de formation FIFA (annexe 4 du RSTP)', () => {
    expect(trainingCompensation(18, 1)).toBe(4 * 10_000 + 2 * 90_000);
    expect(trainingCompensation(23, 2)).toBe(4 * 10_000 + 6 * 60_000);
  });

  it('budget supplémentaire : dépense mensuelle et gain de qualité en juillet', () => {
    const c = newCareer({ world: createCareerWorld('academie-2'), clubId: 'standard', presidentName: 'T', now: '2026-11-29T00:00:00Z' });
    const q0 = academyQuality(c.world, c.world.clubs.standard!).quality;
    setAcademyBudget(c, 2_000_000);
    c.world.currentDate = '2027-07-01';
    academyDaily(c);
    expect(academyQuality(c.world, c.world.clubs.standard!).quality).toBeCloseTo(q0 + 1, 5);
  });

  it('approche étrangère : garder le jeune ou toucher l’indemnité', () => {
    const c = newCareer({ world: createCareerWorld('academie-3'), clubId: 'club-brugge', presidentName: 'T', now: '2026-11-29T00:00:00Z' });
    let found = false;
    for (let y = 2027; y < 2040 && !found; y++) {
      c.world.currentDate = `${y}-06-15`;
      academyDaily(c);
      found = academyOf(c).approaches.some((a) => a.status === 'pending');
      if (!found && bestProspect(c) === null) break;
    }
    if (!found) return;
    const ap = academyOf(c).approaches[0]!;
    answerApproach(c, ap.id, false);
    expect(ap.status).toBe('left');
    expect(c.world.players[ap.playerId]!.clubId).toBeNull();
  });
});
