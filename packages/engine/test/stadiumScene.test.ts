/**
 * Transformation v2 · lot D : le stade en scène reflète le vrai match (affluence par tribune, partenaires, incidents).
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { stadiumScene } from '../src/stadiumScene.ts';
import { simOf } from '../src/sim/core.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

const make = () => newCareer({ world: createCareerWorld('stade'), clubId: 'genk', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function toFirstHomeMatch(c: Career) {
  for (let i = 0; i < 80; i++) {
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) m.blocking = false;
    advance(c, { kind: 'day' });
    const f = c.season.fixtures.find((x) => x.date === c.world.currentDate && x.homeId === c.clubId && x.result && !x.neutral);
    if (f) return f;
  }
  throw new Error('pas de match à domicile');
}

describe('stade en scène', () => {
  it('avant le premier match à domicile : aucune affluence inventée', () => {
    const c = make();
    const v = stadiumScene(c);
    expect(v.match).toBeNull();
    expect(v.sectors.reduce((a, s) => a + s.present, 0)).toBe(0);
  });

  it('les tribunes se remplissent d’après l’affluence réelle du match, et pas au-delà de leur capacité', () => {
    const c = make();
    const f = toFirstHomeMatch(c);
    const v = stadiumScene(c, f.id);
    expect(v.match!.id).toBe(f.id);
    expect(v.match!.attendance).toBe(f.attendance);
    expect(v.sectors.reduce((a, s) => a + s.present, 0)).toBe(f.attendance);
    for (const s of v.sectors) expect(s.present).toBeLessThanOrEqual(s.capacity);
    expect(v.sectors.reduce((a, s) => a + s.capacity, 0)).toBe(c.world.clubs[c.clubId]!.stadiumCapacity);
    expect(v.ambiance.label.length).toBeGreaterThan(3);
  });

  it('panneaux : seulement les partenaires dont le nom est connu ; incidents : seulement ceux du jour', () => {
    const c = make();
    const f = toFirstHomeMatch(c);
    const known = (c.world.finance[c.clubId]!.partners ?? []).filter((k) => k.partner && k.kind !== 'naming' && k.start <= f.date && k.end >= f.date).map((k) => k.partner);
    const v = stadiumScene(c, f.id);
    expect(new Set(v.boards)).toEqual(new Set(known));
    expect(v.incidents).toHaveLength(simOf(c).journal.filter((e) => e.kind === 'incident' && e.date === f.date).length);
    simOf(c).journal.push({ id: 9999, date: f.date, kind: 'incident', title: 'Engins pyrotechniques en tribune contre X', detail: 'test', actors: [], causes: [], systems: [], effects: [], certainty: 'fait' } as never);
    expect(stadiumScene(c, f.id).incidents.map((x) => x.title)).toContain('Engins pyrotechniques en tribune contre X');
  });
});

describe('répartition par tribune', () => {
  it('stade plein : chaque spectateur a une place, aucune tribune ne déborde', () => {
    const c = make();
    const f = toFirstHomeMatch(c);
    const cap = c.world.clubs[c.clubId]!.stadiumCapacity;
    for (const att of [cap, cap - 1, Math.round(cap * 0.97), Math.round(cap * 0.5)]) {
      f.attendance = att;
      const v = stadiumScene(c, f.id);
      expect(v.sectors.reduce((a, s) => a + s.present, 0)).toBe(att);
      for (const s of v.sectors) expect(s.present).toBeLessThanOrEqual(s.capacity);
    }
  });
});
