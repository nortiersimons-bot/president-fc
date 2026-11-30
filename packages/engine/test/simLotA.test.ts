/**
 * Reconstruction · Lot A : boucle de 90 à 150 jours avec dossiers, délégation, conséquences persistées et historique
 * explicable (docs/reconstruction/playtest-scenarios.md, S1 et S6).
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { causalChain, presidentDossiers, reviewableDossiers, simOf, ATTENTION_BUDGET } from '../src/sim/core.ts';
import { decideDossier, disavowDossier, openSimDossier } from '../src/sim/engine.ts';
import type { Draft } from '../src/sim/detectors.ts';

function play(c: Career, days: number, pick: (n: number) => number = () => 0): void {
  for (let n = 0; n < days && c.phase === 'season'; n++) {
    advance(c, { kind: 'day' });
    for (const d of presidentDossiers(c)) decideDossier(c, d.id, d.options[Math.min(d.options.length - 1, pick(d.id))]!.id);
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
  }
}

const fresh = (club = 'standard', involvement: 'quotidien' | 'seuils' | 'stratege' = 'seuils') =>
  newCareer({ world: createCareerWorld('mesure-1'), clubId: club, presidentName: 'Test', now: '2026-11-29T00:00:00Z', involvement });

describe('Reconstruction · lot A', () => {
  it('ouvre des dossiers nés de la situation, avec des positions divergentes, et garde une trace causale', () => {
    const c = fresh();
    play(c, 150);
    const s = simOf(c);
    expect(s.dossiers.length).toBeGreaterThan(0);
    const youth = s.dossiers.find((d) => d.kind === 'jeune-temps-de-jeu');
    expect(youth).toBeDefined();
    // Les responsables ne défendent pas tous la même option.
    expect(new Set(youth!.actors.map((a) => a.optionId)).size).toBeGreaterThan(1);
    // Chaque décision est reliée à sa cause, et la cause est dans le journal.
    for (const d of s.dossiers.filter((x) => x.outcome)) {
      const chain = causalChain(c, d.outcome!);
      expect(chain.length).toBeGreaterThan(1);
      expect(chain.at(-1)!.id).toBe(d.outcome);
    }
    // Les suites programmées tombent à leur date, une seule fois.
    const done = s.effects.filter((e) => e.done);
    expect(done.length).toBeGreaterThan(0);
    expect(new Set(done.map((e) => e.id)).size).toBe(done.length);
    for (const e of done) expect(e.due <= c.world.currentDate).toBe(true);
  });

  it('la promesse non tenue fait réagir l’agent, qui ouvre la suite du dossier (scénario S1)', () => {
    const c = fresh();
    play(c, 150);
    const s = simOf(c);
    const kinds = s.journal.map((e) => e.kind);
    expect(kinds.some((k) => k === 'promesse-tenue' || k === 'promesse-rompue')).toBe(true);
    const leaving = s.dossiers.find((d) => d.kind === 'jeune-veut-partir');
    if (leaving) {
      // La suite renvoie à l'initiative de l'agent, elle-même causée par la promesse rompue.
      const chain = causalChain(c, leaving.cause);
      expect(chain.some((e) => e.by === 'initiative')).toBe(true);
      expect(chain.some((e) => e.kind === 'promesse-rompue' || e.kind === 'decision')).toBe(true);
    }
  });

  it('respecte le budget d’attention : au-delà, le responsable tranche et peut être désavoué', () => {
    const c = fresh('standard', 'stratege');
    advance(c, { kind: 'day' });
    const draft = (i: number): Draft => ({
      kind: 'cadre-en-retrait', key: `test:${i}`, deadline: c.world.currentDate, owner: 'COACH', title: `Test ${i}`, situation: 'Situation de test.',
      stakes: ['effectif'], actors: [], known: [], uncertain: [], pressure: 50, data: { playerId: 'absent' },
      options: [
        { id: 'parler', label: 'A', summary: '', cost: 0, gains: [], losers: [], risk: '', later: [], actions: [] },
        { id: 'statu', label: 'B', summary: '', cost: 0, gains: [], losers: [], risk: '', later: [], actions: [] },
      ],
      causeTitle: `Cause ${i}`,
    });
    const opened = [0, 1, 2, 3].map((i) => openSimDossier(c, draft(i)));
    const budget = ATTENTION_BUDGET.stratege;
    expect(opened.filter((d) => !d.routedToStaff).length).toBe(budget);
    const routed = opened.filter((d) => d.routedToStaff);
    expect(routed.every((d) => d.status === 'delegue' && d.reviewUntil)).toBe(true);
    expect(reviewableDossiers(c).length).toBe(routed.length);
    expect(disavowDossier(c, routed[0]!.id)).toBeNull();
    expect(disavowDossier(c, routed[0]!.id)).not.toBeNull();
    expect(simOf(c).journal.some((e) => e.kind === 'desaveu')).toBe(true);
  });

  it('sans décision, le responsable tranche à l’échéance', () => {
    const c = fresh();
    for (let n = 0; n < 150 && c.phase === 'season'; n++) {
      advance(c, { kind: 'day' });
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
    }
    const s = simOf(c);
    const expired = s.dossiers.filter((d) => d.status === 'expire');
    expect(expired.length).toBeGreaterThan(0);
    for (const d of expired) expect(d.decidedBy).not.toBe('Le président');
  });

  it('une sauvegarde rechargée reprend à l’identique (même dossiers, mêmes suites)', () => {
    const a = fresh();
    play(a, 60);
    const b = JSON.parse(JSON.stringify(a)) as Career;
    play(a, 60);
    play(b, 60);
    expect(JSON.stringify(b.sim)).toBe(JSON.stringify(a.sim));
    expect(b.world.currentDate).toBe(a.world.currentDate);
  });
});
