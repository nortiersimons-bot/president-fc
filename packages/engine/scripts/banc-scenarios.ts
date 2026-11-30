/**
 * Reprise 0.67 · lot 1 : banc des scénarios de départ. Chaque scénario est joué sur plusieurs graines et plusieurs
 * saisons par le même président automatique (il suit l'avis du responsable concerné, prend l'option la plus sobre
 * pour les dilemmes et les imprévus). Mesures à 12, 24 et 36 mois : trésorerie, fonds propres, classement face à
 * l'objectif, président encore en place, apports et événements. But : vérifier que les scénarios restent différents.
 *
 * Usage : node --experimental-strip-types --no-warnings scripts/banc-scenarios.ts [graines=10] [saisons=3] [scénarios=tous] [sortie.json]
 */
import { writeFileSync } from 'node:fs';
import { advance, closeSeason, createCareerWorld, myLeaguePosition, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { simOf } from '../src/sim/core.ts';
import { decideDossier, staffPick } from '../src/sim/engine.ts';
import { chooseDilemma, pendingDilemmas } from '../src/dilemmas.ts';
import { answerSurprise, pendingSurprise } from '../src/surprises.ts';
import { boardOf } from '../src/board.ts';
import { balanceSheet, overdueDebts } from '../src/finance/ledger.ts';
import { isOwnerMode, wealth } from '../src/owner.ts';
import { START_SCENARIOS, newScenarioCareer, scenarioCandidates, type StartScenarioId } from '../src/startScenarios.ts';

const SEEDS = Number(process.argv[2] ?? 10);
const SEASONS = Number(process.argv[3] ?? 3);
const ONLY = process.argv[4] && process.argv[4] !== 'tous' ? process.argv[4].split(',') as StartScenarioId[] : (Object.keys(START_SCENARIOS) as StartScenarioId[]);
const OUT = process.argv[5];

interface Snapshot { month: number; cashM: number; equityM: number; wealthM: number | null; inOffice: boolean; position: number | null; objective: number | null }
interface Run { scenario: StartScenarioId; seed: string; club: string; ended?: string; snaps: Snapshot[]; crisisDays: number; decisions: number; majorKinds: Record<string, number>; capitalM: number }

const M = (cents: number) => Math.round(cents / 1e6) / 100; // en millions d'euros

function runOne(scenario: StartScenarioId, i: number): Run {
  const seed = `scenario-${i + 1}`;
  const w = createCareerWorld(seed);
  const cands = scenarioCandidates(w, scenario);
  const club = cands[i % cands.length]!.club.id;
  const c: Career = newScenarioCareer({ world: w, scenario, clubId: club, name: 'Banc', now: '2026-11-29T00:00:00Z' });
  const snaps: Snapshot[] = [];
  const seen = new Set<string>();
  let crisisDays = 0, days = 0, lastPos: number | null = null;
  const snap = (month: number) => {
    const f = c.world.finance[c.clubId]!;
    snaps.push({
      month, cashM: M(f.cash), equityM: M(balanceSheet(f).equity),
      wealthM: isOwnerMode(c) ? M(wealth(c).net) : null,
      inOffice: c.phase !== 'ended', position: lastPos, objective: c.board ? boardOf(c).objective.position : null,
    });
  };
  for (let s = 0; s < SEASONS && c.phase !== 'ended'; s++) {
    while (c.phase === 'season') {
      advance(c, { kind: 'day' });
      days++;
      if (overdueDebts(c.world.finance[c.clubId]!) > 0) crisisDays++;
      for (const d of simOf(c).dossiers.filter((x) => x.status === 'ouvert' && !x.routedToStaff)) {
        seen.add(`d${d.id}`);
        if (decideDossier(c, d.id, staffPick(c, d))) decideDossier(c, d.id, d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
      }
      for (const p of pendingProposals(c)) { seen.add(`p${p.id}`); decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' }); }
      for (const d of pendingDilemmas(c)) { seen.add(`x${d.id}`); chooseDilemma(c, d.id, d.options.at(-1)!.id); }
      const sur = pendingSurprise(c);
      if (sur) { seen.add(`s${sur.id}`); answerSurprise(c, sur.options.at(-1)!.id); }
      for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
      if (c.phase === 'ended') break;
    }
    if (c.phase === 'season-end') {
      lastPos = myLeaguePosition(c);
      snap((s + 1) * 12);
      closeSeason(c);
    }
  }
  while (snaps.length < SEASONS) snap((snaps.length + 1) * 12);
  const sim = simOf(c);
  const majorKinds: Record<string, number> = {};
  for (const e of sim.journal) if (e.major) majorKinds[e.kind] = (majorKinds[e.kind] ?? 0) + 1;
  const capital = (c.world.ledger[c.clubId] ?? []).filter((t) => t.category === 'capital').reduce((a, t) => a + t.cash, 0);
  return { scenario, seed, club, ...(c.ended ? { ended: c.ended.reason } : {}), snaps, crisisDays, decisions: Math.round((seen.size / Math.max(1, days / 30.4)) * 10) / 10, majorKinds, capitalM: M(capital) };
}

const runs: Run[] = [];
for (const sc of ONLY) for (let i = 0; i < SEEDS; i++) {
  const r = runOne(sc, i);
  runs.push(r);
  console.error(`${sc} ${r.seed} ${r.club} : ${r.snaps.filter((s) => s.inOffice).length} saison(s) en place${r.ended ? `, fin : ${r.ended}` : ''}`);
}
const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
const summary = ONLY.map((sc) => {
  const rs = runs.filter((r) => r.scenario === sc);
  const at = (k: number) => rs.map((r) => r.snaps[k]!).filter(Boolean);
  return {
    scenario: sc, clubs: [...new Set(rs.map((r) => r.club))].join(' '),
    ...Object.fromEntries([0, 1, 2].slice(0, SEASONS).map((k) => [`m${(k + 1) * 12}`, {
      enPlace: `${at(k).filter((s) => s.inOffice).length}/${rs.length}`,
      tresoM: mean(at(k).map((s) => s.cashM)), fondsPropresM: mean(at(k).map((s) => s.equityM)),
      fortuneM: mean(at(k).flatMap((s) => (s.wealthM === null ? [] : [s.wealthM]))),
      ecartObjectif: mean(at(k).flatMap((s) => (s.position !== null && s.objective !== null ? [s.position - s.objective] : []))),
    }])),
    joursDeCrise: mean(rs.map((r) => r.crisisDays)), decisionsParMois: mean(rs.map((r) => r.decisions)), apportsM: mean(rs.map((r) => r.capitalM)),
    fins: rs.flatMap((r) => (r.ended ? [r.ended] : [])),
  };
});
if (OUT) writeFileSync(OUT, JSON.stringify({ summary, runs }, null, 1));
console.log(JSON.stringify(summary, null, 1));
