import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { commitmentsDaily, commitmentsOf, promise } from '../src/commitments.ts';
import { imageOf } from '../src/imagePresident.ts';
import { answerInterview, pressOf } from '../src/press.ts';

const start = () => newCareer({ world: createCareerWorld('engagements'), clubId: 'mechelen', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('registre des engagements', () => {
  it('une promesse de renforts non tenue coûte plus cher aux ultras qu’elle n’a rapporté', () => {
    const c = start();
    c.world.currentDate = '2027-05-30';
    promise.signings(c);
    const k = commitmentsOf(c).list[0]!;
    expect(k.dueOn).toBe('2027-09-01');
    const before = imageOf(c).groups.ultras;
    commitmentsDaily(c);
    expect(k.status).toBe('open');
    c.world.currentDate = '2027-09-01';
    commitmentsDaily(c);
    expect(k.status).toBe('broken');
    expect(k.outcome).toMatch(/0 recrue/);
    expect(imageOf(c).groups.ultras).toBeLessThan(before);
    expect(c.inbox[0]!.title).toMatch(/Promesse non tenue/);
  });

  it('remplacer un joueur vendu : tenu si l’effectif revient au niveau promis', () => {
    const c = start();
    const club = c.world.clubs[c.clubId]!;
    const pos = c.world.players[club.playerIds[0]!]!.position;
    const n = club.playerIds.filter((id) => c.world.players[id]!.position === pos).length;
    promise.replace(c, pos, n);
    const k = commitmentsOf(c).list[0]!;
    c.world.currentDate = k.dueOn;
    commitmentsDaily(c);
    expect(k.status).toBe('kept');
  });

  it('les engagements ouverts ne sont jamais effacés du registre', () => {
    const c = start();
    promise.signings(c);
    for (let i = 0; i < 40; i++) { promise.reaction(c); commitmentsOf(c).list[0]!.status = 'kept'; }
    expect(commitmentsOf(c).list.some((k) => k.text.startsWith('Recruter'))).toBe(true);
    expect(commitmentsOf(c).list.length).toBeLessThanOrEqual(30);
  });

  it('« viser haut » en conférence de presse devient un engagement jugé en fin de saison', () => {
    const c = start();
    const outlet = 'Le quotidien' as never;
    pressOf(c).interviews.push({ id: 'T1', date: c.world.currentDate, kind: 'presentation', outlet, question: '?', decideBy: '2099-01-01', status: 'pending' });
    answerInterview(c, 'T1', 'ambition');
    const k = commitmentsOf(c).list[0]!;
    expect(k.text).toMatch(/Viser haut/);
    expect(k.check.kind).toBe('rank');
    expect(k.dueOn > c.world.currentDate).toBe(true);
  });
});
