/**
 * Transformation v2 · lot C : le bureau présidentiel (choix de Simon, 1/12 : « Bureau présidentiel d'abord »).
 *
 * Le bureau est l'écran d'arrivée. Tout ce qu'on y voit vient de l'état de la partie :
 * - la pile de dossiers a la hauteur des décisions qui attendent vraiment le président ;
 * - le visiteur à la porte est une personne présente au club à ce moment (planning du lot B) qui attend une réponse
 *   sur un dossier ouvert, ou le directeur général quand la réunion de direction est convoquée. Personne ne vient
 *   « pour la forme » : sans sujet, la porte reste fermée ;
 * - le briefing du jour reprend l'identité de la journée, les rendez-vous, les échéances proches et les points du
 *   briefing de la semaine qui demandent de l'attention ;
 * - l'écran mural montre le prochain match.
 *
 * La salle du conseil (`boardroomScene`) place autour de la table les personnes qui ont une position sur l'ordre du
 * jour, avec leur avis sujet par sujet : les désaccords se voient avant d'ouvrir le détail.
 */
import type { Career } from './career.ts';
import { myNextFixture } from './career.ts';
import { agentViews, AGENT_LABEL, type AgentKind } from './agents.ts';
import { bookingsOf, meetingRequests } from './agenda.ts';
import { currentMeeting, type Meeting } from './boardroom.ts';
import { licencePlan } from './licencePlan.ts';
import { weeklyBriefing, type BriefingLevel, type BriefingTarget } from './briefing.ts';
import { currentPart, dayView, PART_LABEL } from './daily.ts';
import { pendingDilemmas } from './dilemmas.ts';
import { sceneView, type DayLight } from './scene.ts';
import { presidentDossiers, simOf } from './sim/core.ts';
import { staffOf } from './staff/president.ts';
import type { StaffRole } from './staff/staff.ts';
import type { IsoDate } from './world/types.ts';

export interface OfficeVisitor {
  kind: 'staff' | 'player' | 'meeting';
  /** Poste (personnel, directeur général pour la réunion) ou identifiant du joueur. */
  role?: StaffRole;
  playerId?: string;
  /** Identifiant de la personne : sert de graine à sa silhouette. */
  id: string;
  name: string;
  roleLabel: string;
  age: number;
  mood: number;
  /** Ce qui l'amène. */
  reason: string;
  dossierId: number | null;
}

export interface OfficeBriefingLine { level: BriefingLevel; area: string; text: string; target?: BriefingTarget | 'dossier'; dossierId?: number }

export interface OfficeView {
  date: IsoDate;
  part: 'am' | 'pm' | 'eve';
  partLabel: string;
  light: DayLight;
  /** Décisions qui attendent le président (hauteur de la pile). */
  pile: { count: number; level: 0 | 1 | 2 | 3 };
  visitor: OfficeVisitor | null;
  /** Autres personnes qui attendent une réponse et sont au club en ce moment. */
  waiting: OfficeVisitor[];
  briefing: OfficeBriefingLine[];
  /** Réunion de direction convoquée ou en cours. */
  meeting: { status: Meeting['status']; items: number; deadline: IsoDate } | null;
  /** Écran mural : le prochain match. */
  screen: { title: string; line: string; inDays: number } | null;
}

const DAY = 86_400_000;
const daysBetween = (a: IsoDate, b: IsoDate) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY);
const frDate = (d: IsoDate) => d.split('-').reverse().slice(0, 2).join('/');

/** Nombre de décisions sur le bureau : dossiers, propositions du staff, dilemmes, réunion, demandes de rendez-vous. */
export function officePile(c: Career): number {
  const meeting = currentMeeting(c);
  const requests = c.phase === 'season' ? meetingRequests(c).filter((r) => r.status === 'pending').length : 0;
  return presidentDossiers(c).length + c.proposals.filter((p) => p.status === 'pending').length + pendingDilemmas(c).length + (meeting ? 1 : 0) + requests;
}

export const pileLevel = (n: number): 0 | 1 | 2 | 3 => (n <= 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : 3);

export function officeView(c: Career): OfficeView {
  const date = c.world.currentDate;
  const part = currentPart(c);
  const scene = sceneView(c);
  const day = dayView(c);
  const dossiers = simOf(c).dossiers;
  const deadlineOf = (id: number | null) => (id === null ? '9999-12-31' : dossiers.find((d) => d.id === id)?.deadline ?? '9999-12-31');

  // Qui attend une réponse et se trouve au club en ce moment.
  const candidates: OfficeVisitor[] = [];
  for (const p of scene.people) {
    if (!p.present || p.dossierId === null || !p.waiting) continue;
    candidates.push({ kind: 'staff', role: p.role, id: p.id, name: p.name, roleLabel: p.roleLabel, age: p.age, mood: p.mood, reason: p.waiting, dossierId: p.dossierId });
  }
  for (const p of scene.players) {
    candidates.push({ kind: 'player', playerId: p.id, id: p.id, name: p.name, roleLabel: p.position, age: p.age, mood: p.mood, reason: p.waiting, dossierId: p.dossierId });
  }
  // Un même dossier n'amène qu'une personne à la porte.
  const seen = new Set<number>();
  const unique = candidates
    .sort((a, b) => deadlineOf(a.dossierId).localeCompare(deadlineOf(b.dossierId)))
    .filter((v) => {
      if (v.dossierId === null) return true;
      if (seen.has(v.dossierId)) return false;
      seen.add(v.dossierId);
      return true;
    });

  const meeting = currentMeeting(c);
  const dg = staffOf(c, 'DG');
  const dgHere = dg ? scene.people.find((p) => p.role === 'DG')?.present ?? false : false;
  if (meeting && meeting.status === 'open' && dg && dgHere && !unique.some((v) => v.role === 'DG')) {
    const n = meeting.items.length;
    unique.push({
      kind: 'meeting', role: 'DG', id: dg.id, name: `${dg.firstName} ${dg.lastName}`, roleLabel: 'Directeur général', age: 0, mood: Math.round(dg.morale),
      reason: `La réunion de direction est convoquée : ${n} sujet${n > 1 ? 's' : ''}, à tenir avant le ${frDate(meeting.deadline)}`, dossierId: null,
    });
  }
  // La réunion à tenir passe avant un dossier dont l'échéance est plus lointaine.
  if (meeting?.status === 'open') unique.sort((a, b) => (a.kind === 'meeting' ? meeting.deadline : deadlineOf(a.dossierId)).localeCompare(b.kind === 'meeting' ? meeting.deadline : deadlineOf(b.dossierId)));
  const [visitor = null, ...waiting] = unique;

  // Briefing du jour.
  const briefing: OfficeBriefingLine[] = [];
  briefing.push({ level: day.identity.kind === 'match' || day.identity.kind === 'echeance' ? 'watch' : 'ok', area: 'Aujourd’hui', text: `${day.identity.label}. ${day.identity.detail}` });
  for (const b of bookingsOf(c).filter((x) => x.date === date && !x.done)) briefing.push({ level: 'ok', area: 'Agenda', text: `${b.label} (${PART_LABEL[b.part].toLowerCase()})` });
  for (const d of day.deadlines) {
    const n = daysBetween(date, d.deadline);
    briefing.push({ level: n <= 1 ? 'urgent' : 'watch', area: 'Échéance', text: `${d.title} : ${n <= 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} jours`}`, target: 'dossier', dossierId: d.id });
  }
  // Lot F : la licence au briefing dès que des points ou la licence elle-même sont en jeu.
  const lic = licencePlan(c);
  if (lic.risk === 'points' || lic.risk === 'refus') briefing.push({ level: lic.risk === 'refus' ? 'urgent' : 'watch', area: 'Licence', text: lic.verdict, target: 'club:finances' });
  for (const p of day.promises) briefing.push({ level: 'watch', area: 'Promesse', text: `Décision promise à ${p.name} avant le ${frDate(p.due)} : ${p.title}` });
  for (const x of weeklyBriefing(c).items.filter((i) => i.level !== 'ok' && i.area !== 'Dossiers').slice(0, 3)) briefing.push({ level: x.level, area: x.area, text: x.text, ...(x.target ? { target: x.target } : {}) });

  const next = c.phase === 'season' ? myNextFixture(c) : undefined;
  let screen: OfficeView['screen'] = null;
  if (next) {
    const home = next.homeId === c.clubId;
    const opp = c.world.clubs[home ? next.awayId : next.homeId]!;
    const n = daysBetween(date, next.date);
    screen = { title: n <= 0 ? 'Ce soir' : n === 1 ? 'Demain' : `Dans ${n} jours`, line: `${home ? 'Contre' : 'À'} ${opp.shortName ?? opp.name}`, inDays: n };
  }

  const count = officePile(c);
  return {
    date, part, partLabel: PART_LABEL[part], light: scene.light,
    pile: { count, level: pileLevel(count) },
    visitor, waiting, briefing,
    meeting: meeting ? { status: meeting.status, items: meeting.items.length, deadline: meeting.deadline } : null,
    screen,
  };
}

/* ------------------------------------------------------------------ */
/* Salle du conseil                                                    */
/* ------------------------------------------------------------------ */

export interface BoardSeat {
  agent: AgentKind | 'DG' | 'president';
  name: string;
  roleLabel: string;
  refId: string | null;
  kind: 'staff' | 'owner' | 'player' | 'president';
  trust: number | null;
  /** Avis sujet par sujet (identifiant du sujet → option défendue). */
  stances: Record<string, string>;
}
export interface BoardroomScene {
  seats: BoardSeat[];
  /** Sujets où les avis divergent. */
  contested: string[];
  /** Notes d'étude posées sur la table. */
  documents: { itemId: string; title: string }[];
  /** Engagements inscrits depuis l'ouverture de la réunion. */
  commitments: { text: string; dueOn: IsoDate; status: string }[];
}

export function boardroomScene(c: Career, m: Meeting): BoardroomScene {
  const views = agentViews(c);
  const seats: BoardSeat[] = [{ agent: 'president', name: 'Vous', roleLabel: 'Président', refId: null, kind: 'president', trust: null, stances: {} }];
  const dg = staffOf(c, 'DG');
  if (dg) seats.push({ agent: 'DG', name: `${dg.firstName} ${dg.lastName}`, roleLabel: 'Directeur général, convoque et tient le procès-verbal', refId: dg.id, kind: 'staff', trust: null, stances: {} });
  for (const it of m.items) {
    for (const p of it.positions) {
      let s = seats.find((x) => x.agent === p.agent);
      if (!s) {
        const v = views.find((x) => x.id === p.agent);
        s = { agent: p.agent, name: p.name, roleLabel: AGENT_LABEL[p.agent], refId: v?.refId ?? null, kind: v?.kind ?? 'staff', trust: v?.trust ?? null, stances: {} };
        seats.push(s);
      }
      s.stances[it.id] = p.optionId;
    }
  }
  const contested = m.items.filter((it) => new Set(it.positions.map((p) => p.optionId)).size > 1).map((it) => it.id);
  const documents = m.items.filter((it) => it.study?.text).map((it) => ({ itemId: it.id, title: it.title }));
  const commitments = (c.commitments?.list ?? [])
    .filter((k) => k.madeOn >= m.date && /réunion|direction/.test(k.text))
    .map((k) => ({ text: k.text, dueOn: k.dueOn, status: k.status }));
  return { seats, contested, documents, commitments };
}
