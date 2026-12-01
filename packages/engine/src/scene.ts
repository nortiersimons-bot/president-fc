/**
 * Transformation immersive · vue de lecture des lieux (docs/transformation/carte-systemes.md).
 *
 * Ce que montre une scène du club (campus, personnes présentes, alertes), calculé ici, à partir de l'état du moteur,
 * pour que l'interface et la scène 2D n'aient rien à recalculer. Aucune écriture.
 *
 * - Bâtiments : niveau, état, chantier (avancement, retard), alerte.
 * - Personnes : les responsables du club à leur poste, leur humeur (relation avec le président), ce qu'elles
 *   attendent (dossier ouvert, objectif en cours) et leur dernier souvenir du président.
 * - Conversation : ce que la personne dit, tiré de son état réel, et les gestes possibles (commandes).
 */
import type { Career } from './career.ts';
import { agentsOf, type AgentKind } from './agents.ts';
import { BUILDING_EFFECT, BUILDING_LABEL, buildingOwner, campusOf, canExtend, type BuildingId, type WorksKind } from './campus.ts';
import { formatEuros, cents } from './money.ts';
import { staffOf } from './staff/president.ts';
import { ROLE_LABEL, type StaffRole } from './staff/staff.ts';
import { ambitionsOf, ambitionView } from './sim/ambitions.ts';
import { simOf, type Dossier } from './sim/core.ts';
import { ageAt } from './world/dates.ts';
import { POSITION_LABEL } from './transfer/president.ts';
import type { IsoDate } from './world/types.ts';
import { currentPart, nextMeetable, PART_LABEL, presenceOf, topicOf, staffTrust } from './daily.ts';
import { bookingsOf, isFree } from './agenda.ts';

export type DayLight = 'matin' | 'journee' | 'soir';

export interface SceneBuilding {
  id: BuildingId;
  label: string;
  level: number;
  /** État 0-100. */
  state: number;
  works: { kind: WorksKind; progress: number; end: IsoDate; delayed: boolean } | null;
  /** Ce qui doit attirer l'œil : un dossier ouvert sur ce bâtiment, une usure avancée, un chantier. */
  alert: 'dossier' | 'usure' | null;
  effect: string;
  ownerRole: StaffRole;
}

export interface ScenePerson {
  /** Identifiant du membre du staff (sert aussi de graine du visage). */
  id: string;
  role: StaffRole;
  roleLabel: string;
  name: string;
  age: number;
  /** Humeur du moment (moral), 0-100 : varie avec les événements récents. */
  mood: number;
  /** Relation durable avec le président, 0-100. */
  relation: number;
  /** Confiance dans la parole du président, 0-100. */
  trust: number;
  /** Son poste habituel. */
  at: BuildingId;
  /** Au club à ce moment de la journée ? Sinon, où il est. */
  present: boolean;
  where: string;
  doing: string;
  /** Ce qu'il attend de vous, s'il attend quelque chose. */
  waiting: string | null;
  dossierId: number | null;
}

/** Un joueur venu voir le président (une demande en cours : temps de jeu, départ, ambition). */
export interface ScenePlayer {
  id: string;
  name: string;
  age: number;
  position: string;
  /** Moral du joueur, 0-100. */
  mood: number;
  at: BuildingId;
  waiting: string;
  dossierId: number | null;
}

export interface SceneView {
  date: IsoDate;
  /** Moment de la journée (matin, après-midi, soir). */
  part: 'am' | 'pm' | 'eve';
  partLabel: string;
  light: DayLight;
  colors: [string, string];
  clubName: string;
  buildings: SceneBuilding[];
  people: ScenePerson[];
  players: ScenePlayer[];
}

/** Où travaille chaque responsable. */
export const POST_OF: Partial<Record<StaffRole, BuildingId>> = { DG: 'bureaux', DAF: 'bureaux', COACH: 'entrainement', DS: 'entrainement', SCOUT: 'academie', COM: 'boutique' };
const SCENE_ROLES: StaffRole[] = ['COACH', 'DS', 'DAF', 'DG', 'SCOUT', 'COM'];
const AGENT_OF: Partial<Record<StaffRole, AgentKind>> = { DS: 'DS', COACH: 'COACH', DAF: 'DAF' };

function lightOf(c: Career): DayLight {
  // Lot B : la lumière suit le moment de la journée du président.
  const p = currentPart(c);
  return p === 'am' ? 'matin' : p === 'pm' ? 'journee' : 'soir';
}

function openDossiers(c: Career): Dossier[] {
  return simOf(c).dossiers.filter((d) => d.status === 'ouvert' && !d.routedToStaff);
}

/** Ce qu'une personne attend, du plus pressant au moins pressant. */
function waitingFor(c: Career, role: StaffRole, staffId: string, name: string): { text: string; dossierId: number | null } | null {
  const d = openDossiers(c).find((x) => x.owner === role || x.actors.some((a) => a.who === name));
  if (d) return { text: d.title, dossierId: d.id };
  const amb = ambitionsOf(c).find((a) => a.status === 'active' && a.personId === staffId);
  if (amb) return { text: ambitionView(c, amb).wants, dossierId: null };
  return null;
}

/** Les joueurs qui attendent une réponse du président : un dossier ouvert à leur sujet (deux au plus). */
const PLAYER_DOSSIERS = ['jeune-temps-de-jeu', 'jeune-veut-partir'];
function playersWaiting(c: Career): ScenePlayer[] {
  const out: ScenePlayer[] = [];
  const add = (pid: string, waiting: string, dossierId: number | null) => {
    const p = c.world.players[pid];
    if (!p || p.clubId !== c.clubId || out.some((x) => x.id === pid)) return;
    out.push({ id: p.id, name: `${p.firstName} ${p.lastName}`, age: ageAt(p.birthDate, c.world.currentDate), position: POSITION_LABEL[p.position], mood: Math.round(p.morale), at: 'entrainement', waiting, dossierId });
  };
  for (const d of openDossiers(c)) if (PLAYER_DOSSIERS.includes(d.kind) && d.data.playerId) add(String(d.data.playerId), d.title, d.id);
  return out.slice(0, 2);
}

export function sceneView(c: Career): SceneView {
  const club = c.world.clubs[c.clubId]!;
  const open = openDossiers(c);
  const buildings = campusOf(c).buildings.map((b): SceneBuilding => {
    const w = b.works;
    const total = w ? Math.max(1, Date.parse(w.end) - Date.parse(w.start)) : 1;
    return {
      id: b.id, label: BUILDING_LABEL[b.id], level: b.level, state: Math.round(b.state),
      works: w ? { kind: w.kind, progress: Math.max(0, Math.min(1, (Date.parse(c.world.currentDate) - Date.parse(w.start)) / total)), end: w.end, delayed: w.delays > 0 } : null,
      alert: open.some((d) => d.data.building === b.id) ? 'dossier' : !w && b.state < 45 ? 'usure' : null,
      effect: BUILDING_EFFECT[b.id],
      ownerRole: buildingOwner(c, b.id).role,
    };
  });
  const people: ScenePerson[] = [];
  for (const role of SCENE_ROLES) {
    const s = staffOf(c, role);
    if (!s) continue;
    const name = `${s.firstName} ${s.lastName}`;
    const wait = waitingFor(c, role, s.id, name);
    const pres = presenceOf(c, role, s.id, c.world.currentDate, currentPart(c));
    people.push({
      id: s.id, role, roleLabel: ROLE_LABEL[role], name, age: ageAt(s.birthDate, c.world.currentDate),
      mood: Math.round(s.morale), relation: Math.round(s.relation), trust: staffTrust(c, s.id),
      at: pres.at ?? POST_OF[role] ?? 'bureaux', present: !!pres.at, where: pres.where, doing: pres.doing,
      waiting: wait?.text ?? null, dossierId: wait?.dossierId ?? null,
    });
  }
  const part = currentPart(c);
  // Le soir, les joueurs sont rentrés : ils reviendront demain à l'entraînement.
  const players = part === 'eve' ? [] : playersWaiting(c);
  return { date: c.world.currentDate, part, partLabel: PART_LABEL[part], light: lightOf(c), colors: (club.colors ?? ['#1f6f43', '#ffffff']) as [string, string], clubName: club.name, buildings, people, players };
}

/* ------------------------------------------------------------------ */
/* Conversation                                                        */
/* ------------------------------------------------------------------ */

export type SceneCommand =
  | { kind: 'meet'; role: StaffRole }
  | { kind: 'book'; role: StaffRole }
  | { kind: 'promise'; role: StaffRole; dossierId: number }
  | { kind: 'study'; building: BuildingId; works: WorksKind }
  | { kind: 'fund'; building: BuildingId; works: WorksKind }
  | { kind: 'visit'; building: BuildingId }
  | { kind: 'decide'; dossierId: number; optionId: string };

export interface ConversationChoice { label: string; detail: string; command?: SceneCommand; openDossier?: number; openPerson?: StaffRole }
export interface Conversation { person: ScenePerson; lines: string[]; choices: ConversationChoice[] }

const simAddDaysLocal = (d: IsoDate, n: number): IsoDate => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const lc = (t: string) => (/^[A-ZÀÉ][a-zàâçéèêëîïôûùüÿœ’' ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

export function conversationOf(c: Career, role: StaffRole): Conversation | null {
  const view = sceneView(c);
  const person = view.people.find((p) => p.role === role);
  if (!person) return null;
  const lines: string[] = [];
  const choices: ConversationChoice[] = [];
  // Humeur : la relation, et le dernier souvenir qui l'explique.
  const agent = AGENT_OF[role] ? agentsOf(c).agents[AGENT_OF[role]!] : undefined;
  const last = agent?.memory[0];
  if (!person.present) lines.push(`(${person.name} n’est pas au club : ${person.where}. Vous l’avez au téléphone.)`);
  if (person.relation < 40) lines.push(last && last.delta < 0 ? `Je vais être franc, je n’ai pas digéré ceci : ${lc(last.text)}.` : 'Je vais être franc : je ne me sens pas soutenu ces temps-ci.');
  else if (person.relation >= 70) lines.push(last && last.delta > 0 ? `Je n’oublie pas : ${lc(last.text)}. On avance bien ensemble.` : 'On avance bien ensemble, président.');
  // Humeur du moment, distincte de la relation.
  if (person.mood < 35) lines.push('Excusez-moi si je suis tendu, la période est dure.');
  // Ce dont il se souvient : notre dernier échange, les promesses.
  const st = c.sim;
  const met = st?.lastMet?.[person.id];
  const promises = (st?.promises ?? []).filter((x) => x.staffId === person.id);
  const pending = promises.find((x) => x.status === 'pending');
  const lastBroken = promises.filter((x) => x.status === 'broken').at(-1);
  const lastKept = promises.filter((x) => x.status === 'kept').at(-1);
  if (pending) lines.push(`Vous m’avez promis une décision avant le ${pending.due.split('-').reverse().join('/')}. Je compte dessus.`);
  else if (lastBroken && lastBroken.due >= simAddDaysLocal(c.world.currentDate, -30)) lines.push(`Vous m’aviez promis une décision avant le ${lastBroken.due.split('-').reverse().join('/')}. Je n’ai rien vu venir.`);
  else if (lastKept && lastKept.due >= simAddDaysLocal(c.world.currentDate, -30)) lines.push('Vous avez tenu parole l’autre jour. Ça compte.');
  else if (met && met >= simAddDaysLocal(c.world.currentDate, -6) && met < c.world.currentDate) lines.push(`On s’est vus le ${met.split('-').reverse().join('/')}.`);
  // Ce qu'il attend.
  const d = person.dossierId ? simOf(c).dossiers.find((x) => x.id === person.dossierId) : undefined;
  // Le bâtiment de la personne (sert aussi à dire le dossier à la première personne).
  const b = view.buildings.find((x) => x.id === person.at)!;
  const raw = campusOf(c).buildings.find((x) => x.id === person.at)!;
  const aboutMyPlace = d?.data.building === person.at;
  if (d) {
    const mine = d.actors.find((a) => a.who === person.name);
    const opening = aboutMyPlace ? `${b.label} s’use (${b.state}/100), il faut trancher. ${b.effect}` : d.situation;
    lines.push(mine ? `${opening} ${mine.argument}` : opening);
    choices.push({ label: 'Voir le dossier', detail: `${d.options.length} options, échéance le ${d.deadline.split('-').reverse().join('/')}`, openDossier: d.id });
  } else if (person.waiting) {
    lines.push(`Je voulais vous parler de ceci : ${person.waiting.charAt(0).toLowerCase()}${person.waiting.slice(1)}.`);
  }
  // Son bâtiment (sauf quand le dossier en parle déjà).
  if (d) { /* un dossier est ouvert : la conversation s'y tient, le bâtiment attendra */ }
  else if (b.works) {
    lines.push(`Le chantier (${b.label.toLowerCase()}) avance : ${Math.round(b.works.progress * 100)} %, fin prévue le ${b.works.end.split('-').reverse().join('/')}${b.works.delayed ? ', avec du retard' : ''}.`);
    choices.push({ label: 'Visiter le chantier', detail: 'Un rendez-vous ; le risque de retard du mois baisse.', command: { kind: 'visit', building: b.id } });
  } else if (raw.studies.renovation && raw.studies.renovation.until >= c.world.currentDate) {
    lines.push(`Le devis de rénovation est arrivé : ${formatEuros(cents(raw.studies.renovation.cost))} sur ${raw.studies.renovation.months} mois.`);
    choices.push({ label: 'Financer la rénovation', detail: `${formatEuros(cents(raw.studies.renovation.cost))}, payés chaque mois au grand livre.`, command: { kind: 'fund', building: b.id, works: 'renovation' } });
  } else if (b.state < 70) {
    lines.push(`${b.label} s’use (${b.state}/100). ${b.effect}`);
    choices.push({ label: 'Commander une étude de rénovation', detail: 'Un rendez-vous et le coût de l’étude ; vous recevez un devis.', command: { kind: 'study', building: b.id, works: 'renovation' } });
  } else if (canExtend(raw) && raw.studies.extension === undefined && person.mood >= 55) {
    lines.push(`Si un jour on veut aller plus loin, ${b.label.toLowerCase()} peut grandir.`);
  }
  if (lines.length === (person.present ? 0 : 1)) lines.push('Rien de particulier, président. Le travail suit son cours.');
  // Promettre une décision : seulement sur un dossier ouvert, une promesse à la fois.
  if (d && !pending) choices.push({ label: 'Promettre une décision rapide', detail: `Avant le ${[simAddDaysLocal(c.world.currentDate, 5), d.deadline].sort()[0]!.split('-').reverse().join('/')}. Tenue, il vous fera davantage confiance ; oubliée, il s’en souviendra.`, command: { kind: 'promise', role, dossierId: d.id } });
  const topic = staffOf(c, role) ? topicOf(c, staffOf(c, role)!) : null;
  const recent = !!met && met >= simAddDaysLocal(c.world.currentDate, -6);
  const effect = topic ? 'Il pourra vous exposer ce qui le préoccupe.' : recent ? 'Vous vous êtes vus il y a peu et il n’a rien de neuf : il risque de trouver le temps long.' : 'Un point sur le travail courant.';
  const now = { date: c.world.currentDate, part: currentPart(c) };
  const booked = bookingsOf(c).find((b) => b.who === person.id && !b.done);
  if (booked) choices.push({ label: `Rendez-vous prévu le ${booked.date.split('-').reverse().join('/')} (${PART_LABEL[booked.part].toLowerCase()})`, detail: 'Il aura lieu à ce moment-là.' });
  else if (person.present && isFree(c, now)) choices.push({ label: 'Le recevoir maintenant', detail: `Prend votre ${PART_LABEL[now.part].toLowerCase()} et un rendez-vous de la semaine. ${effect}`, command: { kind: 'meet', role } });
  else {
    const m = nextMeetable(c, role);
    if (m) choices.push({ label: 'Prendre rendez-vous', detail: `Le ${m.date.split('-').reverse().join('/')}, ${PART_LABEL[m.part].toLowerCase()} : il sera au club. ${effect}`, command: { kind: 'book', role } });
  }
  return { person, lines, choices };
}

/** Conversation avec un joueur qui attend : ce qu'il réclame, son moral, et le dossier s'il y en a un. */
export interface PlayerConversation { player: ScenePlayer; lines: string[]; choices: ConversationChoice[] }

export function playerConversationOf(c: Career, playerId: string): PlayerConversation | null {
  const player = sceneView(c).players.find((p) => p.id === playerId);
  if (!player) return null;
  const p = c.world.players[playerId]!;
  const lines: string[] = [];
  const choices: ConversationChoice[] = [];
  const d = player.dossierId ? simOf(c).dossiers.find((x) => x.id === player.dossierId) : undefined;
  if (d?.kind === 'jeune-temps-de-jeu') lines.push(`Président, je m’entraîne bien et je joue à peine. ${d.known[0] ?? ''}. Je veux une vraie chance ici, sinon il faudra en parler.`);
  else if (d?.kind === 'jeune-veut-partir') lines.push('Je pense que c’est le moment pour moi de partir. Mon agent a des contacts.');
  else lines.push(`Je voulais vous parler de ceci : ${lc(player.waiting)}.`);
  if (player.mood < 45) lines.push('Je ne vais pas vous mentir, le moral n’est pas bon.');
  else if (player.mood >= 70) lines.push('Je suis bien au club, je veux juste avancer.');
  if (p.contract) lines.push(`Mon contrat court jusqu’au ${p.contract.end.split('-').reverse().join('/')}.`);
  if (d) choices.push({ label: 'Voir le dossier', detail: `${d.options.length} options, échéance le ${d.deadline.split('-').reverse().join('/')}`, openDossier: d.id });
  const coach = staffOf(c, 'COACH');
  if (coach) choices.push({ label: `En parler à ${coach.firstName} ${coach.lastName}`, detail: 'L’entraîneur compose l’équipe : allez écouter sa position.', openPerson: 'COACH' });
  return { player, lines, choices };
}
