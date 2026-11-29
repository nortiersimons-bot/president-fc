import { describe, expect, it } from 'vitest';
import { Rng, deriveSeed } from '../src/rng.ts';

describe('Rng', () => {
  it('donne la même suite pour la même graine', () => {
    const a = Rng.fromSeed('carriere-42');
    const b = Rng.fromSeed('carriere-42');
    for (let i = 0; i < 1000; i++) expect(a.nextUint32()).toBe(b.nextUint32());
  });

  it('donne des suites différentes pour des graines différentes', () => {
    const a = Rng.fromSeed('graine-a');
    const b = Rng.fromSeed('graine-b');
    const sa = Array.from({ length: 20 }, () => a.nextUint32());
    const sb = Array.from({ length: 20 }, () => b.nextUint32());
    expect(sa).not.toEqual(sb);
  });

  it('reprend exactement après sauvegarde et restauration de l’état', () => {
    const a = Rng.fromSeed('sauvegarde');
    for (let i = 0; i < 57; i++) a.next();
    const state = JSON.parse(JSON.stringify(a.getState()));
    const b = Rng.fromState(state);
    for (let i = 0; i < 500; i++) expect(b.next()).toBe(a.next());
  });

  it('valeurs de référence figées (détecte tout changement involontaire de l’algorithme)', () => {
    const r = Rng.fromSeed('reference');
    const values = Array.from({ length: 5 }, () => r.nextUint32());
    expect(values).toMatchSnapshot();
  });

  it('next() reste dans [0, 1) et a une moyenne proche de 0,5', () => {
    const r = Rng.fromSeed('uniforme');
    let sum = 0;
    const n = 200_000;
    for (let i = 0; i < n; i++) {
      const x = r.next();
      expect(x >= 0 && x < 1).toBe(true);
      sum += x;
    }
    expect(Math.abs(sum / n - 0.5)).toBeLessThan(0.005);
  });

  it('int() couvre toutes les valeurs de façon équilibrée', () => {
    const r = Rng.fromSeed('de');
    const counts = new Array(6).fill(0) as number[];
    const n = 60_000;
    for (let i = 0; i < n; i++) counts[r.int(1, 6) - 1]!++;
    for (const c of counts) expect(Math.abs(c - n / 6)).toBeLessThan(n / 6 * 0.05);
  });

  it('poisson() a une moyenne et une variance égales à lambda', () => {
    const r = Rng.fromSeed('poisson');
    const lambda = 1.4;
    const n = 100_000;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const k = r.poisson(lambda);
      sum += k;
      sumSq += k * k;
    }
    const mean = sum / n;
    const variance = sumSq / n - mean * mean;
    expect(Math.abs(mean - lambda)).toBeLessThan(0.02);
    expect(Math.abs(variance - lambda)).toBeLessThan(0.04);
  });

  it('normal() a la moyenne et l’écart-type demandés', () => {
    const r = Rng.fromSeed('normale');
    const n = 100_000;
    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const x = r.normal(10, 2);
      sum += x;
      sumSq += x * x;
    }
    const mean = sum / n;
    const sd = Math.sqrt(sumSq / n - mean * mean);
    expect(Math.abs(mean - 10)).toBeLessThan(0.03);
    expect(Math.abs(sd - 2)).toBeLessThan(0.03);
  });

  it('weighted() respecte les poids', () => {
    const r = Rng.fromSeed('poids');
    const counts = { a: 0, b: 0, c: 0 };
    const n = 90_000;
    for (let i = 0; i < n; i++) counts[r.weighted(['a', 'b', 'c'] as const, [1, 2, 6])]++;
    expect(counts.a / n).toBeCloseTo(1 / 9, 1);
    expect(counts.b / n).toBeCloseTo(2 / 9, 1);
    expect(counts.c / n).toBeCloseTo(6 / 9, 1);
  });

  it('shuffle() conserve les éléments', () => {
    const r = Rng.fromSeed('melange');
    const items = Array.from({ length: 24 }, (_, i) => i);
    expect(r.shuffle(items).sort((x, y) => x - y)).toEqual(items);
  });

  it('refuse les paramètres invalides', () => {
    const r = Rng.fromSeed('erreurs');
    expect(() => r.int(5, 1)).toThrow(RangeError);
    expect(() => r.pick([])).toThrow(RangeError);
    expect(() => r.weighted(['a'], [0])).toThrow(RangeError);
    expect(() => r.poisson(-1)).toThrow(RangeError);
  });

  it('deriveSeed() isole les sous-systèmes', () => {
    const base = 'carriere-1';
    const m1 = Rng.fromSeed(deriveSeed(base, 'match', 1)).nextUint32();
    const m2 = Rng.fromSeed(deriveSeed(base, 'match', 2)).nextUint32();
    expect(m1).not.toBe(m2);
    expect(Rng.fromSeed(deriveSeed(base, 'match', 1)).nextUint32()).toBe(m1);
  });
});
