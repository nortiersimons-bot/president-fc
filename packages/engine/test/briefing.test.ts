import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { weeklyBriefing, briefingMessage } from '../src/briefing.ts';
import { boardOf } from '../src/board.ts';
import { territoryOf } from '../src/territory.ts';
import { promise } from '../src/commitments.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

const start = () => newCareer({ world: createCareerWorld('briefing'), clubId: 'mechelen', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('briefing du président', () => {
  it('classe les points par urgence et pointe vers l’écran où agir', () => {
    const c = start();
    boardOf(c).confidence = 20;
    territoryOf(c).relations.riverains = 20;
    promise.reaction(c);
    const b = weeklyBriefing(c);
    const levels = b.items.map((x) => x.level);
    expect([...levels].sort((a, z) => ['urgent', 'watch', 'ok'].indexOf(a) - ['urgent', 'watch', 'ok'].indexOf(z))).toEqual(levels);
    expect(b.items.find((x) => x.area === 'Gouvernance')).toMatchObject({ level: 'urgent', target: 'club:owner' });
    expect(b.items.find((x) => x.area === 'Territoire')?.text).toMatch(/riverains/);
    expect(b.items.some((x) => x.area === 'Échéances')).toBe(true);
    expect(briefingMessage(c).title).toMatch(/urgence/);
  });

  it('remplace le rapport du DG : un seul message de synthèse par lundi', () => {
    const c = start();
    for (let g = 0; g < 100 && c.world.currentDate < '2026-10-01'; g++) {
      advance(c, { kind: 'date', date: '2026-10-01' });
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    }
    const briefs = c.inbox.filter((m) => m.title.startsWith('Briefing du lundi'));
    expect(briefs.length).toBeGreaterThan(3);
    expect(new Set(briefs.map((m) => m.date)).size).toBe(briefs.length);
    expect(c.inbox.some((m) => m.title.startsWith('Rapport hebdomadaire'))).toBe(false);
  });
});
