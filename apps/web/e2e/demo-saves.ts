/**
 * Sauvegardes de démonstration reproductibles (phase 4, captures avant/après).
 * Lancer : node --experimental-strip-types apps/web/e2e/demo-saves.ts
 * Chaque partie est avancée jusqu'à une date fixe, en résolvant les dossiers par la même politique.
 */
import { writeFileSync } from 'node:fs';
import { advance, createCareerWorld, newCareer, newOwnerCareer, pendingProposals, selectableClubs, type Career } from '../../../packages/engine/src/index.ts';
import { decide } from '../../../packages/engine/src/staff/president.ts';
import { boardOf } from '../../../packages/engine/src/board.ts';

const NOW = '2026-11-30T09:00:00Z';

function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) {
    if (p.kind === 'staff-renewal') decide(c, p.id, { action: 'accept' });
    else if (p.kind === 'staff-poach') decide(c, p.id, { action: 'option', optionId: 'refuse' });
    else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options[0]!.id });
    else decide(c, p.id, { action: 'accept' });
  }
}

/** Avance jusqu'à `date` ; si `leavePending`, s'arrête sur le premier dossier en attente après `date`. */
function playTo(c: Career, date: string, leavePending = false): void {
  for (let g = 0; g < 600 && c.world.currentDate < date; g++) {
    boardOf(c).confidence = Math.max(boardOf(c).confidence, 55);
    const r = advance(c, { kind: 'date', date }, 40);
    if (r.stoppedBecause === 'season-end') break;
    resolveAll(c);
    for (const m of c.inbox) if (m.blocking && !pendingProposals(c).length) m.blocking = false;
  }
  if (leavePending) {
    for (let g = 0; g < 60 && !pendingProposals(c).length; g++) advance(c, { kind: 'day' });
  }
}

const out = (name: string, c: Career) => writeFileSync(`apps/web/e2e/demo/${name}.json`, JSON.stringify(c));

const bel = createCareerWorld('demo-phase4');
const owner = newOwnerCareer({ world: bel, clubId: 'mechelen', name: 'Démo', profile: 'entrepreneur', route: 'consortium', difficulty: 'confortable', now: NOW });
playTo(owner, '2026-10-20');
out('bel-proprietaire', owner);

const bel2 = createCareerWorld('demo-phase4');
const pres = newCareer({ world: bel2, clubId: 'standard', presidentName: 'Démo', now: NOW });
playTo(pres, '2026-10-20', true);
out('bel-president-dossier', pres);

for (const [country, idx] of [['ARG', 1], ['JPN', 4], ['FRA', 6], ['MEX', 2], ['MAR', 0], ['NZL', 3]] as const) {
  const w = createCareerWorld(`demo-${country}`, 2026, country);
  const c = newOwnerCareer({ world: w, clubId: selectableClubs(w)[idx]!.club.id, name: 'Démo', profile: 'entrepreneur', route: 'rachat', difficulty: 'confortable', now: NOW });
  const first = c.season.fixtures.map((f) => f.date).sort()[0]!;
  // Un mois après la première journée.
  const d = new Date(`${first}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 35);
  playTo(c, d.toISOString().slice(0, 10));
  out(`${country.toLowerCase()}-proprietaire`, c);
}
console.log('ok');
