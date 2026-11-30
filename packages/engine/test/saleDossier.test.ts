import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { decideSale, meetSalePlayer, saleDossierOf, saleOf } from '../src/saleDossier.ts';
import { agendaOf } from '../src/agenda.ts';
import { newProposal, staffOf } from '../src/staff/president.ts';
import { valueOf } from '../src/transfer/market.ts';
import { cents } from '../src/money.ts';
import type { Proposal } from '../src/staff/delegation.ts';

const make = () => newCareer({ world: createCareerWorld('sale-test'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

/** Offre reçue comme celle que prépare le DS : un club belge plus modeste, 120 % de la valeur. */
function withOffer(ratio = 1.2): { c: Career; prop: Proposal } {
  const c = make();
  const me = c.world.clubs[c.clubId]!;
  const p = c.world.players[me.playerIds[5]!]!;
  const buyer = Object.values(c.world.clubs).find((x) => x.id !== me.id && x.divisionId === me.divisionId && !x.reserveOf)!;
  const fee = cents(Math.round(valueOf(c.world, p) * ratio));
  const prop = newProposal(c, {
    kind: 'player-offer', fromRole: 'DS', fromStaffId: staffOf(c, 'DS')!.id, subjectStaffId: null, subjectRole: 'DS',
    title: 'Offre', reasoning: '', alternatives: [], costs: '', risks: '',
    options: [{ id: 'accept', label: 'Accepter', detail: '' }, { id: 'counter', label: 'Contre-offre', detail: '' }, { id: 'refuse', label: 'Refuser', detail: '' }],
    terms: null, withinMandate: false, breaches: [], reserved: false,
    data: { playerId: p.id, buyerClubId: buyer.id, buyerLabel: buyer.name, fee, counter: cents(Math.round(fee * 1.2)) },
  });
  return { c, prop };
}

describe('dossier de vente (phase 5)', () => {
  it('décompose l’offre et donne quatre voix, dont le joueur', () => {
    const { c, prop } = withOffer();
    const d = saleDossierOf(c, prop)!;
    expect(d).not.toBeNull();
    expect(d.pct).toBeGreaterThanOrEqual(115);
    expect(d.dsPick).toBe('accept');
    expect(d.paidNow + d.paidLater).toBe(d.fee);
    expect(d.voices.map((v) => v.agent)).toEqual(['DS', 'COACH', 'DAF', 'player']);
    expect(d.wishKnown).toBe(false);
    expect(d.counterChance).toBeGreaterThan(0);
  });

  it('recevoir le joueur prend un créneau et rend son envie certaine', () => {
    const { c, prop } = withOffer();
    const used = agendaOf(c).used;
    const err = meetSalePlayer(c, prop);
    if (err) { expect(err).toMatch(/Agenda|moment|créneau/); return; }
    expect(agendaOf(c).used).toBe(used + 1);
    expect(saleOf(c).met[prop.id]).toBe(c.world.currentDate);
    expect(saleDossierOf(c, prop)!.wishKnown).toBe(true);
    expect(meetSalePlayer(c, prop)).toMatch(/déjà/);
  });

  it('confier au DS suit son avis et renforce sa relation', () => {
    const { c, prop } = withOffer();
    const id = String(prop.data.playerId);
    const rel = staffOf(c, 'DS')!.relation;
    const msg = decideSale(c, prop, 'delegate');
    expect(msg.length).toBeGreaterThan(0);
    expect(c.world.players[id]!.clubId).not.toBe(c.clubId);
    expect(staffOf(c, 'DS')!.relation).toBeGreaterThan(rel);
  });

  it('refuser une offre basse garde le joueur', () => {
    const { c, prop } = withOffer(0.7);
    const id = String(prop.data.playerId);
    expect(saleDossierOf(c, prop)!.dsPick).toBe('refuse');
    decideSale(c, prop, 'refuse');
    expect(c.world.players[id]!.clubId).toBe(c.clubId);
    expect(prop.status).toBe('refused');
  });
});
