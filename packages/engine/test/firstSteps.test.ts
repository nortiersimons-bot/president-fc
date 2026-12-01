/** Transformation v2 · lot H : premiers pas cochés d'après ce que le moteur a enregistré, pas d'après les écrans. */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions } from '../src/career.ts';
import { dismissFirstSteps, firstSteps } from '../src/firstSteps.ts';
import { nextMoment } from '../src/daily.ts';

describe('premiers pas', () => {
  it('une partie neuve commence avec cinq gestes à faire ; avancer la journée coche le premier', () => {
    const c = newCareer({ world: createCareerWorld('premiers-pas'), clubId: 'westerlo', presidentName: 'T', now: '2026-11-29T00:00:00Z' });
    const v = firstSteps(c)!;
    expect(v.total).toBe(5);
    expect(v.done).toBe(0);
    nextMoment(c);
    expect(firstSteps(c)!.steps.find((s) => s.id === 'journee')!.done).toBe(true);
  });

  it('jouer jusqu’au premier match coche « vivre un match » ; masquer les retire', () => {
    const c = newCareer({ world: createCareerWorld('premiers-pas-2'), clubId: 'westerlo', presidentName: 'T', now: '2026-11-29T00:00:00Z' });
    for (let i = 0; i < 40 && !firstSteps(c)!.steps.find((s) => s.id === 'match')!.done; i++) {
      advance(c, { kind: 'day' });
      for (const m of pendingDecisions(c)) m.blocking = false;
    }
    expect(firstSteps(c)!.steps.find((s) => s.id === 'match')!.done).toBe(true);
    dismissFirstSteps(c);
    expect(firstSteps(c)).toBeNull();
  });

  it('une partie existante (sans premiers pas) n’en affiche pas', () => {
    const c = newCareer({ world: createCareerWorld('premiers-pas-3'), clubId: 'westerlo', presidentName: 'T', now: '2026-11-29T00:00:00Z' });
    delete c.firstSteps;
    expect(firstSteps(c)).toBeNull();
  });
});
