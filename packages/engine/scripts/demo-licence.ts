/**
 * Lot F : partie de démonstration pour le parcours tr-licence. Propriétaire de Westerlo, saison jouée jusqu'en
 * avril 2027 avec les décisions du staff ; une échéance de transfert de 6 M€ tombe le 18 avril et crée des dettes
 * échues à six jours de la décision de la Commission des licences. Usage :
 * node --experimental-strip-types --no-warnings scripts/demo-licence.ts ../../apps/web/e2e/demo/bel-licence.json
 */
import { writeFileSync } from 'node:fs';
import { advance, createCareerWorld, newCareer, pendingDecisions } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { simOf } from '../src/sim/core.ts';
import { decideDossier, staffPick } from '../src/sim/engine.ts';
import { chooseDilemma, pendingDilemmas } from '../src/dilemmas.ts';
import { answerSurprise, pendingSurprise } from '../src/surprises.ts';
import { becomeOwner } from '../src/owner.ts';
import { cents } from '../src/money.ts';
import { licencePlan } from '../src/licencePlan.ts';

const c = newCareer({ world: createCareerWorld('demo-licence'), clubId: 'westerlo', presidentName: 'Démo', now: '2026-11-29T00:00:00Z' });
becomeOwner(c, { profile: 'financier', route: 'rachat', difficulty: 'aise', name: 'Démo' });
let added = false;
while (c.world.currentDate < '2027-04-19' && c.phase === 'season') {
  if (!added && c.world.currentDate >= '2027-04-01') {
    c.world.finance[c.clubId]!.payables.push({ date: '2027-04-18', amount: cents(6_000_000_00), label: 'Échéance de transfert (achat de la saison passée)' });
    added = true;
  }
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
const p = licencePlan(c);
console.error(c.world.currentDate, p.risk, p.verdict, p.options.map((o) => `${o.id}:${o.available}`).join(' '));
writeFileSync(process.argv[2] ?? 'bel-licence.json', JSON.stringify(c));
