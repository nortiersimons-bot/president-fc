/**
 * Reprise 0.67 · étape 4 : banc d'équilibrage sur cinq saisons.
 * Usage : node --experimental-strip-types --no-warnings scripts/banc-5-saisons.ts [graines=10] [saisons=5] [sortie.json]
 *
 * Une partie par graine, en faisant tourner les huit scénarios de départ. Le président automatique suit l'avis du
 * responsable dans les dossiers, prend l'option la plus sobre dans les dilemmes et les imprévus, et accepte les
 * propositions chiffrées du staff. Le 1er et le 15 du mois, il lit le plan de licence du DAF et applique sa
 * recommandation (lot F), en mobilisant son patrimoine s'il est propriétaire. Mesures par saison : classement face à l'objectif, trésorerie, fonds propres, fortune, apports,
 * jours de crise, ventes, dossiers (sujets distincts, titres répétés), actions des rivaux et monde.
 */
import { writeFileSync } from 'node:fs';
import { advance, closeSeason, createCareerWorld, myLeaguePosition, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { journalLinkage, simOf } from '../src/sim/core.ts';
import { decideDossier, staffPick } from '../src/sim/engine.ts';
import { chooseDilemma, pendingDilemmas } from '../src/dilemmas.ts';
import { answerSurprise, pendingSurprise } from '../src/surprises.ts';
import { boardOf } from '../src/board.ts';
import { balanceSheet, overdueDebts } from '../src/finance/ledger.ts';
import { isOwnerMode, ownerState, sellAsset, wealth } from '../src/owner.ts';
import { applyLicenceOption, licencePlan } from '../src/licencePlan.ts';
import { ASSET_CLASSES } from '../src/owner.ts';
import { clubModelOf } from '../src/clubModels.ts';
import { START_SCENARIOS, newScenarioCareer, scenarioCandidates, type StartScenarioId } from '../src/startScenarios.ts';

const SEEDS = Number(process.argv[2] ?? 10);
const SEASONS = Number(process.argv[3] ?? 5);
const OUT = process.argv[4];
const SCEN = Object.keys(START_SCENARIOS) as StartScenarioId[];
const M = (cents: number) => Math.round(cents / 1e6) / 100;

interface Season {
  year: number; position: number | null; objective: number | null; division: string; cashM: number; equityM: number;
  wealthM: number | null; injectedM: number; crisisDays: number; salesM: number; dossiers: number; kinds: number;
  repeatedTitles: number; inOffice: boolean;
}
interface Run {
  seed: string; scenario: StartScenarioId; club: string; ended?: string; seasons: Season[];
  rival: Record<string, number>; modelChanges: number; coachChangesDiv: number; linkageClub: number; linkageAll: number;
  story: string[];
}

/**
 * Lot F : le président automatique lit le plan de licence du DAF, comme un joueur. Propriétaire : s'il manque des
 * liquidités pour l'option recommandée, il vend ses actifs liquides (il n'emprunte pas à titre personnel), puis
 * applique la recommandation. Président salarié : il applique la recommandation (apport demandé à
 * l'actionnaire, crédit, vente). Renvoie l'argent apporté par le propriétaire (centimes).
 */
function licenceRescue(c: Career): number {
  if (c.phase === 'ended') return 0;
  let plan = licencePlan(c);
  if (plan.risk !== 'points' && plan.risk !== 'refus') return 0;
  const owner = isOwnerMode(c);
  if (owner) {
    const o = ownerState(c);
    const need = Math.max(plan.cashNeed, plan.equityNeed) + (plan.owner?.reserve ?? 0);
    for (const a of [...o.assets].filter((x) => ASSET_CLASSES[x.kind].saleDays <= 3).sort((x, y) => y.value - x.value)) {
      if (o.cash >= need) break;
      try { sellAsset(c, a.id); } catch { /* actif invendable : on continue */ }
    }
    plan = licencePlan(c);
  }
  const id = plan.daf.recommends;
  if (!id) return 0;
  const before = owner ? ownerState(c).cash : 0;
  try { applyLicenceOption(c, id); } catch { return 0; }
  return owner ? Math.max(0, before - ownerState(c).cash) : 0;
}

function runOne(i: number): Run {
  const seed = `cinq-${i + 1}`;
  const scenario = SCEN[i % SCEN.length]!;
  const w = createCareerWorld(seed);
  const cands = scenarioCandidates(w, scenario);
  const club = cands[Math.floor(i / SCEN.length) % cands.length]!.club.id;
  const c: Career = newScenarioCareer({ world: w, scenario, clubId: club, name: 'Banc', now: '2026-11-29T00:00:00Z' });
  const seasons: Season[] = [];
  const story: string[] = [];
  const div = () => c.world.clubs[c.clubId]!.divisionId;
  const modelsAtStart = new Map(Object.keys(c.world.clubs).map((id) => [id, clubModelOf(c.world, id).model]));
  for (let s = 0; s < SEASONS && c.phase !== 'ended'; s++) {
    const year = c.season.year;
    let crisisDays = 0, injected = 0;
    const titles = new Map<string, number>();
    const kinds = new Set<string>();
    let dossiers = 0;
    while (c.phase === 'season') {
      advance(c, { kind: 'day' });
      if (overdueDebts(c.world.finance[c.clubId]!) > 0) crisisDays++;
      if (c.world.currentDate.endsWith('-01') || c.world.currentDate.endsWith('-15')) injected += licenceRescue(c);
      for (const d of simOf(c).dossiers.filter((x) => x.status === 'ouvert' && !x.routedToStaff)) {
        dossiers++; kinds.add(d.kind); titles.set(d.title, (titles.get(d.title) ?? 0) + 1);
        if (decideDossier(c, d.id, staffPick(c, d))) decideDossier(c, d.id, d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
      }
      for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      for (const d of pendingDilemmas(c)) chooseDilemma(c, d.id, d.options.at(-1)!.id);
      const sur = pendingSurprise(c);
      if (sur) answerSurprise(c, sur.options.at(-1)!.id);
      for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
    }
    const f = c.world.finance[c.clubId]!;
    const sales = (c.world.ledger[c.clubId] ?? []).filter((t) => t.category === 'transfer-sale').reduce((a, t) => a + t.pnl, 0);
    const pos = c.phase === 'season-end' ? myLeaguePosition(c) : null;
    seasons.push({
      year, position: pos, objective: c.board ? boardOf(c).objective.position : null, division: div(),
      cashM: M(f.cash), equityM: M(balanceSheet(f).equity), wealthM: isOwnerMode(c) ? M(wealth(c).net) : null,
      injectedM: M(injected), crisisDays, salesM: M(sales), dossiers, kinds: kinds.size,
      repeatedTitles: [...titles.values()].filter((n) => n > 1).length, inOffice: c.phase !== 'ended',
    });
    if (c.phase === 'season-end') closeSeason(c);
  }
  const j = simOf(c).journal;
  const rival: Record<string, number> = {};
  for (const e of j) if (['rachat', 'rival-reaction', 'entraineur-ailleurs', 'transfert-ailleurs'].includes(e.kind)) rival[e.kind] = (rival[e.kind] ?? 0) + 1;
  for (const d of simOf(c).dossiers) if (d.kind === 'debauchage') rival.debauchage = (rival.debauchage ?? 0) + 1;
  for (const e of j.filter((x) => x.major)) story.push(`${e.date} · ${e.title}`);
  return {
    seed, scenario, club, ...(c.ended ? { ended: `${c.ended.date} : ${c.ended.reason}` } : {}), seasons, rival,
    modelChanges: Object.keys(c.world.clubs).filter((id) => clubModelOf(c.world, id).model !== modelsAtStart.get(id)).length,
    coachChangesDiv: rival['entraineur-ailleurs'] ?? 0,
    linkageClub: Math.round(journalLinkage(c, true).share * 100), linkageAll: Math.round(journalLinkage(c).share * 100),
    story,
  };
}

const runs: Run[] = [];
for (let i = 0; i < SEEDS; i++) {
  const t = Date.now();
  const r = runOne(i);
  runs.push(r);
  process.stderr.write(`${r.seed} ${r.scenario} ${r.club} : ${r.seasons.filter((s) => s.inOffice).length}/${SEASONS} saisons en place${r.ended ? ` (${r.ended.slice(0, 90)})` : ''} · ${Math.round((Date.now() - t) / 1000)} s\n`);
  if (OUT) writeFileSync(OUT, JSON.stringify(runs, null, 1));
}
for (const r of runs) {
  console.log(`\n## ${r.seed} · ${r.scenario} · ${r.club}${r.ended ? ` · FIN ${r.ended.slice(0, 120)}` : ''}`);
  console.log('saison | div | classement/objectif | tréso M€ | FP M€ | fortune M€ | apports M€ | jours crise | ventes M€ | dossiers (sujets, titres répétés)');
  for (const s of r.seasons) console.log(`${s.year} | ${s.division} | ${s.position ?? '-'}/${s.objective ?? '-'} | ${s.cashM} | ${s.equityM} | ${s.wealthM ?? '-'} | ${s.injectedM} | ${s.crisisDays} | ${s.salesM} | ${s.dossiers} (${s.kinds}, ${s.repeatedTitles})`);
  console.log(`rivaux : ${JSON.stringify(r.rival)} · modèles changés : ${r.modelChanges} · faits du club reliés : ${r.linkageClub} % (journal entier ${r.linkageAll} %)`);
}
