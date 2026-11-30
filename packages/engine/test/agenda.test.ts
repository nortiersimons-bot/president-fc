import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer } from '../src/career.ts';
import { agendaOf, answerRequest, bookingsOf, doActivity, freeMoments, isFree, matchMoments, meetingRequests, mondayOf, slotsLeft, weekDays, weeklySlots } from '../src/agenda.ts';
import { chooseDilemma, pendingDilemmas } from '../src/dilemmas.ts';
import { setInvolvement } from '../src/involvement.ts';
import { lunchWith } from '../src/press.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { imageOf } from '../src/imagePresident.ts';

const start = () => newCareer({ world: createCareerWorld('agenda'), clubId: 'gent', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

describe('Agenda du président', () => {
  it('créneaux selon l’implication', () => {
    const c = start();
    expect(weeklySlots(c)).toBe(3);
    setInvolvement(c, 'stratege');
    expect(weeklySlots(c)).toBe(2);
    setInvolvement(c, 'quotidien');
    expect(weeklySlots(c)).toBe(5);
  });

  it('un rendez-vous prend un créneau, une fois par semaine, et se renouvelle le lundi', () => {
    const c = start();
    setInvolvement(c, 'stratege');
    const before = imageOf(c).sponsors;
    expect(doActivity(c, 'partenaires')).toContain('sponsors +2');
    expect(imageOf(c).sponsors).toBe(before + 2);
    expect(doActivity(c, 'partenaires')).toContain('déjà fait');
    lunchWith(c, 'genk');
    expect(slotsLeft(c)).toBe(0);
    expect(lunchWith(c, 'anderlecht')).toContain('Agenda plein');
    const week = agendaOf(c).week;
    for (let g = 0; g < 30 && mondayOf(c.world.currentDate) === week; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'day' });
    }
    expect(slotsLeft(c)).toBe(2);
  });

  const playDays = (c: ReturnType<typeof start>, n: number, onDay?: () => void) => {
    for (let g = 0; g < n; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      for (const d of pendingDilemmas(c)) chooseDilemma(c, d.id, d.options.at(-1)!.id);
      onDay?.();
      advance(c, { kind: 'day' });
    }
  };

  it('agenda en jours : un rendez-vous occupe un moment libre, jamais le moment du match', () => {
    const c = start();
    playDays(c, 40);
    const days = weekDays(c);
    expect(days).toHaveLength(7);
    for (const d of days) for (const part of matchMoments(c, d)) expect(isFree(c, { date: d, part })).toBe(false);
    const free = freeMoments(c, c.world.currentDate, days[6]!);
    expect(free.length).toBeGreaterThan(0);
    const target = free.at(-1)!;
    expect(doActivity(c, 'partenaires', target)).toContain('sponsors');
    expect(bookingsOf(c).some((b) => b.date === target.date && b.part === target.part && b.kind === 'initiative')).toBe(true);
    expect(isFree(c, target)).toBe(false);
  });

  it('les demandes naissent d’événements, au rythme réaliste de chaque interlocuteur', () => {
    const c = start();
    const seen: Record<string, string[]> = {};
    let maxPending = 0;
    playDays(c, 120, () => {
      const reqs = meetingRequests(c);
      maxPending = Math.max(maxPending, reqs.filter((r) => r.status === 'pending').length);
      for (const r of reqs) {
        expect(r.proposed).toBeDefined();
        expect(r.deadline! <= r.proposed!.date).toBe(true);
        const key = r.playerId ? `${r.kind}:${r.playerId}` : r.kind;
        (seen[key] ??= []);
        if (!seen[key]!.includes(r.received!)) seen[key]!.push(r.received!);
      }
    });
    expect(maxPending).toBeLessThanOrEqual(4);
    const total = Object.values(seen).reduce((n, l) => n + l.length, 0);
    // Environ 17 semaines : quelques demandes par semaine, pas sept.
    expect(total).toBeGreaterThan(5);
    expect(total / 17).toBeLessThan(4);
    // Le sponsor principal ne revient pas avant son prochain point trimestriel.
    const sp = seen['sponsor'] ?? [];
    for (let i = 1; i < sp.length; i++) expect(Date.parse(sp[i]!) - Date.parse(sp[i - 1]!)).toBeGreaterThanOrEqual(85 * 86_400_000);
    // L'actionnaire convoque en début de mois.
    for (const d of seen['actionnaire'] ?? []) expect(Number(d.slice(8, 10))).toBeLessThanOrEqual(5);
  });

  it('recevoir prend un créneau au moment proposé ; confier au staff donne la moitié de l’effet sans créneau', () => {
    const c = start();
    let done = false;
    playDays(c, 150, () => {
      if (done) return;
      const reqs = meetingRequests(c).filter((r) => r.status === 'pending');
      const del = reqs.find((r) => r.delegate && (r.accept.image?.sponsors || r.accept.image?.official || r.accept.image?.media || r.accept.image?.public));
      const acc = reqs.find((r) => r !== del && r.proposed && isFree(c, r.proposed));
      if (!del || !acc || slotsLeft(c) === 0) return;
      const used = agendaOf(c).used;
      answerRequest(c, acc.id, 'accept');
      expect(agendaOf(c).used).toBe(used + 1);
      expect(acc.booked).toEqual(expect.objectContaining({ date: acc.proposed!.date, part: acc.proposed!.part }));
      expect(answerRequest(c, del.id, 'delegate')).toContain('moitié');
      expect(del.status).toBe('delegated');
      expect(agendaOf(c).used).toBe(used + 1);
      done = true;
    });
    expect(done).toBe(true);
  });

  it('sans réponse à la date limite : le staff reçoit si possible, l’actionnaire exige le président', () => {
    const c = start();
    const outcomes: Record<string, string> = {};
    playDays(c, 120, () => { for (const r of agendaOf(c).requests ?? []) if (r.status !== 'pending') outcomes[r.kind] = r.status; });
    expect(Object.keys(outcomes).length).toBeGreaterThan(0);
    for (const [k, st] of Object.entries(outcomes)) expect(st).toBe(k === 'actionnaire' ? 'refused' : 'delegated');
    expect(c.inbox.some((m) => m.title.includes('sans réponse'))).toBe(outcomes['actionnaire'] === 'refused');
  });

  it('initiative refaite : effet divisé par deux', () => {
    const c = start();
    const before = imageOf(c).sponsors;
    doActivity(c, 'partenaires');
    const week = agendaOf(c).week;
    for (let g = 0; g < 30 && mondayOf(c.world.currentDate) === week; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      advance(c, { kind: 'day' });
    }
    const mid = imageOf(c).sponsors;
    expect(doActivity(c, 'partenaires')).toContain('divisé par deux');
    // Moitié de +2, amortie au-dessus du neutre.
    expect(imageOf(c).sponsors - mid).toBeGreaterThan(0.5);
    expect(imageOf(c).sponsors - mid).toBeLessThanOrEqual(1.0001);
    expect(mid).toBeGreaterThan(before - 10);
  });

  it('mondayOf', () => {
    expect(mondayOf('2026-11-29')).toBe('2026-11-23');
    expect(mondayOf('2026-11-30')).toBe('2026-11-30');
  });
});
