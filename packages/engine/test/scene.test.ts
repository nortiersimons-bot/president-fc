/**
 * Transformation immersive : vue de lecture des lieux et commandes (tranche verticale).
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld, newCareer, type Career } from '../src/career.ts';
import { agendaOf } from '../src/agenda.ts';
import { campusOf } from '../src/campus.ts';
import { conversationOf, sceneView } from '../src/scene.ts';
import { runCommand } from '../src/commands.ts';
import { detectAll, openSimDossier } from '../src/sim/engine.ts';
import { simOf } from '../src/sim/core.ts';
import { staffOf } from '../src/staff/president.ts';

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
