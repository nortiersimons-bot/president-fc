// Aperçu des scénarios de départ : clubs candidats et aperçu de difficulté du premier candidat (lot 1).
import { createCareerWorld } from '../src/career.ts';
import { boardOf } from '../src/board.ts';
import { availableScenarios, difficultyPreview, newScenarioCareer, scenarioCandidates, START_SCENARIOS, type StartScenarioId } from '../src/startScenarios.ts';

const w0 = createCareerWorld(1);
console.log('Jouables :', availableScenarios(w0).map((s) => s.id).join(', '));
for (const id of Object.keys(START_SCENARIOS) as StartScenarioId[]) {
  const cands = scenarioCandidates(createCareerWorld(1), id);
  console.log(`\n## ${START_SCENARIOS[id].label} : ${cands.map((e) => e.club.id).join(', ')}`);
  if (!cands.length) continue;
  const c = newScenarioCareer({ world: createCareerWorld(1), scenario: id, clubId: cands[0]!.club.id, name: 'Test', now: '2026-11-29T00:00:00Z' });
  if (c.board) console.log('Objectif :', boardOf(c).objective.label);
  for (const l of difficultyPreview(c)) console.log(`- [${l.level}] ${l.topic} : ${l.text}`);
}
