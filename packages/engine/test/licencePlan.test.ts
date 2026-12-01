/**
 * Transformation v2 · lot F : le plan de licence sépare trésorerie et fonds propres, chiffre le montant et
 * l'échéance, propose des options explicites, et la fortune du propriétaire n'est jamais prise d'office.
 * Les quatre scénarios du cahier : trésorerie positive mais fonds propres insuffisants, trésorerie négative,
 * dette échue, fonds propres négatifs.
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { applyLicenceOption, dafGateFactor, licencePlan, requestSecondOpinion } from '../src/licencePlan.ts';
import { licenceDaily } from '../src/licence.ts';
import { balanceSheet, overdraftTolerance, overdueDebts } from '../src/finance/ledger.ts';
import { becomeOwner, ownerState } from '../src/owner.ts';
import { staffOf } from '../src/staff/president.ts';
import { cents } from '../src/money.ts';

function make(owner: boolean): Career {
  const c = newCareer({ world: createCareerWorld('licence-f'), clubId: 'westerlo', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
  if (owner) becomeOwner(c, { profile: 'financier', route: 'rachat', difficulty: 'aise', name: 'Test' });
  // DAF compétent : la prévision n'a pas de biais (le biais est testé à part).
  const daf = staffOf(c, 'DAF');
  if (daf) daf.skills.finance = 16;
  return c;
}
const fin = (c: Career) => c.world.finance[c.clubId]!;
const at = (c: Career, d: string) => { c.world.currentDate = d; };

describe('plan de licence', () => {
  it('trésorerie positive mais fonds propres insuffisants : on ne parle pas de dettes, on chiffre l’apport en fonds propres', () => {
    const c = make(true);
    at(c, '2027-03-15');
    const f = fin(c);
    f.cash = cents(Math.max(f.cash, 20_000_000_00));
    f.openingEquity = cents(f.openingEquity - balanceSheet(f).equity - 6_000_000_00); // fonds propres à −6 M€
    const p = licencePlan(c);
    expect(p.cash).toBeGreaterThan(0);
    expect(p.overdue).toBe(0);
    expect(p.cashNeed).toBe(0);
    expect(p.equityNeed).toBeGreaterThan(0);
    expect(p.risk).toBe('points');
    expect(p.verdict).toMatch(/Fonds propres/);
    // Pas de prêt ni de garantie : ils ne règlent pas les fonds propres.
    expect(p.options.map((o) => o.id)).not.toContain('pret');
    const cap = p.options.find((o) => o.id === 'capital')!;
    expect(cap.covers).toEqual({ tresorerie: true, fondsPropres: true });
    expect(p.daf.recommends).toBe(cap.available ? 'capital' : null);
  });

  it('trésorerie négative : la prévision voit les dettes échues au prochain contrôle, avant qu’elles n’existent', () => {
    const c = make(true);
    at(c, '2027-04-01');
    const f = fin(c);
    f.cash = cents(-Math.round(overdraftTolerance(f) / 2)); // dans la tolérance de la banque
    f.payables.push({ date: '2027-04-10', amount: cents(5_000_000_00), label: 'Échéance de transfert' });
    const p = licencePlan(c);
    expect(p.overdue).toBe(0);
    expect(p.debtCheck?.date).toBe('2027-04-24');
    expect(p.debtCheck!.projectedOverdue).toBeGreaterThan(0);
    expect(p.cashNeed).toBeGreaterThan(0);
    expect(p.risk).toBe('refus');
    const ids = p.options.map((o) => o.id);
    expect(ids).toEqual(expect.arrayContaining(['capital', 'pret', 'garantie']));
    expect(p.options.find((o) => o.id === 'pret')!.covers.fondsPropres).toBe(false);
  });

  it('dette échue : sans décision, la licence est refusée et la fortune n’est pas touchée ; avec un prêt d’actionnaire, elle est accordée', () => {
    for (const act of [false, true]) {
      const c = make(true);
      at(c, '2027-04-20');
      const f = fin(c);
      f.cash = cents(-overdraftTolerance(f) - 2_000_000_00);
      expect(overdueDebts(f)).toBeGreaterThan(0);
      const o = ownerState(c);
      o.cash = Math.max(o.cash, 5_000_000_00);
      const before = o.cash;
      const p = licencePlan(c);
      expect(p.risk).toBe('refus');
      expect(p.verdict).toMatch(/avant le 24\/04/);
      if (act) applyLicenceOption(c, 'pret');
      at(c, '2027-04-24');
      licenceDaily(c.world, c.season, c.clubId);
      const d = c.season.licences![c.clubId]!;
      if (act) { expect(d.outcome).not.toBe('refused'); expect(o.cash).toBeLessThan(before); }
      else { expect(d.outcome).toBe('refused'); expect(o.cash).toBe(before); }
    }
  });

  it('fonds propres négatifs, président salarié : l’apport passe par l’actionnaire, pas par une fortune personnelle', () => {
    const c = make(false);
    at(c, '2027-05-01');
    const f = fin(c);
    f.openingEquity = cents(f.openingEquity - balanceSheet(f).equity - 3_000_000_00);
    const p = licencePlan(c);
    expect(p.owner).toBeNull();
    expect(p.equity).toBeLessThan(0);
    expect(p.equityNeed).toBeGreaterThan(0);
    const ids = p.options.map((o) => o.id);
    expect(ids).toContain('actionnaire');
    expect(ids).not.toContain('capital');
    expect(p.steps.find((s) => s.checks === 'fonds-propres')!.date).toBe('2027-06-30');
  });

  it('lot G : le DAF ne propose pas de vider les comptes du propriétaire quand une garantie suffit', () => {
    const c = make(true);
    at(c, '2027-04-20');
    const f = fin(c);
    f.cash = cents(-overdraftTolerance(f) - 2_000_000_00);
    const o = ownerState(c);
    o.assets = []; // fortune placée vendue : il ne reste que les liquidités
    const before = licencePlan(c);
    o.cash = before.options.find((x) => x.id === 'capital')!.amount + 10_000_00; // de quoi payer, mais plus rien derrière
    const p = licencePlan(c);
    const cap = p.options.find((x) => x.id === 'capital')!;
    expect(cap.available).toBe(true);
    expect(cap.floorBreach).toBe(true);
    expect(cap.consequence).toMatch(/six mois/);
    expect(['capital', 'pret']).not.toContain(p.daf.recommends);
  });

  it('le DAF peut se tromper ; la seconde analyse refait la prévision sans son biais et prend un créneau', () => {
    const c = make(true);
    const daf = staffOf(c, 'DAF')!;
    daf.skills.finance = 3;
    expect(dafGateFactor(c)).not.toBe(1);
    at(c, '2027-02-10');
    const msg = requestSecondOpinion(c);
    expect(msg.length).toBeGreaterThan(10);
    const p = licencePlan(c);
    expect(p.second).not.toBeNull();
    expect(p.daf.hypotheses.join(' ')).toMatch(/lecture du directeur financier/);
    daf.skills.finance = 15;
    expect(dafGateFactor(c)).toBe(1);
  });
});
