/**
 * Reconstruction · Noyau de simulation systémique (lot A, docs/reconstruction/architecture.md).
 *
 * - Journal causal : chaque fait marquant a une date, des acteurs, ses causes (ids d'entrées précédentes), les
 *   systèmes touchés et ses effets. On peut remonter « pourquoi ? » d'entrée en entrée.
 * - Effets différés : des données (jamais des fonctions) appliquées à leur échéance et reliées à leur cause.
 * - Dossiers : le format unique d'une décision (situation, personnes et positions, connu / incertain, options avec
 *   coûts, gagnants, perdants, risques et suites, échéance, délégation).
 * - Rythme : budget mensuel d'attention selon le niveau d'implication (choix de Simon, 30/11 : ~10 / ~5 / ~2).
 *
 * Tout est déterministe : à état et graine identiques, mêmes dossiers, mêmes suites.
 */
import type { Career } from '../career.ts';
import type { IsoDate } from '../world/types.ts';
import type { StaffRole } from '../staff/staff.ts';
import type { AgentKind } from '../agents.ts';
import type { ImageGauge, SupporterGroup } from '../finance/image.ts';
import type { Involvement } from '../involvement.ts';

/**
 * Reprise 0.67 (lot 6) : un seul sujet « trésorerie ». Le trou de la saison, le découvert à trois mois et le gel
 * décidé par le DAF partagent cette clé : un seul dossier ouvert à la fois, un seul délai avant le suivant.
 */
export const financeKey = (clubId: string) => `tresorerie:${clubId}`;

export type Certainty = 'fait' | 'estimation' | 'rumeur' | 'projection';
export type SystemTag = 'sport' | 'effectif' | 'finances' | 'staff' | 'conseil' | 'supporters' | 'image' | 'mercato' | 'formation' | 'monde' | 'stade' | 'presse' | 'ville' | 'licence';

export interface EffectNote { system: SystemTag; label: string; delta?: number }

export interface JournalEntry {
  id: number;
  date: IsoDate;
  kind: string;
  title: string;
  detail?: string | undefined;
  /** Personnes ou organisations concernées (libellés lisibles). */
  actors: string[];
  /** Entrées du journal qui expliquent celle-ci. */
  causes: number[];
  systems: SystemTag[];
  effects: EffectNote[];
  certainty: Certainty;
  /** Entrée gardée pour toujours (décision, crise, transfert majeur) ; les autres sont bornées. */
  major?: boolean;
  dossierId?: number;
  /** Qui a agi : le président, un responsable délégué, une personne de sa propre initiative, le monde. */
  by: 'president' | 'delegue' | 'initiative' | 'monde';
}

/** Cible d'un effet différé. Données sérialisables uniquement. */
export type EffectTarget =
  | { kind: 'staff'; role: StaffRole }
  | { kind: 'agent'; id: AgentKind }
  | { kind: 'player-morale'; playerId: string }
  | { kind: 'squad-morale' }
  | { kind: 'board' }
  | { kind: 'image'; key: ImageGauge | SupporterGroup }
  /** Vérification d'une promesse ou d'un engagement : le détecteur concerné juge et produit la suite. */
  | { kind: 'check'; check: string; ref: string }
  /** Fin d'une faveur accordée par l'entraîneur (temps de jeu). */
  | { kind: 'end-favour'; clubId: string; playerId: string };

export interface ScheduledEffect {
  id: number;
  due: IsoDate;
  cause: number;
  target: EffectTarget;
  delta: number;
  label: string;
  done?: boolean;
}

export interface DossierActor {
  /** Personnage (agents.ts) ou responsable du staff. */
  who: string;
  role: string;
  /** Personnage du noyau (agents.ts) qui garde la mémoire de la décision. */
  agent?: AgentKind;
  /** Option défendue. */
  optionId: string;
  argument: string;
  /** Confiance de la personne dans sa position, 0-100. */
  confidence: number;
}

export interface DossierOption {
  id: string;
  label: string;
  summary: string;
  /** Coût immédiat pour le club (centimes, négatif = recette). */
  cost: number;
  gains: string[];
  losers: string[];
  risk: string;
  /** Suites attendues, en clair (les vraies suites sont dans `actions` et les effets programmés). */
  later: string[];
  /** Actions exécutées à la résolution (interprétées par le détecteur du dossier). */
  actions: { kind: string; [k: string]: unknown }[];
}

export type DossierStatus = 'ouvert' | 'tranche' | 'delegue' | 'expire';

export interface Dossier {
  id: number;
  kind: string;
  /** Clé d'unicité : un même sujet n'a qu'un dossier ouvert à la fois. */
  key: string;
  opened: IsoDate;
  deadline: IsoDate;
  title: string;
  situation: string;
  /** Pourquoi maintenant : entrée du journal qui a déclenché le dossier. */
  cause: number;
  stakes: SystemTag[];
  actors: DossierActor[];
  known: string[];
  uncertain: string[];
  options: DossierOption[];
  /** Responsable qui tranche si le président délègue ou laisse passer l'échéance. */
  owner: StaffRole;
  /** Pression (0-100) : sert au classement et au budget d'attention. */
  pressure: number;
  /** Dossier confié d'office au responsable (budget d'attention dépassé). */
  routedToStaff?: boolean;
  status: DossierStatus;
  choice?: string;
  decidedBy?: string;
  decidedOn?: IsoDate;
  outcome?: number;
  /** Données propres au détecteur (joueur concerné, montants…). */
  data: Record<string, string | number | boolean>;
  /** Contrôle a posteriori possible jusqu'à cette date (dossier tranché par un responsable). */
  reviewUntil?: IsoDate;
  disavowed?: boolean;
}

export interface SimState {
  version: 1;
  journal: JournalEntry[];
  nextJournalId: number;
  effects: ScheduledEffect[];
  nextEffectId: number;
  dossiers: Dossier[];
  nextDossierId: number;
  /** Dossiers présentés au président ce mois-ci (clé AAAA-MM). */
  pacing: { month: string; shown: number; routed: number };
  /** Dernière ouverture de chaque clé de dossier (anti-répétition). */
  lastOpened: Record<string, IsoDate>;
  /** Transformation : dernier entretien du président avec chaque responsable (une fois par mois). */
  lastMet?: Record<string, IsoDate>;
  /** Transformation v2 · lot B : confiance de chaque responsable dans la parole du président (0-100, 50 au départ). */
  trust?: Record<string, number>;
  /** Transformation v2 · lot B : promesses faites aux responsables (décision avant une date). */
  promises?: import('../daily.ts').Promise_[];
  nextPromiseId?: number;
  /** Suites ouvertes par une initiative (un agent qui annonce un départ…), traitées par le détecteur concerné. */
  pendingFollowUps?: { kind: string; ref: string; cause: number }[];
  /** Lot B : décalage de loyauté des joueurs dû aux faits de la partie (people.ts). */
  personas?: Record<string, number>;
  /** Lot C : parcours saison par saison des joueurs du club (niveau, minutes, club, prêt). */
  careers?: Record<string, CareerLine[]>;
  /** Transformation v2 · lot G : effectif suivi (pour constater les départs) et anciens joueurs du club. */
  squadSeen?: Record<string, { n: string; pos: string; b: string; since: string }>;
  alumni?: Record<string, import('../worldView.ts').Alumnus>;
  /** Lot D : crise financière en cours (dettes échues), avec ses causes, pour constater la sortie de crise. */
  crisis?: { since: string; causes: number[]; peak: number };
  /** Lot E : dernier état connu de la division (entraîneurs, deux meilleurs joueurs par club). */
  watch?: { coaches: Record<string, string | null>; stars: Record<string, string[]> };
  /** Lot F : risque d'incident accru après une décision (fermeté, silence), jusqu'à une date. */
  incidentRisk?: { until: string; factor: number; cause: number };
  /** Lot F : sanctions disciplinaires en attente (montant en centimes, décision environ deux semaines après). */
  pendingFines?: { due: string; amount: number; kind: string; cause: number; label: string; detail: string }[];
  /** Reprise 0.67 · lot 2 : objectifs poursuivis par les personnes du club (sim/ambitions.ts). */
  ambitions?: import('./ambitions.ts').Ambition[];
  nextAmbitionId?: number;
  /** Reprise 0.67 · lot 3 : organisations de supporters et de la communauté. */
  association?: import('./association.ts').AssociationState;
  /** Reprise 0.67 · lot 4 : campus, tenues, gazette. */
  campus?: import('../campus.ts').CampusState;
  kits?: import('../kits.ts').KitsState;
  gazette?: import('../gazette.ts').GazetteState;
  /** Lot 5 : approches refusées par membre du staff ; saison de la dernière réaction de chaque rival. */
  rivalApproaches?: Record<string, number>;
  rivalApproachSeason?: number;
  rivalReactions?: Record<string, number>;
}

/** Lot C : une ligne de parcours d'un joueur, arrêtée à la fin de chaque saison. */
export interface CareerLine {
  season: number;
  clubId: string;
  ability: number;
  minutes: number;
  /** Reprise 0.67 · lot 2 : titularisations et matchs joués. */
  starts?: number;
  apps?: number;
  loanedTo?: string;
}

export const JOURNAL_MINOR_LIMIT = 300;
export const DOSSIER_HISTORY_LIMIT = 120;

/**
 * Budget mensuel d'attention du président, selon l'implication (choix de Simon, 30/11 : environ 10, 5 et 2 décisions
 * difficiles par mois). Il compte ensemble les dossiers, les dilemmes et les imprévus ; les propositions chiffrées du
 * staff (recrutement, prolongations, budget) viennent en plus, elles pèsent peu (moins d'une par mois au banc).
 * Au-delà du budget, le responsable concerné tranche ; un dossier critique (pression 90 et plus) arrive toujours.
 * Réglé au banc d'équilibrage (lot H, scripts/banc-reconstruction.ts).
 */
export const ATTENTION_BUDGET: Record<Involvement, number> = { quotidien: 10, seuils: 5, stratege: 2 };
/** Pression à partir de laquelle un dossier n'est jamais délégué faute d'attention. */
export const CRITICAL_PRESSURE = 90;
/**
 * Fréquence des situations selon l'implication : un président au quotidien entend parler plus tôt des mêmes sujets
 * (délai de réapparition × 0,4), un stratège plus tard (× 1,5).
 */
export const COOLDOWN_FACTOR: Record<Involvement, number> = { quotidien: 0.4, seuils: 1, stratege: 1.5 };

function pacingOf(c: Career): SimState['pacing'] {
  const s = simOf(c);
  const month = monthKeyOf(c.world.currentDate);
  if (s.pacing.month !== month) s.pacing = { month, shown: 0, routed: 0 };
  return s.pacing;
}

/** Attention restante ce mois-ci (dossiers, dilemmes et imprévus confondus). */
export function attentionLeft(c: Career): number {
  return ATTENTION_BUDGET[c.involvement ?? 'seuils'] - pacingOf(c).shown;
}

/** Une décision difficile de plus est présentée au président ce mois-ci. */
export function spendAttention(c: Career): void {
  pacingOf(c).shown++;
}

export function simOf(c: Career): SimState {
  c.sim ??= { version: 1, journal: [], nextJournalId: 1, effects: [], nextEffectId: 1, dossiers: [], nextDossierId: 1, pacing: { month: '', shown: 0, routed: 0 }, lastOpened: {} };
  return c.sim;
}

export function simAddDays(d: IsoDate, n: number): IsoDate {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
}

export function simDaysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

/** Inscrit un fait au journal et renvoie son id. */
export function journalRecord(c: Career, e: Omit<JournalEntry, 'id' | 'date'> & { date?: IsoDate }): number {
  const s = simOf(c);
  // Une initiative ou un geste sans cause déclarée se rattache à l'histoire récente des mêmes personnes (lot 6).
  const causes = e.causes.length || e.by === 'monde' ? e.causes : priorFacts(c, e.actors);
  const entry: JournalEntry = { id: s.nextJournalId++, date: e.date ?? c.world.currentDate, ...e, causes };
  s.journal.push(entry);
  const minors = s.journal.filter((x) => !x.major);
  if (minors.length > JOURNAL_MINOR_LIMIT) {
    const drop = new Set(minors.slice(0, minors.length - JOURNAL_MINOR_LIMIT).map((x) => x.id));
    s.journal = s.journal.filter((x) => !drop.has(x.id));
  }
  return entry.id;
}

/**
 * Reprise 0.67 (lot 6) : antécédents d'un fait. Entrées récentes (180 jours) qui concernent la même personne : une
 * demande d'agent suit un refus, une approche suit une promesse rompue. Les noms de clubs et les fonctions ne
 * suffisent pas à relier deux faits ; seules les personnes nommées comptent. Deux antécédents au plus.
 */
export function priorFacts(c: Career, actors: string[], days = 180): number[] {
  const clubs = new Set(Object.values(c.world.clubs).flatMap((cl) => [cl.name, cl.shortName ?? cl.name]));
  const people = actors.filter((a) => a.includes(' ') && !clubs.has(a) && !/^(Le |La |L’|Directeur|Directrice|Entraîneur)/.test(a));
  if (!people.length) return [];
  const from = simAddDays(c.world.currentDate, -days);
  return simOf(c).journal.filter((e) => e.date >= from && e.actors.some((a) => people.includes(a))).slice(-2).map((e) => e.id);
}

/** Nature d'une entrée (reprise 0.67, lot 6), dérivée de ce qu'elle porte : jamais saisie à la main. */
export type JournalNature = 'fait' | 'hypothese' | 'rumeur' | 'decision' | 'action' | 'consequence';
export const JOURNAL_NATURE_LABEL: Record<JournalNature, string> = { fait: 'Fait', hypothese: 'Hypothèse', rumeur: 'Rumeur', decision: 'Décision', action: 'Action autonome', consequence: 'Conséquence' };
export function journalNature(e: JournalEntry): JournalNature {
  if (e.certainty === 'rumeur') return 'rumeur';
  if (e.certainty === 'estimation' || e.certainty === 'projection') return 'hypothese';
  if (e.kind === 'decision' || e.by === 'president') return 'decision';
  if (e.by === 'initiative') return 'action';
  return e.causes.length ? 'consequence' : 'fait';
}

/**
 * Entrées qui sont des points de départ par nature : nouvelles des autres clubs, situations qui ouvrent un dossier,
 * rendez-vous statutaires (assemblées annuelles). Elles n'entrent pas dans la mesure des faits reliés du club.
 */
export const ORIGIN_KINDS = new Set(['transfert-ailleurs', 'entraineur-ailleurs', 'rachat', 'rival-reaction', 'signal', 'association-assemblee']);

/** Part des entrées reliées à au moins une cause (mesure du journal). `clubOnly` : hors points de départ. */
export function journalLinkage(c: Career, clubOnly = false): { total: number; linked: number; share: number } {
  const j = simOf(c).journal.filter((e) => !clubOnly || !ORIGIN_KINDS.has(e.kind));
  const linked = j.filter((e) => e.causes.length > 0).length;
  return { total: j.length, linked, share: j.length ? linked / j.length : 1 };
}

export function journalEntry(c: Career, id: number): JournalEntry | undefined {
  return simOf(c).journal.find((x) => x.id === id);
}

/** Chaîne des causes d'une entrée, de la plus ancienne à l'entrée elle-même (pour « pourquoi ? »). */
export function causalChain(c: Career, id: number, depth = 6): JournalEntry[] {
  const out: JournalEntry[] = [];
  const seen = new Set<number>();
  const walk = (x: number, d: number) => {
    if (d > depth || seen.has(x)) return;
    seen.add(x);
    const e = journalEntry(c, x);
    if (!e) return;
    for (const k of e.causes) walk(k, d + 1);
    out.push(e);
  };
  walk(id, 0);
  return out;
}

/** Programme un effet différé, relié à sa cause. */
export function schedule(c: Career, cause: number, inDays: number, target: EffectTarget, delta: number, label: string): ScheduledEffect {
  const s = simOf(c);
  const fx: ScheduledEffect = { id: s.nextEffectId++, due: simAddDays(c.world.currentDate, Math.max(1, Math.round(inDays))), cause, target, delta, label };
  s.effects.push(fx);
  return fx;
}

export function upcomingEffects(c: Career, horizonDays = 120): ScheduledEffect[] {
  const until = simAddDays(c.world.currentDate, horizonDays);
  return simOf(c).effects.filter((e) => !e.done && e.due <= until).sort((a, b) => a.due.localeCompare(b.due) || a.id - b.id);
}

export function monthKeyOf(d: IsoDate): string {
  return d.slice(0, 7);
}

export function openDossiers(c: Career): Dossier[] {
  return simOf(c).dossiers.filter((d) => d.status === 'ouvert').sort((a, b) => a.deadline.localeCompare(b.deadline) || b.pressure - a.pressure);
}

/** Dossiers ouverts que le président doit trancher (hors dossiers confiés d'office au staff). */
export function presidentDossiers(c: Career): Dossier[] {
  return openDossiers(c).filter((d) => !d.routedToStaff);
}

/** Dossiers tranchés par un responsable, encore contrôlables a posteriori. */
export function reviewableDossiers(c: Career): Dossier[] {
  const today = c.world.currentDate;
  return simOf(c).dossiers.filter((d) => (d.status === 'delegue' || d.status === 'expire') && !d.disavowed && d.reviewUntil && today <= d.reviewUntil);
}

export function dossierById(c: Career, id: number): Dossier | undefined {
  return simOf(c).dossiers.find((d) => d.id === id);
}
