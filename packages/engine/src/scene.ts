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
import type { IsoDate } from './world/types.ts';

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
  /** Relation avec le président, 0-100. */
  mood: number;
  /** Le bâtiment où on le trouve. */
  at: BuildingId;
  /** Ce qu'il attend de vous, s'il attend quelque chose. */
  waiting: string | null;
  dossierId: number | null;
}

export interface SceneView {
  date: IsoDate;
  light: DayLight;
  colors: [string, string];
  clubName: string;
  buildings: SceneBuilding[];
  people: ScenePerson[];
}

/** Où travaille chaque responsable. */
export const POST_OF: Partial<Record<StaffRole, BuildingId>> = { DG: 'bureaux', DAF: 'bureaux', COACH: 'entrainement', DS: 'entrainement', SCOUT: 'academie', COM: 'boutique' };
const SCENE_ROLES: StaffRole[] = ['COACH', 'DS', 'DAF', 'DG', 'SCOUT', 'COM'];
const AGENT_OF: Partial<Record<StaffRole, AgentKind>> = { DS: 'DS', COACH: 'COACH', DAF: 'DAF' };

function lightOf(c: Career): DayLight {
  // Le jour du moteur n'a pas d'heure : la lumière suit le jour de la semaine (matin le lundi des briefings,
  // soir les jours de match, journée sinon).
  const d = c.world.currentDate;
  const match = c.season.fixtures.some((f) => f.date === d && (f.homeId === c.clubId || f.awayId === c.clubId));
  if (match) return 'soir';
  return new Date(`${d}T12:00:00Z`).getUTCDay() === 1 ? 'matin' : 'journee';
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
    people.push({
      id: s.id, role, roleLabel: ROLE_LABEL[role], name, age: ageAt(s.birthDate, c.world.currentDate),
      mood: Math.round(s.relation), at: POST_OF[role] ?? 'bureaux', waiting: wait?.text ?? null, dossierId: wait?.dossierId ?? null,
    });
  }
  return { date: c.world.currentDate, light: lightOf(c), colors: (club.colors ?? ['#1f6f43', '#ffffff']) as [string, string], clubName: club.name, buildings, people };
}

/* ------------------------------------------------------------------ */
/* Conversation                                                        */
/* ------------------------------------------------------------------ */

export type SceneCommand =
  | { kind: 'meet'; role: StaffRole }
  | { kind: 'study'; building: BuildingId; works: WorksKind }
  | { kind: 'fund'; building: BuildingId; works: WorksKind }
  | { kind: 'visit'; building: BuildingId }
  | { kind: 'decide'; dossierId: number; optionId: string };

export interface ConversationChoice { label: string; detail: string; command?: SceneCommand; openDossier?: number }
export interface Conversation { person: ScenePerson; lines: string[]; choices: ConversationChoice[] }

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
  if (person.mood < 40) lines.push(last && last.delta < 0 ? `Je vais être franc, je n’ai pas digéré ceci : ${lc(last.text)}.` : 'Je vais être franc : je ne me sens pas soutenu ces temps-ci.');
  else if (person.mood >= 70) lines.push(last && last.delta > 0 ? `Je n’oublie pas : ${lc(last.text)}. On avance bien ensemble.` : 'On avance bien ensemble, président.');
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
  if (aboutMyPlace) { /* le dossier porte déjà la situation du bâtiment et ses choix */ }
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
  if (!lines.length) lines.push('Rien de particulier, président. Le travail suit son cours.');
  choices.push({ label: 'Prendre le temps de l’écouter', detail: 'Un rendez-vous de votre agenda. Il s’en souviendra (+3 de relation, une fois par mois).', command: { kind: 'meet', role } });
  return { person, lines, choices };
}
