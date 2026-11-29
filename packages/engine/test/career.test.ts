import { describe, expect, it } from 'vitest';
import {
  advance, closeSeason, createCareerWorld, myFixtures, myNextFixture, newCareer, pendingDecisions, selectableClubs, validateCareer,
} from '../src/career.ts';

function start(seed = 'carriere') {
  const world = createCareerWorld(seed);
  const clubs = selectableClubs(world);
  const pick = clubs.find((c) => c.divisionId === 'D1' && c.expectedPosition === 9)!;
  return newCareer({ world, clubId: pick.club.id, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
}

describe('Carrière du président', () => {
  it('propose les 34 clubs des divisions simulées', () => {
    const world = createCareerWorld('liste');
    expect(selectableClubs(world)).toHaveLength(34);
  });

  it('avance jusqu’au prochain match et s’arrête juste après', () => {
    const c = start();
    const next = myNextFixture(c)!;
    const r = advance(c, { kind: 'next-match' });
    expect(r.stoppedBecause).toBe('match');
    expect(c.world.currentDate).toBe(next.date);
    expect(r.myResults.map((f) => f.id)).toEqual([next.id]);
    expect(c.inbox[0]!.kind).toBe('result');
  });

  it('avance d’un jour ou jusqu’à une date', () => {
    const c = start();
    const d0 = c.world.currentDate;
    expect(advance(c, { kind: 'day' }).days).toBe(1);
    expect(c.world.currentDate > d0).toBe(true);
    advance(c, { kind: 'date', date: '2026-10-01' });
    expect(c.world.currentDate).toBe('2026-10-01');
  });

  it('bloque en fin de saison tant que le bilan n’est pas validé, puis lance la saison 2', () => {
    const c = start();
    const r = advance(c, { kind: 'date', date: '2027-12-31' });
    expect(r.stoppedBecause).toBe('season-end');
    expect(c.phase).toBe('season-end');
    expect(pendingDecisions(c)).toHaveLength(1);
    expect(advance(c, { kind: 'day' }).days).toBe(0);
    for (const f of myFixtures(c)) expect(f.result).toBeDefined();
    const summary = closeSeason(c);
    expect(summary.year).toBe(2026);
    expect(c.world.seasonYear).toBe(2027);
    expect(c.history).toHaveLength(1);
    expect(pendingDecisions(c)).toHaveLength(0);
    const r2 = advance(c, { kind: 'next-match' });
    expect(r2.stoppedBecause).toBe('match');
    expect(c.world.currentDate.startsWith('2027-')).toBe(true);
  });

  it('reprend à l’identique après sauvegarde JSON et rechargement', () => {
    const a = start('reprise');
    advance(a, { kind: 'date', date: '2027-01-15' });
    const saved = JSON.stringify(a);
    const b = validateCareer(JSON.parse(saved));
    advance(a, { kind: 'date', date: '2027-12-31' });
    advance(b, { kind: 'date', date: '2027-12-31' });
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('refuse un fichier qui n’est pas une partie', () => {
    expect(() => validateCareer({ foo: 1 })).toThrow();
    expect(() => validateCareer(null)).toThrow();
  });
});
