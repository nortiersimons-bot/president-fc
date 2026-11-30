/**
 * Reconstruction · Lot C : prêts, offres concurrentes, parcours des joueurs sur deux saisons.
 */
import { describe, expect, it } from 'vitest';
import { advance, closeSeason, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, newProposal, pendingProposals } from '../src/staff/president.ts';
import { presidentDossiers, simOf } from '../src/sim/core.ts';
import { decideDossier, detectAll, openSimDossier } from '../src/sim/engine.ts';
import { endLoan, findBorrower, loanOut, loanedOut, minutesSince } from '../src/sim/careers.ts';
import { valueOf } from '../src/transfer/market.ts';
import { playerAbility } from '../src/world/positions.ts';
import { ageAt } from '../src/world/dates.ts';
import { cents } from '../src/money.ts';
import { boardOf } from '../src/board.ts';

const fresh = (club = 'standard') => newCareer({ world: createCareerWorld('mesure-1'), clubId: club, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function play(c: Career, days: number): void {
  for (let n = 0; n < days && c.phase === 'season'; n++) {
    advance(c, { kind: 'day' });
    for (const d of presidentDossiers(c)) {
      const o = d.options.find((x) => x.id === 'preter') ?? d.options.find((x) => !x.actions.some((a) => a.kind === 'slot')) ?? d.options[0]!;
      if (decideDossier(c, d.id, o.id)) decideDossier(c, d.id, d.options[d.options.length - 1]!.id);
    }
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
  }
}

function toDate(c: Career, date: string): void {
  while (c.world.currentDate < date && c.phase === 'season') play(c, 1);
}

describe('Reconstruction · lot C', () => {
  it('un prêt fait jouer le jeune ailleurs, le club rembourse sa part du salaire, le joueur revient en fin de saison', () => {
    const c = fresh();
    toDate(c, '2027-01-10');
    const club = c.world.clubs[c.clubId]!;
    const young = club.playerIds.map((id) => c.world.players[id]!).filter((p) => ageAt(p.birthDate, c.world.currentDate) <= 22)
      .sort((a, b) => playerAbility(b) - playerAbility(a));
    const p = young.find((x) => findBorrower(c, x))!;
    expect(p).toBeDefined();
    const offer = findBorrower(c, p)!;
    loanOut(c, p, offer);
    expect(p.clubId).toBe(offer.clubId);
    expect(club.playerIds).not.toContain(p.id);
    expect(loanedOut(c).map((x) => x.id)).toContain(p.id);
    play(c, 45);
    const m = minutesSince(c, p, p.loan!.start);
    expect(m.minutes).toBeGreaterThan(0);
    if (offer.wageShare < 1) {
      const entries = (c.world.ledger[c.clubId] ?? []).filter((t) => t.label.includes(`Part du salaire de ${p.firstName} ${p.lastName}`));
      expect(entries.length).toBeGreaterThan(0);
      expect(entries.every((t) => t.cash < 0)).toBe(true);
      const mirror = (c.world.ledger[offer.clubId] ?? []).filter((t) => t.label.includes(`Salaire de ${p.firstName} ${p.lastName} remboursé`));
      expect(mirror.length).toBe(entries.length);
    }
    endLoan(c, p);
    expect(p.loan).toBeUndefined();
    expect([c.clubId, offer.clubId]).toContain(p.clubId);
    expect(simOf(c).journal.some((e) => e.kind === 'pret')).toBe(true);
    expect(simOf(c).journal.some((e) => e.kind === 'retour-pret' || e.kind === 'option-levee')).toBe(true);
  });

  it('deux clubs veulent le même joueur : dossier d’enchères, le président traite avec le second', () => {
    const c = fresh();
    toDate(c, '2027-01-10');
    const club = c.world.clubs[c.clubId]!;
    const p = club.playerIds.map((id) => c.world.players[id]!).sort((a, b) => valueOf(c.world, b) - valueOf(c.world, a))[2]!;
    const fee = Math.round(valueOf(c.world, p) / 1_000_000) * 1_000_000;
    // Un club du pays a les moyens (budget relevé pour le test) ; un acheteur étranger fait la première offre.
    for (const id of Object.keys(c.world.clubs)) if (id !== c.clubId && c.world.finance[id]) {
      const f = c.world.finance[id]!;
      f.budget = { ...f.budget, transfers: cents(f.transferSpent + fee * 3), wagesMonthly: cents(f.budget.wagesMonthly * 3) };
    }
    const prop = newProposal(c, {
      kind: 'player-offer', fromRole: 'DS', fromStaffId: null, subjectStaffId: null, subjectRole: 'DS', title: 'Offre test', reasoning: '', alternatives: [], costs: '', risks: '',
      options: [{ id: 'accept', label: 'Accepter', detail: '' }, { id: 'counter', label: 'Contre', detail: '' }, { id: 'refuse', label: 'Refuser', detail: '' }],
      terms: null, withinMandate: false, breaches: [], reserved: false,
      data: { playerId: p.id, buyerClubId: '', buyerLabel: 'Club étranger', fee, counter: fee * 1.2 },
    });
    const drafts = detectAll(c, (k) => k === 'offres-concurrentes');
    expect(drafts.length).toBe(1);
    const d = openSimDossier(c, drafts[0]!);
    expect(d.options.map((o) => o.id)).toEqual(['encheres', 'premier', 'rival', 'garder']);
    expect(new Set(d.actors.map((a) => a.optionId)).size).toBeGreaterThan(1);
    const rivalId = String(d.data.rivalId);
    const cashBefore = c.world.finance[c.clubId]!.cash;
    expect(decideDossier(c, d.id, 'rival')).toBeNull();
    expect(p.clubId).toBe(rivalId);
    expect(prop.status).toBe('accepted');
    expect(c.world.finance[c.clubId]!.cash).toBeGreaterThan(cashBefore);
  });

  it('sur deux saisons : parcours arrêtés, temps de jeu et progression des jeunes liés', () => {
    const c = fresh();
    for (let season = 0; season < 2; season++) {
      // Le test porte sur les carrières des joueurs, pas sur la survie du président : l'actionnaire reste patient.
      for (let n = 0; n < 400 && c.phase === 'season'; n++) { play(c, 1); const b = boardOf(c); b.confidence = Math.max(b.confidence, 40); }
      if (c.phase !== 'season-end') throw new Error(JSON.stringify(c.ended) + ' ' + c.world.currentDate);
      closeSeason(c);
    }
    const careers = simOf(c).careers ?? {};
    const twoSeasons = Object.values(careers).filter((l) => l.length >= 2);
    expect(twoSeasons.length).toBeGreaterThan(5);
    // Les jeunes qui ont joué ont davantage progressé que ceux restés sur le banc (règle de progression).
    const young = twoSeasons.filter((l) => l[0]!.ability < 14);
    const played = young.filter((l) => l[0]!.minutes >= 1500).map((l) => l[1]!.ability - l[0]!.ability);
    const bench = young.filter((l) => l[0]!.minutes < 300).map((l) => l[1]!.ability - l[0]!.ability);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    if (played.length && bench.length) expect(avg(played)).toBeGreaterThan(avg(bench) - 0.5);
    // Il s'est passé quelque chose de sportif et de mercato : dossiers sur l'effectif, journal fourni.
    const kinds = new Set(simOf(c).dossiers.map((d) => d.kind));
    expect(kinds.size).toBeGreaterThan(1);
  }, 120_000);
});
