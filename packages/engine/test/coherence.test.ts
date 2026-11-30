/**
 * Reprise 0.67 · lot 6 : cohérence. Saison de grâce exacte, un seul sujet « trésorerie », titres de décision
 * lisibles, nature des entrées du journal, désaveu des actes du mandat, sauvegardes (export, import, migration,
 * reprise), démonstrateur 90 jours.
 */
import { describe, expect, it } from 'vitest';
import { advance, createCareerWorld, newCareer, pendingDecisions, validateCareer, type Career } from '../src/career.ts';
import { boardOf, firstFullSeason, graceUntil, inGrace } from '../src/board.ts';
import { makeInvestorOffer, shareholdingDaily, shareholdingOf } from '../src/shareholding.ts';
import { Rng } from '../src/rng.ts';
import { detectAll, decisionTitle } from '../src/sim/engine.ts';
import { financeKey, journalLinkage, journalNature, simOf, type JournalEntry } from '../src/sim/core.ts';
import { audit, decide, disavowAct, pendingProposals, reviewableActs, staffOf } from '../src/staff/president.ts';
import { playDemo } from '../src/sim/demo.ts';
import { cents } from '../src/money.ts';

const NOW = '2026-11-29T00:00:00Z';
const make = (club = 'standard', seed = 'lot6'): Career => newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Test', now: NOW });

function resolveAll(c: Career) {
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
}

describe('saison de grâce exacte', () => {
  it('la première saison complète commence au premier 1er juillet passé en fonction', () => {
    expect(firstFullSeason('2026-07-01')).toBe(2026);
    expect(firstFullSeason('2026-06-20')).toBe(2026);
    expect(firstFullSeason('2026-07-02')).toBe(2027);
    expect(firstFullSeason('2026-11-29')).toBe(2027);
    expect(firstFullSeason('2027-03-10')).toBe(2027);
  });

  it('arrivé le 1er juillet : jugé à la fin de la deuxième saison ; arrivé en novembre : une saison de plus', () => {
    const c = make();
    expect(c.world.currentDate).toBe('2026-07-01');
    expect(graceUntil(c)).toBe(2027);
    // Prise de fonction en cours de saison : le conseil se constitue à cette date.
    delete c.board;
    c.world.currentDate = '2026-11-15';
    expect(boardOf(c).since).toBe(2027);
    expect(graceUntil(c)).toBe(2028);
    expect(inGrace(c, boardOf(c), true)).toBe(true);
  });

  it('un nouveau propriétaire qui confirme le président relance la grâce', () => {
    const c = make('standard', 'lot6-rachat');
    boardOf(c).confidence = 100;
    c.world.currentDate = '2027-02-01';
    const before = boardOf(c).since;
    let confirmed = false;
    for (let i = 0; i < 40 && !confirmed; i++) {
      const o = makeInvestorOffer(c, Rng.fromSeed(`rachat-${i}`), true);
      o.decisionDate = c.world.currentDate;
      shareholdingDaily(c);
      confirmed = o.status === 'accepted' && c.phase !== 'ended';
      if (!confirmed) shareholdingOf(c).offers = shareholdingOf(c).offers.filter((x) => x.status !== 'pending');
    }
    expect(confirmed).toBe(true);
    expect(before).toBe(2026);
    expect(boardOf(c).since).toBe(2027);
    expect(c.inbox.some((m) => /ne jugera pas votre bilan avant la fin de la saison 2028-29/.test(m.body ?? ''))).toBe(true);
  });

  it('une sauvegarde d’avant la grâce reçoit la première saison de sa carrière', () => {
    const c = make();
    c.history.push({} as never);
    const old = JSON.parse(JSON.stringify(c)) as Career;
    delete old.board!.since;
    const loaded = validateCareer(old);
    expect(loaded.board!.since).toBe(c.season.year - 1);
  });
});

describe('un seul sujet trésorerie', () => {
  it('le trou de la saison, le découvert et le gel du DAF partagent une clé : un seul dossier à la fois', () => {
    const c = make('westerlo', 'lot6-treso');
    c.world.currentDate = '2026-08-01';
    const f = c.world.finance[c.clubId]!;
    f.cash = cents(f.cash - 4_000_000_000);
    const kinds = new Set(['tresorerie', 'trou-budget', 'daf-gel']);
    const drafts = detectAll(c, (k) => kinds.has(k));
    expect(drafts.length).toBeGreaterThan(0);
    for (const d of drafts) {
      expect(d.key).toBe(financeKey(c.clubId));
      expect(d.title).toMatch(/^Trésorerie : /);
    }
    simOf(c).lastOpened[financeKey(c.clubId)] = c.world.currentDate;
    expect(detectAll(c, (k) => kinds.has(k))).toHaveLength(0);
  });
});

describe('journal', () => {
  it('un titre de décision dit qui a tranché et quoi, sans coller le titre du dossier', () => {
    expect(decisionTitle('Vous', 'Geler le recrutement')).toBe('Vous retenez : geler le recrutement');
    expect(decisionTitle('Marc Dupont', 'DS et entraîneur ensemble')).toBe('Marc Dupont retient : DS et entraîneur ensemble');
  });

  it('chaque entrée a une nature : fait, hypothèse, rumeur, décision, action autonome, conséquence', () => {
    const base: JournalEntry = { id: 1, date: '2026-08-01', kind: 'x', title: 't', actors: [], causes: [], systems: [], effects: [], certainty: 'fait', by: 'monde' };
    expect(journalNature(base)).toBe('fait');
    expect(journalNature({ ...base, certainty: 'rumeur' })).toBe('rumeur');
    expect(journalNature({ ...base, certainty: 'estimation' })).toBe('hypothese');
    expect(journalNature({ ...base, kind: 'decision', by: 'delegue' })).toBe('decision');
    expect(journalNature({ ...base, by: 'initiative' })).toBe('action');
    expect(journalNature({ ...base, causes: [3] })).toBe('consequence');
  });

  it('démonstrateur 90 jours : décisions toutes reliées, initiatives et suites présentes, rivaux actifs', () => {
    const c = newCareer({ world: createCareerWorld('demo-1'), clubId: 'standard', presidentName: 'Démo', now: NOW, involvement: 'seuils' });
    const r = playDemo(c, 90);
    const j = simOf(c).journal;
    const decisions = j.filter((e) => e.kind === 'decision');
    expect(decisions.length).toBeGreaterThan(0);
    expect(decisions.every((e) => e.causes.length > 0)).toBe(true);
    expect(decisions.every((e) => !e.title.includes(' : ') || /^(Vous retenez|.+ retient) : /.test(e.title))).toBe(true);
    expect(r.initiatives.length).toBeGreaterThan(0);
    expect(r.dossierKinds.length).toBeGreaterThanOrEqual(3);
    // Faits du club (hors points de départ : nouvelles d'ailleurs, situations, assemblées) : 80 % reliés au moins.
    expect(journalLinkage(c, true).share).toBeGreaterThanOrEqual(0.8);
    expect(journalLinkage(c).total).toBe(j.length);
  });
});

describe('désaveu', () => {
  it('un acte conclu seul dans le mandat se désavoue pendant 7 jours : relation −8, le mandat repasse en validation', () => {
    const c = make();
    const m = c.mandates.find((x) => x.domain === 'staff-renewal')!;
    m.autonomy = 'execute';
    audit(c, 'Le directeur général', 'Prolongation conclue (mandat)', 'Entraîneur adjoint, 2 saisons', m);
    const act = reviewableActs(c)[0]!;
    expect(act).toBeDefined();
    const s = staffOf(c, m.role)!;
    const rel = s.relation;
    expect(disavowAct(c, act)).toBeNull();
    expect(s.relation).toBe(rel - 8);
    expect(m.autonomy).toBe('propose');
    expect(simOf(c).journal.at(-1)!.kind).toBe('desaveu');
    expect(reviewableActs(c)).toHaveLength(0);
    audit(c, 'Le directeur général', 'Prolongation conclue (mandat)', 'Préparateur, 1 saison', { ...m, autonomy: 'execute' });
    c.world.currentDate = '2026-07-20';
    expect(reviewableActs(c)).toHaveLength(0);
  });
});

describe('sauvegardes', () => {
  it('export, import, reprise : la partie importée continue exactement comme l’originale', () => {
    const a = make('genk', 'lot6-save');
    advance(a, { kind: 'date', date: '2026-08-15' }, 30);
    resolveAll(a);
    const b = validateCareer(JSON.parse(JSON.stringify(a)));
    for (const c of [a, b]) {
      for (let i = 0; i < 6 && c.world.currentDate < '2026-10-01'; i++) { resolveAll(c); advance(c, { kind: 'date', date: '2026-10-01' }, 30); }
    }
    expect(b.world.currentDate).toBe(a.world.currentDate);
    expect(b.world.finance[b.clubId]!.cash).toBe(a.world.finance[a.clubId]!.cash);
    expect(simOf(b).journal.map((e) => e.title)).toEqual(simOf(a).journal.map((e) => e.title));
    expect(JSON.stringify(b.season.fixtures.map((f) => f.result ?? null))).toBe(JSON.stringify(a.season.fixtures.map((f) => f.result ?? null)));
  });

  it('une sauvegarde sans les modules récents (association, campus, maillots, rivaux, modèles) se charge et continue', () => {
    const c = make('cercle-brugge', 'lot6-old');
    advance(c, { kind: 'date', date: '2026-08-10' }, 30);
    const old = JSON.parse(JSON.stringify(c)) as Career;
    const sim = (old as unknown as { sim: Record<string, unknown> }).sim;
    for (const k of ['association', 'campus', 'kits', 'gazette', 'rivalApproaches', 'rivalApproachSeason', 'rivalReactions', 'ambitions']) delete sim[k];
    delete (old.world as { clubModels?: unknown }).clubModels;
    delete (old.world as { foreignWeights?: unknown }).foreignWeights;
    delete old.board!.since;
    const loaded = validateCareer(old);
    for (let i = 0; i < 6 && loaded.world.currentDate < '2026-09-20'; i++) { resolveAll(loaded); advance(loaded, { kind: 'date', date: '2026-09-20' }, 30); }
    expect(loaded.world.currentDate >= '2026-09-01').toBe(true);
    expect(loaded.board!.since).toBe(2026);
  });
});
