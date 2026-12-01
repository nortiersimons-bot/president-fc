/**
 * Transformation v2 · lot E : les lieux du club lisent l'état de la partie (séance, infirmerie, jeunes, presse,
 * supporters) et changent quand la partie change.
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { academyView, pressRoomView, supportersLocalView, trainingView, YOUTH_MAX_AGE } from '../src/grounds.ts';
import { academyOf } from '../src/academy.ts';
import { answerInterview, pressOf } from '../src/press.ts';
import { associationOf, meetOrg } from '../src/sim/association.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { ageAt } from '../src/world/dates.ts';

const make = () => newCareer({ world: createCareerWorld('lieux'), clubId: 'genk', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
function days(c: Career, n: number) {
  for (let i = 0; i < n; i++) {
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) m.blocking = false;
    advance(c, { kind: 'day' });
  }
}

describe('centre d’entraînement', () => {
  it('chaque joueur de l’effectif est au groupe, à l’infirmerie ou suspendu, selon son état réel', () => {
    const c = make();
    const club = c.world.clubs[c.clubId]!;
    const p = c.world.players[club.playerIds[0]!]!;
    p.injuryDays = 12;
    const q = c.world.players[club.playerIds[1]!]!;
    q.injuryDays = 0; q.suspensionMatches = 2;
    const v = trainingView(c);
    expect(v.players).toHaveLength(club.playerIds.length);
    expect(v.players.find((x) => x.id === p.id)!.status).toBe('blesse');
    expect(v.players.find((x) => x.id === p.id)!.detail).toContain('12 jours');
    expect(v.players.find((x) => x.id === q.id)!.status).toBe('suspendu');
    expect(v.counts.groupe + v.counts.blesses + v.counts.suspendus).toBe(club.playerIds.length);
  });

  it('pas de séance quand l’entraîneur n’est pas au centre (le soir)', () => {
    const c = make();
    c.daypart = 'eve';
    const v = trainingView(c);
    expect(v.session.on).toBe(false);
    expect(v.session.label).toMatch(/Pas de séance|Pas d’entraîneur/);
  });
});

describe('académie', () => {
  it('ne montre que les jeunes du club, sans leur potentiel', () => {
    const c = make();
    const v = academyView(c);
    for (const y of v.youth) {
      const p = c.world.players[y.id]!;
      expect(p.clubId).toBe(c.clubId);
      expect(ageAt(p.birthDate, c.world.currentDate)).toBeLessThanOrEqual(YOUTH_MAX_AGE);
      expect(Object.keys(y)).not.toContain('potential');
    }
    expect(v.quality).toBeGreaterThan(0);
  });

  it('une approche étrangère en attente apparaît sur le jeune concerné', () => {
    const c = make();
    const v0 = academyView(c);
    if (!v0.youth.length) return;
    const y = v0.youth[0]!;
    academyOf(c).approaches.push({ id: 'ap-test', date: c.world.currentDate, playerId: y.id, country: 'Italie', compensation: 100_000, wageAsked: 4000, status: 'pending', decideBy: '2026-12-31' });
    const v = academyView(c);
    expect(v.youth.find((x) => x.id === y.id)!.approach?.country).toBe('Italie');
    expect(v.approachesPending).toBe(1);
  });
});

describe('salle de presse', () => {
  it('une interview demandée apparaît avec ses réponses, puis devient la dernière réponse', () => {
    const c = make();
    const s = pressOf(c);
    s.interviews.unshift({ id: 'iv-t', date: c.world.currentDate, kind: 'crise', outlet: 'Radio locale', question: 'Trois défaites ?', decideBy: '2026-12-05', status: 'pending' });
    const v = pressRoomView(c);
    expect(v.pending[0]!.outlet).toBe('Radio locale');
    expect(v.pending[0]!.answers.map((a) => a.id)).toContain('soutien');
    answerInterview(c, 'iv-t', 'soutien');
    const w = pressRoomView(c);
    expect(w.pending).toHaveLength(0);
    expect(w.last?.answer).toBe('Soutenir l’entraîneur et le groupe');
  });
});

describe('local des supporters', () => {
  it('chaque organisation garde trace de ce qu’elle retient et le sens de sa confiance', () => {
    const c = make();
    const v0 = supportersLocalView(c);
    expect(v0.orgs.length).toBe(associationOf(c).orgs.length);
    const fed = v0.orgs.find((o) => o.kind === 'federation')!;
    meetOrg(c, fed.id);
    const v = supportersLocalView(c);
    const after = v.orgs.find((o) => o.id === fed.id)!;
    expect(after.lastWord).not.toBeNull();
    expect(after.trend).toBe(associationOf(c).orgs.find((o) => o.id === fed.id)!.memory.reduce((s, m) => s + m.delta, 0));
  });

  it('les organisations évoluent avec la saison (mémoire, confiance)', () => {
    const c = make();
    const before = JSON.stringify(supportersLocalView(c).orgs.map((o) => [o.trust, o.members]));
    days(c, 40);
    const after = JSON.stringify(supportersLocalView(c).orgs.map((o) => [o.trust, o.members]));
    expect(after).not.toBe(before);
  });
});
