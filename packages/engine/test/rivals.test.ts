/**
 * Reprise 0.67 · lot 5 : modèle économique des clubs, rivaux qui agissent, bonus de vente, ventes qui échouent.
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { clubModelOf, initialModel, setClubModel } from '../src/clubModels.ts';
import { sellingWeight, executeTransfer } from '../src/transfer/market.ts';
import { LOT5_DETECTORS, rivalsDaily } from '../src/sim/rivals.ts';
import { simOf } from '../src/sim/core.ts';
import { ambitionsOf } from '../src/sim/ambitions.ts';
import { staffOf } from '../src/staff/president.ts';
import { cents } from '../src/money.ts';

const NOW = '2026-11-29T00:00:00Z';
const make = (club = 'genk', seed = 'lot5'): Career => newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Test', now: NOW });
const poaching = LOT5_DETECTORS.find((d) => d.kind === 'debauchage')!;

/** Joue des matchs fictifs : le club du président gagne tout, les autres perdent contre lui. */
function fakeResults(c: Career, n: number) {
  const mine = c.season.fixtures.filter((f) => f.homeId === c.clubId || f.awayId === c.clubId).slice(0, n);
  for (const f of mine) {
    f.result = (f.homeId === c.clubId ? { homeGoals: 3, awayGoals: 0 } : { homeGoals: 0, awayGoals: 3 }) as never;
  }
}

describe('modèle économique des clubs', () => {
  it('tiré des comptes publiés : formateur, vendeur, acheteur, stable', () => {
    expect(initialModel('genk').model).toBe('formateur');
    expect(initialModel('cercle-brugge').model).toBe('vendeur');
    expect(initialModel('oh-leuven').model).toBe('vendeur');
    expect(initialModel('anderlecht').model).toBe('stable');
    expect(initialModel('dender').model).toBe('acheteur');
    for (const id of ['genk', 'antwerp', 'cercle-brugge', 'dender']) {
      const r = initialModel(id).risk;
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(1);
    }
  });

  it('le modèle change (rachat, crise) et garde son historique', () => {
    const c = make();
    setClubModel(c.world, 'anderlecht', 'acheteur', 'rachat par un fonds');
    const m = clubModelOf(c.world, 'anderlecht');
    expect(m.model).toBe('acheteur');
    expect(m.history[0]!.reason).toMatch(/rachat/);
  });

  it("un club aux comptes publiés sans ventes n'attire pas les acheteurs étrangers comme la moyenne", () => {
    expect(sellingWeight('la-louviere')).toBe(0.3);
    expect(sellingWeight('genk')).toBeGreaterThan(1);
  });
});

describe('rivaux acteurs', () => {
  it('un rival mieux armé approche votre staff quand vous réussissez ; refuser deux fois le pousse vers la sortie', () => {
    const c = make('westerlo', 'lot5-deb');
    fakeResults(c, 10);
    let d = null;
    for (let i = 0; i < 60 && !d; i++) {
      c.world.currentDate = `2026-10-${String(1 + (i % 28)).padStart(2, '0')}`;
      d = poaching.detect(c)[0] ?? null;
      if (!d) { (c.world as { seed: string }).seed = `lot5-deb-${i}`; }
    }
    expect(d).not.toBeNull();
    const role = String(d!.data.role) as 'DS' | 'COACH';
    const s = staffOf(c, role)!;
    poaching.apply(c, { ...d!, id: 1 } as never, d!.options.find((o) => o.id === 'refuser')!, 0.5);
    expect(simOf(c).rivalApproaches![s.id]).toBe(1);
    poaching.apply(c, { ...d!, id: 2 } as never, d!.options.find((o) => o.id === 'refuser')!, 0.5);
    expect(ambitionsOf(c).some((a) => a.personId === s.id && a.goal === 'partir-plus-haut')).toBe(true);
    // Le laisser partir : indemnité reçue, il signe chez le rival.
    const before = (c.world.ledger[c.clubId] ?? []).length;
    poaching.apply(c, { ...d!, id: 3 } as never, d!.options.find((o) => o.id === 'laisser')!, 0.5);
    expect(staffOf(c, role)).toBeNull();
    expect(s.clubId).toBe(String(d!.data.rivalId));
    expect(c.world.ledger[c.clubId]!.slice(before).some((t) => t.category === 'staff-compensation-received' && t.cash > 0)).toBe(true);
  });

  it('un rival distancé réagit : budget de recrutement relevé, il devient acheteur, une fois par saison', () => {
    const c = make('cercle-brugge', 'lot5-react');
    fakeResults(c, 12);
    c.world.currentDate = '2026-11-15';
    rivalsDaily(c);
    const e = simOf(c).journal.find((x) => x.kind === 'rival-reaction');
    expect(e).toBeDefined();
    const rivalId = Object.keys(simOf(c).rivalReactions ?? {})[0]!;
    expect(clubModelOf(c.world, rivalId).model).toBe('acheteur');
    const n = simOf(c).journal.filter((x) => x.kind === 'rival-reaction').length;
    c.world.currentDate = '2026-12-15';
    rivalsDaily(c);
    expect(simOf(c).journal.filter((x) => x.kind === 'rival-reaction' && x.actors[0] === e!.actors[0]).length).toBe(1);
    expect(simOf(c).journal.filter((x) => x.kind === 'rival-reaction').length).toBeGreaterThanOrEqual(n);
  });
});

describe('ventes : bonus conditionnels', () => {
  it("une vente à l'étranger d'au moins 1 M€ porte un bonus payé un an plus tard, une fois sur deux", () => {
    const c = make();
    const club = c.world.clubs[c.clubId]!;
    const p = c.world.players[club.playerIds[0]!]!;
    executeTransfer(c.world, { playerId: p.id, toClubId: null, fee: cents(500_000_000), wageMonthly: cents(0), years: 0, abroadBuyer: 'un club anglais' });
    const f = c.world.finance[c.clubId]!;
    expect(f.addOns?.length).toBe(1);
    const b = f.addOns![0]!;
    expect(b.amount).toBeGreaterThanOrEqual(50_000_000);
    expect(b.amount).toBeLessThanOrEqual(125_000_000);
  });
});
