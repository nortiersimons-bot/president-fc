import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { cashForecast, dafLevers, dafNote, pullLever } from '../src/dafDesk.ts';
import { playerWageBill } from '../src/finance/setup.ts';
import { cents } from '../src/money.ts';

const make = () => newCareer({ world: createCareerWorld('daf-test'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('bureau du DAF (phase 5)', () => {
  it('prévoit six mois en tenant compte des échéances', () => {
    const c = make();
    const f = c.world.finance[c.clubId]!;
    const fc0 = cashForecast(c);
    expect(fc0.months).toHaveLength(6);
    f.payables.push({ date: fc0.months[1]!.key + '-15', amount: cents(5_000_000_00), label: 'test' });
    const fc = cashForecast(c);
    expect(fc.months[1]!.end).toBe(fc0.months[1]!.end - 5_000_000_00);
    expect(fc.low.end).toBeLessThanOrEqual(fc.months[0]!.end);
  });

  it('caisse en danger : crédit recommandé, un seul par mois', () => {
    const c = make();
    const f = c.world.finance[c.clubId]!;
    f.cash = cents(-50_000_000_00);
    const note = dafNote(c);
    expect(note.tone).toBe('urgent');
    expect(note.advice).not.toBeNull();
    const ids = dafLevers(c).map((l) => l.id);
    expect(ids).toContain('credit');
    expect(ids).toContain('freeze');
    const before = f.cash;
    pullLever(c, 'credit');
    expect(f.cash).toBeGreaterThan(before);
    expect(f.loans!.some((l) => l.label === 'Ligne de crédit de trésorerie')).toBe(true);
    expect(pullLever(c, 'credit')).toMatch(/Déjà|plus d’actualité/);
  });

  it('caisse confortable : rallonge possible du budget transferts', () => {
    const c = make();
    const f = c.world.finance[c.clubId]!;
    f.cash = cents(playerWageBill(c.world, c.world.clubs[c.clubId]!) * 20);
    expect(dafNote(c).tone).toBe('ok');
    const boost = dafLevers(c).find((l) => l.id === 'boost');
    expect(boost).toBeDefined();
    const t = f.budget.transfers;
    pullLever(c, 'boost');
    expect(f.budget.transfers).toBeGreaterThan(t);
  });
});
