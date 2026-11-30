import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { agendaFor, boardroomDaily, boardroomOf, currentMeeting, decideItem, holdMeeting, resignationNoticeWeeks, studyCost, type BoardItem } from '../src/boardroom.ts';
import { agentsOf, shiftTie } from '../src/agents.ts';
import { decide, pendingProposals, staffOf } from '../src/staff/president.ts';
import { territoryOf } from '../src/territory.ts';
import { makeInvestorOffer, shareholdingOf } from '../src/shareholding.ts';
import { cents } from '../src/money.ts';
import { Rng } from '../src/rng.ts';
import { addDays } from '../src/world/dates.ts';
import { matchEve, liveOffered, matchStakes } from '../src/matchEve.ts';

const make = () => newCareer({ world: createCareerWorld('boardroom-test'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function playTo(c: Career, date: string, squeeze = true): void {
  for (let i = 0; i < 400 && c.world.currentDate < date; i++) {
    for (const p of pendingProposals(c)) {
      if (p.kind === 'budget') {
        decide(c, p.id, { action: 'option', optionId: 'equilibre' });
        if (squeeze) { const f = c.world.finance[c.clubId]!; f.budget = { ...f.budget, wagesMonthly: cents(Math.round(f.budget.wagesMonthly * 0.5)) }; }
      } else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options.at(-1)!.id });
      else decide(c, p.id, { action: 'refuse' });
    }
    for (const m of c.inbox) if (m.blocking && !pendingProposals(c).length) m.blocking = false;
    advance(c, { kind: 'day' });
  }
}

const opsTotal = (c: Career, re: RegExp) => (c.world.ledger[c.clubId] ?? []).filter((t) => re.test(t.label ?? '')).reduce((s, t) => s + t.cash, 0);

describe('réunion de direction : étude demandée', () => {
  it('coûte de l’argent, renvoie le sujet au mois suivant avec une note chiffrée et une recommandation', () => {
    const c = make();
    playTo(c, '2026-08-03');
    holdMeeting(c);
    const m = currentMeeting(c)!;
    const budget = m.items.find((x) => x.kind === 'budget')!;
    const cost = studyCost(c, budget)!;
    expect(cost).toBeGreaterThan(0);
    decideItem(c, budget.id, { kind: 'study' });
    expect(opsTotal(c, /Étude demandée/)).toBe(-cost * 100);
    expect(boardroomOf(c).carry.find((k) => k.id === 'budget')?.study?.requested).toBe('2026-08-03');
    for (const it of m.items.filter((x) => !x.decision)) decideItem(c, it.id, { kind: 'postpone' });
    playTo(c, '2026-09-07');
    const next = currentMeeting(c)!;
    const again = next.items.find((x) => x.id === 'budget')!;
    expect(again.study?.text).toMatch(/point bas de trésorerie/);
    expect(again.options.some((o) => o.id === again.study!.recommend)).toBe(true);
    // Une étude par sujet.
    expect(studyCost(c, again)).toBeNull();
    // Trancher selon l'étude : les opposants sont moins vexés (−1 au lieu de −3).
    holdMeeting(c);
    const rec = again.study!.recommend!;
    const opp = again.positions.find((p) => p.optionId !== rec && ['DS', 'COACH', 'DAF'].includes(p.agent));
    const s = opp ? staffOf(c, opp.agent as 'DS' | 'COACH' | 'DAF') : null;
    const before = s?.relation ?? 0;
    decideItem(c, again.id, { kind: 'option', optionId: rec });
    expect(again.decision).toMatch(/selon l’étude/);
    if (s) expect(before - s.relation).toBeLessThanOrEqual(1);
  });
});

describe('réunion de direction : sujets venus de l’extérieur', () => {
  it('un partenaire en fin de contrat, la commune fâchée et un investisseur en attente entrent à l’ordre du jour', () => {
    const c = make();
    playTo(c, '2026-08-02');
    const f = c.world.finance[c.clubId]!;
    const p = [...(f.partners ?? [])].filter((x) => !x.gamblingLinked).sort((a, b) => b.annual - a.annual)[0]!;
    p.end = addDays(c.world.currentDate, 100);
    territoryOf(c).relations.commune = 30;
    const offer = makeInvestorOffer(c, Rng.fromSeed('offre'));
    offer.decisionDate = addDays(c.world.currentDate, 60);
    shareholdingOf(c).offers.unshift(offer);
    // On vide les autres sujets pour voir les trois nouveaux.
    f.budget = { ...f.budget, wagesMonthly: cents(f.budget.wagesMonthly * 10), transfers: cents(f.transferSpent * 10 + 1) };
    f.cash = cents(1);
    const items = agendaFor(c);
    const kinds = items.map((x) => x.kind);
    expect(kinds).toEqual(expect.arrayContaining(['sponsor', 'commune', 'investor']));
    // Conséquences persistantes.
    const sponsor = items.find((x) => x.kind === 'sponsor')!;
    const end = p.end;
    boardroomOf(c).meetings.unshift({ id: 'T', date: c.world.currentDate, deadline: addDays(c.world.currentDate, 3), status: 'held', items });
    decideItem(c, sponsor.id, { kind: 'option', optionId: 'early' });
    expect(p.end > end).toBe(true);
    const commune = items.find((x) => x.kind === 'commune')!;
    decideItem(c, commune.id, { kind: 'option', optionId: 'gesture' });
    expect(territoryOf(c).relations.commune).toBeGreaterThan(30);
    expect(opsTotal(c, /Action locale/)).toBeLessThan(0);
    const inv = items.find((x) => x.kind === 'investor')!;
    decideItem(c, inv.id, { kind: 'option', optionId: 'against' });
    expect(offer.advice).toBe('against');
  });
});

describe('réunion de direction : suivi et relations croisées', () => {
  it('la réunion suivante rappelle chaque décision avec le chiffre d’alors et celui d’aujourd’hui', () => {
    const c = make();
    playTo(c, '2026-08-03');
    holdMeeting(c);
    const m = currentMeeting(c)!;
    for (const it of m.items) decideItem(c, it.id, { kind: 'option', optionId: it.options[0]!.id });
    const tracked = m.items.filter((x) => x.track);
    expect(tracked.length).toBeGreaterThan(0);
    playTo(c, '2026-09-07');
    const next = currentMeeting(c)!;
    expect(next.followUps?.length).toBe(tracked.length);
    const fu = next.followUps![0]!;
    expect(fu.before).toBe(tracked[0]!.track!.before);
    expect(typeof fu.now).toBe('number');
  });

  it('un responsable sans position se range derrière son allié ou contre son rival', () => {
    const c = make();
    playTo(c, '2026-08-02');
    shiftTie(c, 'DS', 'COACH', -40);
    shiftTie(c, 'DAF', 'COACH', 40);
    const tension = agendaFor(c).find((x) => x.kind === 'tension')!;
    const daf = tension.positions.find((p) => p.agent === 'DAF')!;
    expect(daf.optionId).toBe('coach');
    expect(daf.reason).toMatch(/se range derrière/);
    agentsOf(c).ties = {};
    shiftTie(c, 'DS', 'COACH', -40);
    shiftTie(c, 'DAF', 'COACH', -30);
    shiftTie(c, 'DAF', 'DS', 10);
    const t2 = agendaFor(c).find((x) => x.kind === 'tension')!;
    const d2 = t2.positions.find((p) => p.agent === 'DAF')!;
    expect(d2.optionId).not.toBe('coach');
    expect(d2.reason).toMatch(/défiance/);
  });
});

describe('réunion de direction : démission d’un cadre', () => {
  it('préavis du travailleur selon l’ancienneté (statut unique)', () => {
    expect(resignationNoticeWeeks(1)).toBe(1);
    expect(resignationNoticeWeeks(5)).toBe(2);
    expect(resignationNoticeWeeks(13)).toBe(4);
    expect(resignationNoticeWeeks(30)).toBe(6);
    expect(resignationNoticeWeeks(65)).toBe(9);
    expect(resignationNoticeWeeks(120)).toBe(13);
  });

  it('trois désaveux en six mois avec une relation basse : démission, préavis, puis départ', () => {
    const c = make();
    playTo(c, '2026-08-02');
    const daf = staffOf(c, 'DAF')!;
    daf.relation = 40;
    const item = (n: number): BoardItem => ({
      id: `x${n}`, kind: 'supporters', topic: 'prudence', owner: 'DAF', fallback: 'ignore', postponed: 0, title: `Sujet ${n}`, context: '',
      options: [{ id: 'meet', label: 'A', effect: '' }, { id: 'ignore', label: 'B', effect: '' }],
      positions: [{ agent: 'DAF', name: 'DAF', optionId: 'meet', reason: '' }],
    });
    const items = [item(1), item(2), item(3)];
    boardroomOf(c).meetings.unshift({ id: 'T', date: c.world.currentDate, deadline: addDays(c.world.currentDate, 3), status: 'held', items });
    for (const it of items) decideItem(c, it.id, { kind: 'option', optionId: 'ignore' });
    const n = boardroomOf(c).notices?.[0];
    expect(n?.staffId).toBe(daf.id);
    expect(n!.weeks).toBeGreaterThanOrEqual(1);
    expect(c.inbox.some((x) => /donne sa démission/.test(x.title))).toBe(true);
    // Toujours en poste pendant le préavis, parti à son terme.
    c.world.currentDate = addDays(n!.leavesOn, -1);
    boardroomDaily(c);
    expect(staffOf(c, 'DAF')?.id).toBe(daf.id);
    c.world.currentDate = n!.leavesOn;
    boardroomDaily(c);
    expect(staffOf(c, 'DAF')).toBeNull();
    expect(boardroomOf(c).notices).toEqual([]);
  });
});

describe('jour de match : absents, prime et réglage stratège', () => {
  it('l’affiche connaît les absents d’avant le match et la prime promise ; le stratège ne voit le direct que des matchs à enjeu', () => {
    const c = make();
    playTo(c, '2026-07-20', false);
    const mineNext = () => c.season.fixtures.filter((f) => !f.result && (f.homeId === c.clubId || f.awayId === c.clubId)).sort((a, b) => a.date.localeCompare(b.date))[0]!;
    const fx = mineNext();
    const p = c.world.players[c.world.clubs[c.clubId]!.playerIds[0]!]!;
    playTo(c, addDays(fx.date, -1), false);
    p.injuryDays = 20;
    playTo(c, addDays(fx.date, 1), false);
    expect(fx.result).toBeDefined();
    const eve = matchEve(c, fx);
    expect(eve.absent.some((a) => a.playerId === p.id && a.reason === 'blessure')).toBe(true);
    // Prime promise pour ce match.
    c.dilemmas!.log.unshift({ id: 'd', kind: 'prime', title: 'Prime', date: fx.date, choice: 'Promettre', optionId: 'prime', immediate: '', due: fx.date, fixtureId: fx.id });
    const eve2 = matchEve(c, fx);
    expect(eve2.bonus?.promised).toBe(true);
    expect(eve2.bonus!.euros).toBeGreaterThan(0);
    c.involvement = 'stratege';
    expect(liveOffered(c, fx)).toBe(true); // la prime promise en fait un match à enjeu
    c.dilemmas!.log.shift();
    expect(liveOffered(c, fx)).toBe(matchStakes(c, fx).length > 0);
    c.involvement = 'quotidien';
    expect(liveOffered(c, fx)).toBe(true);
  });
});
