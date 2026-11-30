/**
 * Reconstruction · Lot F : une crise de tribune où chaque groupe réagit à sa façon ; incidents et sanctions réelles.
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { presidentDossiers, simOf } from '../src/sim/core.ts';
import { decideDossier } from '../src/sim/engine.ts';
import { imageOf } from '../src/imagePresident.ts';
import { applyImage } from '../src/finance/image.ts';
import { territoryOf } from '../src/territory.ts';
import { boardOf } from '../src/board.ts';

const fresh = () => newCareer({ world: createCareerWorld('mesure-1'), clubId: 'standard', presidentName: 'Test', now: '2026-11-29T00:00:00Z' });

function day(c: Career, keep?: string[]): void {
  advance(c, { kind: 'day' });
  for (const d of presidentDossiers(c)) if (!keep?.includes(d.kind)) decideDossier(c, d.id, d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
  boardOf(c).confidence = Math.max(boardOf(c).confidence, 40);
}

function angry(c: Career): void {
  const img = imageOf(c);
  img.groups.ultras = 30;
  applyImage(img, c.world.currentDate, 'Vente d’un cadre à un rival', { ultras: -3 });
}

function openAnger(c: Career) {
  let d = presidentDossiers(c).find((x) => x.kind === 'colere-tribunes');
  // Le test isole le détecteur du budget d'attention mensuel (lot H) : sinon le dossier peut être délégué.
  for (let n = 0; n < 10 && !d; n++) { simOf(c).pacing.shown = 0; day(c, ['colere-tribunes']); d = presidentDossiers(c).find((x) => x.kind === 'colere-tribunes'); }
  return d!;
}

describe('Reconstruction · lot F', () => {
  it('colère des tribunes : la fermeté divise (ultras contre sponsors et police), le dialogue rassemble surtout les clubs officiels', () => {
    const a = fresh();
    for (let n = 0; n < 60; n++) day(a);
    angry(a);
    const d = openAnger(a);
    expect(d).toBeDefined();
    expect(d.known.some((k) => k.startsWith('Grief'))).toBe(true);
    expect(new Set(d.actors.map((x) => x.optionId)).size).toBeGreaterThan(1);
    const img = imageOf(a);
    const before = { ultras: img.groups.ultras, sponsors: img.sponsors, police: territoryOf(a).relations.police, official: img.groups.official };
    expect(decideDossier(a, d.id, 'fermete')).toBeNull();
    expect(img.groups.ultras).toBeLessThan(before.ultras);
    expect(img.sponsors).toBeGreaterThan(before.sponsors);
    expect(territoryOf(a).relations.police).toBeGreaterThan(before.police);

    const b = fresh();
    for (let n = 0; n < 60; n++) day(b);
    angry(b);
    const d2 = openAnger(b);
    const ib = imageOf(b);
    const b0 = { ultras: ib.groups.ultras, official: ib.groups.official };
    expect(decideDossier(b, d2.id, 'dialogue')).toBeNull();
    expect(ib.groups.official - b0.official).toBeGreaterThan(ib.groups.ultras - b0.ultras);
    expect(ib.groups.ultras).toBeGreaterThan(b0.ultras);
  });

  it('ultras à bout : incident au stade, sanction réelle deux semaines plus tard, police et commune refroidies, dossier de réponse', () => {
    const c = fresh();
    for (let n = 0; n < 30; n++) day(c);
    const police0 = territoryOf(c).relations.police;
    let incident = false;
    for (let n = 0; n < 200 && !incident; n++) {
      imageOf(c).groups.ultras = 12;
      day(c, ['incident-stade']);
      incident = simOf(c).journal.some((e) => e.kind === 'incident');
    }
    expect(incident).toBe(true);
    expect(territoryOf(c).relations.police).toBeLessThan(police0);
    const inc = simOf(c).journal.find((e) => e.kind === 'incident')!;
    for (let n = 0; n < 16; n++) day(c, ['incident-stade']);
    const sanction = simOf(c).journal.find((e) => e.kind === 'sanction')!;
    expect(sanction).toBeDefined();
    expect(sanction.causes).toContain(inc.id);
    const fine = (c.world.ledger[c.clubId] ?? []).find((t) => t.label.startsWith('Amende pour'));
    expect(fine && fine.cash < 0).toBe(true);
    let d = presidentDossiers(c).find((x) => x.kind === 'incident-stade');
    for (let n = 0; n < 8 && !d; n++) { day(c, ['incident-stade']); d = presidentDossiers(c).find((x) => x.kind === 'incident-stade'); }
    expect(d).toBeDefined();
    expect(d!.options.map((o) => o.id)).toEqual(['interdictions', 'mediation', 'appel']);
  });
});
