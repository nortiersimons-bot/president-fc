/**
 * Reprise 0.67 · lot 2 : les personnes poursuivent un objectif par étapes datées, avec mémoire, motifs cachés et
 * promesses vérifiées ; carrière des joueurs (agent, préférences, statut, historique).
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { simOf } from '../src/sim/core.ts';
import { playDemo } from '../src/sim/demo.ts';
import { ambitionBlocks, ambitionDetector, ambitionView, ambitionsDaily, startAmbition, STEPS } from '../src/sim/ambitions.ts';
import { intermediaries, playerAgent, playerHistory, preferencesOf, squadStatus } from '../src/sim/careerProfile.ts';
import { personaOf } from '../src/sim/people.ts';
import { cents } from '../src/money.ts';
import { playerAbility } from '../src/world/positions.ts';

const NOW = '2026-11-29T00:00:00Z';
const make = (club = 'genk'): Career => newCareer({ world: createCareerWorld('lot2'), clubId: club, presidentName: 'Test', now: NOW });
const squad = (c: Career) => c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!);

function forceStep(c: Career) {
  for (const a of simOf(c).ambitions ?? []) a.next = c.world.currentDate;
  ambitionsDaily(c);
}

describe('ambitions des personnes', () => {
  it('sans réponse, la personne avance par étapes datées, chaque acte relié au précédent', () => {
    const c = make();
    const p = squad(c).sort((a, b) => a.id.localeCompare(b.id))[3]!;
    const cause = 1;
    const a = startAmbition(c, { personId: p.id, personKind: 'player', name: `${p.firstName} ${p.lastName}`, role: 'Joueur', goal: 'revalorisation', data: { wage: (p.contract?.wageMonthly ?? 0) * 10 }, lastJournal: cause });
    expect(a.next > c.world.currentDate).toBe(true);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) { forceStep(c); seen.push(a.step); }
    expect(seen).toEqual(['insiste', 'allie', 'presse', 'depart']);
    expect(p.transferListed).toBe(true);
    const ids = a.log.slice(1).map((l) => l.journalId);
    const journal = simOf(c).journal;
    for (let i = 1; i < ids.length; i++) expect(journal.find((e) => e.id === ids[i])!.causes).toEqual([ids[i - 1]]);
    expect(journal.filter((e) => ids.includes(e.id)).every((e) => e.by === 'initiative')).toBe(true);
  });

  it('un motif caché ne se révèle que par les actes : la hausse ne suffit pas, puis il le dit', () => {
    const c = make();
    const p = squad(c).sort((a, b) => a.id.localeCompare(b.id))[5]!;
    const a = startAmbition(c, { personId: p.id, personKind: 'player', name: 'X', role: 'Meilleur joueur', goal: 'revalorisation', hidden: 'partir-plus-haut', data: { wage: p.contract!.wageMonthly }, lastJournal: 1 });
    expect(ambitionView(c, a).wants).toBe('Être revalorisé');
    p.contract!.wageMonthly = cents(p.contract!.wageMonthly * 1.3);
    ambitionsDaily(c);
    expect(a.status).toBe('active'); // la hausse ne le satisfait pas
    forceStep(c); forceStep(c); forceStep(c);
    expect(a.step).toBe('presse');
    expect(a.revealed).toBe(true);
    expect(ambitionView(c, a).wants).toBe('Partir dans un club plus huppé');
  });

  it('un objectif atteint se clôt, et une promesse rompue fait passer la personne aux actes', () => {
    const c = make();
    const coach = Object.values(c.world.staff).find((s) => s.clubId === c.clubId && s.role === 'COACH')!;
    const count = squad(c).filter((p) => p.position === 'ST').length;
    const a = startAmbition(c, { personId: coach.id, personKind: 'staff', name: 'Coach', role: 'Entraîneur', goal: 'renfort', data: { position: 'ST', count }, lastJournal: 1 });
    // Un attaquant arrive : l'entraîneur a obtenu son renfort.
    const recruit = Object.values(c.world.players).find((p) => p.position === 'ST' && p.clubId && p.clubId !== c.clubId)!;
    c.world.clubs[recruit.clubId!]!.playerIds = c.world.clubs[recruit.clubId!]!.playerIds.filter((x) => x !== recruit.id);
    recruit.clubId = c.clubId;
    c.world.clubs[c.clubId]!.playerIds.push(recruit.id);
    ambitionsDaily(c);
    expect(a.status).toBe('obtenu');

    const p = squad(c).sort((x, y) => x.id.localeCompare(y.id))[7]!;
    const b = startAmbition(c, { personId: p.id, personKind: 'player', name: 'Y', role: 'Joueur', goal: 'revalorisation', data: { wage: p.contract!.wageMonthly }, lastJournal: 1 });
    b.promise = { due: c.world.currentDate, text: 'Promettre d’en reparler' };
    b.pausedUntil = c.world.currentDate;
    const before = personaOf(c, p).loyalty;
    ambitionDetector.check!(c, { id: 999, due: c.world.currentDate, cause: 1, target: { kind: 'check', check: 'ambition', ref: String(b.id) }, delta: 0, label: '' });
    expect(personaOf(c, p).loyalty).toBeLessThan(before);
    expect(simOf(c).journal.some((e) => e.kind === 'promesse-rompue')).toBe(true);
    expect(STEPS.indexOf(b.step)).toBeGreaterThanOrEqual(STEPS.indexOf('allie'));
  });

  it('tant que la personne poursuit son objectif, le même dossier ne se rouvre pas à l’identique', () => {
    const c = make();
    const p = squad(c)[0]!;
    expect(ambitionBlocks(c, { kind: 'jeune-temps-de-jeu', data: { playerId: p.id } })).toBe(false);
    startAmbition(c, { personId: p.id, personKind: 'player', name: 'Z', role: 'Joueur', goal: 'temps-de-jeu', data: {}, lastJournal: 1 });
    expect(ambitionBlocks(c, { kind: 'jeune-temps-de-jeu', data: { playerId: p.id } })).toBe(true);
  });

  it('en saison, des personnes agissent d’elles-mêmes sur plusieurs semaines', () => {
    const c = newCareer({ world: createCareerWorld('lot2-saison'), clubId: 'westerlo', presidentName: 'Test', now: NOW, involvement: 'seuils' });
    playDemo(c, 120);
    const all = simOf(c).ambitions ?? [];
    expect(all.length).toBeGreaterThan(0);
    expect(all.some((a) => a.log.length >= 2)).toBe(true);
  });
});

describe('carrière des joueurs', () => {
  it('agent générique déterministe, commission et influence bornées, meilleurs joueurs mieux représentés', () => {
    const c = make();
    const pool = intermediaries(c.world.seed);
    expect(pool.length).toBe(24);
    expect(pool.every((x) => x.commission >= 0.05 && x.commission <= 0.1 && x.influence > 0 && x.influence <= 1)).toBe(true);
    const ps = squad(c).sort((a, b) => playerAbility(b) - playerAbility(a));
    expect(playerAgent(c, ps[0]!)).toEqual(playerAgent(c, ps[0]!));
    const avg = (xs: typeof ps) => xs.reduce((s, p) => s + playerAgent(c, p).influence, 0) / xs.length;
    expect(avg(ps.slice(0, 5))).toBeGreaterThan(avg(ps.slice(-5)));
  });

  it('préférences, statut dans le vestiaire et historique', () => {
    const c = make();
    playDemo(c, 40);
    const ps = squad(c);
    const statuses = new Set(ps.map((p) => squadStatus(c, p)));
    expect(statuses.size).toBeGreaterThanOrEqual(3);
    for (const p of ps) {
      const pref = preferencesOf(c, p);
      expect(['titulaire', 'rotation']).toContain(pref.role);
      const h = playerHistory(c, p);
      expect(h.season.starts).toBeLessThanOrEqual(h.season.apps);
    }
    expect(ps.some((p) => playerHistory(c, p).season.starts > 0)).toBe(true);
  });
});

import { portraitOf } from '../src/portrait.ts';
describe('portraits illustrés', () => {
  it('déterministes, variés, et l’âge grisonne', () => {
    expect(portraitOf('p-1', { kind: 'player', age: 24 })).toEqual(portraitOf('p-1', { kind: 'player', age: 24 }));
    const many = Array.from({ length: 200 }, (_, i) => portraitOf(`p-${i}`, { kind: 'player', age: 25 }));
    expect(new Set(many.map((p) => `${p.skin}${p.hair}${p.hairColor}${p.beard}`)).size).toBeGreaterThan(60);
    expect(many.every((p) => !p.glasses)).toBe(true);
    const old = Array.from({ length: 100 }, (_, i) => portraitOf(`s-${i}`, { kind: 'staff', age: 62 }));
    expect(old.filter((p) => p.hairColor === '#d3d7dc' || p.hairColor === '#8d939b').length).toBeGreaterThan(60);
  });
});
