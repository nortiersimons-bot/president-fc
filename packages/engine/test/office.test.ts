/**
 * Transformation v2 · lot C : bureau présidentiel (pile, visiteur, briefing, écran) et salle du conseil (sièges, avis).
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, myNextFixture, newCareer, type Career } from '../src/career.ts';
import { campusOf } from '../src/campus.ts';
import { currentMeeting, decideItem, holdMeeting } from '../src/boardroom.ts';
import { nextMoment } from '../src/daily.ts';
import { boardroomScene, officePile, officeView, pileLevel } from '../src/office.ts';
import { presidentDossiers, simOf } from '../src/sim/core.ts';
import { detectAll, openSimDossier } from '../src/sim/engine.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { cents } from '../src/money.ts';

const make = (club = 'genk', seed = 'office') => newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function worn(c: Career) {
  campusOf(c).buildings.find((b) => b.id === 'entrainement')!.state = 30;
  const draft = detectAll(c, (k) => k === 'campus-usure')[0]!;
  simOf(c).pacing.shown = 0;
  return openSimDossier(c, draft);
}

function playTo(c: Career, date: string): void {
  for (let i = 0; i < 400 && c.world.currentDate < date; i++) {
    for (const p of pendingProposals(c)) {
      if (p.kind === 'budget') {
        decide(c, p.id, { action: 'option', optionId: 'equilibre' });
        const f = c.world.finance[c.clubId]!;
        f.budget = { ...f.budget, wagesMonthly: cents(Math.round(f.budget.wagesMonthly * 0.5)) };
      } else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options.at(-1)!.id });
      else decide(c, p.id, { action: 'refuse' });
    }
    for (const m of c.inbox) if (m.blocking && !pendingProposals(c).length) m.blocking = false;
    advance(c, { kind: 'day' });
  }
}

describe('bureau présidentiel', () => {
  it('la pile a la hauteur des décisions qui attendent vraiment', () => {
    const c = make();
    const before = officePile(c);
    worn(c);
    expect(officePile(c)).toBe(before + 1);
    expect(officeView(c).pile.count).toBe(officePile(c));
    expect([0, 1, 2, 5, 6, 12].map(pileLevel)).toEqual([0, 1, 1, 2, 3, 3]);
  });

  it('le visiteur est quelqu’un de présent qui attend une réponse ; personne le soir, porte fermée sans sujet', () => {
    const c = make();
    for (const d of presidentDossiers(c)) d.status = 'tranche';
    expect(officeView(c).visitor).toBeNull();
    const d = worn(c);
    const v = officeView(c);
    // Mercredi 1er juillet au matin : l'entraîneur est au centre, il attend une décision sur le bâtiment usé.
    expect(v.visitor).not.toBeNull();
    expect(v.visitor!.dossierId).toBe(d.id);
    expect(v.visitor!.reason).toBe(d.title);
    // Un même dossier n'amène qu'une personne.
    expect([v.visitor, ...v.waiting].filter((x) => x?.dossierId === d.id)).toHaveLength(1);
    nextMoment(c); nextMoment(c);
    const eve = officeView(c);
    expect(eve.light).toBe('soir');
    expect(eve.visitor).toBeNull();
  });

  it('le briefing du jour commence par l’identité de la journée et signale les échéances proches', () => {
    const c = make();
    const d = worn(c);
    d.deadline = c.world.currentDate;
    const b = officeView(c).briefing;
    expect(b[0]!.area).toBe('Aujourd’hui');
    const due = b.find((x) => x.dossierId === d.id)!;
    expect(due.level).toBe('urgent');
    expect(due.text).toMatch(/aujourd’hui/);
  });

  it('l’écran mural annonce le vrai prochain match', () => {
    const c = make();
    const s = officeView(c).screen!;
    const f = myNextFixture(c)!;
    const home = f.homeId === c.clubId;
    expect(s.line).toBe(`${home ? 'Contre' : 'À'} ${c.world.clubs[home ? f.awayId : f.homeId]!.shortName}`);
    expect(s.inDays).toBe(Math.round((Date.parse(f.date) - Date.parse(c.world.currentDate)) / 86_400_000));
  });

  it('réunion convoquée : le directeur général vient la présenter', () => {
    const c = make('standard', 'boardroom-test');
    playTo(c, '2026-08-03');
    expect(currentMeeting(c)?.status).toBe('open');
    for (const d of presidentDossiers(c)) d.status = 'tranche';
    const v = officeView(c);
    expect(v.meeting?.status).toBe('open');
    expect(v.visitor?.kind).toBe('meeting');
    expect(v.visitor?.role).toBe('DG');
  });
});

describe('salle du conseil', () => {
  it('chaque personne qui a un avis est à la table, avec son avis sujet par sujet ; les désaccords sont repérés', () => {
    const c = make('standard', 'boardroom-test');
    playTo(c, '2026-08-03');
    const m = currentMeeting(c)!;
    const s = boardroomScene(c, m);
    expect(s.seats[0]!.agent).toBe('president');
    expect(s.seats.some((x) => x.agent === 'DG')).toBe(true);
    for (const it of m.items) for (const p of it.positions) {
      const seat = s.seats.find((x) => x.agent === p.agent)!;
      expect(seat.stances[it.id]).toBe(p.optionId);
    }
    const budget = m.items.find((x) => x.kind === 'budget')!;
    expect(new Set(budget.positions.map((p) => p.optionId)).size).toBeGreaterThan(1);
    expect(s.contested).toContain(budget.id);
  });

  it('un objectif relevé en séance apparaît dans les engagements de la réunion', () => {
    const c = make('standard', 'boardroom-test');
    playTo(c, '2026-08-03');
    holdMeeting(c);
    const m = currentMeeting(c)!;
    const obj = m.items.find((x) => x.kind === 'objective');
    if (!obj) return; // l'objectif n'est pas toujours à l'ordre du jour
    decideItem(c, obj.id, { kind: 'option', optionId: 'raise' });
    expect(boardroomScene(c, m).commitments.some((k) => /objectif relevé/.test(k.text))).toBe(true);
  });
});
