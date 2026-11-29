import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { agendaOf, doActivity, mondayOf, slotsLeft, weeklySlots } from '../src/agenda.ts';
import { setInvolvement } from '../src/involvement.ts';
import { lunchWith } from '../src/press.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { imageOf } from '../src/imagePresident.ts';

const start = () => newCareer({ world: createCareerWorld('agenda'), clubId: 'gent', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('Agenda du président', () => {
  it('créneaux selon l’implication', () => {
    const c = start();
    expect(weeklySlots(c)).toBe(6);
    setInvolvement(c, 'stratege');
    expect(weeklySlots(c)).toBe(3);
    setInvolvement(c, 'quotidien');
    expect(weeklySlots(c)).toBe(10);
  });

  it('un rendez-vous prend un créneau, une fois par semaine, et se renouvelle le lundi', () => {
    const c = start();
    setInvolvement(c, 'stratege');
    const before = imageOf(c).sponsors;
    expect(doActivity(c, 'partenaires')).toContain('sponsors +2');
    expect(imageOf(c).sponsors).toBe(before + 2);
    expect(doActivity(c, 'partenaires')).toContain('déjà fait');
    lunchWith(c, 'genk');
    doActivity(c, 'supporters');
    expect(slotsLeft(c)).toBe(0);
    expect(lunchWith(c, 'anderlecht')).toContain('Agenda plein');
    const week = agendaOf(c).week;
    for (let g = 0; g < 30 && mondayOf(c.world.currentDate) === week; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'day' });
    }
    expect(slotsLeft(c)).toBe(3);
  });

  it('mondayOf', () => {
    expect(mondayOf('2026-11-29')).toBe('2026-11-23');
    expect(mondayOf('2026-11-30')).toBe('2026-11-30');
  });
});
