import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { adminOf, adminTotals, setDepartment, severanceEuros, formationStaffBonus, REAL_FTE } from '../src/admin.ts';
import { totalBy } from '../src/finance/ledger.ts';

const start = (clubId: string) => newCareer({ world: createCareerWorld('admin'), clubId, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('Personnel administratif', () => {
  it('part de l’effectif réel du bilan social', () => {
    const c = start('standard');
    const a = adminOf(c);
    const t = adminTotals(c);
    expect(REAL_FTE.standard).toBe(155.5);
    expect(t.baseline).toBeGreaterThan(100);
    expect(t.baseline).toBeLessThan(130);
    expect(a.costPerFte).toBeGreaterThan(1000);
    expect(a.basis).toContain('155,5 ETP');
    // Le coût total reprend celui des comptes publiés.
    expect(Math.abs(t.monthlyEuros - c.world.finance.standard!.calibration!.otherStaffMonthly / 100)).toBeLessThan(t.baseline * 10);
  });

  it('licencier coûte 18 semaines de préavis, embaucher augmente la masse salariale', () => {
    const c = start('gent');
    const a = adminOf(c);
    const n = a.current.communication;
    setDepartment(c, 'communication', n - 2);
    expect(totalBy(c.world, c.clubId, (t) => t.category === 'staff-compensation')).toBe(-severanceEuros(c, 2) * 100);
    expect(c.world.finance.gent!.otherStaffScale).toBeLessThan(1);
    setDepartment(c, 'formation', a.baseline.formation * 2);
    expect(formationStaffBonus(c)).toBe(1.5);
  });

  it('estimation pour un club sans bilan social', () => {
    const c = start('zulte-waregem');
    expect(adminOf(c).basis).toContain('estimation');
    expect(adminTotals(c).baseline).toBeGreaterThan(8);
  });
});
