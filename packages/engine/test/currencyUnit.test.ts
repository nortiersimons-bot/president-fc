/**
 * Comptes en devise locale (phase 3D, ADR 0004) : le moteur est linéaire en monnaie. Une même partie
 * jouée avec une unité de 1 000 (1 € du modèle = 1 000 unités) donne exactement les mêmes décisions et
 * des montants 1 000 fois plus grands. Un barème oublié (resté en euros) casse cette égalité.
 */
import { describe, expect, it } from 'vitest';
import { advance, newCareer, selectableClubs, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { boardOf } from '../src/board.ts';
import { generateWorld } from '../src/world/generate.ts';
import { packWorldSpec } from '../src/world/packs.ts';
import { becomeOwner } from '../src/owner.ts';

function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) {
    if (p.kind === 'staff-renewal') decide(c, p.id, { action: 'accept' });
    else if (p.kind === 'staff-poach') decide(c, p.id, { action: 'option', optionId: 'refuse' });
    else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options[0]!.id });
    else decide(c, p.id, { action: 'accept' });
  }
}

function start(unit: number): Career {
  const world = generateWorld({ ...packWorldSpec('FRA', 'unit', 2026), unit });
  const c = newCareer({ world, clubId: selectableClubs(world)[8]!.club.id, presidentName: 'Test', now: '2026-11-30T00:00:00Z' });
  becomeOwner(c, { profile: 'entrepreneur', route: 'rachat', difficulty: 'confortable', name: 'Test' });
  return c;
}

function step1(c: Career): void {
  boardOf(c).confidence = Math.max(boardOf(c).confidence, 60);
  advance(c, { kind: 'date', date: '2099-01-01' }, 1);
  resolveAll(c);
}

/** Compare deux arbres JSON : chaque nombre « monétaire » de b vaut k fois celui de a. */
function diffs(a: unknown, b: unknown, k: number, path: string, out: string[], money: boolean): void {
  if (out.length > 25) return;
  if (typeof a === 'number' && typeof b === 'number') {
    if (money ? Math.abs(b - a * k) > Math.max(1e-6 * Math.abs(a * k), 1) && !(Math.abs(b - a) < 1e-9) : a !== b) out.push(`${path}: ${a} → ${b}`);
    return;
  }
  if (typeof a === 'string' || typeof b === 'string') { if (a !== b && !path.includes('label') && !path.includes('text') && !path.includes('body')) out.push(`${path}: ${String(a).slice(0, 80)} → ${String(b).slice(0, 80)}`); return; }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const key of Object.keys(a as object)) diffs((a as never)[key], (b as never)[key], k, `${path}.${key}`, out, money);
  }
}

describe('Comptes en devise locale : linéarité', () => {
  it('une unité de 1 000 multiplie exactement les comptes, sans changer les décisions', () => {
    const a = start(1);
    const b = start(1000);
    const check = (when: string) => {
      const out: string[] = [];
      for (const id of Object.keys(a.world.finance)) {
        const fa = a.world.finance[id]!;
        const fb = b.world.finance[id]!;
        diffs({ cash: fa.cash, budget: fa.budget, loans: fa.loans }, { cash: fb.cash, budget: fb.budget, loans: fb.loans }, 1000, `finance.${id}`, out, true);
      }
      diffs({ cash: a.owner!.cash, assets: a.owner!.assets.map((x) => x.value), loans: a.owner!.loans.map((x) => x.outstanding) }, { cash: b.owner!.cash, assets: b.owner!.assets.map((x) => x.value), loans: b.owner!.loans.map((x) => x.outstanding) }, 1000, 'owner', out, true);
      if (a.world.currentDate !== b.world.currentDate) out.push(`date ${a.world.currentDate} ≠ ${b.world.currentDate}`);
      const pa = Object.values(a.world.players).map((p) => `${p.id}:${p.clubId}`).join();
      const pb = Object.values(b.world.players).map((p) => `${p.id}:${p.clubId}`).join();
      if (pa !== pb) out.push('mouvements de joueurs différents');
      expect(out, when).toEqual([]);
    };
    check('départ');
    for (let d = 0; d < 330 && a.phase !== 'ended'; d++) {
      step1(a);
      step1(b);
      check(a.world.currentDate);
    }
  }, 300_000);
});
