import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, myFixtures, newCareer } from '../src/career.ts';
import { stadiumLife } from '../src/stadiumLife.ts';
import { doActivity, slotsLeft } from '../src/agenda.ts';
import { imageOf } from '../src/imagePresident.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

const make = () => newCareer({ world: createCareerWorld('stadium-life'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
const play = (days: number) => {
  const c = make();
  for (let i = 0; i < days; i++) {
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options.at(-1)!.id } : { action: 'refuse' });
    for (const m of c.inbox) if (m.blocking) m.blocking = false;
    advance(c, { kind: 'day' });
  }
  return c;
};

describe('stade et vie du club (phase 5)', () => {
  it('sans match à domicile : aucune affluence inventée', () => {
    const c = make();
    const s = stadiumLife(c);
    expect(s.gates).toHaveLength(0);
    expect(s.avgAttendance).toBe(0);
    expect(s.avgFill).toBe(0);
    expect(s.capacity).toBeGreaterThan(0);
  });

  it('affluences et recettes reprises des matchs joués et du grand livre', () => {
    const c = play(70);
    const s = stadiumLife(c);
    expect(s.gates.length).toBeGreaterThan(0);
    const ledger = c.world.ledger[c.clubId]!;
    for (const g of s.gates) {
      const fx = myFixtures(c).find((f) => f.date === g.date && f.homeId === c.clubId)!;
      expect(g.attendance).toBe(fx.attendance);
      expect(g.holders + g.tickets).toBe(g.attendance);
      expect(g.empty).toBe(Math.max(0, s.capacity - g.attendance));
      expect(g.fill).toBeLessThanOrEqual(1);
      const rev = ledger.filter((t) => t.date === g.date && (t.category === 'ticketing' || t.category === 'matchday-extras')).reduce((a, t) => a + t.cash, 0);
      expect(g.revenue).toBe(rev);
    }
  });

  it('capacité nulle : pas de division par zéro', () => {
    const c = play(40);
    c.world.clubs[c.clubId]!.stadiumCapacity = 0;
    const s = stadiumLife(c);
    for (const g of s.gates) expect(Number.isFinite(g.fill)).toBe(true);
  });

  it('un rendez-vous avec les supporters prend un créneau et change durablement leur humeur', () => {
    const c = make();
    const before = imageOf(c).groups.official, slots = slotsLeft(c);
    const msg = doActivity(c, 'supporters');
    if (slots === 0) { expect(msg).toMatch(/agenda/i); return; }
    expect(slotsLeft(c)).toBe(slots - 1);
    expect(imageOf(c).groups.official).toBeGreaterThan(before);
    expect(stadiumLife(c).groups.find((g) => g.id === 'official')!.value).toBe(imageOf(c).groups.official);
  });
});
