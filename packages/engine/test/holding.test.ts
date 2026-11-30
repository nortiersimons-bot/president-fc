import { describe, expect, it } from 'vitest';
import { advance, buyAnotherClub, createCareerWorld, newOwnerCareer, purchasableClubs, validateCareer } from '../src/career.ts';
import { cents } from '../src/money.ts';
import { makeInvestorOffer, shareholdingOf } from '../src/shareholding.ts';
import { Rng } from '../src/rng.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import {
  acceptInvestorOffer, capitalIncrease, clubPurchase, createHolding, fundHolding, guaranteeBankLoan, holdingPayOut, lendToClub, me,
  ownerLoansToClub, ownerState, payDividend, putClubForSale, wealth, wealthTaxBase, wealthTaxDue,
} from '../src/owner.ts';
import { bracketTax, taxRules } from '../src/ownerTax.ts';
import { bindWorld } from '../src/world/context.ts';

type C = ReturnType<typeof newOwnerCareer>;
const start = (opts: { holding?: boolean; country?: string; club?: string; profile?: 'heritier' | 'financier' } = {}) => {
  const world = createCareerWorld(`holding-${opts.country ?? 'BEL'}`, 2026, opts.country ?? 'BEL');
  const clubId = opts.club ?? (opts.country && opts.country !== 'BEL' ? world.divisions.find((d) => d.simulated)!.clubIds[3]! : 'mechelen');
  return newOwnerCareer({ world, clubId, name: 'Alex Test', now: '2026-11-29T00:00:00Z', profile: opts.profile ?? 'heritier', route: 'rachat', difficulty: 'confortable', ...(opts.holding ? { holding: true } : {}) });
};
function until(c: C, date: string) {
  for (let g = 0; g < 200 && c.world.currentDate < date && c.phase === 'season'; g++) {
    advance(c, { kind: 'date', date });
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  }
}
const richClub = (c: C) => {
  const f = c.world.finance[c.clubId]!;
  f.retained = cents(f.retained + 200_000_000_00);
  f.cash = cents(f.cash + 200_000_000_00);
};

describe('holding du propriétaire (0.49)', () => {
  it('se crée dès la nouvelle partie et détient le club', () => {
    const c = start({ holding: true });
    const o = ownerState(c);
    expect(o.holding?.holdsClub).toBe(true);
    expect(o.holding?.name).toBe('Test Participations');
    expect(o.tx.some((t) => /Constitution de la holding/.test(t.label))).toBe(true);
  });

  it('se crée plus tard par apport des actions, sans impôt, à leur valeur d’origine', () => {
    const c = start();
    const o = ownerState(c);
    const basis = me(o).costBasis;
    const cash0 = o.cash;
    createHolding(c);
    expect(o.holding?.holdsClub).toBe(true);
    expect(me(o).costBasis).toBe(basis);
    expect(o.cash).toBeLessThan(cash0);
    expect(() => createHolding(c)).toThrow(/déjà/);
  });

  it('les opérations d’actionnaire passent par la holding, financée en compte courant', () => {
    const c = start({ holding: true });
    const o = ownerState(c);
    expect(() => capitalIncrease(c, 1_000_000)).toThrow(/holding insuffisante/);
    o.cash += 3_000_000_00;
    fundHolding(c, 3_000_000);
    expect(o.holding!.currentAccount).toBe(3_000_000_00);
    capitalIncrease(c, 1_000_000);
    expect(o.holding!.cash).toBe(2_000_000_00);
    lendToClub(c, 1_000_000);
    expect(c.world.finance[c.clubId]!.loans!.find((l) => l.lender === 'owner')!.viaHolding).toBe(true);
    expect(o.holding!.cash).toBe(1_000_000_00);
    // Remboursement du compte courant : sans impôt.
    const cash0 = o.cash;
    holdingPayOut(c, 500_000, 'compte-courant');
    expect(o.cash).toBe(cash0 + 500_000_00);
    expect(() => holdingPayOut(c, 5_000_000, 'compte-courant')).toThrow();
  });

  it('dividende du club : régime de la holding (Belgique : RDT 100 %, France : quote-part de 5 %)', () => {
    for (const country of ['BEL', 'FRA'] as const) {
      const c = start({ holding: true, country });
      const o = ownerState(c);
      richClub(c);
      const h0 = o.holding!.cash, cash0 = o.cash;
      payDividend(c, 10_000_000);
      const t = taxRules(country).holding;
      const gross = 10_000_000_00;
      expect(o.holding!.cash).toBe(h0 + gross - Math.round(gross * (1 - t.exempt) * t.corporateRate));
      expect(o.cash).toBe(cash0);
      // Puis la holding verse un dividende au propriétaire : impôt personnel sur le dividende.
      holdingPayOut(c, 1_000_000, 'dividende');
      expect(o.cash).toBeLessThan(cash0 + 1_000_000_00);
      expect(o.cash).toBeGreaterThan(cash0 + 600_000_00);
    }
  });

  it('les intérêts du prêt de la holding paient l’impôt des sociétés dans la holding', () => {
    const c = start({ holding: true });
    const o = ownerState(c);
    o.cash += 2_000_000_00;
    fundHolding(c, 2_000_000);
    lendToClub(c, 2_000_000);
    const cash0 = o.cash;
    until(c, '2027-02-02');
    expect(o.tx.some((t) => t.holding && /Impôt des sociétés sur les intérêts/.test(t.label))).toBe(true);
    expect(o.tx.some((t) => !t.holding && /Intérêts du prêt d’actionnaire/.test(t.label))).toBe(false);
    expect(o.holding!.cash).toBeGreaterThan(0);
    expect(o.cash).toBeLessThan(cash0 + 1); // train de vie et frais : rien ne vient du club
  });
});

describe('impôt annuel sur le patrimoine', () => {
  it('France : IFI sur l’immobilier au-delà de 1,3 M€', () => {
    const c = start({ country: 'FRA' });
    bindWorld(c.world);
    const base = wealthTaxBase(c);
    expect(base).toBe(ownerState(c).assets.filter((a) => a.kind === 'immobilier').reduce((s, a) => s + a.value, 0));
    if (base > 1_300_000_00) expect(wealthTaxDue(c)).toBe(bracketTax(taxRules('FRA').wealth!.brackets, base));
    // Barème réel : 2 M€ d'immobilier → 0,5 % de 0,8 à 1,3 M€ + 0,7 % de 1,3 à 2 M€ = 7 400 €.
    expect(bracketTax(taxRules('FRA').wealth!.brackets, 2_000_000_00)).toBe(7_400_00);
  });

  it('Belgique : 0,15 % sur un compte-titres de plus d’un million, payé en janvier', () => {
    const c = start({ profile: 'financier' });
    const o = ownerState(c);
    expect(wealthTaxBase(c)).toBeGreaterThan(1_000_000_00);
    until(c, '2027-01-02');
    expect(o.tx.some((t) => /comptes-titres/.test(t.label))).toBe(true);
    expect(o.wealthTaxYear).toBe(2027);
  });

  it('Mexique : pas d’impôt sur la fortune', () => {
    const c = start({ country: 'MEX' });
    expect(wealthTaxDue(c)).toBe(0);
  });
});

describe('vente du club et rachat d’un autre club', () => {
  it('la vente rembourse vos prêts, lève vos garanties, et vous pouvez racheter un club du pays', () => {
    const c = start();
    const o = ownerState(c);
    lendToClub(c, 1_000_000);
    guaranteeBankLoan(c, 500_000);
    putClubForSale(c);
    expect(o.forSale).toBeDefined();
    const offer = makeInvestorOffer(c, Rng.fromSeed('vente'), true);
    expect(offer.kind).toBe('rachat');
    const cash0 = o.cash;
    const soldId = c.clubId;
    acceptInvestorOffer(c, offer.id);
    expect(c.phase).toBe('ended');
    expect(o.sold?.clubId).toBe(soldId);
    expect(ownerLoansToClub(c)).toBe(0);
    expect(o.guarantees.every((g) => g.released)).toBe(true);
    expect(o.cash).toBeGreaterThan(cash0 + 1_000_000_00 - 1);
    expect(wealth(c).clubStake).toBe(0);
    // Rachat d'un club abordable du même pays.
    const candidates = purchasableClubs(c).filter((s) => s.club.id !== soldId);
    expect(candidates.some((s) => s.club.id === soldId)).toBe(false);
    const target = candidates.find((s) => { const p = clubPurchase(c, s.club.id); return p.price + p.fees - p.loan < o.cash; })!;
    expect(target).toBeDefined();
    buyAnotherClub(c, target.club.id);
    expect(c.clubId).toBe(target.club.id);
    expect(c.phase).toBe('season');
    expect(o.sold).toBeUndefined();
    expect(me(o).shares).toBeGreaterThan(0);
    expect(c.board).toBeUndefined();
    expect(shareholdingOf(c).offers).toHaveLength(0);
    // La partie continue avec le nouveau club, et se sauvegarde.
    until(c, '2027-01-15');
    expect(c.world.currentDate >= '2027-01-15').toBe(true);
    const back = validateCareer(JSON.parse(JSON.stringify(c)));
    expect(back.clubId).toBe(target.club.id);
  });

  it('vendu par la holding : le prix reste dans la holding, avec son régime de plus-value', () => {
    const c = start({ holding: true, country: 'FRA' });
    const o = ownerState(c);
    const offer = makeInvestorOffer(c, Rng.fromSeed('vente-fr'), true);
    offer.euros = Math.round(me(o).costBasis / 100) * 2;
    const cash0 = o.cash;
    acceptInvestorOffer(c, offer.id);
    const gain = offer.euros * 100 - me(o).costBasis;
    expect(o.cash).toBe(cash0);
    expect(o.holding!.cash).toBe(offer.euros * 100 - Math.round(gain * 0.03));
  });
});
