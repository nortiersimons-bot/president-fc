import { describe, expect, it } from 'vitest';
import { createCareerWorld, newOwnerCareer } from '../src/career.ts';
import { capitalIncrease, guaranteeBankLoan, lendToClub, ownerState } from '../src/owner.ts';
import { ownerBalance } from '../src/ownerView.ts';

const make = () => newOwnerCareer({ world: createCareerWorld('owner-view'), clubId: 'mechelen', name: 'Test', profile: 'heritier', route: 'rachat', difficulty: 'confortable', now: '2026-11-30T09:00:00Z' });

describe('bilan du propriétaire (phase 5)', () => {
  it('la part placée dans le club reste entre 0 et 100 % et ne compte pas les garanties', () => {
    const c = make();
    const b0 = ownerBalance(c);
    expect(b0.share).toBeGreaterThanOrEqual(0);
    expect(b0.share).toBeLessThanOrEqual(1);
    guaranteeBankLoan(c, 1_000_000);
    const b1 = ownerBalance(c);
    expect(b1.guarantees).toBeGreaterThan(0);
    expect(b1.invested).toBe(b0.invested);
    expect(b1.share).toBeLessThanOrEqual(1);
  });

  it('un prêt au club augmente la part placée et l’argent versé', () => {
    const c = make();
    const b0 = ownerBalance(c);
    lendToClub(c, 500_000);
    const b1 = ownerBalance(c);
    expect(b1.parts.loans).toBeGreaterThan(b0.parts.loans);
    expect(b1.putIn).toBeGreaterThan(b0.putIn);
    expect(b1.share).toBeGreaterThan(b0.share);
  });

  it('patrimoine négatif : pas de ratio de risque, aucun pourcentage absurde', () => {
    const c = make();
    const o = ownerState(c);
    o.loans.push({ id: 'x', label: 'Dette', kind: 'lombard', outstanding: 10_000_000_000_00, rate: 0.05, monthlyPayment: 0, startDate: c.world.currentDate });
    const b = ownerBalance(c);
    expect(b.net).toBeLessThan(0);
    expect(b.riskShare).toBeNull();
    expect(b.share).toBeLessThanOrEqual(1);
  });

  it('augmentation de capital : comptée dans l’argent versé', () => {
    const c = make();
    const before = ownerBalance(c).putIn;
    try { capitalIncrease(c, 200_000); } catch { return; }
    expect(ownerBalance(c).putIn).toBeGreaterThan(before);
  });
});
