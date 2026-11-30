/**
 * Reconstruction · Lot B : des personnes qui agissent d'elles-mêmes, divergent et changent l'état du club.
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals, staffOf } from '../src/staff/president.ts';
import { playerWageBill } from '../src/finance/setup.ts';
import { tieOf } from '../src/agents.ts';
import { presidentDossiers, simOf } from '../src/sim/core.ts';
import { decideDossier } from '../src/sim/engine.ts';
import { personaOf, shiftLoyalty } from '../src/sim/people.ts';
import { renewalChance } from '../src/sim/initiatives.ts';

const fresh = (club = 'standard') => newCareer({ world: createCareerWorld('mesure-1'), clubId: club, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function play(c: Career, days: number, choose?: (kind: string) => string | undefined): void {
  for (let n = 0; n < days && c.phase === 'season'; n++) {
    advance(c, { kind: 'day' });
    for (const d of presidentDossiers(c)) {
      const want = choose?.(d.kind);
      const o = d.options.find((x) => x.id === want) ?? d.options[0]!;
      const err = decideDossier(c, d.id, o.id);
      if (err) decideDossier(c, d.id, d.options.find((x) => !x.actions.some((a) => a.kind === 'slot'))!.id);
    }
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
  }
}

describe('Reconstruction · lot B', () => {
  it('le DAF gèle de lui-même le recrutement, le DS conteste, le président arbitre (deux responsables divergent et agissent)', () => {
    const c = fresh();
    play(c, 20);
    const f = c.world.finance[c.clubId]!;
    const daf = staffOf(c, 'DAF')!;
    daf.personality.prudence = 16;
    // La masse salariale dépasse le budget voté : le DAF prudent agit dès ce signal.
    f.budget = { transfers: (f.transferSpent + 300_000_00) as never, wagesMonthly: Math.round(playerWageBill(c.world, c.world.clubs[c.clubId]!) * 0.9) as never };
    const tieBefore = tieOf(c, 'DS', 'DAF');
    // Lot 6 : un seul sujet trésorerie. Le trou de la saison, présenté en juillet, a déjà ouvert le sujet ; on
    // teste le gel hors de ce délai.
    delete simOf(c).lastOpened[`tresorerie:${c.clubId}`];
    let opened = false;
    for (let n = 0; n < 8 && !opened; n++) {
      simOf(c).pacing.shown = 0; // budget d'attention libre : on teste le gel, pas le rythme (lot 2 ajoute des demandes)
      advance(c, { kind: 'day' });
      opened = presidentDossiers(c).some((d) => d.kind === 'daf-gel');
    }
    expect(opened).toBe(true);
    const s = simOf(c);
    const act = s.journal.find((e) => e.by === 'initiative' && e.title.includes('gèle'))!;
    expect(act).toBeDefined();
    expect(f.budget.transfers).toBe(f.transferSpent);
    expect(tieOf(c, 'DS', 'DAF')).toBeLessThan(tieBefore);
    const d = presidentDossiers(c).find((x) => x.kind === 'daf-gel')!;
    expect(new Set(d.actors.map((a) => a.optionId)).size).toBeGreaterThan(1);
    expect(d.cause).toBe(act.id);
    const tieMid = tieOf(c, 'DS', 'DAF');
    expect(decideDossier(c, d.id, 'compromis')).toBeNull();
    expect(f.budget.transfers).toBe(f.transferSpent + 150_000_00);
    expect(tieOf(c, 'DS', 'DAF')).toBeGreaterThan(tieMid);
  });

  it('les caractères sont stables à graine égale, différents d’un joueur à l’autre, et évoluent avec les faits', () => {
    const a = fresh(), b = fresh();
    const ids = a.world.clubs[a.clubId]!.playerIds.slice(0, 8);
    const pa = ids.map((id) => personaOf(a, a.world.players[id]!));
    const pb = ids.map((id) => personaOf(b, b.world.players[id]!));
    expect(JSON.stringify(pa)).toBe(JSON.stringify(pb));
    expect(new Set(pa.map((x) => x.ambition.toFixed(3))).size).toBeGreaterThan(4);
    const p = a.world.players[ids[0]!]!;
    const before = personaOf(a, p).loyalty;
    shiftLoyalty(a, p.id, -0.2);
    expect(personaOf(a, p).loyalty).toBeLessThan(before);
    shiftLoyalty(a, p.id, -5);
    expect(personaOf(a, p).loyalty).toBeGreaterThanOrEqual(Math.max(0, before - 0.4) - 1e-9);
  });

  it('un joueur fidèle accepte plus volontiers une prolongation qu’un joueur ambitieux et peu attaché', () => {
    const c = fresh();
    const p = c.world.players[c.world.clubs[c.clubId]!.playerIds[0]!]!;
    shiftLoyalty(c, p.id, 0.4);
    const loyal = renewalChance(c, p, 0.1, 1);
    shiftLoyalty(c, p.id, -0.8);
    const cold = renewalChance(c, p, 0.1, 1);
    expect(loyal).toBeGreaterThan(cold);
  });

  it('sur une saison, les personnes prennent des initiatives qui ouvrent des dossiers', () => {
    const c = fresh('genk');
    play(c, 200);
    const s = simOf(c);
    const initiatives = s.journal.filter((e) => e.by === 'initiative');
    expect(initiatives.length).toBeGreaterThan(1);
    const fromInitiative = s.dossiers.filter((d) => initiatives.some((e) => e.id === d.cause));
    expect(fromInitiative.length).toBeGreaterThan(0);
  });
});
