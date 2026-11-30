import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { recentRole } from '../src/saleDossier.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

const make = () => newCareer({ world: createCareerWorld('sport-role'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('rôle des joueurs (lieu Sport)', () => {
  it('avant le premier match : un titulaire par poste au plus haut de la hiérarchie', () => {
    const c = make();
    const players = c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!);
    const roles = players.map((p) => recentRole(c, p));
    expect(roles.every((r) => r.possible === 0 && r.minutes === 0)).toBe(true);
    expect(roles.some((r) => r.role === 'titulaire')).toBe(true);
  });

  it('blessé ou suspendu : indisponible, quelles que soient ses minutes', () => {
    const c = make();
    const [a, b] = c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!);
    a!.injuryDays = 10; b!.suspensionMatches = 1;
    expect(recentRole(c, a!).role).toBe('absent');
    expect(recentRole(c, b!).role).toBe('absent');
  });

  it('après des matchs : le rôle suit la part de minutes jouées', () => {
    const c = make();
    for (let i = 0; i < 60; i++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options.at(-1)!.id } : { action: 'refuse' });
      for (const m of c.inbox) if (m.blocking) m.blocking = false;
      advance(c, { kind: 'day' });
    }
    for (const id of c.world.clubs[c.clubId]!.playerIds) {
      const p = c.world.players[id]!;
      const r = recentRole(c, p);
      expect(r.possible).toBeGreaterThan(0);
      expect(r.minutes).toBeLessThanOrEqual(r.possible);
      if (r.role === 'titulaire') expect(r.minutes / r.possible).toBeGreaterThanOrEqual(0.6);
      if (r.role === 'remplaçant') expect(r.minutes / r.possible).toBeLessThan(0.2);
    }
  });
});
