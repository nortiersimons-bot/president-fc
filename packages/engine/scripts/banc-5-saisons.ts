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
import { acceptInvestorOffer, distributable, isOwnerMode, ownerState, payDividend, personalReserve, putClubForSale, sellAsset, stakePct, wealth } from '../src/owner.ts';
import { shareholdingOf } from '../src/shareholding.ts';
import { applyLicenceOption, licencePlan } from '../src/licencePlan.ts';
import { alumniView, trajectoryOf } from '../src/worldView.ts';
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
  /** Lot G : flux personnels du propriétaire par poste (M€), sur toute la partie. */
  ownerFlows?: Record<string, number>;
  /** Lot G : ce que le monde a fait pendant la partie. */
  world: { takeovers: number; coachChanges: number; modelChanges: number; promoted: number; relegated: number; champions: string[]; licenceRefused: string[]; myTrajectory: string; alumni: number; alumniFollowed: number };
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

/**
 * Lot G : le propriétaire automatique lit aussi l'alerte du briefing sur ses liquidités personnelles (moins de six
 * mois de train de vie et d'échéances), comme un joueur. Il se verse d'abord un dividende si le club en a les moyens
 * (jamais au-delà de ce que la licence permet), puis, sous trois mois, met le club en vente et accepte une offre de
 * rachat. Il n'emprunte pas à titre personnel. Renvoie une ligne d'histoire, ou null.
 */
function ownerCare(c: Career): string | null {
  if (c.phase === 'ended' || !isOwnerMode(c)) return null;
  const o = ownerState(c);
  if (o.sold) return null;
  const wv = wealth(c);
  if (!(wv.runwayMonths < 6)) return null;
  const monthly = personalReserve(c) / 24;
  const want = Math.max(0, monthly * 12 - o.cash);
  const max = distributable(c).amount;
  if (max > 0 && want > 0) {
    const pct = stakePct(o) || 1;
    const euros = Math.floor(Math.min(max, want / pct) / 100 / 100_000) * 100_000;
    if (euros >= 100_000) { try { payDividend(c, euros); return `${c.world.currentDate} · dividende de ${euros / 1e6} M€ pour couvrir les échéances personnelles`; } catch { /* refusé */ } }
  }
  if (wealth(c).runwayMonths < 3 && stakePct(o) > 0.5) {
    if (!o.forSale) { try { putClubForSale(c); return `${c.world.currentDate} · club mis en vente (liquidités personnelles sous trois mois)`; } catch { /* */ } }
    const off = shareholdingOf(c).offers.filter((x) => x.status === 'pending' && x.kind !== 'minoritaire' && x.euros > 0).sort((a, b) => b.euros - a.euros)[0];
    if (off) { try { acceptInvestorOffer(c, off.id); return `${c.world.currentDate} · club vendu ${off.euros / 1e6} M€`; } catch { /* */ } }
  }
  return null;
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
  const coachesAtStart = new Map(Object.values(c.world.clubs).map((cl) => [cl.id, cl.staffIds.COACH]));
  const flows: Record<string, number> = {};
  let lastTx: unknown = isOwnerMode(c) ? ownerState(c).tx[0] : undefined;
  const trackOwnerFlows = () => {
    if (!isOwnerMode(c)) return;
    const tx = ownerState(c).tx;
    for (const t of tx) {
      if (t === lastTx) break;
      if (t.holding) continue;
      const key = t.label.replace(/\s*\(.*\)$/, '').replace(/ : .*$/, '').replace(/\d+/g, '#');
      flows[key] = (flows[key] ?? 0) + t.amount;
    }
    lastTx = tx[0];
  };
  for (let s = 0; s < SEASONS && c.phase !== 'ended'; s++) {
    const year = c.season.year;
    let crisisDays = 0, injected = 0;
    const titles = new Map<string, number>();
    const kinds = new Set<string>();
    let dossiers = 0;
    while (c.phase === 'season') {
      advance(c, { kind: 'day' });
      trackOwnerFlows();
      if (overdueDebts(c.world.finance[c.clubId]!) > 0) crisisDays++;
      if (c.world.currentDate.endsWith('-01') || c.world.currentDate.endsWith('-15')) {
        injected += licenceRescue(c);
        const care = ownerCare(c);
        if (care) story.push(care);
      }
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
  const al = alumniView(c);
  const world: Run['world'] = {
    takeovers: (c.world.takeovers ?? []).length,
    coachChanges: Object.values(c.world.clubs).filter((cl) => coachesAtStart.has(cl.id) && coachesAtStart.get(cl.id) !== cl.staffIds.COACH).length,
    modelChanges: Object.keys(c.world.clubs).filter((id) => clubModelOf(c.world, id).model !== modelsAtStart.get(id)).length,
    promoted: c.history.reduce((a, h) => a + h.promoted.length, 0),
    relegated: c.history.reduce((a, h) => a + h.relegated.length, 0),
    champions: c.history.map((h) => c.world.clubs[h.champions.D1 ?? '']?.shortName ?? '?'),
    licenceRefused: c.history.flatMap((h) => (h.licenceRefused ?? []).map((id) => `${c.world.clubs[id]?.shortName ?? id} ${h.year}`)),
    myTrajectory: trajectoryOf(c, c.clubId).map((t) => `${t.division.startsWith('Jupiler') ? 'D1' : 'D2'}:${t.position}`).join(' '),
    alumni: al.length, alumniFollowed: al.filter((a) => a.followed).length,
  };
  return {
    world,
    ...(isOwnerMode(c) || Object.keys(flows).length ? { ownerFlows: Object.fromEntries(Object.entries(flows).map(([k, v]) => [k, M(v)]).sort((a, b) => (a[1] as number) - (b[1] as number))) } : {}),
    seed, scenario, club, ...(c.ended ? { ended: `${c.ended.date} : ${c.ended.reason}` } : {}), seasons, rival,
    modelChanges: Object.keys(c.world.clubs).filter((id) => clubModelOf(c.world, id).model !== modelsAtStart.get(id)).length,
    coachChangesDiv: rival['entraineur-ailleurs'] ?? 0,
    linkageClub: Math.round(journalLinkage(c, true).share * 100), linkageAll: Math.round(journalLinkage(c).share * 100),
    story,
  };
}

const runs: Run[] = [];
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map(Number)) : null;
for (let i = 0; i < SEEDS; i++) {
  if (ONLY && !ONLY.has(i)) continue;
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
  const w = r.world;
  console.log(`monde : ${w.takeovers} rachats, ${w.coachChanges} clubs ont changé d'entraîneur, ${w.modelChanges} de modèle, ${w.promoted} montées, ${w.relegated} descentes · champions ${w.champions.join(', ')} · licences refusées ${w.licenceRefused.join(', ') || 'aucune'} · club ${w.myTrajectory} · anciens ${w.alumni} (dont ${w.alumniFollowed} suivis)`);
  if (r.ownerFlows) console.log(`flux du propriétaire (M€) : ${Object.entries(r.ownerFlows).filter(([, v]) => Math.abs(v) >= 0.05).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
}
// Lot G : analyse par cause, d'une graine à l'autre.
const champs = new Map<string, number>();
for (const r of runs) for (const ch of r.world.champions) champs.set(ch, (champs.get(ch) ?? 0) + 1);
console.log(`\n## Sur ${runs.length} parties`);
console.log(`champions différents : ${champs.size} (${[...champs].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')})`);
const refusedAll = runs.flatMap((r) => r.world.licenceRefused);
console.log(`licences refusées dans le monde : ${refusedAll.length} en ${runs.reduce((a, r) => a + r.world.champions.length, 0)} saisons (${refusedAll.join(', ')})`);
console.log(`par partie, en moyenne : ${(runs.reduce((a, r) => a + r.world.takeovers, 0) / runs.length).toFixed(1)} rachats, ${(runs.reduce((a, r) => a + r.world.coachChanges, 0) / runs.length).toFixed(1)} clubs ayant changé d'entraîneur, ${(runs.reduce((a, r) => a + r.world.modelChanges, 0) / runs.length).toFixed(1)} changements de modèle, ${(runs.reduce((a, r) => a + r.world.alumni, 0) / runs.length).toFixed(1)} anciens joueurs`);
for (const r of runs.filter((x) => x.ended)) console.log(`fin anticipée ${r.seed} (${r.scenario}, ${r.club}) : ${r.ended!.slice(0, 140)}${r.ownerFlows ? ` · plus grosses sorties : ${Object.entries(r.ownerFlows).slice(0, 4).map(([k, v]) => `${k} ${v}`).join(' · ')}` : ''}`);
