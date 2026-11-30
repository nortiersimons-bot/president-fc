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

// Deuxième situation, sans rien poser à la main : début de saison à Genk, le moteur repère un jeune qui joue peu.
{
  const w2 = createCareerWorld('demo-jeune');
  const c2 = newScenarioCareer({ world: w2, scenario: 'formateur', clubId: 'genk', name: 'Démo', now: '2026-11-30T09:00:00Z' });
  let d2;
  for (let g = 0; g < 90 && !d2; g++) {
    for (const p of pendingProposals(c2)) {
      if (p.kind === 'budget') decide(c2, p.id, { action: 'option', optionId: 'equilibre' });
      else if (p.options.length) decide(c2, p.id, { action: 'option', optionId: p.options.at(-1)!.id });
      else decide(c2, p.id, { action: 'refuse' });
    }
    for (const m of c2.inbox) m.blocking = false;
    advance(c2, { kind: 'day' });
    d2 = simOf(c2).dossiers.find((x) => x.kind === 'jeune-temps-de-jeu' && x.status === 'ouvert');
    if (!d2) { const dr = detectAll(c2, (k) => k === 'jeune-temps-de-jeu')[0]; if (dr) { simOf(c2).pacing.shown = 0; d2 = openSimDossier(c2, dr); } }
  }
  if (!d2) throw new Error('pas de jeune');
  for (const m of c2.inbox) m.blocking = false;
  writeFileSync('apps/web/e2e/demo/bel-jeune.json', JSON.stringify(c2));
  console.log('genk', c2.world.currentDate, d2.title);
}
