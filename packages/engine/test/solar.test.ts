import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { signSolar, solarOf, yearlySavingEuros } from '../src/solar.ts';
import { totalBy } from '../src/finance/ledger.ts';

const start = (id: string) => newCareer({ world: createCareerWorld('solaire'), clubId: id, presidentName: 'T', now: '2026-11-29T00:00:00Z' });

describe('Panneaux solaires', () => {
  it('installations réelles reprises', () => {
    expect(solarOf(start('antwerp'))).toMatchObject({ panels: 2000, status: 'running' });
    expect(() => signSolar(start('antwerp'), true)).toThrow();
  });

  it('accord avec une coopérative : travaux puis économies mensuelles', () => {
    const c = start('standard');
    expect(solarOf(c).status).toBe('none');
    signSolar(c, true);
    const s = solarOf(c);
    expect(s.status).toBe('works');
    expect(yearlySavingEuros(1036)).toBe(Math.round(323.232 * 178 * 0.2));
    for (let g = 0; g < 400 && c.world.currentDate < '2027-01-02'; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      const r = advance(c, { kind: 'date', date: '2027-01-02' });
      if (r.stoppedBecause === 'season-end') break;
    }
    expect(s.status).toBe('running');
    expect(totalBy(c.world, c.clubId, (t) => t.label.startsWith('Électricité solaire'))).toBeGreaterThan(0);
  });
});
