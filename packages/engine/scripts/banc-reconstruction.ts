/**
 * Reconstruction · Lot H : banc d'équilibrage. Plusieurs graines, plusieurs saisons, un président automatique qui
 * suit l'avis du responsable concerné (comme un président qui délègue raisonnablement), et des mesures :
 * décisions difficiles par mois, survie du président, classement face à l'objectif, crises, rachats, progression
 * des jeunes, part des dossiers tranchés par le staff.
 *
 * Profil du président automatique : BOT=prudent refuse les dépenses proposées (par défaut, il dit oui).
 * Usage : node --experimental-strip-types --no-warnings scripts/banc-reconstruction.ts [graines=10] [saisons=5] [implication=seuils] [sortie.json]
 */
import { writeFileSync } from 'node:fs';
import { advance, closeSeason, createCareerWorld, myLeaguePosition, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import { simOf } from '../src/sim/core.ts';
import { decideDossier } from '../src/sim/engine.ts';
import { chooseDilemma, pendingDilemmas } from '../src/dilemmas.ts';
import { answerSurprise, pendingSurprise } from '../src/surprises.ts';
import { boardOf } from '../src/board.ts';
import { overdueDebts } from '../src/finance/ledger.ts';
import { ROLE_LABEL } from '../src/staff/staff.ts';

const SEEDS = Number(process.argv[2] ?? 10);
const SEASONS = Number(process.argv[3] ?? 5);
const INV = (process.argv[4] ?? 'seuils') as 'quotidien' | 'seuils' | 'stratege';
const OUT = process.argv[5];
const PRUDENT = process.env.BOT === 'prudent';
/** Clubs de profils différents (grand, moyen, petit, formateur, fragile). */
const CLUBS = ['standard', 'genk', 'westerlo', 'mechelen', 'cercle-brugge'];

interface Run {
  seed: string; club: string; involvement: string; seasons: number; months: number; ended?: string;
  hard: { dossiers: number; dilemmes: number; propositions: number; imprevus: number; total: number; parMois: number };
  rdv: number; routed: number; expired: number; byKind: Record<string, number>;
  positions: { season: number; position: number; objective: number }[];
  crisisDays: number; licenceRefused: number; takeovers: number;
  youth: { played: number; bench: number; nPlayed: number; nBench: number };
  journal: { entries: number; withCause: number; initiatives: number };
}

function runOne(seed: string, club: string): Run {
  const c: Career = newCareer({ world: createCareerWorld(seed), clubId: club, presidentName: 'Banc', now: '2026-11-29T00:00:00Z', involvement: INV });
  const seenDil = new Set<string>(), seenProp = new Set<string>(), seenSur = new Set<string>(), seenReq = new Set<string>();
  const positions: Run['positions'] = [];
  let days = 0, crisisDays = 0, licenceRefused = 0;
  for (let s = 0; s < SEASONS && c.phase !== 'ended'; s++) {
    while (c.phase === 'season') {
      advance(c, { kind: 'day' });
      days++;
      if (overdueDebts(c.world.finance[c.clubId]!) > 0) crisisDays++;
      // Le président suit l'avis du responsable concerné.
      for (const d of simOf(c).dossiers.filter((x) => x.status === 'ouvert' && !x.routedToStaff)) {
        const pick = d.actors.find((a) => a.role === ROLE_LABEL[d.owner])?.optionId ?? d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))?.id ?? d.options[0]!.id;
        if (decideDossier(c, d.id, pick)) decideDossier(c, d.id, d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
      }
      // Profil « prudent » (BOT=prudent) : refuse les propositions de dépense et prend l'option la plus sobre.
      for (const p of pendingProposals(c)) {
        seenProp.add(p.id);
        if (PRUDENT) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options.at(-1)!.id } : { action: 'refuse' });
        else decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
      }
      for (const d of pendingDilemmas(c)) { seenDil.add(d.id); chooseDilemma(c, d.id, (PRUDENT ? d.options.at(-1) : d.options[0])!.id); }
      const sur = pendingSurprise(c);
      if (sur) { seenSur.add(String(sur.id)); answerSurprise(c, (PRUDENT ? sur.options.at(-1) : sur.options[0])!.id); }
      for (const q of c.agenda?.requests ?? []) seenReq.add(String((q as { id: unknown }).id));
      for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
      if (c.phase === 'ended') break;
    }
    if (c.phase === 'season-end') {
      positions.push({ season: c.season.year, position: myLeaguePosition(c), objective: boardOf(c).objective.position });
      if (c.season.licences?.[c.clubId]?.outcome === 'refused') licenceRefused++;
      closeSeason(c);
    }
  }
  const sim = simOf(c);
  const shown = sim.dossiers.filter((d) => !d.routedToStaff);
  const byKind: Record<string, number> = {};
  for (const d of sim.dossiers) byKind[d.kind] = (byKind[d.kind] ?? 0) + 1;
  const months = days / 30.4;
  const total = shown.length + seenDil.size + seenProp.size + seenSur.size;
  // Progression rapportée à la marge (potentiel − niveau) : les jeunes du banc ont souvent plus de marge, la
  // comparaison brute des gains favoriserait le banc à tort.
  const careers = Object.entries(sim.careers ?? {}).filter(([, l]) => l.length >= 2 && l[0]!.ability < 14);
  const delta = (pred: (m: number) => boolean) => careers.filter(([, l]) => pred(l[0]!.minutes)).flatMap(([id, l]) => {
    const gap = (c.world.players[id]?.potential ?? 0) - l[0]!.ability;
    return gap >= 1 ? [(l[1]!.ability - l[0]!.ability) / gap] : [];
  });
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 100) / 100 : 0);
  const played = delta((m) => m >= 1500), bench = delta((m) => m < 300);
  return {
    seed, club, involvement: INV, seasons: positions.length, months: Math.round(months * 10) / 10, ...(c.ended ? { ended: c.ended.reason } : {}),
    hard: { dossiers: shown.length, dilemmes: seenDil.size, propositions: seenProp.size, imprevus: seenSur.size, total, parMois: Math.round((total / Math.max(1, months)) * 10) / 10 },
    rdv: seenReq.size, routed: sim.dossiers.filter((d) => d.routedToStaff).length, expired: sim.dossiers.filter((d) => d.status === 'expire').length, byKind,
    positions, crisisDays, licenceRefused, takeovers: (c.world.takeovers ?? []).length,
    youth: { played: avg(played), bench: avg(bench), nPlayed: played.length, nBench: bench.length },
    journal: { entries: sim.journal.length, withCause: sim.journal.filter((e) => e.causes.length).length, initiatives: sim.journal.filter((e) => e.by === 'initiative').length },
  };
}

const runs: Run[] = [];
for (let i = 0; i < SEEDS; i++) {
  const r = runOne(`equilibrage-${i + 1}`, CLUBS[i % CLUBS.length]!);
  runs.push(r);
  console.error(`${r.seed} ${r.club} : ${r.seasons} saison(s), ${r.hard.parMois} décisions/mois${r.ended ? `, fin : ${r.ended}` : ''}`);
}
const mean = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)) * 100) / 100;
const summary = {
  involvement: INV, seeds: SEEDS, seasonsAsked: SEASONS,
  decisionsParMois: mean(runs.map((r) => r.hard.parMois)),
  survie: `${runs.filter((r) => r.seasons >= SEASONS).length}/${runs.length}`,
  saisonsJouees: mean(runs.map((r) => r.seasons)),
  ecartObjectif: mean(runs.flatMap((r) => r.positions.map((p) => p.position - p.objective))),
  joursDeCrise: mean(runs.map((r) => r.crisisDays)),
  licencesRefusees: runs.reduce((a, r) => a + r.licenceRefused, 0),
  rachatsParSaison: mean(runs.map((r) => r.takeovers / Math.max(1, r.seasons))),
  jeunes: { joue: mean(runs.map((r) => r.youth.played)), banc: mean(runs.map((r) => r.youth.bench)) },
  partStaff: mean(runs.map((r) => (r.routed + r.expired) / Math.max(1, r.hard.dossiers + r.routed))),
  causes: mean(runs.map((r) => r.journal.withCause / Math.max(1, r.journal.entries))),
};
const out = { summary, runs };
if (OUT) writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(summary, null, 1));
