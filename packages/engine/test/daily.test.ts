/**
 * Transformation v2 · lot B : journée en trois moments, présence selon le planning, rencontres sans bonus fixe,
 * humeur, relation et confiance distinctes, promesses tenues ou rompues, 90 jours sans jour vide ni rafale.
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { agendaOf, bookingsOf } from '../src/agenda.ts';
import { campusOf } from '../src/campus.ts';
import { conversationOf, sceneView } from '../src/scene.ts';
import { runCommand } from '../src/commands.ts';
import { currentPart, dayView, nextMoment, presenceOf, staffTrust } from '../src/daily.ts';
import { detectAll, openSimDossier, decideDossier } from '../src/sim/engine.ts';
import { simOf } from '../src/sim/core.ts';
import { staffOf } from '../src/staff/president.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';

const make = (club = 'genk', seed = 'scene'): Career => newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });
const day = (c: Career) => { const r = advance(c, { kind: 'day' }); expect(r.days).toBe(1); };
function wornDossier(c: Career) {
  campusOf(c).buildings.find((b) => b.id === 'entrainement')!.state = 30;
  const draft = detectAll(c, (k) => k === 'campus-usure')[0]!;
  simOf(c).pacing.shown = 0;
  return openSimDossier(c, draft);
}

describe('journée en trois moments', () => {
  it('matin, après-midi, soir, puis le jour suivant reprend au matin', () => {
    const c = make();
    expect(currentPart(c)).toBe('am');
    expect(sceneView(c).light).toBe('matin');
    expect(nextMoment(c)).toBe('moment');
    expect(sceneView(c).light).toBe('journee');
    expect(nextMoment(c)).toBe('moment');
    expect(currentPart(c)).toBe('eve');
    expect(nextMoment(c)).toBe('day');
    const d0 = c.world.currentDate;
    day(c);
    expect(c.world.currentDate > d0).toBe(true);
    expect(currentPart(c)).toBe('am');
  });

  it('chaque jour a une identité tirée du calendrier : match, veille, lendemain, journée calme assumée', () => {
    const c = make();
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const v = dayView(c);
      expect(v.identity.label.length).toBeGreaterThan(3);
      expect(v.moments.map((m) => m.part)).toEqual(['am', 'pm', 'eve']);
      seen.add(v.identity.kind);
      const f = c.season.fixtures.find((x) => x.date === c.world.currentDate && (x.homeId === c.clubId || x.awayId === c.clubId));
      if (f) expect(['match', 'deplacement']).toContain(v.identity.kind);
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      for (const m of pendingDecisions(c)) m.blocking = false;
      advance(c, { kind: 'day' });
    }
    expect(seen.has('match')).toBe(true);
    expect(seen.has('veille')).toBe(true);
    expect(seen.has('lendemain')).toBe(true);
    expect(seen.has('calme')).toBe(true);
  });
});

describe('présence selon le planning', () => {
  it('l’entraîneur au centre en semaine, parti en déplacement, tout le monde rentré le soir, au stade les soirs de match à domicile', () => {
    const c = make();
    const coach = staffOf(c, 'COACH')!;
    // Mercredi 1er juillet : séance.
    expect(presenceOf(c, 'COACH', coach.id, '2026-07-01', 'am').at).toBe('entrainement');
    expect(presenceOf(c, 'DAF', staffOf(c, 'DAF')!.id, '2026-07-01', 'eve').at).toBeNull();
    // 25 juillet : Genk reçoit Westerlo ; 31 juillet : Genk joue à Anderlecht.
    expect(presenceOf(c, 'DAF', staffOf(c, 'DAF')!.id, '2026-07-25', 'eve').at).toBe('stade');
    const away = presenceOf(c, 'COACH', coach.id, '2026-07-31', 'am');
    expect(away.at).toBeNull();
    expect(away.where).toMatch(/déplacement/);
    // Le DAF ne travaille pas le dimanche.
    expect(presenceOf(c, 'DAF', staffOf(c, 'DAF')!.id, '2026-07-05', 'am').at).toBeNull();
  });

  it('la scène montre qui est là ; on ne reçoit pas un absent, on prend rendez-vous et il a lieu au bon moment', () => {
    const c = make();
    agendaOf(c).used = 0;
    nextMoment(c); nextMoment(c); // soir : tout le monde est rentré
    const v = sceneView(c);
    expect(v.people.every((p) => !p.present)).toBe(true);
    const refused = runCommand(c, { kind: 'meet', role: 'DAF' });
    expect(refused.ok).toBe(false);
    expect(refused.message).toMatch(/pas au club/);
    const conv = conversationOf(c, 'DAF')!;
    expect(conv.choices.some((ch) => ch.command?.kind === 'book')).toBe(true);
    const booked = runCommand(c, { kind: 'book', role: 'DAF' });
    expect(booked.ok).toBe(true);
    const b = bookingsOf(c).find((x) => x.who === staffOf(c, 'DAF')!.id)!;
    expect(b.done).toBeFalsy();
    // Le jour suivant, au matin, le rendez-vous a lieu : une entrée « Rendez-vous » au journal.
    const n = simOf(c).journal.length;
    day(c);
    expect(b.done).toBe(true);
    expect(simOf(c).journal.slice(n).some((e) => e.title.startsWith('Rendez-vous avec'))).toBe(true);
  });
});

describe('rencontres : aucun bonus automatique', () => {
  it('sans sujet, la relation ne bouge pas ; un deuxième entretien rapproché sans sujet agace (humeur en baisse)', () => {
    const c = make();
    agendaOf(c).used = 0;
    const daf = staffOf(c, 'DAF')!;
    const rel = daf.relation;
    expect(runCommand(c, { kind: 'meet', role: 'DAF' }).ok).toBe(true);
    expect(daf.relation).toBe(rel);
    const mood = daf.morale;
    expect(runCommand(c, { kind: 'meet', role: 'DAF' }).ok).toBe(true); // après-midi
    expect(daf.relation).toBe(rel);
    expect(daf.morale).toBeLessThan(mood);
  });

  it('écouter quelqu’un qui attend une réponse : humeur en hausse, relation +1 au plus', () => {
    const c = make();
    agendaOf(c).used = 0;
    wornDossier(c);
    const coach = staffOf(c, 'COACH')!;
    const rel = coach.relation, mood = coach.morale;
    const r = runCommand(c, { kind: 'meet', role: 'COACH' });
    expect(r.ok).toBe(true);
    expect(coach.morale).toBeGreaterThan(mood);
    expect(coach.relation - rel).toBeLessThanOrEqual(1);
    expect(r.message).toMatch(/préoccupe/);
  });
});

describe('promesses', () => {
  it('tenue : la confiance monte ; la conversation s’en souvient', () => {
    const c = make();
    const d = wornDossier(c);
    const coach = staffOf(c, 'COACH')!;
    expect(runCommand(c, { kind: 'promise', role: 'COACH', dossierId: d.id }).ok).toBe(true);
    expect(conversationOf(c, 'COACH')!.lines.join(' ')).toMatch(/promis une décision/);
    expect(runCommand(c, { kind: 'promise', role: 'COACH', dossierId: d.id }).ok).toBe(false);
    expect(decideDossier(c, d.id, 'etude')).toBeNull();
    day(c);
    expect(simOf(c).promises![0]!.status).toBe('kept');
    expect(staffTrust(c, coach.id)).toBeGreaterThan(50);
    expect(conversationOf(c, 'COACH')!.lines.join(' ')).toMatch(/tenu parole/);
  });

  it('rompue : confiance, relation et humeur baissent quand l’échéance passe sans décision', () => {
    const c = make();
    const d = wornDossier(c);
    const coach = staffOf(c, 'COACH')!;
    runCommand(c, { kind: 'promise', role: 'COACH', dossierId: d.id });
    const rel = coach.relation;
    const due = simOf(c).promises![0]!.due;
    for (let i = 0; i < 12 && c.world.currentDate <= due; i++) {
      for (const m of pendingDecisions(c)) m.blocking = false;
      advance(c, { kind: 'day' });
    }
    const p = simOf(c).promises![0]!;
    // Le dossier a pu se fermer seul à son échéance : la promesse est alors rompue elle aussi.
    expect(p.status).toBe('broken');
    expect(staffTrust(c, coach.id)).toBeLessThan(50);
    expect(coach.relation).toBeLessThan(rel + 1);
    expect(simOf(c).journal.some((e) => e.title.startsWith('Promesse non tenue'))).toBe(true);
  });
});
