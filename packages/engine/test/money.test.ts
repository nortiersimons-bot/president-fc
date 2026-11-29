import { describe, expect, it } from 'vitest';
import { addCents, cents, euros, formatEuros, splitCents } from '../src/money.ts';

describe('Montants', () => {
  it('convertit les euros en centimes entiers', () => {
    expect(euros(2_000_000)).toBe(200_000_000);
    expect(euros(0.1) + euros(0.2)).toBe(30);
  });

  it('refuse un montant non entier', () => {
    expect(() => cents(1.5)).toThrow(RangeError);
  });

  it('répartit un montant sans perdre un centime', () => {
    const parts = splitCents(cents(1000), 3);
    expect(parts).toEqual([334, 333, 333]);
    expect(addCents(...parts)).toBe(1000);
    const neg = splitCents(cents(-1000), 3);
    expect(addCents(...neg)).toBe(-1000);
    const big = splitCents(euros(6_000_000), 7);
    expect(addCents(...big)).toBe(euros(6_000_000));
  });

  it('affiche en euros au format français', () => {
    const s = formatEuros(euros(1_234_567));
    expect(s.replace(/\s/g, ' ')).toBe('1 234 567 €');
  });
});
