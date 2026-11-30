import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { contested, postMatchOf, reactAfterMatch, reactionFixture, reactionOptions } from '../src/postMatch.ts';
import { financeOf } from '../src/finance/ledger.ts';

describe('réaction d’après-match', () => {
  it('une réaction par match ; critiquer l’arbitrage coûte une amende deux semaines plus tard, plus lourde en récidive', () => {
    const c = newCareer({ world: createCareerWorld('apres-match'), clubId: 'standard', presidentName: 'Test', involvement: 'seuils', now: '2026-11-29T00:00:00Z' });
    let reacted = 0, criticised = 0;
    for (let g = 0; g < 60 && c.phase === 'season' && criticised < 2; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'next-match' }, 30);
      const f = reactionFixture(c);
      if (!f) continue;
      const opts = reactionOptions(c, f);
      expect(opts.some((o) => o.id === 'arbitre')).toBe(contested(c, f));
      const crit = opts.find((o) => o.id === 'arbitre');
      reactAfterMatch(c, f.id, crit ? 'arbitre' : opts[0]!.id);
      if (crit) criticised++;
      reacted++;
      expect(reactionFixture(c)).toBeNull();
      expect(() => reactAfterMatch(c, f.id, 'silence')).toThrow();
    }
    expect(reacted).toBeGreaterThan(3);
    expect(criticised).toBe(2);
    const fines = () => (c.world.ledger[c.clubId] ?? []).filter((t) => t.label.startsWith('Amende du Comité'));
    // Des offres de transfert peuvent arriver pendant ces deux semaines : on les tranche et on continue.
    const target = addDays(c.world.currentDate, 15);
    for (let i = 0; i < 10 && c.world.currentDate < target; i++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'date', date: target }, 30);
    }
    expect(postMatchOf(c).cases.length).toBe(0);
    expect(fines().length).toBe(2);
    expect(-fines()[0]!.cash).toBe(250_000);
    expect(-fines()[1]!.cash).toBe(250_000);
    expect(financeOf(c.world, c.clubId)).toBeTruthy();
  });
});

function addDays(d: string, n: number): string {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
