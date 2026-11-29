import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { involvementOf, setInvolvement } from '../src/involvement.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

function start(level?: 'quotidien' | 'seuils' | 'stratege'): Career {
  return newCareer({ world: createCareerWorld('implication'), clubId: 'gent', presidentName: 'Test', now: '2026-11-29T00:00:00Z', ...(level ? { involvement: level } : {}) });
}

describe('Implication du président', () => {
  it('« Avec seuils » par défaut ; « Au quotidien » ne laisse rien conclure seul', () => {
    expect(involvementOf(start())).toBe('seuils');
    const c = start('quotidien');
    expect(c.mandates.every((m) => m.autonomy === 'propose')).toBe(true);
    expect(c.autoFunding).toBe(false);
  });

  it('en mode Stratège, la saison avance sans dossier bloquant hors domaine réservé', () => {
    const c = start('stratege');
    let stops = 0;
    for (let g = 0; g < 400 && c.phase === 'season'; g++) {
      const r = advance(c, { kind: 'date', date: `${c.season.year + 1}-06-30` });
      if (r.stoppedBecause === 'season-end') break;
      if (r.stoppedBecause === 'decision') {
        stops++;
        for (const p of pendingProposals(c)) {
          expect(p.reserved).toBe(true);
          decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
        }
      }
    }
    expect(c.audit.some((a) => a.action === 'Décision déléguée')).toBe(true);
    expect(stops).toBeLessThan(5);
  });

  it('changer de niveau en cours de partie remet les mandats au réglage du niveau', () => {
    const c = start();
    advance(c, { kind: 'day' });
    setInvolvement(c, 'stratege');
    expect(c.mandates.every((m) => m.autonomy === 'execute')).toBe(true);
    setInvolvement(c, 'quotidien');
    expect(c.mandates.every((m) => m.autonomy === 'propose')).toBe(true);
  });
});
