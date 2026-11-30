/**
 * Reprise 0.67 · lot 1 : scénarios de départ. Huit archétypes jouables, rattachés à des clubs réels d'après leurs
 * comptes, leur rang et leur actionnariat ; le rôle et la difficulté viennent du scénario seul (choix de Simon).
 */
import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { BOARD_RULES, boardMonthly, boardOf, presidentAccountable, squadRank } from '../src/board.ts';
import { overdraftTolerance } from '../src/finance/ledger.ts';
import { cents } from '../src/money.ts';
import { controlLevel, isOwnerMode, ownerState } from '../src/owner.ts';
import { START_SCENARIOS, availableScenarios, difficultyPreview, newScenarioCareer, scenarioCandidates, type StartScenarioId } from '../src/startScenarios.ts';

const NOW = '2026-11-29T00:00:00Z';
const make = (id: StartScenarioId, seed = 's1') => {
  const w = createCareerWorld(seed);
  const club = scenarioCandidates(w, id)[0]!.club.id;
  return newScenarioCareer({ world: w, scenario: id, clubId: club, name: 'Test', now: NOW });
};

describe('scénarios de départ', () => {
  it('les huit archétypes sont jouables en Belgique, chacun avec ses propres clubs', () => {
    const w = createCareerWorld('s1');
    expect(availableScenarios(w).map((s) => s.id).sort()).toEqual(Object.keys(START_SCENARIOS).sort());
    const formateurs = scenarioCandidates(w, 'formateur').map((e) => e.club.id);
    const riches = scenarioCandidates(w, 'riche-sous-pression').map((e) => e.club.id);
    expect(formateurs.some((x) => riches.includes(x))).toBe(false);
    expect(riches).toContain('club-brugge');
  });

  it('propriétaire-président dans tous les scénarios ; la forme de propriété découle du scénario', () => {
    for (const id of ['historique-declin', 'formateur', 'ambitieux-endette', 'riche-sous-pression', 'reconstruction'] as const) expect(isOwnerMode(make(id))).toBe(true);
    const stable = make('stable-a-grandir');
    expect(controlLevel(ownerState(stable))).toBe('statuts');
    expect(presidentAccountable(stable)).toBe(false);
    expect(controlLevel(ownerState(make('consortium-familial')))).toBe('majorite');
    const mino = make('minoritaire');
    expect(controlLevel(ownerState(mino))).toBe('minorite');
    expect(presidentAccountable(mino)).toBe(true);
    expect(mino.startScenario).toBe('minoritaire');
  });

  it('un scénario exigeant demande plus que ce que vaut l’effectif, sans multiplicateur', () => {
    const c = make('historique-declin');
    expect(boardOf(c).objective.position).toBeLessThan(squadRank(c));
    const rich = make('riche-sous-pression');
    expect(boardOf(rich).objective.position).toBeLessThanOrEqual(2);
  });

  it('l’aperçu dit ce qui sera dur, à partir de l’état réel du club', () => {
    const rec = difficultyPreview(make('reconstruction'));
    const rich = difficultyPreview(make('riche-sous-pression'));
    const strong = (xs: typeof rec) => xs.filter((l) => l.level === 'forte').map((l) => l.topic);
    expect(rec.map((l) => l.topic)).toEqual(expect.arrayContaining(['Attentes', 'Trésorerie', 'Licence', 'Argent', 'Pouvoir']));
    expect(strong(rec).length).toBeGreaterThan(strong(rich).length);
    // Classé du plus au moins dur.
    const order = { forte: 0, moyenne: 1, faible: 2 } as const;
    expect(rec.map((l) => order[l.level])).toEqual([...rec.map((l) => order[l.level])].sort((a, b) => a - b));
  });

  it('l’actionnaire minoritaire peut perdre la présidence, mais pas pendant la saison de grâce', () => {
    const c = make('minoritaire');
    const f = c.world.finance[c.clubId]!;
    boardOf(c).confidence = BOARD_RULES.dismissal + 1;
    f.cash = cents(-overdraftTolerance(f) - 100_000_000);
    expect(boardMonthly(c)).toBe(false);
    expect(c.phase).toBe('season');
    boardOf(c).since = c.season.year - 2;
    boardOf(c).confidence = BOARD_RULES.dismissal + 1;
    expect(boardMonthly(c)).toBe(true);
    expect(c.phase).toBe('ended');
  });

  it('un propriétaire majoritaire n’est jamais renvoyé par le conseil', () => {
    const c = make('stable-a-grandir');
    const f = c.world.finance[c.clubId]!;
    f.cash = cents(-overdraftTolerance(f) - 100_000_000);
    if (c.board) { c.board.since = c.season.year - 2; c.board.confidence = 0; }
    boardMonthly(c);
    expect(c.phase).toBe('season');
  });
});
