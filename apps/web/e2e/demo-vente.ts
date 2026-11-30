/**
 * Phase 5 : sauvegarde de démonstration avec un dossier de vente ouvert (offre reçue pendant le mercato d'été).
 * Lancer : node --experimental-strip-types apps/web/e2e/demo-vente.ts
 */
import { writeFileSync } from 'node:fs';
import { advance, createCareerWorld, newOwnerCareer, pendingProposals } from '../../../packages/engine/src/index.ts';
import { decide } from '../../../packages/engine/src/staff/president.ts';

for (const id of ['mechelen', 'gent', 'genk', 'westerlo', 'charleroi', 'antwerp']) {
  const c = newOwnerCareer({ world: createCareerWorld('demo-phase5'), clubId: id, name: 'Démo', profile: 'entrepreneur', route: 'consortium', difficulty: 'confortable', now: '2026-11-30T09:00:00Z' });
  let found = false;
  for (let g = 0; g < 75 && !found; g++) {
    for (const p of pendingProposals(c)) {
      if (p.kind === 'player-offer') { found = true; break; }
      if (p.kind === 'budget') decide(c, p.id, { action: 'option', optionId: 'equilibre' });
      else if (p.kind === 'staff-renewal') decide(c, p.id, { action: 'accept' });
      else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options.at(-1)!.id });
      else decide(c, p.id, { action: 'refuse' });
    }
    if (found) break;
    for (const m of c.inbox) if (m.blocking && !pendingProposals(c).length) m.blocking = false;
    advance(c, { kind: 'day' });
  }
  const o = pendingProposals(c).find((p) => p.kind === 'player-offer');
  console.log(id, c.world.currentDate, o ? o.title : 'aucune offre');
  if (o) { writeFileSync('apps/web/e2e/demo/bel-vente.json', JSON.stringify(c)); break; }
}
