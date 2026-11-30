/**
 * Reprise 0.67 · lot 2 : les personnes du club poursuivent un objectif.
 *
 * Un joueur cadre, un jeune, l'entraîneur ou le directeur financier veut quelque chose : du temps de jeu, sa place,
 * un renfort, une revalorisation, partir plus haut, des économies. Il avance par étapes datées tant qu'il n'a pas
 * obtenu satisfaction : il demande, insiste, cherche un allié, parle à la presse, prépare son départ. Chaque étape est
 * un acte inscrit au journal (par la personne, de sa propre initiative), relié à l'étape précédente, avec un effet
 * moteur (moral, relation, image, liste des transferts).
 *
 * Le président voit ce que la personne veut, ce qu'elle sait et ce qu'elle suppose. Un motif caché (le joueur qui
 * demande une hausse mais veut en réalité partir) ne se révèle que par ses actes.
 *
 * Les dossiers déjà existants qui portent une demande personnelle (jeune qui veut jouer, cadre en retrait, renfort
 * demandé par l'entraîneur) deviennent l'étape « demande » d'une ambition : tant qu'elle court, le même sujet n'est
 * pas rouvert à l'identique, la personne insiste à la place (anti-répétition, démonstrateur de 90 jours).
 *
 * Tout est déterministe. Les délais et seuils sont des règles du jeu.
 */
import type { Career } from '../career.ts';
import { agentsOf, react, type AgentKind } from '../agents.ts';
import { applyImage } from '../finance/image.ts';
import { record } from '../finance/ledger.ts';
import { imageOf } from '../imagePresident.ts';
import { postMessage } from '../inbox.ts';
import { cents, formatEuros } from '../money.ts';
import { bumpMorale } from '../morale.ts';
import { recentRole } from '../saleDossier.ts';
import { staffOf } from '../staff/president.ts';
import { ROLE_LABEL, type StaffRole } from '../staff/staff.ts';
import { applyPlayerRenewal, POSITION_LABEL, setTransferListed } from '../transfer/president.ts';
import { ageAt } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { IsoDate, Player, Position } from '../world/types.ts';
import { seasonGap, softConfidence, squadRank } from '../board.ts';
import { playerWageBill } from '../finance/setup.ts';
import { journalRecord, schedule, simAddDays, simOf, type Dossier, type DossierOption, type EffectNote, type JournalEntry, type SystemTag } from './core.ts';
import type { Detector, Draft } from './detectors.ts';
import { playerAgent, preferencesOf, squadStatus } from './careerProfile.ts';
import { personaOf, shiftLoyalty } from './people.ts';

export type Goal = 'temps-de-jeu' | 'place' | 'renfort' | 'revalorisation' | 'partir-plus-haut' | 'economies';
export type Step = 'demande' | 'insiste' | 'allie' | 'presse' | 'depart';
export const STEPS: readonly Step[] = ['demande', 'insiste', 'allie', 'presse', 'depart'];

export const GOAL_LABEL: Record<Goal, string> = {
  'temps-de-jeu': 'Obtenir du temps de jeu',
  place: 'Retrouver sa place',
  renfort: 'Obtenir un renfort',
  revalorisation: 'Être revalorisé',
  'partir-plus-haut': 'Partir dans un club plus huppé',
  economies: 'Faire des économies',
};
export const STEP_LABEL: Record<Step, string> = { demande: 'Demande', insiste: 'Insiste', allie: 'Cherche un allié', presse: 'Parle à la presse', depart: 'Prépare son départ' };

export interface AmbitionStepLog { date: IsoDate; step: Step | 'fin'; text: string; journalId: number }

export interface Ambition {
  id: number;
  personId: string;
  personKind: 'player' | 'staff';
  name: string;
  role: string;
  /** Ce que la personne dit vouloir. */
  goal: Goal;
  /** Ce qu'elle veut vraiment, s'il diffère (révélé par ses actes). */
  hidden?: Goal;
  revealed?: boolean;
  /** Données de l'objectif : poste, salaire de départ, effectif au poste au départ. */
  data: Record<string, string | number>;
  opened: IsoDate;
  step: Step;
  /** Date de la prochaine étape si rien ne change. */
  next: IsoDate;
  /** Une promesse est en cours : la personne attend sa vérification. */
  pausedUntil?: IsoDate;
  promise?: { due: IsoDate; text: string };
  status: 'active' | 'obtenu' | 'abandon' | 'parti';
  closed?: IsoDate;
  log: AmbitionStepLog[];
  /** Le président a reçu la demande sous forme de dossier (clé), ou elle est née d'un dossier existant. */
  dossierKey?: string;
  /** Nombre de refus du président (la personne s'en souvient). */
  refusals: number;
  lastJournal: number;
}

/** Délai entre deux étapes, en jours, avant l'effet de l'agent et du caractère. */
const STEP_DAYS: Record<Step, number> = { demande: 21, insiste: 14, allie: 14, presse: 21, depart: 60 };
/** Après une ambition close, la même personne ne relance pas d'objectif avant ce délai. */
const REST_DAYS = 90;
const MAX_ACTIVE = 4;

const pname = (p: Player) => `${p.firstName} ${p.lastName}`;
const fr = (d: string) => d.split('-').reverse().join('/');

/** Dossiers existants qui portent la demande d'une personne : leur ouverture est l'étape « demande ». */
const LINKED: Record<string, { goal: Goal; person: 'player' | StaffRole }> = {
  'jeune-temps-de-jeu': { goal: 'temps-de-jeu', person: 'player' },
  'cadre-en-retrait': { goal: 'place', person: 'player' },
  renfort: { goal: 'renfort', person: 'COACH' },
  'daf-gel': { goal: 'economies', person: 'DAF' },
};

export function ambitionsOf(c: Career): Ambition[] {
  return (simOf(c).ambitions ??= []);
}

export function activeAmbitions(c: Career): Ambition[] {
  return ambitionsOf(c).filter((a) => a.status === 'active');
}

export function ambitionOfPerson(c: Career, personId: string): Ambition | undefined {
  return activeAmbitions(c).find((a) => a.personId === personId);
}

function playerOf(c: Career, a: Ambition): Player | null {
  if (a.personKind !== 'player') return null;
  const p = c.world.players[a.personId];
  return p && !p.left && p.clubId === c.clubId ? p : null;
}

function staffMember(c: Career, a: Ambition) {
  const s = c.world.staff[a.personId];
  return s && s.clubId === c.clubId ? s : null;
}

/** Personnage du noyau (agents.ts) incarné par cette personne, s'il y en a un. */
function castOf(c: Career, personId: string): AgentKind | undefined {
  const cast = agentsOf(c).agents;
  return (Object.values(cast).find((x) => x?.refId === personId)?.id) as AgentKind | undefined;
}

/** Vitesse des démarches : un agent influent et un caractère impatient raccourcissent les délais. */
function pace(c: Career, a: Ambition): number {
  const p = playerOf(c, a);
  if (p) {
    const pr = personaOf(c, p);
    return Math.max(0.6, 1.15 - playerAgent(c, p).influence * 0.35 - (1 - pr.patience) * 0.2 + pr.loyalty * 0.15);
  }
  const s = staffMember(c, a);
  return s ? Math.max(0.7, 1.2 - s.personality.ambition / 40) : 1;
}

function nextDate(c: Career, a: Ambition, step: Step, faster = 1): IsoDate {
  return simAddDays(c.world.currentDate, Math.max(5, Math.round(STEP_DAYS[step] * pace(c, a) * faster)));
}

/** L'objectif (réel) est-il atteint ? */
function satisfied(c: Career, a: Ambition): boolean {
  const goal = a.hidden ?? a.goal;
  const p = playerOf(c, a);
  switch (goal) {
    case 'temps-de-jeu': case 'place': {
      if (!p) return false;
      const r = recentRole(c, p);
      if (r.possible < 270) return false;
      return r.minutes / r.possible >= (goal === 'place' ? 0.5 : 0.35);
    }
    case 'renfort': {
      const pos = String(a.data.position) as Position;
      const now = c.world.clubs[c.clubId]!.playerIds.filter((id) => c.world.players[id]?.position === pos && !c.world.players[id]!.left).length;
      return now > Number(a.data.count ?? 0);
    }
    case 'revalorisation':
      return !!p && (p.contract?.wageMonthly ?? 0) >= Number(a.data.wage ?? 0) * 1.15;
    case 'partir-plus-haut':
      return false; // il obtient satisfaction en partant (statut « parti »)
    case 'economies':
      return wageOverrun(c) <= 0 && seasonGap(c) <= 0;
  }
}

/** Dépassement mensuel de la masse salariale des joueurs sur le budget voté (centimes, 0 s'il n'y en a pas). */
function wageOverrun(c: Career): number {
  const f = c.world.finance[c.clubId]!;
  if (f.budget.wagesMonthly <= 0) return 0;
  return Math.max(0, playerWageBill(c.world, c.world.clubs[c.clubId]!) - f.budget.wagesMonthly);
}

function personGone(c: Career, a: Ambition): boolean {
  if (a.personKind === 'player') {
    const p = c.world.players[a.personId];
    return !p || !!p.left || p.clubId !== c.clubId;
  }
  return !staffMember(c, a);
}

function log(c: Career, a: Ambition, step: Step | 'fin', entry: Omit<JournalEntry, 'id' | 'date' | 'causes' | 'by' | 'actors'> & { actors?: string[]; by?: JournalEntry['by'] }): number {
  const id = journalRecord(c, { actors: [a.name], by: 'initiative', ...entry, causes: [a.lastJournal] });
  a.log.push({ date: c.world.currentDate, step, text: entry.title, journalId: id });
  a.lastJournal = id;
  return id;
}

function close(c: Career, a: Ambition, status: Ambition['status'], title: string, systems: SystemTag[], effects: EffectNote[] = []): void {
  a.status = status;
  a.closed = c.world.currentDate;
  log(c, a, 'fin', { kind: status === 'obtenu' ? 'ambition-obtenue' : status === 'parti' ? 'ambition-depart' : 'ambition-abandon', title, systems, effects, certainty: 'fait', major: true, by: 'monde' });
}

export function startAmbition(c: Career, init: Omit<Ambition, 'id' | 'opened' | 'step' | 'next' | 'status' | 'log' | 'refusals'>): Ambition {
  const s = simOf(c);
  const a: Ambition = { ...init, id: (s.nextAmbitionId = (s.nextAmbitionId ?? 0) + 1), opened: c.world.currentDate, step: 'demande', next: c.world.currentDate, status: 'active', log: [], refusals: 0 };
  a.next = nextDate(c, a, 'demande');
  ambitionsOf(c).push(a);
  a.log.push({ date: c.world.currentDate, step: 'demande', text: `${a.name} : ${GOAL_LABEL[a.goal].toLowerCase()}`, journalId: a.lastJournal });
  return a;
}

function rested(c: Career, personId: string): boolean {
  const last = ambitionsOf(c).filter((a) => a.personId === personId && a.closed).map((a) => a.closed!).sort().at(-1);
  return !last || c.world.currentDate >= simAddDays(last, REST_DAYS);
}

/* ------------------------------------------------------------------ */
/* Lien avec les dossiers existants                                    */
/* ------------------------------------------------------------------ */

function linkedPerson(c: Career, kind: string, data: Record<string, string | number | boolean>): { id: string; kind: 'player' | 'staff'; name: string; role: string } | null {
  const l = LINKED[kind];
  if (!l) return null;
  if (l.person === 'player') {
    const p = c.world.players[String(data.playerId)];
    return p ? { id: p.id, kind: 'player', name: pname(p), role: 'Joueur' } : null;
  }
  const s = staffOf(c, l.person);
  return s ? { id: s.id, kind: 'staff', name: `${s.firstName} ${s.lastName}`, role: ROLE_LABEL[l.person] } : null;
}

/** Un dossier de demande personnelle ne se rouvre pas tant que l'ambition court : la personne insiste à la place. */
export function ambitionBlocks(c: Career, draft: Pick<Draft, 'kind' | 'data'>): boolean {
  const who = linkedPerson(c, draft.kind, draft.data);
  if (!who) return false;
  const a = ambitionOfPerson(c, who.id);
  return !!a && a.goal === LINKED[draft.kind]!.goal;
}

/** Ouverture d'un dossier : s'il porte la demande d'une personne, c'est l'étape « demande » de son ambition. */
export function ambitionOnOpen(c: Career, d: Dossier): void {
  // L'agent annonce que le joueur veut partir : c'est l'étape « départ » de son ambition, pas un nouveau sujet.
  if (d.kind === 'jeune-veut-partir') {
    const a = ambitionOfPerson(c, String(d.data.playerId));
    if (a) { a.step = 'depart'; a.dossierKey = d.key; a.next = simAddDays(c.world.currentDate, STEP_DAYS.depart); a.log.push({ date: c.world.currentDate, step: 'depart', text: `${a.name} : son agent annonce qu’il veut partir`, journalId: d.cause }); }
    return;
  }
  const who = linkedPerson(c, d.kind, d.data);
  if (!who || ambitionOfPerson(c, who.id)) return;
  const pos = d.data.position ? String(d.data.position) : '';
  const count = pos ? c.world.clubs[c.clubId]!.playerIds.filter((id) => c.world.players[id]?.position === pos).length : 0;
  startAmbition(c, { personId: who.id, personKind: who.kind, name: who.name, role: who.role, goal: LINKED[d.kind]!.goal, data: pos ? { position: pos, count } : {}, dossierKey: d.key, lastJournal: d.cause });
}

/** Résolution d'un dossier lié : une réponse d'attente relance la personne plus vite ; une réponse positive la fait patienter. */
export function ambitionOnResolve(c: Career, d: Dossier, o: DossierOption, outcome: number): void {
  const a = activeAmbitions(c).find((x) => x.dossierKey === d.key);
  if (!a || d.kind === 'ambition') return;
  a.lastJournal = outcome;
  const refused = o.actions.some((x) => x.kind === 'wait' || x.kind === 'refuse') || ['statu', 'refuser', 'attendre'].includes(o.id);
  if (refused) { a.refusals++; a.next = nextDate(c, a, a.step, 0.6); } else { a.pausedUntil = simAddDays(c.world.currentDate, 60); a.next = simAddDays(a.pausedUntil, 1); }
}

/* ------------------------------------------------------------------ */
/* Naissance des ambitions propres (sans dossier existant)             */
/* ------------------------------------------------------------------ */

function spawn(c: Career): void {
  if (activeAmbitions(c).length >= MAX_ACTIVE) return;
  const today = c.world.currentDate;
  const cast = agentsOf(c).agents;
  // 1. Le meilleur joueur : revalorisation, ou (motif caché) partir plus haut.
  const star = cast.star?.refId ? c.world.players[cast.star.refId] : undefined;
  if (star && !star.left && star.clubId === c.clubId && !ambitionOfPerson(c, star.id) && rested(c, star.id) && star.contract) {
    const pr = personaOf(c, star);
    const months = (Date.parse(star.contract.end) - Date.parse(today)) / 2.63e9;
    const club = c.world.clubs[c.clubId]!;
    const outgrown = squadRank(c) > 3 || club.reputation < 70;
    const wantsOut = pr.ambition >= 0.62 && pr.loyalty < 0.55 && outgrown && ageAt(star.birthDate, today) <= 29;
    const wantsMoney = pr.money >= 0.55 && months <= 30;
    if (wantsOut || wantsMoney) {
      const cause = journalRecord(c, { kind: 'signal', title: `${pname(star)} demande à revoir son contrat`, detail: `Son agent, ${playerAgent(c, star).name}, a sollicité un rendez-vous.`, actors: [pname(star), playerAgent(c, star).name], causes: [], systems: ['effectif'], effects: [], certainty: 'fait', by: 'initiative' });
      startAmbition(c, { personId: star.id, personKind: 'player', name: pname(star), role: 'Meilleur joueur', goal: 'revalorisation', ...(wantsOut ? { hidden: 'partir-plus-haut' as Goal } : {}), data: { wage: star.contract.wageMonthly }, lastJournal: cause });
      return;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Étapes                                                              */
/* ------------------------------------------------------------------ */

function allyOf(c: Career, a: Ambition): { name: string; agent?: AgentKind; staffRole?: StaffRole } | null {
  const me = castOf(c, a.personId);
  const cast = agentsOf(c).agents;
  if (a.personKind === 'player') {
    const pick = (['veteran', 'star', 'prospect'] as AgentKind[]).find((k) => k !== me && cast[k]?.refId && cast[k]!.refId !== a.personId);
    if (pick) { const p = c.world.players[cast[pick]!.refId!]; if (p) return { name: pname(p), agent: pick }; }
    const coach = staffOf(c, 'COACH');
    return coach ? { name: `${coach.firstName} ${coach.lastName}`, agent: 'COACH', staffRole: 'COACH' } : null;
  }
  const role: StaffRole = a.goal === 'renfort' ? 'DS' : 'DG';
  const s = staffOf(c, role) ?? staffOf(c, 'DS');
  return s ? { name: `${s.firstName} ${s.lastName}`, ...(role === 'DS' ? { agent: 'DS' as AgentKind } : {}), staffRole: role } : null;
}

function feel(c: Career, a: Ambition, delta: number, text: string): void {
  const me = castOf(c, a.personId);
  if (me) { react(c, me, delta, text); return; }
  const p = playerOf(c, a);
  if (p) p.morale = bumpMorale(p.morale, delta * 0.6);
  const s = staffMember(c, a);
  if (s) s.relation = Math.max(0, Math.min(100, s.relation + delta));
}

function advanceStep(c: Career, a: Ambition): void {
  const idx = STEPS.indexOf(a.step);
  const step = STEPS[Math.min(STEPS.length - 1, idx + 1)]!;
  const p = playerOf(c, a);
  const want = GOAL_LABEL[a.goal].toLowerCase();
  if (a.step === 'depart') {
    // Au bout du chemin : le joueur listé n'a pas été vendu, l'employé n'a pas obtenu gain de cause. Il renonce, aigri.
    if (p) shiftLoyalty(c, p.id, -0.1);
    feel(c, a, -6, 'n’a pas obtenu ce qu’il voulait');
    close(c, a, 'abandon', `${a.name} renonce, sans avoir obtenu gain de cause`, [p ? 'effectif' : 'staff'], [{ system: p ? 'effectif' : 'staff', label: 'Rancœur durable', delta: -6 }]);
    return;
  }
  a.step = step;
  switch (step) {
    case 'insiste': {
      feel(c, a, -3, `insiste : ${want}`);
      const extra = a.hidden && a.goal === 'revalorisation' && satisfiedVisible(c, a) ? ' La hausse obtenue ne lui suffit pas : son agent continue de sonder d’autres clubs.' : '';
      log(c, a, step, { kind: 'ambition-etape', title: `${a.name} revient à la charge : ${want}`, detail: `${a.refusals ? 'Il n’a pas oublié votre refus. ' : ''}${extra}`.trim() || undefined, systems: [p ? 'effectif' : 'staff'], effects: [{ system: p ? 'effectif' : 'staff', label: 'Moral et confiance', delta: -3 }], certainty: 'fait' });
      postMessage(c, { kind: 'staff', title: `${a.name} insiste`, body: `${a.name} (${a.role.toLowerCase()}) revient vers vous : ${want}. Sans réponse, il cherchera des soutiens.` });
      break;
    }
    case 'allie': {
      const ally = allyOf(c, a);
      if (ally?.agent) react(c, ally.agent, -2, `${a.name} lui a confié ses griefs`);
      const leader = p && squadStatus(c, p) === 'leader';
      if (leader) for (const id of c.world.clubs[c.clubId]!.playerIds) { const x = c.world.players[id]!; x.morale = bumpMorale(x.morale, -1); }
      log(c, a, step, { kind: 'ambition-etape', title: ally ? `${a.name} cherche le soutien de ${ally.name}` : `${a.name} cherche des soutiens dans le club`, detail: leader ? 'Leader du vestiaire, il entraîne les autres joueurs dans son malaise.' : undefined, actors: ally ? [a.name, ally.name] : [a.name], systems: [p ? 'effectif' : 'staff'], effects: [{ system: p ? 'effectif' : 'staff', label: leader ? 'Moral du vestiaire' : 'Confiance de l’allié', delta: leader ? -1 : -2 }], certainty: 'fait' });
      break;
    }
    case 'presse': {
      if (a.personKind === 'staff' && a.goal === 'economies') {
        // Un directeur financier ne parle pas à la presse : il s'en ouvre au conseil.
        softConfidence(c, -2);
        log(c, a, step, { kind: 'ambition-etape', title: `${a.name} (DAF) alerte le conseil sur la masse salariale`, systems: ['conseil', 'finances'], effects: [{ system: 'conseil', label: 'Confiance de l’actionnaire', delta: -2 }], certainty: 'fait' });
        break;
      }
      applyImage(imageOf(c), c.world.currentDate, `${a.name} s’exprime dans la presse`, { media: -2 });
      const reveal = !!a.hidden && !a.revealed;
      if (reveal) a.revealed = true;
      const agent = p ? playerAgent(c, p) : null;
      log(c, a, step, {
        kind: 'ambition-etape',
        title: reveal ? `${a.name} : « Je veux jouer plus haut. » Le vrai motif apparaît` : `${a.name} s’exprime dans la presse : ${want}`,
        detail: agent ? `Son agent, ${agent.name}, a organisé l’entretien.` : undefined,
        actors: agent ? [a.name, agent.name] : [a.name], systems: ['presse', p ? 'effectif' : 'staff'], effects: [{ system: 'image', label: 'Image médiatique', delta: -2 }], certainty: reveal ? 'fait' : 'rumeur',
      });
      break;
    }
    case 'depart': {
      if (p) {
        try { setTransferListed(c, p.id, true); } catch { /* déjà parti */ }
        p.morale = bumpMorale(p.morale, -8);
        log(c, a, step, { kind: 'ambition-etape', title: `${a.name} demande officiellement à partir`, detail: `Il est placé sur la liste des transferts. ${preferencesOf(c, p).country && preferencesOf(c, p).country !== (c.world.clubs[c.clubId]!.country) ? `Il rêve de ${preferencesOf(c, p).countryLabel.replace('jouer en ', 'l’')}.` : ''}`.trim(), systems: ['mercato', 'effectif'], effects: [{ system: 'mercato', label: 'Liste des transferts' }, { system: 'effectif', label: 'Moral', delta: -8 }], certainty: 'fait' });
      } else {
        const s = staffMember(c, a);
        if (s) s.relation = Math.max(0, s.relation - 10);
        log(c, a, step, { kind: 'ambition-etape', title: `${a.name} prospecte ailleurs`, detail: 'D’autres clubs ont été contactés. Il attend une offre.', systems: ['staff'], effects: [{ system: 'staff', label: 'Relation avec le président', delta: -10 }], certainty: 'rumeur' });
      }
      break;
    }
    default: break;
  }
  a.next = nextDate(c, a, step);
}

function satisfiedVisible(c: Career, a: Ambition): boolean {
  if (!a.hidden) return satisfied(c, a);
  const hidden = a.hidden;
  delete a.hidden;
  const ok = satisfied(c, a);
  a.hidden = hidden;
  return ok;
}

/** Chaque jour : les objectifs atteints se closent, les personnes passent à l'étape suivante à leur date. */
export function ambitionsDaily(c: Career): void {
  const today = c.world.currentDate;
  if (new Date(`${today}T12:00:00Z`).getUTCDay() === 1) spawn(c);
  for (const a of activeAmbitions(c)) {
    if (personGone(c, a)) {
      close(c, a, a.personKind === 'player' && (a.hidden === 'partir-plus-haut' || a.step === 'depart') ? 'parti' : 'abandon', a.personKind === 'player' && (a.hidden === 'partir-plus-haut' || a.step === 'depart') ? `${a.name} a obtenu son départ` : `${a.name} a quitté le club`, ['effectif']);
      continue;
    }
    if (satisfied(c, a)) {
      feel(c, a, 5, `${GOAL_LABEL[a.hidden ?? a.goal].toLowerCase()} : obtenu`);
      close(c, a, 'obtenu', `${a.name} a obtenu ce qu’il voulait : ${GOAL_LABEL[a.hidden ?? a.goal].toLowerCase()}`, [a.personKind === 'player' ? 'effectif' : 'staff'], [{ system: a.personKind === 'player' ? 'effectif' : 'staff', label: 'Satisfaction', delta: 5 }]);
      continue;
    }
    if (a.pausedUntil && today < a.pausedUntil) continue;
    if (today >= a.next && !openDossierFor(c, a)) advanceStep(c, a);
  }
}

function openDossierFor(c: Career, a: Ambition): boolean {
  return simOf(c).dossiers.some((d) => d.status === 'ouvert' && (d.key === a.dossierKey || d.data.ambitionId === a.id));
}

/* ------------------------------------------------------------------ */
/* Dossier de demande (ambitions propres) et vérification des promesses */
/* ------------------------------------------------------------------ */

export const ambitionDetector: Detector = {
  kind: 'ambition',
  cooldownDays: 30,
  detect(c) {
    const out: Draft[] = [];
    const today = c.world.currentDate;
    for (const a of activeAmbitions(c)) {
      if (a.dossierKey || a.step !== 'demande') continue;
      const p = playerOf(c, a);
      if (a.goal === 'revalorisation' && p?.contract) {
        const raise = cents(Math.round(p.contract.wageMonthly * 0.2));
        const agent = playerAgent(c, p);
        const fee = cents(Math.round(raise * 12 * agent.commission * 10));
        const pr = personaOf(c, p);
        const due = simAddDays(today, 90);
        out.push({
          kind: 'ambition', key: `ambition:${a.id}`, deadline: simAddDays(today, 10), owner: 'DS',
          title: `${a.name} veut être revalorisé`,
          situation: `${a.name}, votre meilleur joueur, demande une hausse de salaire par l’intermédiaire de son agent, ${agent.name}. Contrat jusqu’au ${fr(p.contract.end)}.`,
          stakes: ['effectif', 'finances'],
          actors: [
            { who: agent.name, role: 'Agent du joueur', optionId: 'accorder', argument: `Mon client est sous-payé pour son niveau. Il mérite +20 % ; ma commission est de ${Math.round(agent.commission * 100)} %.`, confidence: Math.round(50 + agent.influence * 40) },
            ...(staffOf(c, 'DS') ? [{ who: `${staffOf(c, 'DS')!.firstName} ${staffOf(c, 'DS')!.lastName}`, role: ROLE_LABEL.DS, agent: 'DS' as AgentKind, optionId: 'promettre', argument: 'Gagnons du temps : promettons d’en reparler en fin d’année, selon ses performances.', confidence: 55 }] : []),
            ...(staffOf(c, 'DAF') ? [{ who: `${staffOf(c, 'DAF')!.firstName} ${staffOf(c, 'DAF')!.lastName}`, role: ROLE_LABEL.DAF, agent: 'DAF' as AgentKind, optionId: 'refuser', argument: 'La masse salariale ne le permet pas. Un précédent coûtera cher.', confidence: 60 }] : []),
          ],
          known: [`Salaire actuel : ${formatEuros(p.contract.wageMonthly)} par mois`, `Agent : ${agent.name} (influence ${agent.influence >= 0.66 ? 'forte' : agent.influence >= 0.4 ? 'moyenne' : 'faible'})`, `Rôle voulu : ${preferencesOf(c, p).role}`],
          uncertain: [pr.ambition >= 0.62 ? 'S’il ne cherche qu’une hausse, ou un prétexte pour partir' : 'Combien de temps il acceptera d’attendre'],
          options: [
            { id: 'accorder', label: 'Accorder +20 %', summary: `${formatEuros(raise)} de plus par mois, une saison de plus au contrat, et ${formatEuros(fee)} de commission pour l’agent.`, cost: raise * 12 + fee, gains: [a.name], losers: ['Masse salariale', 'Les autres cadres (précédent)'], risk: 'S’il voulait autre chose qu’une hausse, il le montrera.', later: ['Son moral et son attitude dans les semaines qui suivent.'], actions: [{ kind: 'raise', raise, fee }] },
            { id: 'promettre', label: `Promettre d’en reparler le ${fr(due)}`, summary: 'Une promesse datée : à cette date, il faudra lui avoir fait une offre.', cost: 0, gains: ['Trésorerie (pour l’instant)'], losers: [], risk: 'Une promesse oubliée se paie plus cher qu’un refus.', later: [`Le ${fr(due)} : vérification de la promesse.`], actions: [{ kind: 'promise', due }] },
            { id: 'refuser', label: 'Refuser', summary: 'Le contrat est le contrat.', cost: 0, gains: ['Masse salariale'], losers: [a.name], risk: 'Il insistera, cherchera des soutiens, puis parlera.', later: ['Sa réaction dans les semaines qui suivent.'], actions: [{ kind: 'refuse' }] },
          ],
          pressure: 55 + Math.round(playerAbility(p) * 1.5),
          data: { ambitionId: a.id, playerId: p.id },
          causeTitle: '', causeId: a.lastJournal,
        });
      } else if (a.goal === 'economies') {
        const s = staffMember(c, a);
        if (!s) continue;
        const club = c.world.clubs[c.clubId]!;
        const target = club.playerIds.map((id) => c.world.players[id]!).filter((x) => x && !x.left && x.contract && recentRole(c, x).role !== 'titulaire').sort((x, y) => (y.contract!.wageMonthly - x.contract!.wageMonthly) || x.id.localeCompare(y.id))[0];
        out.push({
          kind: 'ambition', key: `ambition:${a.id}`, deadline: simAddDays(today, 10), owner: 'DAF',
          title: `${a.name} (DAF) veut des économies`,
          situation: `La masse salariale des joueurs dépasse de ${formatEuros(cents(Number(a.data.over)))} par mois le budget voté. Le directeur financier veut la réduire.`,
          stakes: ['finances', 'effectif'],
          actors: [{ who: a.name, role: ROLE_LABEL.DAF, agent: 'DAF', optionId: target ? 'vendre' : 'accorder', argument: target ? `${pname(target)} coûte ${formatEuros(target.contract!.wageMonthly)} par mois sans être titulaire.` : 'Gelons les recrutements jusqu’à nouvel ordre.', confidence: 65 }],
          known: [`Dépassement : ${formatEuros(cents(Number(a.data.over)))} par mois`],
          uncertain: ['Les ventes possibles d’ici au mercato'],
          options: [
            ...(target ? [{ id: 'vendre', label: `Placer ${pname(target)} sur la liste des transferts`, summary: `Son salaire (${formatEuros(target.contract!.wageMonthly)} par mois) sortirait de la masse salariale s’il trouve preneur.`, cost: 0, gains: ['Trésorerie (si vente)'], losers: [pname(target)], risk: 'Personne ne le voudra peut-être à ce salaire.', later: ['Les offres arrivent au rythme du marché.'], actions: [{ kind: 'list', playerId: target.id }] } satisfies DossierOption] : []),
            { id: 'promettre', label: 'Lui promettre un plan d’économies au prochain mercato', summary: 'Une promesse datée au début du prochain mercato.', cost: 0, gains: [a.name], losers: [], risk: 'S’il n’y a rien à ce moment, il le fera savoir au conseil.', later: ['Vérification à la date promise.'], actions: [{ kind: 'promise', due: simAddDays(today, 75) }] },
            { id: 'refuser', label: 'Refuser : on tiendra par les ventes et l’actionnaire', summary: 'Rien ne change.', cost: 0, gains: ['Effectif'], losers: [a.name], risk: 'Le DAF insistera, puis s’en ouvrira au conseil.', later: [], actions: [{ kind: 'refuse' }] },
          ],
          pressure: 50,
          data: { ambitionId: a.id },
          causeTitle: '', causeId: a.lastJournal,
        });
      }
    }
    return out;
  },
  apply(c, d, o, outcome) {
    const a = ambitionsOf(c).find((x) => x.id === Number(d.data.ambitionId));
    if (!a) return [];
    a.dossierKey = d.key;
    a.lastJournal = outcome;
    const notes: EffectNote[] = [];
    const p = playerOf(c, a);
    const act = o.actions[0]!;
    switch (act.kind) {
      case 'raise': {
        if (!p) break;
        const raise = Number(act.raise), fee = Number(act.fee);
        applyPlayerRenewal(c, p, { wageMonthly: cents((p.contract?.wageMonthly ?? 0) + raise), years: 1 });
        record(c.world, c.clubId, { date: c.world.currentDate, category: 'agent-fees', cash: cents(-fee), pnl: cents(-fee), label: `Commission de ${playerAgent(c, p).name} (${a.name})` });
        notes.push({ system: 'finances', label: `Masse salariale +${formatEuros(cents(raise))} par mois, commission ${formatEuros(cents(fee))}`, delta: -(raise * 12 + fee) });
        // Le motif caché reste : la hausse ne suffit pas à celui qui veut partir.
        a.next = nextDate(c, a, 'demande', a.hidden ? 1 : 2);
        break;
      }
      case 'promise': {
        const due = String(act.due);
        a.promise = { due, text: o.label };
        a.pausedUntil = due;
        a.next = simAddDays(due, 1);
        schedule(c, outcome, Math.max(1, Math.round((Date.parse(due) - Date.parse(c.world.currentDate)) / 86_400_000)), { kind: 'check', check: 'ambition', ref: String(a.id) }, 0, `Promesse à ${a.name} : ${o.label.toLowerCase()}`);
        feel(c, a, 2, 'une promesse datée');
        notes.push({ system: p ? 'effectif' : 'staff', label: `Promesse vérifiée le ${fr(due)}` });
        break;
      }
      case 'list': {
        try { setTransferListed(c, String(act.playerId), true); } catch { /* parti */ }
        a.pausedUntil = simAddDays(c.world.currentDate, 75);
        notes.push({ system: 'mercato', label: 'Joueur placé sur la liste des transferts' });
        break;
      }
      default: {
        a.refusals++;
        feel(c, a, -5, 'sa demande a été refusée');
        a.next = nextDate(c, a, 'demande', 0.6);
        notes.push({ system: p ? 'effectif' : 'staff', label: `${a.name} prend mal le refus`, delta: -5 });
      }
    }
    return notes;
  },
  check(c, fx) {
    if (fx.target.kind !== 'check') return;
    const a = ambitionsOf(c).find((x) => x.id === Number((fx.target as { ref: string }).ref));
    if (!a || a.status !== 'active' || !a.promise) return;
    const kept = satisfiedVisible(c, a);
    const p = playerOf(c, a);
    a.lastJournal = fx.cause;
    log(c, a, a.step, {
      kind: kept ? 'promesse-tenue' : 'promesse-rompue', title: kept ? `Promesse tenue envers ${a.name}` : `Promesse rompue envers ${a.name} : ${a.promise.text.toLowerCase()}`,
      systems: [p ? 'effectif' : 'staff'], effects: [{ system: p ? 'effectif' : 'staff', label: 'Confiance', delta: kept ? 6 : -12 }], certainty: 'fait', major: true, by: 'monde',
    });
    feel(c, a, kept ? 6 : -12, kept ? 'la promesse a été tenue' : 'la promesse n’a pas été tenue');
    if (p) shiftLoyalty(c, p.id, kept ? 0.05 : -0.12);
    delete a.promise;
    delete a.pausedUntil;
    // Promesse rompue : il passe directement à la presse.
    if (!kept && STEPS.indexOf(a.step) < STEPS.indexOf('allie')) a.step = 'allie';
    a.next = c.world.currentDate;
  },
};

/* ------------------------------------------------------------------ */
/* Ce que voit le président                                            */
/* ------------------------------------------------------------------ */

export interface AmbitionView {
  id: number;
  name: string;
  role: string;
  personId: string;
  personKind: 'player' | 'staff';
  wants: string;
  knows: string[];
  assumes: string[];
  step: Step;
  stepLabel: string;
  next: IsoDate | null;
  promise?: { due: IsoDate; text: string };
  log: AmbitionStepLog[];
  status: Ambition['status'];
}

export function ambitionView(c: Career, a: Ambition): AmbitionView {
  const p = c.world.players[a.personId];
  const knows: string[] = [];
  const assumes: string[] = [];
  if (a.personKind === 'player' && p) {
    const r = recentRole(c, p);
    if (r.possible) knows.push(`Il a joué ${Math.round((r.minutes / r.possible) * 100)} % des minutes des cinq derniers matchs.`);
    if (p.contract) knows.push(`Son contrat court jusqu’au ${fr(p.contract.end)} (${formatEuros(p.contract.wageMonthly)} par mois).`);
    if (p.transferListed) knows.push('Il sait qu’il est sur la liste des transferts.');
    const ag = playerAgent(c, p);
    if (ag.influence >= 0.6) assumes.push(`Il suppose que son agent, ${ag.name}, lui trouvera vite un club s’il le faut.`);
    if (a.refusals) assumes.push('Il pense que le président ne tient pas à lui.');
    if (a.goal === 'temps-de-jeu' || a.goal === 'place') assumes.push(`Il pense valoir mieux que le ${POSITION_LABEL[p.position].toLowerCase()} titulaire.`);
  } else {
    if (a.goal === 'renfort' && a.data.position) knows.push(`Il manque, selon lui, un ${POSITION_LABEL[String(a.data.position) as Position].toLowerCase()}.`);
    if (a.goal === 'economies') knows.push(`La masse salariale dépasse le budget voté de ${formatEuros(cents(wageOverrun(c)))} par mois.`);
    if (a.refusals) assumes.push('Il pense que le président ne l’écoute pas.');
  }
  return {
    id: a.id, name: a.name, role: a.role, personId: a.personId, personKind: a.personKind,
    wants: GOAL_LABEL[a.revealed && a.hidden ? a.hidden : a.goal],
    knows, assumes, step: a.step, stepLabel: STEP_LABEL[a.step],
    next: a.status === 'active' ? (a.pausedUntil ?? a.next) : null,
    ...(a.promise ? { promise: a.promise } : {}),
    log: a.log, status: a.status,
  };
}

export function ambitionViews(c: Career, includeClosed = false): AmbitionView[] {
  return ambitionsOf(c).filter((a) => includeClosed || a.status === 'active').map((a) => ambitionView(c, a)).reverse();
}
