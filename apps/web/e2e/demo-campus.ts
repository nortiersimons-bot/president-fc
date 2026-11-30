/**
 * Transformation immersive : sauvegarde de la tranche verticale. Partie propriétaire (scénario « formateur »),
 * fin novembre, centre d'entraînement usé : le moteur ouvre son dossier d'usure (détecteur campus-usure).
 * L'usure est posée à la main (30/100) pour que la situation existe dès le chargement ; tout le reste vient du moteur.
 * Lancer : node --experimental-strip-types apps/web/e2e/demo-campus.ts
 */
import { writeFileSync } from 'node:fs';
import { advance, createCareerWorld, newScenarioCareer, pendingProposals, scenarioCandidates, campusOf } from '../../../packages/engine/src/index.ts';
import { decide } from '../../../packages/engine/src/staff/president.ts';
import { detectAll, openSimDossier } from '../../../packages/engine/src/sim/engine.ts';
import { simOf } from '../../../packages/engine/src/sim/core.ts';

const w = createCareerWorld('demo-campus');
const club = scenarioCandidates(w, 'formateur')[0]!.club.id;
const c = newScenarioCareer({ world: w, scenario: 'formateur', clubId: club, name: 'Démo', now: '2026-11-30T09:00:00Z' });
for (let g = 0; g < 30; g++) {
  for (const p of pendingProposals(c)) {
    if (p.kind === 'budget') decide(c, p.id, { action: 'option', optionId: 'equilibre' });
    else if (p.kind === 'staff-renewal') decide(c, p.id, { action: 'accept' });
    else if (p.options.length) decide(c, p.id, { action: 'option', optionId: p.options.at(-1)!.id });
    else decide(c, p.id, { action: 'refuse' });
  }
  for (const m of c.inbox) if (m.blocking && !pendingProposals(c).length) m.blocking = false;
  advance(c, { kind: 'day' });
}
campusOf(c).buildings.find((b) => b.id === 'entrainement')!.state = 30;
const draft = detectAll(c, (k) => k === 'campus-usure')[0];
if (!draft) throw new Error('pas de dossier d’usure');
simOf(c).pacing.shown = 0;
const d = openSimDossier(c, draft);
for (const m of c.inbox) m.blocking = false;
writeFileSync('apps/web/e2e/demo/bel-campus.json', JSON.stringify(c));
console.log(club, c.world.currentDate, d.title, d.owner);
