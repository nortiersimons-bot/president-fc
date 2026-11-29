import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { estimateCost, stadiumMonthly, stadiumOf } from '../src/finance/stadium.ts';
import { balanceSheet } from '../src/finance/ledger.ts';
import { launchStadium } from '../src/stadiumPresident.ts';

const NOW = '2026-11-29T00:00:00Z';

const months = (from: string, to: string): string[] => {
  const out: string[] = [];
  let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7));
  for (;;) {
    const d = `${y}-${String(m).padStart(2, '0')}-01`;
    if (d > to) return out;
    out.push(d);
    m++;
    if (m > 12) { m = 1; y++; }
  }
};

describe('Stade', () => {
  it('simule le vrai chantier du Club Brugge : 200 M€ de fonds propres, 40 116 places en 2029', () => {
    const w = createCareerWorld('stadium-brugge');
    const club = w.clubs['club-brugge']!;
    const f = w.finance['club-brugge']!;
    const p = stadiumOf(f).projects.find((x) => x.real)!;
    expect(p.phase).toBe('works');
    expect(p.costEuros).toBe(200_000_000);
    const cash0 = f.cash;
    for (const d of months('2026-08-01', '2029-07-01')) {
      w.currentDate = d;
      stadiumMonthly(w, club, f, d);
      expect(balanceSheet(f).check).toBe(0);
    }
    expect(p.phase).toBe('done');
    expect(club.stadiumCapacity).toBe(40_116);
    expect(p.paidEuros).toBe(200_000_000);
    // Ce qui manque en caisse est emprunté (montage estimé) : la caisse ne passe jamais sous zéro.
    expect(f.cash).toBeGreaterThanOrEqual(0);
    expect(cash0 - f.cash + p.loanEuros * 100).toBe(200_000_000 * 100);
    expect(stadiumOf(f).monthlyDepreciation).toBeGreaterThan(0);
    // Un mois déjà traité ne compte pas deux fois.
    const asset = stadiumOf(f).asset;
    stadiumMonthly(w, club, f, '2029-07-01');
    expect(stadiumOf(f).asset).toBe(asset);
  });

  it('estime les coûts d’après les chantiers belges réels', () => {
    expect(estimateCost('stand', 1_000).euros).toBe(1_440_000);
    expect(estimateCost('new', 8_000).perSeat).toBe(2_060);
    expect(estimateCost('new', 40_000).perSeat).toBe(5_000);
  });

  it('un projet du président passe par le permis, les éventuels recours, les travaux et l’ouverture', () => {
    const c = newCareer({ world: createCareerWorld('stadium-president'), clubId: 'westerlo', presidentName: 'Test', now: NOW });
    const club = c.world.clubs.westerlo!;
    const f = c.world.finance.westerlo!;
    const before = club.stadiumCapacity;
    const loansBefore = f.loans?.length ?? 0;
    launchStadium(c, { kind: 'stand', seats: 2_000, loanShare: 0.5, askCommune: true });
    expect(() => launchStadium(c, { kind: 'stand', seats: 2_000, loanShare: 0, askCommune: false })).toThrow();
    const p = stadiumOf(f).projects.find((x) => !x.real)!;
    expect(p.phase).toBe('permit');
    expect(p.costEuros).toBe(2_000 * 1_440);
    for (const d of months('2026-08-01', '2030-12-01')) {
      c.world.currentDate = d;
      stadiumMonthly(c.world, club, f, d);
      expect(balanceSheet(f).check).toBe(0);
      if (p.phase === 'works') expect(club.stadiumCapacity).toBe(before - p.closedDuringWorks);
    }
    expect(['done', 'refused']).toContain(p.phase);
    if (p.phase === 'done') {
      expect(club.stadiumCapacity).toBe(before + 2_000);
      expect(f.loans!.length).toBeGreaterThanOrEqual(loansBefore);
    } else expect(club.stadiumCapacity).toBe(before);
    expect(p.log.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Remplissage du stade', () => {
  it('calcule le taux, les matchs complets et la billetterie perdue', async () => {
    const { occupancyOf } = await import('../src/finance/stadium.ts');
    const fx = [
      { homeId: 'a', attendance: 9_000, turnedAway: 2_000, result: {} },
      { homeId: 'a', attendance: 9_000, turnedAway: 10, result: {} },
      { homeId: 'a', attendance: 8_000, turnedAway: 0, result: {} },
      { homeId: 'b', attendance: 5_000, result: {} },
      { homeId: 'a' },
    ];
    const o = occupancyOf(fx, 'a', 10_000, 4_000, 2_000, '2026-27');
    expect(o.matches).toBe(3);
    expect(o.average).toBe(8_667);
    expect(o.fillPct).toBe(86.7);
    expect(o.soldOut).toBe(1);
    expect(o.turnedAwayAvg).toBe(670);
    expect(o.lostGateEuros).toBe(40_200);
  });
});
