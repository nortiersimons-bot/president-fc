/**
 * Transformation v2 · lot G : le monde vu du bureau du président. Rivaux (rangs sans montants), anciens joueurs
 * suivis tant qu'ils jouent dans un championnat simulé, portée du monde dite honnêtement.
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { alumniSeasonClose, alumniView, rivalBoard, trackDepartures, worldScope } from '../src/worldView.ts';
import { executeTransfer } from '../src/transfer/market.ts';
import { simOf } from '../src/sim/core.ts';
import { cents } from '../src/money.ts';

function make(): Career {
  return newCareer({ world: createCareerWorld('monde-g'), clubId: 'westerlo', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
}

describe('monde du football', () => {
  it('la salle des rivaux : toute la division, dans l’ordre, avec des rangs de moyens et non des montants', () => {
    const c = make();
    const board = rivalBoard(c);
    const div = c.world.divisions.find((d) => d.id === c.world.clubs[c.clubId]!.divisionId)!;
    expect(board.length).toBe(div.clubIds.length);
    expect(board.filter((r) => r.me)).toHaveLength(1);
    const ranks = board.map((r) => r.wageRank).sort((a, b) => a - b);
    expect(ranks).toEqual(board.map((_, i) => i + 1));
    for (const r of board) {
      expect(r.owner.length).toBeGreaterThan(3);
      expect(JSON.stringify([r.owner, r.model, r.risk])).not.toMatch(/€/);
      expect(r.squadRank).toBeGreaterThanOrEqual(1);
    }
  });

  it('un rachat et un changement d’entraîneur se voient sur la fiche du rival', () => {
    const c = make();
    const rival = rivalBoard(c).find((r) => !r.me)!;
    (c.world.takeovers ??= []).push({ clubId: rival.clubId, date: c.world.currentDate, buyer: 'un groupe multiclub', profile: 'multiclub', injectionEuros: 6_000_000, budgetFactor: 1.6, envelopeEuros: 8_000_000, until: '2029-06-30' });
    const coach = c.world.staff[c.world.clubs[rival.clubId]!.staffIds.COACH!]!;
    coach.joinedOn = c.world.currentDate;
    const r = rivalBoard(c).find((x) => x.clubId === rival.clubId)!;
    expect(r.owner).toMatch(/groupe multiclub/);
    expect(r.takeover?.date).toBe(c.world.currentDate);
    expect(r.coach?.recent).toBe(true);
  });

  it('les anciens joueurs : suivis dans un club du pays, dits non suivis à l’étranger, rien d’inventé pour une partie existante', () => {
    const c = make();
    trackDepartures(c); // première fois : on note l'effectif
    expect(Object.keys(simOf(c).alumni ?? {})).toHaveLength(0);
    const club = c.world.clubs[c.clubId]!;
    const [a, b] = club.playerIds.slice(0, 2).map((id) => c.world.players[id]!);
    const buyer = Object.values(c.world.clubs).find((x) => x.id !== c.clubId && x.divisionId === club.divisionId)!;
    executeTransfer(c.world, { playerId: a!.id, toClubId: buyer.id, fee: cents(1_000_000_00), wageMonthly: cents(20_000_00), years: 3 });
    executeTransfer(c.world, { playerId: b!.id, toClubId: null, fee: cents(2_000_000_00), wageMonthly: cents(0), years: 0, abroadBuyer: 'un club néerlandais' });
    trackDepartures(c);
    const list = alumniView(c);
    const sold = list.find((x) => x.id === a!.id)!;
    const abroad = list.find((x) => x.id === b!.id)!;
    expect(sold.how).toBe('transfert');
    expect(sold.followed).toBe(true);
    expect(sold.now).toContain(buyer.name);
    expect(abroad.how).toBe('etranger');
    expect(abroad.followed).toBe(false);
    expect(abroad.now).toMatch(/plus suivi/);
    alumniSeasonClose(c);
    expect(simOf(c).careers?.[a!.id]?.some((l) => l.clubId === buyer.id)).toBe(true);
    expect(simOf(c).careers?.[b!.id]?.length ?? 0).toBe(0);
  });

  it('la portée du monde distingue le simulé, l’agrégé et le répertoire', () => {
    const c = make();
    const s = worldScope(c);
    expect(s.country).toBe('Belgique');
    expect(s.simulated.length).toBeGreaterThanOrEqual(2);
    expect(s.aggregated.join(' ')).toMatch(/pas joués/);
    expect(s.otherPlayable).not.toContain('Belgique');
    expect(s.directoryOnly).toBeGreaterThan(150);
  });
});
