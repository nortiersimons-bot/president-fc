/**
 * Reprise 0.67 · étape 2 : démonstrateur de carrière. Joue N jours avec un président qui tranche ses dossiers comme
 * le lui conseille le responsable concerné, et mesure ce que le cahier exige d'une partie de 90 jours :
 * au moins trois dossiers de sujets différents, une initiative autonome d'un personnage, une décision déléguée,
 * un effet différé appliqué et une action d'un club rival. Sert au test et au script de compte rendu.
 */
import { advance, pendingDecisions, type Career } from '../career.ts';
import { chooseDilemma, pendingDilemmas } from '../dilemmas.ts';
import { decide, pendingProposals } from '../staff/president.ts';
import { answerSurprise, pendingSurprise } from '../surprises.ts';
import { simOf, type JournalEntry } from './core.ts';
import { decideDossier, staffPick } from './engine.ts';

export interface DemoReport {
  days: number;
  from: string;
  to: string;
  /** Sujets des dossiers présentés au président (un par sujet). */
  dossierKinds: string[];
  dossiersShown: number;
  /** Dilemmes, imprévus et propositions chiffrées du staff vus pendant la partie. */
  dilemmas: number;
  surprises: number;
  proposals: number;
  delegated: number;
  initiatives: JournalEntry[];
  delayedEffects: number;
  rivalActions: JournalEntry[];
  /** Entrées majeures du journal, dans l'ordre, pour le compte rendu. */
  story: JournalEntry[];
}

const RIVAL_KINDS = new Set(['rachat', 'entraineur-ailleurs', 'transfert-ailleurs', 'rival-reaction']);

export function playDemo(c: Career, days = 90): DemoReport {
  const from = c.world.currentDate;
  const s0 = simOf(c);
  const firstJournal = s0.nextJournalId;
  const firstDossier = s0.nextDossierId;
  let n = 0;
  const doneFx = new Set<number>();
  const seen = { dilemmas: new Set<string>(), surprises: new Set<string>(), proposals: new Set<string>() };
  for (; n < days && c.phase === 'season'; n++) {
    advance(c, { kind: 'day' });
    const s = simOf(c);
    for (const e of s.effects) if (e.done) doneFx.add(e.id);
    for (const d of s.dossiers.filter((x) => x.status === 'ouvert' && !x.routedToStaff)) {
      // Le président suit le responsable du dossier ; si l'option demande un créneau d'agenda pris, la plus sobre.
      if (decideDossier(c, d.id, staffPick(c, d))) decideDossier(c, d.id, d.options.find((o) => !o.actions.some((a) => a.kind === 'slot'))!.id);
    }
    for (const x of pendingDilemmas(c)) { seen.dilemmas.add(x.id); chooseDilemma(c, x.id, x.options.at(-1)!.id); }
    const sur = pendingSurprise(c);
    if (sur) { seen.surprises.add(String(sur.id)); answerSurprise(c, sur.options.at(-1)!.id); }
    for (const p of pendingProposals(c)) seen.proposals.add(p.id);
    for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
    for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
  }
  const s = simOf(c);
  const dossiers = s.dossiers.filter((d) => d.id >= firstDossier);
  const shown = dossiers.filter((d) => !d.routedToStaff);
  const journal = s.journal.filter((e) => e.id >= firstJournal);
  return {
    days: n, from, to: c.world.currentDate,
    dossierKinds: [...new Set(shown.map((d) => d.kind))],
    dossiersShown: shown.length,
    dilemmas: seen.dilemmas.size, surprises: seen.surprises.size, proposals: seen.proposals.size,
    delegated: dossiers.filter((d) => d.routedToStaff || d.status === 'expire').length + journal.filter((e) => e.by === 'delegue').length,
    initiatives: journal.filter((e) => e.by === 'initiative'),
    delayedEffects: doneFx.size,
    rivalActions: journal.filter((e) => RIVAL_KINDS.has(e.kind)),
    story: journal.filter((e) => e.major),
  };
}
