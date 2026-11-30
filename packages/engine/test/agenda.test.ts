import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { agendaOf, answerRequest, doActivity, meetingRequests, mondayOf, slotsLeft, weeklySlots } from '../src/agenda.ts';
import { setInvolvement } from '../src/involvement.ts';
import { lunchWith } from '../src/press.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { imageOf } from '../src/imagePresident.ts';

const start = () => newCareer({ world: createCareerWorld('agenda'), clubId: 'gent', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('Agenda du président', () => {
  it('créneaux selon l’implication', () => {
    const c = start();
    expect(weeklySlots(c)).toBe(3);
    setInvolvement(c, 'stratege');
    expect(weeklySlots(c)).toBe(2);
    setInvolvement(c, 'quotidien');
    expect(weeklySlots(c)).toBe(5);
  });

  it('un rendez-vous prend un créneau, une fois par semaine, et se renouvelle le lundi', () => {
    const c = start();
    setInvolvement(c, 'stratege');
    const before = imageOf(c).sponsors;
    expect(doActivity(c, 'partenaires')).toContain('sponsors +2');
    expect(imageOf(c).sponsors).toBe(before + 2);
    expect(doActivity(c, 'partenaires')).toContain('déjà fait');
    lunchWith(c, 'genk');
    expect(slotsLeft(c)).toBe(0);
    expect(lunchWith(c, 'anderlecht')).toContain('Agenda plein');
    const week = agendaOf(c).week;
    for (let g = 0; g < 30 && mondayOf(c.world.currentDate) === week; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'day' });
    }
    expect(slotsLeft(c)).toBe(2);
  });

  it('des demandes arrivent, plus nombreuses que les créneaux, et un refus coûte', () => {
    const c = start();
    while (c.season.fixtures.every((f) => !f.result)) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'day' });
    }
    const reqs = meetingRequests(c);
    expect(reqs.length).toBeGreaterThan(weeklySlots(c));
    const r = reqs.find((x) => x.kind === 'sponsor' || x.kind === 'presse' || x.kind === 'supporters' || x.kind === 'bourgmestre' || x.kind === 'coach' || x.kind === 'pme' || x.kind === 'formation')!;
    expect(r.refuseText).toMatch(/-/);
    const used = agendaOf(c).used;
    answerRequest(c, r.id, false);
    expect(agendaOf(c).used).toBe(used);
    const other = meetingRequests(c).find((x) => x.status === 'pending')!;
    answerRequest(c, other.id, true);
    expect(agendaOf(c).used).toBe(used + 1);
  });

  it('initiative refaite : effet divisé par deux', () => {
    const c = start();
    const before = imageOf(c).sponsors;
    doActivity(c, 'partenaires');
    const week = agendaOf(c).week;
    for (let g = 0; g < 30 && mondayOf(c.world.currentDate) === week; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'day' });
    }
    const mid = imageOf(c).sponsors;
    expect(doActivity(c, 'partenaires')).toContain('divisé par deux');
    expect(imageOf(c).sponsors).toBeCloseTo(mid + 1, 1);
    expect(mid).toBeGreaterThan(before - 10);
  });

  it('mondayOf', () => {
    expect(mondayOf('2026-11-29')).toBe('2026-11-23');
    expect(mondayOf('2026-11-30')).toBe('2026-11-30');
  });
});
