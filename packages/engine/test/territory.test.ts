import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { changeActor, grudge, setProjectUpkeep, startProject, territoryDaily, territoryOf, territoryProjects, territoryFromRequest, DECAY_PER_MONTH } from '../src/territory.ts';

const start = (club = 'mechelen') => newCareer({ world: createCareerWorld('territoire'), clubId: club, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('réseau d’acteurs locaux', () => {
  it('un refus laisse une rancune dont l’acteur se souvient', () => {
    const c = start();
    territoryFromRequest(c, 'bourgmestre', false, 1, 'Le bourgmestre demande un entretien');
    expect(territoryOf(c).relations.commune).toBeLessThan(50);
    expect(grudge(c, 'commune')?.text).toMatch(/Pas reçu/);
  });

  it('les relations extrêmes bougent de moins en moins', () => {
    const c = start();
    const t = territoryOf(c);
    t.relations.ecole = 95;
    changeActor(c, 'ecole', 10, 'test');
    expect(t.relations.ecole).toBeLessThan(97);
  });

  it('un projet exige des relations, coûte au club et livre ses effets', () => {
    const c = start();
    const t = territoryOf(c);
    const synth = () => territoryProjects(c).find((p) => p.id === 'synthetique')!;
    expect(synth().blockers.length).toBeGreaterThan(0);
    expect(() => startProject(c, 'synthetique')).toThrow(/Pas encore possible/);
    t.relations.commune = 70; t.relations.amateur = 60; t.relations.riverains = 60;
    const p = synth();
    expect(p.clubCost).toBe(p.total - p.thirdCost);
    const id = c.world.clubs[c.clubId]!.reserveOf ?? c.clubId;
    const before = c.world.academyTerritoryBonus?.[id] ?? 0;
    const cash = c.world.finance[c.clubId]!.cash;
    startProject(c, 'synthetique');
    expect(c.world.finance[c.clubId]!.cash).toBe(cash - p.clubCost * 100);
    expect(() => startProject(c, 'synthetique')).toThrow(/déjà/);
    c.world.currentDate = '2027-10-15';
    territoryDaily(c);
    expect(t.projects[0]!.status).toBe('done');
    expect(c.world.academyTerritoryBonus![id]).toBeGreaterThan(before);
  });

  it('un projet d’affluence augmente le public des matchs à domicile', () => {
    const c = start();
    const t = territoryOf(c);
    t.relations.commune = 60; t.relations.police = 60;
    startProject(c, 'mobilite');
    c.world.currentDate = t.projects[0]!.doneOn;
    territoryDaily(c);
    expect(c.world.finance[c.clubId]!.territoryAttendance).toBeCloseTo(1.02);
  });

  it('le tempérament de l’interlocuteur change la portée d’un même geste', () => {
    const a = start(), b = start();
    territoryOf(a).contacts!.commune.temperament = 'conciliant';
    territoryOf(b).contacts!.commune.temperament = 'méfiant';
    territoryFromRequest(a, 'bourgmestre', false, 1, 'Entretien');
    territoryFromRequest(b, 'bourgmestre', false, 1, 'Entretien');
    expect(territoryOf(b).relations.commune).toBeLessThan(territoryOf(a).relations.commune);
  });

  it('un acteur ne porte qu’un dossier à la fois', () => {
    const c = start();
    const t = territoryOf(c);
    t.relations.commune = 70; t.relations.police = 60; t.relations.amateur = 60;
    startProject(c, 'mobilite');
    const synth = territoryProjects(c).find((p) => p.id === 'synthetique')!;
    expect(synth.blockers.join(' ')).toMatch(/porte déjà un dossier/);
  });

  it('sans entretien, l’état baisse et l’effet sur l’affluence s’érode', () => {
    const c = start();
    const t = territoryOf(c);
    t.relations.commune = 60; t.relations.police = 60;
    startProject(c, 'mobilite');
    c.world.currentDate = t.projects[0]!.doneOn;
    territoryDaily(c);
    expect(setProjectUpkeep(c, 'mobilite', false)).toMatch(/Entretien suspendu/);
    for (const m of ['2027-02-01', '2027-03-01', '2027-04-01']) { c.world.currentDate = m; territoryDaily(c); }
    expect(t.projects[0]!.condition).toBeLessThanOrEqual(100 - 3 * DECAY_PER_MONTH);
    expect(c.world.finance[c.clubId]!.territoryAttendance!).toBeLessThan(1.02);
    expect(c.world.finance[c.clubId]!.territoryAttendance!).toBeGreaterThan(1);
  });

  it('un nouvel interlocuteur garde la mémoire de l’institution mais ne doit rien au président', () => {
    const c = start();
    const t = territoryOf(c);
    t.relations.riverains = 90;
    const name = t.contacts!.riverains.name;
    let changed = false;
    for (let y = 2027; y < 2045 && !changed; y++) { c.world.currentDate = `${y}-07-01`; territoryDaily(c); changed = t.contacts!.riverains.name !== name; }
    expect(changed).toBe(true);
    expect(t.relations.riverains).toBeLessThan(90);
    expect(t.memory.riverains[0]!.text).toMatch(/remplace/);
  });
});
