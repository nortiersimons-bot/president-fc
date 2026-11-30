import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { boardroomOf, currentMeeting, decideItem, holdMeeting } from '../src/boardroom.ts';
import { agendaOf } from '../src/agenda.ts';
import { decide, pendingProposals, staffOf } from '../src/staff/president.ts';
import { cents } from '../src/money.ts';

const make = () => newCareer({ world: createCareerWorld('boardroom-test'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function playTo(c: Career, date: string): void {
  for (let i = 0; i < 400 && c.world.currentDate < date; i++) {
    for (const p of pendingProposals(c)) {
      if (p.kind === 'budget') {
        decide(c, p.id, { action: 'option', optionId: 'equilibre' });
        // Plafond salarial serré : le budget sera à l'ordre du jour.
        const f = c.world.finance[c.clubId]!;
        f.budget = { ...f.budget, wagesMonthly: cents(Math.round(f.budget.wagesMonthly * 0.5)) };
      } else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options.at(-1)!.id });
      else decide(c, p.id, { action: 'refuse' });
    }
    for (const m of c.inbox) if (m.blocking && !pendingProposals(c).length) m.blocking = false;
    advance(c, { kind: 'day' });
  }
}

describe('réunion de direction (phase 5)', () => {
  it('est convoquée le premier lundi du mois avec un ordre du jour tiré de l’état du club', () => {
    const c = make();
    playTo(c, '2026-08-03');
    const m = currentMeeting(c);
    expect(m).not.toBeNull();
    expect(m!.date).toBe('2026-08-03');
    expect(m!.items.length).toBeGreaterThanOrEqual(1);
    expect(m!.items.length).toBeLessThanOrEqual(4);
    const budget = m!.items.find((x) => x.kind === 'budget');
    expect(budget).toBeDefined();
    expect(budget!.positions.some((p) => p.agent === 'DAF')).toBe(true);
    for (const it of m!.items) expect(it.options.some((o) => o.id === it.fallback)).toBe(true);
  });

  it('tenir la réunion coûte un créneau ; trancher fait réagir les responsables', () => {
    const c = make();
    playTo(c, '2026-08-03');
    const used = agendaOf(c).used;
    expect(holdMeeting(c)).toMatch(/ouverte/);
    expect(agendaOf(c).used).toBe(used + 1);
    const m = currentMeeting(c)!;
    const budget = m.items.find((x) => x.kind === 'budget')!;
    const daf = staffOf(c, 'DAF')!;
    const before = daf.relation;
    const dafPos = budget.positions.find((p) => p.agent === 'DAF')!.optionId;
    const against = budget.options.find((o) => o.id !== dafPos)!.id;
    decideItem(c, budget.id, { kind: 'option', optionId: against });
    expect(daf.relation).toBeLessThan(before);
    expect(budget.decision).toBeDefined();
    for (const it of m.items.filter((x) => !x.decision)) decideItem(c, it.id, { kind: 'postpone' });
    expect(m.status).toBe('closed');
    expect(boardroomOf(c).carry.length).toBe(m.items.length - 1);
  });

  it('sans le président, le DG tranche seul après le jeudi et l’actionnaire le remarque', () => {
    const c = make();
    playTo(c, '2026-08-03');
    const m = currentMeeting(c)!;
    playTo(c, '2026-08-08');
    expect(m.status).toBe('closed');
    expect(m.auto).toBe(true);
    expect(m.items.every((x) => x.decision?.includes('DG'))).toBe(true);
    expect(c.inbox.some((x) => x.title === 'Réunion de direction tenue sans vous')).toBe(true);
  });
});
