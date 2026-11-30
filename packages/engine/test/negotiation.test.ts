import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer } from '../src/career.ts';
import { leaveNegotiation, negotiationOf, offerToAgent, offerToClub, startNegotiation, startRenewal } from '../src/transfer/negotiation.ts';
import { askingFee } from '../src/transfer/market.ts';
import { playerAbility } from '../src/world/positions.ts';

const start = () => newCareer({ world: createCareerWorld('nego'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
const target = (c: ReturnType<typeof start>) => Object.values(c.world.players).filter((p) => p.clubId && p.clubId !== c.clubId && askingFee(c.world, p) > 50_000_000 && askingFee(c.world, p) < 300_000_000).sort((a, b) => playerAbility(b) - playerAbility(a))[0]!;

describe('négociation de transfert à deux tables', () => {
  it('club puis agent, jusqu’à la signature', () => {
    const c = start();
    c.world.currentDate = '2026-07-10';
    const p = target(c);
    const n = startNegotiation(c, p.id);
    expect(n.stage).toBe('club');
    offerToClub(c, n.clubAsk, 0, 0);
    expect(negotiationOf(c)!.stage).toBe('agent');
    const before = c.world.clubs[c.clubId]!.playerIds.length;
    offerToAgent(c, n.wageAsk, 0, n.commissionAsk, 3);
    expect(negotiationOf(c)!.stage).toBe('signed');
    expect(c.world.players[p.id]!.clubId).toBe(c.clubId);
    expect(c.world.clubs[c.clubId]!.playerIds.length).toBe(before + 1);
  });

  it('une offre insultante agace, et trois refus cassent la discussion', () => {
    const c = start();
    c.world.currentDate = '2026-07-10';
    const p = target(c);
    const n = startNegotiation(c, p.id);
    const ask0 = n.clubAsk;
    offerToClub(c, ask0 * 0.3, 0, 0);
    expect(n.mood).toBeLessThan(50);
    expect(n.clubAsk).toBeLessThan(ask0);
    offerToClub(c, ask0 * 0.3, 0, 0);
    offerToClub(c, ask0 * 0.3, 0, 0);
    expect(n.stage).toBe('broken');
    expect(() => startNegotiation(c, p.id)).toThrow();
    leaveNegotiation(c);
  });

  it('bonus et pourcentage à la revente comptent dans la valeur de l’offre', () => {
    const c = start();
    c.world.currentDate = '2026-07-10';
    const p = target(c);
    const n = startNegotiation(c, p.id);
    offerToClub(c, n.clubFloor * 0.8, n.clubFloor * 0.2, 20);
    expect(negotiationOf(c)!.stage).toBe('agent');
    expect(n.sellOnPct).toBe(20);
  });
});

describe('prolongation négociée avec l’agent', () => {
  it('prolonge le contrat et paie la commission', () => {
    const c = newCareer({ world: createCareerWorld('nego-r'), clubId: 'gent', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
    const p = c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!).find((x) => x.contract)!;
    const end0 = p.contract!.end;
    const n = startRenewal(c, p.id);
    expect(n.stage).toBe('agent');
    expect(offerToAgent(c, n.wageAsk, 0, n.commissionAsk, 2)).toContain('prolonge');
    expect(p.contract!.end > end0).toBe(true);
  });
});
