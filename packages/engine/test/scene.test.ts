/**
 * Transformation immersive : vue de lecture des lieux et commandes (tranche verticale).
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { agendaOf } from '../src/agenda.ts';
import { campusOf } from '../src/campus.ts';
import { conversationOf, playerConversationOf, sceneView } from '../src/scene.ts';
import { runCommand } from '../src/commands.ts';
import { detectAll, openSimDossier } from '../src/sim/engine.ts';
import { simOf } from '../src/sim/core.ts';
import { decide, staffOf } from '../src/staff/president.ts';
import { advance, pendingProposals } from '../src/index.ts';

const make = (club = 'genk', seed = 'scene'): Career => newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function wornDossier(c: Career, building: 'entrainement' | 'bureaux' = 'entrainement') {
  campusOf(c).buildings.find((b) => b.id === building)!.state = 30;
  const draft = detectAll(c, (k) => k === 'campus-usure')[0]!;
  simOf(c).pacing.shown = 0;
  return openSimDossier(c, draft);
}

describe('vue de lecture des lieux', () => {
  it('six bâtiments, les responsables à leur poste, l’humeur tirée de la relation', () => {
    const c = make();
    const v = sceneView(c);
    expect(v.buildings.map((b) => b.id).sort()).toEqual(['academie', 'boutique', 'bureaux', 'entrainement', 'medical', 'stade']);
    const coach = v.people.find((p) => p.role === 'COACH')!;
    expect(coach.at).toBe('entrainement');
    expect(coach.mood).toBe(Math.round(staffOf(c, 'COACH')!.relation));
    expect(v.people.find((p) => p.role === 'DAF')!.at).toBe('bureaux');
    // Lecture seule : une fois les modules initialisés, rien n'est écrit dans la partie.
    conversationOf(c, 'DS');
    const before = JSON.stringify(c);
    sceneView(c); conversationOf(c, 'DS');
    expect(JSON.stringify(c)).toBe(before);
  });

  it('un bâtiment usé ouvre un dossier : alerte sur le bâtiment, la personne attend, la conversation y mène', () => {
    const c = make();
    const d = wornDossier(c);
    const v = sceneView(c);
    expect(v.buildings.find((b) => b.id === 'entrainement')!.alert).toBe('dossier');
    const coach = v.people.find((p) => p.role === d.owner)!;
    expect(coach.dossierId).toBe(d.id);
    const conv = conversationOf(c, d.owner)!;
    expect(conv.choices.some((x) => x.openDossier === d.id)).toBe(true);
    expect(d.options.map((o) => o.id)).toEqual(['etude', 'urgence', 'reporter']);
  });
});

describe('commandes', () => {
  it('recevoir un responsable : un rendez-vous, +3 de relation, un événement ; pas deux fois dans le mois', () => {
    const c = make();
    agendaOf(c).used = 0;
    const s = staffOf(c, 'COACH')!;
    const rel = s.relation;
    const r = runCommand(c, { kind: 'meet', role: 'COACH' });
    expect(r.ok).toBe(true);
    expect(s.relation).toBe(Math.min(100, rel + 3));
    expect(r.events.map((e) => e.kind)).toEqual(['entretien']);
    const again = runCommand(c, { kind: 'meet', role: 'COACH' });
    expect(again.ok).toBe(false);
    expect(again.events).toHaveLength(0);
    expect(s.relation).toBe(Math.min(100, rel + 3));
  });

  it('les trois choix du dossier d’usure ont des effets distincts dans le moteur', () => {
    const results: Record<string, Career> = {};
    for (const opt of ['etude', 'urgence', 'reporter']) {
      const c = make();
      agendaOf(c).used = 0;
      const d = wornDossier(c);
      const cash = c.world.finance[c.clubId]!.cash;
      const r = runCommand(c, { kind: 'decide', dossierId: d.id, optionId: opt });
      expect(r.ok).toBe(true);
      expect(r.events.some((e) => e.kind === 'decision' && e.causes.length > 0)).toBe(true);
      const b = campusOf(c).buildings.find((x) => x.id === 'entrainement')!;
      if (opt === 'etude') { expect(b.studies.renovation).toBeDefined(); expect(c.world.finance[c.clubId]!.cash).toBeLessThan(cash); }
      if (opt === 'urgence') { expect(b.works?.kind).toBe('renovation'); expect(sceneView(c).buildings.find((x) => x.id === 'entrainement')!.works!.progress).toBe(0); }
      if (opt === 'reporter') { expect(b.works).toBeUndefined(); expect(simOf(c).effects.some((f) => !f.done && f.delta < 0)).toBe(true); }
      results[opt] = c;
    }
    // Une décision prise ne se reprend pas.
    const c = results.urgence!;
    const d = simOf(c).dossiers.find((x) => x.kind === 'campus-usure')!;
    expect(runCommand(c, { kind: 'decide', dossierId: d.id, optionId: 'reporter' }).ok).toBe(false);
  });

  it('étude puis financement depuis une conversation : le chantier démarre et se voit dans la scène', () => {
    const c = make();
    agendaOf(c).used = 0;
    campusOf(c).buildings.find((b) => b.id === 'academie')!.state = 55;
    const conv = conversationOf(c, staffOf(c, 'SCOUT') ? 'SCOUT' : 'DG')!;
    const study = conv.choices.find((x) => x.command?.kind === 'study');
    if (!study) return; // l'académie relève du DG si le poste de recruteur est vacant
    expect(runCommand(c, study.command!).ok).toBe(true);
    const fund = conversationOf(c, conv.person.role)!.choices.find((x) => x.command?.kind === 'fund')!;
    expect(fund).toBeDefined();
    const r = runCommand(c, fund.command!);
    expect(r.ok).toBe(true);
    expect(r.events.some((e) => e.kind === 'campus-chantier')).toBe(true);
    expect(sceneView(c).buildings.find((b) => b.id === 'academie')!.works).not.toBeNull();
  });
});

describe('deuxième situation : un jeune réclame du temps de jeu', () => {
  /** Saison qui démarre : le détecteur trouve un jeune qui joue peu alors que son niveau approche celui du titulaire. */
  function youth() {
    const c = make('genk', 'jeune');
    for (let g = 0; g < 70; g++) {
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options.at(-1)!.id } : { action: 'refuse' });
      for (const m of c.inbox) m.blocking = false;
      advance(c, { kind: 'day' });
      const draft = detectAll(c, (k) => k === 'jeune-temps-de-jeu')[0];
      if (draft) { simOf(c).pacing.shown = 0; return { c, d: openSimDossier(c, draft) }; }
    }
    throw new Error('aucun jeune');
  }

  it('le joueur apparaît au centre d’entraînement, parle, et mène au dossier ; l’entraîneur en parle aussi', () => {
    const { c, d } = youth();
    const v = sceneView(c);
    const pl = v.players.find((p) => p.dossierId === d.id)!;
    expect(pl.at).toBe('entrainement');
    expect(pl.id).toBe(String(d.data.playerId));
    const conv = playerConversationOf(c, pl.id)!;
    expect(conv.lines[0]).toMatch(/joue à peine/);
    expect(conv.choices.some((x) => x.openDossier === d.id)).toBe(true);
    expect(conv.choices.some((x) => x.openPerson === 'COACH')).toBe(true);
    expect(conversationOf(c, 'COACH')!.choices.some((x) => x.openDossier === d.id)).toBe(true);
    expect(d.options.length).toBeGreaterThanOrEqual(3);
  });

  it('trois choix, trois suites distinctes dans le moteur ; le joueur ne réclame plus une fois tranché', () => {
    const seen: string[] = [];
    for (const opt of ['role', 'prolonger', 'statu']) {
      const { c, d } = youth();
      agendaOf(c).used = 0;
      const p = c.world.players[String(d.data.playerId)]!;
      const wage = p.contract!.wageMonthly;
      const r = runCommand(c, { kind: 'decide', dossierId: d.id, optionId: opt });
      expect(r.ok).toBe(true);
      const pending = simOf(c).effects.filter((f) => !f.done).map((f) => f.label).join(' | ');
      if (opt === 'prolonger') expect(p.contract!.wageMonthly).toBeGreaterThan(wage);
      else expect(p.contract!.wageMonthly).toBe(wage);
      seen.push(pending);
      expect(sceneView(c).players.some((x) => x.dossierId === d.id)).toBe(false);
    }
    expect(new Set(seen).size).toBe(3);
  });
});
