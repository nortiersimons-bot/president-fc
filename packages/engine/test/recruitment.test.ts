import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { arbitrate, deepReport, openDossier, recruitOf } from '../src/recruitment.ts';
import { agendaOf } from '../src/agenda.ts';
import { newProposal, staffOf } from '../src/staff/president.ts';
import { searchMarket } from '../src/transfer/president.ts';
import { cents } from '../src/money.ts';

const make = () => newCareer({ world: createCareerWorld('recruit-test'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

/** Dossier construit comme celui du DS : trois candidats du marché, premier choix en tête. */
function withDossier(): Career {
  const c = make();
  const f = c.world.finance[c.clubId]!;
  f.budget = { transfers: cents(f.budget.transfers + 3_000_000_00), wagesMonthly: cents(f.budget.wagesMonthly * 2) };
  const pool = searchMarket(c, { position: 'ST' }, 60).filter((x) => x.player.clubId && x.sellerProbability * x.playerProbability > 0.2).slice(0, 3);
  newProposal(c, {
    kind: 'player-shortlist', fromRole: 'DS', fromStaffId: staffOf(c, 'DS')!.id, subjectStaffId: null, subjectRole: 'DS',
    title: 'Recruter un avant-centre', reasoning: '', alternatives: [], costs: '', risks: '',
    options: [...pool.map((x) => ({ id: x.player.id, label: x.player.lastName, detail: '' })), { id: 'none', label: 'Personne', detail: '' }],
    terms: null, withinMandate: false, breaches: [], reserved: false,
    data: Object.fromEntries(pool.flatMap((x) => [[`fee-${x.player.id}`, x.ask], [`wage-${x.player.id}`, x.wage]])),
  });
  return c;
}

describe('dossier de recrutement (phase 5)', () => {
  const c = withDossier();
  const d = openDossier(c);

  it('compare plusieurs candidats avec l’avis du DS et de l’entraîneur', () => {
    expect(d).not.toBeNull();
    expect(d!.candidates.length).toBeGreaterThanOrEqual(1);
    expect(d!.dsPick).toBe(d!.candidates[0]!.player.id);
    for (const x of d!.candidates) {
      expect(x.margin).toBeGreaterThan(0);
      expect(x.chance).toBeGreaterThan(0);
      expect(['titulaire', 'rotation', 'doublure']).toContain(x.role);
      expect(x.dsNote.length).toBeGreaterThan(0);
    }
    expect(d!.coachPick).not.toBeNull();
  });

  it('le rapport approfondi prend un créneau et réduit la marge d’erreur', () => {
    const x = d!.candidates[0]!;
    const used = agendaOf(c).used;
    const msg = deepReport(c, x.player.id);
    expect(msg).toMatch(/Rapport approfondi|Agenda plein|moment libre/);
    if (msg.startsWith('Rapport')) {
      expect(agendaOf(c).used).toBe(used + 1);
      const again = openDossier(c)!.candidates.find((y) => y.player.id === x.player.id)!;
      expect(again.deep).toBe(true);
      expect(again.margin).toBeLessThan(x.margin);
      expect(deepReport(c, x.player.id)).toMatch(/déjà/);
    }
  });

  it('désavouer le DS baisse sa relation et laisse une trace suivie', () => {
    const c2 = withDossier();
    const d2 = openDossier(c2)!;
    const other = d2.candidates.find((x) => x.player.id !== d2.dsPick);
    const ds = staffOf(c2, 'DS')!;
    const before = ds.relation;
    const pick = other ?? d2.candidates[0]!;
    const msg = arbitrate(c2, d2.proposal, { kind: 'sign', playerId: pick.player.id, how: 'offer' });
    expect(typeof msg).toBe('string');
    expect(d2.proposal.status).not.toBe('pending');
    if (other) expect(ds.relation).toBeLessThan(before);
    else expect(ds.relation).toBeGreaterThanOrEqual(before);
    expect(recruitOf(c2).trackers.some((t) => t.playerId === pick.player.id)).toBe(true);
  });

  it('confier le dossier au DS élargit son mandat et renforce sa confiance', () => {
    const c3 = withDossier();
    const d3 = openDossier(c3)!;
    const ds = staffOf(c3, 'DS')!;
    const before = ds.relation;
    arbitrate(c3, d3.proposal, { kind: 'delegate' });
    expect(ds.relation).toBeGreaterThan(before);
    expect(d3.proposal.status).not.toBe('pending');
  });
});
