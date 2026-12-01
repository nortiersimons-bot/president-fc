/**
 * Lot G : partie de démonstration pour le parcours tr-monde. Président de Westerlo, deux saisons jouées avec les
 * décisions du staff (rachats, changements d'entraîneur, départs : ce que le monde produit de lui-même), arrêt en
 * octobre de la troisième saison. Usage :
 * node --experimental-strip-types --no-warnings scripts/demo-monde.ts ../../apps/web/e2e/demo/bel-monde.json
 */
import { writeFileSync } from 'node:fs';
import { advance, closeSeason, createCareerWorld, newCareer, pendingDecisions } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { simOf } from '../src/sim/core.ts';
import { decideDossier, staffPick } from '../src/sim/engine.ts';
import { chooseDilemma, pendingDilemmas } from '../src/dilemmas.ts';
import { answerSurprise, pendingSurprise } from '../src/surprises.ts';
import { alumniView, divisionHistory, rivalBoard, worldScope } from '../src/worldView.ts';

const until = process.argv[3] ?? '2028-10-15';
const c = newCareer({ world: createCareerWorld('demo-monde'), clubId: 'westerlo', presidentName: 'Démo', now: '2026-11-29T00:00:00Z' });
while (c.world.currentDate < until && c.phase !== 'ended') {
  if (c.phase === 'season-end') { closeSeason(c); continue; }
  advance(c, { kind: 'day' });
  for (const d of simOf(c).dossiers.filter((x) => x.status === 'ouvert' && !x.routedToStaff)) {
    if (decideDossier(c, d.id, staffPick(c, d))) decideDossier(c, d.id, d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
  }
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  for (const d of pendingDilemmas(c)) chooseDilemma(c, d.id, d.options.at(-1)!.id);
  const s = pendingSurprise(c);
  if (s) answerSurprise(c, s.options.at(-1)!.id);
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
}
const board = rivalBoard(c);
for (const r of board) console.error(r.position, r.short, '|', r.owner, '|', r.coach?.name, r.coach?.since, '|', r.model, r.risk, '| sal', r.wageRank, 'eff', r.squadRank, '|', r.trajectory.map((t) => `${t.year}:${t.division[0]}${t.position}`).join(' '), '|', r.moves.length);
console.error('moves exemple', board.find((r) => r.moves.length > 2)?.moves);
const al = alumniView(c);
console.error('anciens', al.length, al.slice(0, 6).map((a) => `${a.name} ${a.how} -> ${a.to} | ${a.now} | ${a.past.map((l) => `${l.season}:${l.clubName}:${l.minutes}`).join(' ')}`));
console.error(divisionHistory(c));
console.error(worldScope(c));
writeFileSync(process.argv[2] ?? 'bel-monde.json', JSON.stringify(c));
