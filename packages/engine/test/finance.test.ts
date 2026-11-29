import { describe, expect, it } from 'vitest';
import { advance, closeSeason, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { balanceSheet } from '../src/finance/ledger.ts';
import { isWindowOpen, valueOf } from '../src/transfer/market.ts';
import { capitalLeft, injectCapital, offerForPlayer, searchMarket, setTicketPrices } from '../src/transfer/president.ts';
import { cents } from '../src/money.ts';

function start(seed: string, clubId = 'standard'): Career {
  return newCareer({ world: createCareerWorld(seed), clubId, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
}

/** Président « automatique » : première option, ou acceptation. */
function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) {
    if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options[0]!.id });
    else decide(c, p.id, { action: 'accept' });
  }
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
}

function playSeason(c: Career, check?: (c: Career) => void): void {
  let guard = 0;
  while (c.phase === 'season') {
    const r = advance(c, { kind: 'date', date: '2099-01-01' }, 30);
    resolveAll(c);
    check?.(c);
    if (r.stoppedBecause === 'season-end') break;
    if (++guard > 2000) throw new Error('Saison bloquée');
  }
}

describe('Finances et transferts', () => {
  it('garde l’identité comptable de tous les clubs, jour après jour, sur deux saisons', () => {
    const c = start('compta');
    const checkAll = (x: Career) => {
      for (const id of Object.keys(x.world.finance)) expect(balanceSheet(x.world.finance[id]!).check).toBe(0);
    };
    playSeason(c, checkAll);
    closeSeason(c);
    checkAll(c);
    playSeason(c, checkAll);
    expect(c.world.finance[c.clubId]!.history).toHaveLength(1);
  });

  it('est reproductible : mêmes décisions, même partie', () => {
    const a = start('repro');
    const b = start('repro');
    playSeason(a);
    playSeason(b);
    expect(JSON.stringify(a.world.finance)).toBe(JSON.stringify(b.world.finance));
    expect(JSON.stringify(a.world.clubs)).toBe(JSON.stringify(b.world.clubs));
  });

  it('n’exécute jamais seul un dossier hors mandat', () => {
    const c = start('mandats');
    playSeason(c);
    for (const p of c.proposals) {
      if (p.status === 'auto-executed') expect(p.breaches).toHaveLength(0);
      if (!p.withinMandate) expect(p.status).not.toBe('auto-executed');
    }
    // Les ventes conclues seules par le DS respectent le prix plancher du mandat (mode « proposer » par défaut : aucune).
    expect(c.audit.filter((e) => e.action === 'Vente conclue (mandat)')).toHaveLength(0);
  });

  it('respecte les fenêtres de transfert belges', () => {
    expect(isWindowOpen('2026-06-15')).toBe(true);
    expect(isWindowOpen('2026-09-06')).toBe(true);
    expect(isWindowOpen('2026-09-07')).toBe(false);
    expect(isWindowOpen('2027-01-06')).toBe(false);
    expect(isWindowOpen('2027-01-07')).toBe(true);
    expect(isWindowOpen('2027-02-03')).toBe(true);
    expect(isWindowOpen('2027-02-04')).toBe(false);
    expect(isWindowOpen('2027-05-10')).toBe(false);
    const c = start('fenetre');
    while (c.world.currentDate < '2026-10-01') {
      advance(c, { kind: 'date', date: '2026-10-01' });
      resolveAll(c);
    }
    const target = searchMarket(c, {}, 200).find((x) => x.player.clubId);
    expect(target).toBeDefined();
    const res = offerForPlayer(c, target!.player.id, target!.ask, target!.wage, 3);
    expect(res.accepted).toBe(false);
    expect(res.message).toMatch(/mercato est fermé/);
  });

  it('plafonne et trace les apports en capital du président', () => {
    const c = start('capital');
    const left = capitalLeft(c);
    expect(left).toBeGreaterThanOrEqual(100_000_000);
    const before = c.world.finance[c.clubId]!.cash;
    injectCapital(c, cents(50_000_000));
    expect(c.world.finance[c.clubId]!.cash).toBe(before + 50_000_000);
    expect(c.world.ledger[c.clubId]!.at(-1)!.category).toBe('capital');
    expect(() => injectCapital(c, cents(left))).toThrow(/Plafond/);
    expect(balanceSheet(c.world.finance[c.clubId]!).check).toBe(0);
  });

  it('applique le prix des places et refuse les prix aberrants', () => {
    const c = start('prix');
    setTicketPrices(c, cents(3_000), cents(40_000));
    expect(c.world.finance[c.clubId]!.prices.matchday).toBe(3_000);
    expect(() => setTicketPrices(c, cents(100), cents(40_000))).toThrow();
  });

  it('valorise les joueurs selon des ordres de grandeur belges', () => {
    const c = start('valeurs');
    const values = (id: string) => c.world.clubs[id]!.playerIds.map((p) => valueOf(c.world, c.world.players[p]!) / 100).sort((a, b) => b - a);
    const brugge = values('club-brugge');
    const lierse = values('lierse');
    // Meilleur joueur de Brugge : plusieurs millions ; meilleur joueur de Lierse : bien moins d'un million.
    // Échelle Transfermarkt (été 2026) : les meilleurs Brugeois valent 15 à 35 M€.
    expect(brugge[0]!).toBeGreaterThan(8_000_000);
    expect(lierse[0]!).toBeLessThan(4_000_000);
  });
});
