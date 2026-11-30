/**
 * Phase 5 : sauvegarde de démonstration avec un dossier de recrutement ouvert (mercato d'été, mode propriétaire).
 * Lancer : node --experimental-strip-types apps/web/e2e/demo-dossier.ts
 */
import { writeFileSync } from 'node:fs';
import { advance, createCareerWorld, newOwnerCareer, pendingProposals } from '../../../packages/engine/src/index.ts';
import { decide } from '../../../packages/engine/src/staff/president.ts';

function play(clubId: string) {
const w = createCareerWorld('demo-phase5');
const c = newOwnerCareer({ world: w, clubId, name: 'Démo', profile: 'entrepreneur', route: 'consortium', difficulty: 'confortable', now: '2026-11-30T09:00:00Z' });
for (let g = 0; g < 80; g++) {
  const pend = pendingProposals(c);
  if (pend.some((p) => p.kind === 'player-shortlist')) break;
  for (const p of pend) {
    if (p.kind === 'budget') decide(c, p.id, { action: 'option', optionId: 'ambitieux' });
    else if (p.kind === 'staff-renewal') decide(c, p.id, { action: 'accept' });
    else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options.at(-1)!.id });
    else decide(c, p.id, { action: 'refuse' });
  }
  for (const m of c.inbox) if (m.blocking && !pendingProposals(c).length) m.blocking = false;
  advance(c, { kind: 'day' });
}
return c;
}
// Premier club de la liste dont le DS présente au moins trois candidats.
for (const id of ['mechelen', 'gent', 'genk', 'antwerp', 'standard', 'westerlo', 'charleroi', 'oh-leuven']) {
  let c;
  try { c = play(id); } catch { continue; }
  const sl = pendingProposals(c).find((p) => p.kind === 'player-shortlist');
  console.log(id, c.world.currentDate, sl ? `${sl.title}, ${sl.options.length - 1} candidat(s)` : 'aucun dossier');
  if (sl && sl.options.length >= 4) { writeFileSync('apps/web/e2e/demo/bel-mercato-dossier.json', JSON.stringify(c)); break; }
}
