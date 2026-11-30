import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { activeFront, agentViews, agentsOf, opinion, react, stanceOf, tieOf } from '../src/agents.ts';
import { staffOf } from '../src/staff/president.ts';
import { boardOf } from '../src/board.ts';

const make = () => newCareer({ world: createCareerWorld('agents-test'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('personnages vivants (phase 5)', () => {
  it('forment un noyau tiré de la partie, avec des positions déterministes', () => {
    const c = make();
    const v = agentViews(c);
    const ids = v.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['DS', 'COACH', 'DAF', 'star']));
    expect(v.length).toBeGreaterThanOrEqual(5);
    expect(v.length).toBeLessThanOrEqual(8);
    const c2 = make();
    expect(agentViews(c2).map((a) => a.stance)).toEqual(v.map((a) => a.stance));
    for (const a of v) for (const x of Object.values(a.stance)) expect(Math.abs(x)).toBeLessThanOrEqual(2);
    // Le directeur financier est plus prudent que l'entraîneur sur les dépenses.
    const st = agentsOf(c).agents;
    expect(stanceOf(c, st.DAF!).spend).toBeLessThan(stanceOf(c, st.COACH!).spend);
    expect(opinion(c, 'DAF', 'prudence')!.verdict).toBe(1);
  });

  it('la confiance du staff est sa relation existante, et un désaveu s’écrit en mémoire', () => {
    const c = make();
    const ds = staffOf(c, 'DS')!;
    const before = ds.relation;
    const applied = react(c, 'DS', -8, 'Recommandation écartée', 'spend');
    expect(applied).toBe(-8);
    expect(ds.relation).toBe(before - 8);
    expect(agentViews(c).find((a) => a.id === 'DS')!.memory[0]!.text).toBe('Recommandation écartée');
  });

  it('deux désaveux sur le même sujet créent un front commun et rapprochent les personnages', () => {
    const c = make();
    const tie = tieOf(c, 'COACH', 'DS');
    react(c, 'DS', -5, 'Cible refusée', 'spend');
    expect(activeFront(c, 'spend')).toBeUndefined();
    react(c, 'COACH', -5, 'Renfort refusé', 'spend');
    const f = activeFront(c, 'spend');
    expect(f?.agents.sort()).toEqual(['COACH', 'DS']);
    expect(tieOf(c, 'COACH', 'DS')).toBeGreaterThan(tie);
    expect(c.inbox[0]!.title).toContain('Front commun');
  });

  it('l’actionnaire ne bouge que dans la limite des gestes (±2 par mois)', () => {
    const c = make(); // sans mode propriétaire : président mandaté
    expect(agentsOf(c).agents.shareholder).toBeDefined();
    const b0 = boardOf(c).confidence;
    react(c, 'shareholder', -10, 'Avis ignoré', 'prudence');
    expect(boardOf(c).confidence).toBeGreaterThanOrEqual(b0 - 2);
  });

  it('survit à la sauvegarde et au temps qui passe', () => {
    const c = make();
    react(c, 'star', -10, 'Promesse non tenue');
    advance(c, { kind: 'day' }, 10);
    const copy = JSON.parse(JSON.stringify(c)) as typeof c;
    expect(agentViews(copy).map((a) => [a.id, a.trust])).toEqual(agentViews(c).map((a) => [a.id, a.trust]));
    expect(agentsOf(copy).agents.star?.memory[0]?.text ?? '').toBe(agentsOf(c).agents.star?.memory[0]?.text ?? '');
  });
});

describe('décisions existantes reliées aux personnages (phase 5)', () => {
  it('un budget ambitieux déplaît au DAF et plaît au DS', async () => {
    const { pendingProposals: pend, decide: dec } = await import('../src/staff/president.ts');
    const c = make();
    for (let i = 0; i < 5 && !pend(c).some((p) => p.kind === 'budget'); i++) advance(c, { kind: 'day' });
    const b = pend(c).find((p) => p.kind === 'budget')!;
    const daf = staffOf(c, 'DAF')!, ds = staffOf(c, 'DS')!;
    const [d0, s0] = [daf.relation, ds.relation];
    dec(c, b.id, { action: 'option', optionId: 'ambitieux' });
    expect(daf.relation).toBeLessThan(d0);
    expect(ds.relation).toBeGreaterThan(s0);
    expect(agentViews(c).find((a) => a.id === 'DAF')!.memory[0]!.text).toMatch(/ambitieux/);
  });
});
