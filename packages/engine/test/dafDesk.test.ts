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
    expect(fc.months[1]!.lines.find((l) => l.label.includes('à payer'))!.amount).toBe(-5_000_000_00);
    expect(fc.months[1]!.end).toBeLessThan(fc0.months[1]!.end - 4_900_000_00);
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

describe('prévision du DAF au calendrier de la partie', () => {
  it('compte les matchs à domicile programmés, les droits TV et les salaires de chaque mois', () => {
    const c = make();
    const fc = cashForecast(c);
    const f = c.world.finance[c.clubId]!;
    let cash = f.cash as number;
    for (const m of fc.months) {
      const net = m.lines.reduce((s, l) => s + l.amount, 0);
      cash += net;
      expect(Math.abs(m.end - cash)).toBeLessThanOrEqual(1);
      expect(m.inflow - m.outflow).toBe(Math.round(net));
    }
    const tvMonths = fc.months.filter((m) => m.lines.some((l) => l.label === 'Droits TV')).map((m) => Number(m.key.slice(5)));
    for (const mo of tvMonths) expect(mo >= 8 || mo <= 5).toBe(true);
    expect(fc.months.some((m) => m.homeMatches > 0)).toBe(true);
    expect(fc.assumptions.length).toBeGreaterThanOrEqual(3);
  });

  it('ne paie plus en juillet les contrats qui finissent le 30 juin', () => {
    const c = make();
    c.world.currentDate = `${c.season.year + 1}-04-10`;
    const fc = cashForecast(c);
    const june = fc.months.find((m) => m.key.endsWith('-06'))!;
    const club = c.world.clubs[c.clubId]!;
    const ending = club.playerIds.map((id) => c.world.players[id]!).filter((p) => p.contract && p.contract.end <= `${c.season.year + 1}-06-30`);
    expect(june).toBeDefined();
    const wages = (key: string) => -(fc.months.find((m) => m.key.endsWith(key))?.lines.find((l) => l.label === 'Salaires des joueurs')?.amount ?? 0);
    expect(ending.length).toBeGreaterThan(0);
    expect(wages('-07')).toBeLessThan(wages('-06'));
  });
});

describe('leviers du DAF : effets et une seule fois par mois', () => {
  it('gel du recrutement, mise en vente, remboursement anticipé', () => {
    const c = make();
    const f = c.world.finance[c.clubId]!;
    f.cash = cents(-50_000_000_00);
    f.budget = { ...f.budget, wagesMonthly: cents(1) };
    pullLever(c, 'freeze');
    expect(f.budget.transfers).toBe(f.transferSpent);
    expect(pullLever(c, 'freeze')).toMatch(/Déjà|plus d’actualité/);
    const list = dafLevers(c).find((l) => l.id === 'list');
    expect(list).toBeDefined();
    const listed = () => c.world.clubs[c.clubId]!.playerIds.filter((id) => c.world.players[id]!.transferListed).length;
    const n0 = listed();
    pullLever(c, 'list');
    expect(listed()).toBe(n0 + 1);
    expect(pullLever(c, 'list')).toMatch(/Déjà|plus d’actualité/);

    // Remboursement anticipé : la caisse paie le capital restant, l'emprunt disparaît, une seule écriture.
    const c2 = make();
    const f2 = c2.world.finance[c2.clubId]!;
    f2.loans = [{ id: 'b1', label: 'Prêt test', outstanding: cents(1_000_000_00), rate: 0.05, monthlyPayment: cents(20_000_00), startDate: c2.world.currentDate }];
    f2.cash = cents(1_000_000_00 + 300_000_000_00);
    const cash = f2.cash;
    pullLever(c2, 'repay');
    expect(f2.cash).toBe(cash - 1_000_000_00);
    expect(f2.loans!.some((l) => l.id === 'b1')).toBe(false);
    expect((c2.world.ledger[c2.clubId] ?? []).filter((t) => t.label === 'Remboursement anticipé : Prêt test')).toHaveLength(1);
    expect(pullLever(c2, 'repay')).toMatch(/Déjà|plus d’actualité/);
  });

  it('ligne de crédit : une seule écriture d’emprunt, prévue dans les mensualités ensuite', () => {
    const c = make();
    const f = c.world.finance[c.clubId]!;
    f.cash = cents(-50_000_000_00);
    pullLever(c, 'credit');
    const loanTx = (c.world.ledger[c.clubId] ?? []).filter((t) => t.category === 'loan' && t.label === 'Ligne de crédit de trésorerie');
    expect(loanTx).toHaveLength(1);
    const fc = cashForecast(c);
    expect(fc.months.slice(1).every((m) => m.lines.some((l) => l.label === 'Mensualités d’emprunts' && l.amount < 0))).toBe(true);
  });
});
