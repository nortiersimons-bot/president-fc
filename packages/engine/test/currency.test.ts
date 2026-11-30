import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, validateCareer } from '../src/career.ts';
import {
  FX_BASE, FX_PEGS, addMoney, compareMoney, convert, formatMoney, fromMajor, fxMonthly, fxOf, initFx, minorDigits, money, perEur, roundHalfAway,
} from '../src/currency.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { CONFEDERATIONS, COUNTRIES, countriesOf } from '../src/world/geo.ts';
import { newOwnerCareer, wealth } from '../src/index.ts';

describe('devises', () => {
  it('garde des unités mineures entières selon la norme ISO', () => {
    expect(minorDigits('EUR')).toBe(2);
    expect(minorDigits('JPY')).toBe(0);
    expect(minorDigits('TND')).toBe(3);
    expect(fromMajor(12.345, 'EUR').minor).toBe(1235);
    expect(fromMajor(-12.345, 'EUR').minor).toBe(-1235);
    expect(fromMajor(1999.5, 'JPY').minor).toBe(2000);
    expect(roundHalfAway(-2.5)).toBe(-3);
    expect(() => money(1.5, 'EUR')).toThrow();
  });

  it('refuse d’additionner ou de comparer deux devises', () => {
    expect(addMoney(money(100, 'EUR'), money(250, 'EUR')).minor).toBe(350);
    expect(() => addMoney(money(100, 'EUR'), money(100, 'JPY'))).toThrow(/convertir/);
    expect(() => compareMoney(money(100, 'EUR'), money(100, 'USD'))).toThrow();
  });

  it('convertit aux taux réels de départ, parités fixes et panier du dirham compris', () => {
    const w = createCareerWorld('fx');
    const yen = convert(w, money(1_000_00, 'EUR'), 'JPY');
    expect(yen.money).toEqual({ minor: 175_840, currency: 'JPY' });
    expect(yen.rate).toBeCloseTo(FX_BASE.perEur.JPY!, 6);
    expect(perEur(w, 'XOF')).toBe(655.957);
    expect(perEur(w, 'AED')).toBeCloseTo(FX_PEGS.AED![1] * FX_BASE.perEur.USD!, 9);
    expect(perEur(w, 'MAD')).toBeCloseTo(10.892, 6);
    expect(convert(w, money(1_000_00, 'EUR'), 'ARS').money.minor).toBe(1_750_560_00);
    // Aller-retour : l'arrondi coûte au plus une unité mineure.
    const back = convert(w, convert(w, money(123_456_78, 'EUR'), 'MXN').money, 'EUR').money.minor;
    expect(Math.abs(back - 123_456_78)).toBeLessThanOrEqual(1);
  });

  it('ne fabrique pas de taux pour une devise sans source réelle', () => {
    const w = createCareerWorld('fx');
    expect(perEur(w, 'AFN')).toBeNull();
    expect(() => convert(w, money(100, 'EUR'), 'AFN')).toThrow(/Pas de taux/);
  });

  it('fait varier les taux chaque mois, de façon déterministe, et garde l’historique daté', () => {
    const run = () => {
      const w = createCareerWorld('fx-var');
      w.fx = initFx('2026-07-01');
      for (const d of ['2026-08-01', '2026-09-01', '2026-10-01']) { w.currentDate = d; fxMonthly(w); fxMonthly(w); }
      return w;
    };
    const a = run();
    const b = run();
    expect(a.fx).toEqual(b.fx);
    expect(fxOf(a).history.length).toBe(4);
    expect(fxOf(a).perEur.MXN).not.toBe(FX_BASE.perEur.MXN);
    expect(fxOf(a).perEur.DKK! / FX_BASE.perEur.DKK!).toBeGreaterThan(0.98);
    // Une conversion datée utilise le taux de sa date, pas celui du jour.
    expect(convert(a, money(100_00, 'EUR'), 'MXN', '2026-07-15').rate).toBeCloseTo(FX_BASE.perEur.MXN!, 9);
    const hkd = fxOf(a).perEur.HKD! / fxOf(a).perEur.USD!;
    expect(hkd).toBeGreaterThanOrEqual(7.75);
    expect(hkd).toBeLessThanOrEqual(7.85);
    expect(formatMoney(money(1_234_567, 'JPY'))).toMatch(/1\s?234\s?567/);
  });

  it('écrit l’euro sur une partie de schéma 4, sans réinterpréter les montants', () => {
    const c = newCareer({ world: createCareerWorld('mig'), clubId: 'standard', presidentName: 'Test' });
    const raw = JSON.parse(JSON.stringify(c));
    raw.schemaVersion = 4;
    delete raw.world.fx;
    for (const cl of Object.values(raw.world.clubs) as any[]) { delete cl.currency; delete cl.country; }
    const cash = raw.world.finance.standard.cash;
    const m = validateCareer(raw);
    expect(m.schemaVersion).toBe(5);
    expect(m.world.clubs.standard!.currency).toBe('EUR');
    expect(m.world.clubs.standard!.country).toBe('BEL');
    expect(m.world.finance.standard!.cash).toBe(cash);
    expect(m.world.fx?.perEur.USD).toBe(FX_BASE.perEur.USD);
    for (let g = 0; g < 50 && m.world.currentDate < '2026-08-02'; g++) {
      advance(m, { kind: 'date', date: '2026-08-02' });
      for (const p of pendingProposals(m)) decide(m, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    }
    expect(m.world.fx!.history.length).toBeGreaterThan(1);
  });

  it('consolide le patrimoine du propriétaire dans sa devise de référence', () => {
    const c = newOwnerCareer({ world: createCareerWorld('own-fx'), clubId: 'genk', profile: 'heritier', route: 'rachat', difficulty: 'confortable', name: 'X' });
    expect(wealth(c).clubStake).toBeGreaterThan(0);
    expect(c.owner!.tx.every((t) => t.currency === 'EUR')).toBe(true);
  });
});

describe('répertoire mondial', () => {
  it('contient les 211 associations de la FIFA dans les six confédérations', () => {
    expect(Object.keys(CONFEDERATIONS)).toHaveLength(6);
    expect(Object.keys(COUNTRIES)).toHaveLength(211);
    const n = (k: keyof typeof CONFEDERATIONS) => countriesOf(k).length;
    expect([n('UEFA'), n('CAF'), n('AFC'), n('CONCACAF'), n('OFC'), n('CONMEBOL')]).toEqual([55, 54, 46, 35, 11, 10]);
    expect(COUNTRIES.BEL!.status).toBe('jouable');
    for (const code of ['ARG', 'MEX', 'MAR', 'JPN', 'NZL', 'FRA']) expect(COUNTRIES[code]!.status).toBe('jouable');
    for (const c of Object.values(COUNTRIES)) expect(c.currency).toMatch(/^[A-Z]{3}$/);
    // Chaque pays prévu a un taux de change réel.
    const w = createCareerWorld('geo');
    for (const c of Object.values(COUNTRIES).filter((x) => x.status !== 'repertoire')) expect(perEur(w, c.currency)).not.toBeNull();
  });
});
