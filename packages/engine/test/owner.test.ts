import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newOwnerCareer, validateCareer } from '../src/career.ts';
import { balanceSheet } from '../src/finance/ledger.ts';
import { cents } from '../src/money.ts';
import { makeInvestorOffer, shareholdingOf } from '../src/shareholding.ts';
import { Rng } from '../src/rng.ts';
import { requestFunding } from '../src/board.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import {
  acceptInvestorOffer, borrow, borrowCapacity, buyShares, capitalIncrease, controlLevel, distributable, guaranteeBankLoan, guaranteeCapacity,
  lendToClub, me, ownerState, payDividend, sellAsset, stakePct, substantialTax, wealth,
} from '../src/owner.ts';

const start = (route: 'rachat' | 'consortium' | 'heritage' = 'rachat', difficulty: 'serre' | 'confortable' | 'aise' = 'confortable', club = 'mechelen') =>
  newOwnerCareer({ world: createCareerWorld(`owner-${route}`), clubId: club, name: 'Test', now: '2026-11-29T00:00:00Z', profile: 'heritier', route, difficulty });
const club = (c: ReturnType<typeof start>) => c.world.finance[c.clubId]!;
function until(c: ReturnType<typeof start>, date: string) {
  for (let g = 0; g < 200 && c.world.currentDate < date && c.phase === 'season'; g++) {
    advance(c, { kind: 'date', date });
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  }
}
const toNextMonth = (c: ReturnType<typeof start>) => { const d = new Date(`${c.world.currentDate}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1, 1); until(c, d.toISOString().slice(0, 10)); };

describe('mode propriétaire : patrimoine et propriété', () => {
  it('une partie propriétaire sépare la fortune privée des comptes du club', () => {
    const c = start();
    const o = ownerState(c);
    expect(c.mode).toBe('owner');
    expect(stakePct(o)).toBe(1);
    const w = wealth(c);
    expect(w.net).toBeGreaterThan(0);
    expect(w.clubStake).toBeGreaterThan(0);
    expect(o.loans.some((l) => l.kind === 'acquisition')).toBe(true);
    expect(o.tx.at(-1)!.label).toMatch(/Achat de 100 %/);
    expect(() => requestFunding(c, 'dettes', 100_000)).toThrow(/propriétaire/);
  });

  it('une augmentation de capital n’est pas un prêt : fonds propres en hausse, aucune dette', () => {
    const c = start();
    const o = ownerState(c);
    const f = club(c);
    const cash0 = o.cash, clubCash0 = f.cash, eq0 = balanceSheet(f).equity, loans0 = (f.loans ?? []).length, shares0 = me(o).shares;
    capitalIncrease(c, 1_000_000);
    expect(o.cash).toBe(cash0 - 100_000_000);
    expect(f.cash).toBe(clubCash0 + 100_000_000);
    expect(balanceSheet(f).equity).toBe(eq0 + 100_000_000);
    expect((f.loans ?? []).length).toBe(loans0);
    expect(me(o).shares).toBeGreaterThan(shares0);
    expect(balanceSheet(f).check).toBe(0);
  });

  it('un prêt d’actionnaire crée une dette du club et rapporte des intérêts au propriétaire', () => {
    const c = start();
    const o = ownerState(c);
    const f = club(c);
    const eq0 = balanceSheet(f).equity;
    lendToClub(c, 2_000_000, 4);
    expect(balanceSheet(f).equity).toBe(eq0);
    const loan = f.loans!.find((l) => l.lender === 'owner')!;
    expect(loan.outstanding).toBe(200_000_000);
    toNextMonth(c);
    expect(loan.outstanding).toBeLessThan(200_000_000);
    expect(o.tx.some((t) => t.label.startsWith('Intérêts du prêt d’actionnaire'))).toBe(true);
    expect(o.tx.some((t) => t.label.startsWith('Précompte mobilier sur les intérêts'))).toBe(true);
    expect(balanceSheet(f).check).toBe(0);
  });

  it('une garantie ne verse rien au propriétaire, et la banque l’appelle si le club ne paie plus', () => {
    const c = start('rachat', 'aise');
    const o = ownerState(c);
    const f = club(c);
    const cash0 = o.cash;
    const amount = Math.floor(guaranteeCapacity(c) / 100 / 2);
    guaranteeBankLoan(c, amount);
    expect(o.cash).toBe(cash0);
    expect(wealth(c).guarantees).toBe(amount * 100);
    // Le club s'enfonce : dettes échues pendant deux mois.
    for (let m = 0; m < 3; m++) { f.cash = cents(-500_000_000_00); toNextMonth(c); }
    const g = o.guarantees[0]!;
    expect(g.called).toBeDefined();
    expect(f.loans!.find((l) => l.id === g.loanId)!.lender).toBe('owner');
  });

  it('pas de dividende sans bénéfice distribuable ; sinon chaque actionnaire touche sa part, nette de précompte', () => {
    const c = start('heritage');
    const o = ownerState(c);
    const f = club(c);
    f.retained = cents(f.retained - 1_000_000_000_00);
    expect(distributable(c).amount).toBe(0);
    expect(() => payDividend(c, 100_000)).toThrow(/refusée/);
    f.retained = cents(f.retained + 1_000_000_000_00 + 50_000_000_00);
    f.cash = cents(f.cash + 50_000_000_00);
    expect(distributable(c).amount).toBeGreaterThan(0);
    const cash0 = o.cash, clubCash0 = f.cash, eq0 = balanceSheet(f).equity;
    payDividend(c, 1_000_000);
    expect(f.cash).toBe(clubCash0 - 100_000_000);
    expect(balanceSheet(f).equity).toBe(eq0 - 100_000_000);
    const gross = 100_000_000 * 0.8;
    expect(o.cash).toBe(cash0 + gross - Math.round((gross - 833_00) * 0.3));
  });

  it('vendre ses actions paie le vendeur, pas le club, et termine la partie', () => {
    const c = start();
    const o = ownerState(c);
    const f = club(c);
    const offer = makeInvestorOffer(c, Rng.fromSeed('force-rachat'));
    offer.kind = 'rachat'; offer.euros = 50_000_000; offer.stake = 100;
    const clubCash0 = f.cash, cash0 = o.cash;
    acceptInvestorOffer(c, offer.id);
    expect(f.cash).toBe(clubCash0);
    expect(o.cash).toBeGreaterThan(cash0);
    expect(c.phase).toBe('ended');
    expect(shareholdingOf(c).offers[0]!.status).toBe('accepted');
  });

  it('applique les tranches belges de la participation substantielle par paliers sur cinq ans', () => {
    const o = ownerState(start());
    expect(substantialTax(o, '2027-01-01', 1_000_000_00)).toBe(0);
    expect(substantialTax(o, '2027-01-01', 3_000_000_00)).toBe(31_250_00);
    o.substantialGains.push({ date: '2026-01-01', amount: 1_000_000_00 });
    expect(substantialTax(o, '2027-01-01', 1_000_000_00)).toBe(12_500_00);
  });

  it('un bien immobilier ne se vend pas du jour au lendemain, sauf avec décote', () => {
    const c = start();
    const o = ownerState(c);
    const imm = o.assets.find((a) => a.kind === 'immobilier')!;
    const v = imm.value;
    expect(sellAsset(c, imm.id)).toMatch(/mis en vente/);
    expect(o.assets.some((a) => a.id === imm.id)).toBe(true);
    const c2 = start();
    const o2 = ownerState(c2);
    const imm2 = o2.assets.find((a) => a.kind === 'immobilier')!;
    const cash0 = o2.cash;
    sellAsset(c2, imm2.id, { urgent: true });
    expect(o2.cash).toBe(cash0 + Math.round(v * 0.85));
    expect(() => capitalIncrease(c2, 1e12)).toThrow(/Liquidités insuffisantes/);
    expect(borrowCapacity(c2, 'lombard')).toBeGreaterThan(0);
    borrow(c2, 'lombard', borrowCapacity(c2, 'lombard') / 100);
    expect(o2.loans.some((l) => l.kind === 'lombard')).toBe(true);
  });

  it('en consortium, les associés sans moyens refusent une augmentation inutile', () => {
    const c = start('consortium');
    const o = ownerState(c);
    expect(controlLevel(o)).toBe('majorite');
    for (const h of o.holders) if (h.kind === 'associe') h.capacity = 0;
    const f = club(c);
    f.cash = cents(Math.abs(f.cash) + 100_000_000_00);
    f.retained = cents(f.retained + 200_000_000_00);
    expect(() => capitalIncrease(c, 100_000)).toThrow(/associés refusent/);
    const assoc = o.holders.find((h) => h.kind === 'associe')!;
    o.cash = 1e13;
    buyShares(c, assoc.id, assoc.shares);
    expect(stakePct(o)).toBeGreaterThan(0.75);
    expect(controlLevel(o)).toBe('statuts');
  });

  it('découvert personnel : ventes d’office puis perte du club', () => {
    const c = start('rachat', 'serre');
    const o = ownerState(c);
    o.cash = -1e15;
    for (let m = 0; m < 5 && c.phase !== 'ended'; m++) toNextMonth(c);
    expect(o.assets.filter((a) => a.kind === 'actions' || a.kind === 'obligations' || a.kind === 'monetaire').length).toBe(0);
    expect(c.phase).toBe('ended');
    expect(c.ended!.reason).toMatch(/céder vos actions/);
  });

  it('se sauvegarde et se recharge, et une saison se rejoue à l’identique', () => {
    const a = start(), b = start();
    for (const c of [a, b]) until(c, '2027-01-02');
    expect(wealth(a).net).toBe(wealth(b).net);
    const re = validateCareer(JSON.parse(JSON.stringify(a)));
    expect(re.mode).toBe('owner');
    expect(wealth(re).net).toBe(wealth(a).net);
    expect(ownerState(a).tx.some((t) => t.label === 'Train de vie et charges privées')).toBe(true);
  });
});
