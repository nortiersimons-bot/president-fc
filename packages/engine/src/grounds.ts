/**
 * Transformation v2 · lot E : les lieux du club habités par leurs gens.
 *
 * - Centre d'entraînement : la séance du moment (selon le planning de l'entraîneur), le groupe disponible, les
 *   blessés à l'infirmerie, les suspendus, et les joueurs qui attendent une réponse du président.
 * - Académie : les jeunes du club (19 ans au plus), leur niveau actuel et leur temps de jeu ; jamais leur potentiel,
 *   que le président ne connaît pas. Le recruteur jeunes est là ou non, selon son planning. Les approches étrangères.
 * - Salle de presse : les interviews demandées (média, question, réponses et leurs effets), la revue de presse,
 *   le climat médiatique.
 * - Local des supporters : chaque organisation, son responsable, sa taille, ce qu'elle a retenu en dernier et le sens
 *   dans lequel évolue sa confiance (somme des faits retenus sur 60 jours).
 *
 * Rien n'est inventé ici : chaque vue lit l'état de la partie.
 */
import type { Career } from './career.ts';
import { myFixtures } from './career.ts';
import { academyOf, academyQuality, bestProspect } from './academy.ts';
import { currentPart, PART_LABEL, presenceOf, type Presence } from './daily.ts';
import { imageOf } from './imagePresident.ts';
import { answersFor, nextFreeInterview, pressOf, type Outlet, type PressItem } from './press.ts';
import { recentRole, type SquadRole } from './saleDossier.ts';
import { sceneView } from './scene.ts';
import { associationOf, CLAIM_TEXT, LINE_LABEL, tieBetween, tieLabel, type Line, type OrgKind } from './sim/association.ts';
import { simAddDays } from './sim/core.ts';
import { staffOf } from './staff/president.ts';
import type { StaffRole } from './staff/staff.ts';
import { perceivedAbility, POSITION_LABEL } from './transfer/president.ts';
import { ageAt } from './world/dates.ts';
import type { IsoDate, Player, Position } from './world/types.ts';

const DAY = 86_400_000;
const daysBetween = (a: IsoDate, b: IsoDate) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY);
const pname = (p: Player) => `${p.firstName} ${p.lastName}`;

export interface StaffHere { name: string; present: boolean; where: string; doing: string }
function staffHere(c: Career, role: StaffRole): StaffHere | null {
  const s = staffOf(c, role);
  if (!s) return null;
  const pr: Presence = presenceOf(c, role, s.id, c.world.currentDate, currentPart(c));
  return { name: `${s.firstName} ${s.lastName}`, present: pr.at !== null, where: pr.where, doing: pr.doing };
}

/* ------------------------------------------------------------------ */
/* Centre d'entraînement                                               */
/* ------------------------------------------------------------------ */

export type TrainingStatus = 'groupe' | 'blesse' | 'suspendu';
export interface TrainingPlayer {
  id: string;
  name: string;
  lastName: string;
  position: Position;
  posLabel: string;
  age: number;
  morale: number;
  status: TrainingStatus;
  /** « 12 jours d'absence », « suspendu 2 matchs ». */
  detail: string | null;
  role: SquadRole;
  minutes: number;
  possible: number;
  /** Ce qu'il attend du président (dossier ouvert), s'il attend quelque chose. */
  waiting: string | null;
}
export interface TrainingView {
  date: IsoDate;
  partLabel: string;
  coach: StaffHere | null;
  ds: StaffHere | null;
  /** Séance en cours : seulement si l'entraîneur est au centre d'entraînement. */
  session: { on: boolean; label: string };
  players: TrainingPlayer[];
  counts: { groupe: number; blesses: number; suspendus: number };
  nextMatch: { opponent: string; home: boolean; inDays: number } | null;
}

export function trainingView(c: Career): TrainingView {
  const club = c.world.clubs[c.clubId]!;
  const date = c.world.currentDate;
  const coach = staffHere(c, 'COACH');
  const s = staffOf(c, 'COACH');
  const pr = s ? presenceOf(c, 'COACH', s.id, date, currentPart(c)) : null;
  const on = !!pr && pr.at === 'entrainement';
  const waiting = new Map(sceneView(c).players.map((p) => [p.id, p.waiting]));
  const players = club.playerIds.map((id) => c.world.players[id]!).filter(Boolean).map((p): TrainingPlayer => {
    const status: TrainingStatus = p.injuryDays > 0 ? 'blesse' : p.suspensionMatches > 0 ? 'suspendu' : 'groupe';
    const r = recentRole(c, p);
    return {
      id: p.id, name: pname(p), lastName: p.lastName, position: p.position, posLabel: POSITION_LABEL[p.position], age: ageAt(p.birthDate, date),
      morale: Math.round(p.morale), status,
      detail: status === 'blesse' ? `${p.injuryDays} jour${p.injuryDays > 1 ? 's' : ''} d’absence` : status === 'suspendu' ? `suspendu ${p.suspensionMatches} match${p.suspensionMatches > 1 ? 's' : ''}` : null,
      role: r.role, minutes: r.minutes, possible: r.possible, waiting: waiting.get(p.id) ?? null,
    };
  });
  const next = myFixtures(c).filter((f) => !f.result && f.date >= date).sort((a, b) => a.date.localeCompare(b.date))[0];
  const opp = next ? c.world.clubs[next.homeId === c.clubId ? next.awayId : next.homeId] : undefined;
  return {
    date, partLabel: PART_LABEL[currentPart(c)], coach, ds: staffHere(c, 'DS'),
    session: { on, label: on ? pr!.doing : pr ? `Pas de séance : l’entraîneur est ${pr.where}` : 'Pas d’entraîneur en poste' },
    players,
    counts: { groupe: players.filter((p) => p.status === 'groupe').length, blesses: players.filter((p) => p.status === 'blesse').length, suspendus: players.filter((p) => p.status === 'suspendu').length },
    nextMatch: next && opp ? { opponent: opp.shortName ?? opp.name, home: next.homeId === c.clubId, inDays: daysBetween(date, next.date) } : null,
  };
}

/* ------------------------------------------------------------------ */
/* Académie                                                            */
/* ------------------------------------------------------------------ */

export const YOUTH_MAX_AGE = 19;
export interface AcademyYouth {
  id: string;
  name: string;
  age: number;
  posLabel: string;
  /** Niveau actuel au poste, tel que le staff l'estime (comme dans l'effectif). */
  level: number;
  role: SquadRole;
  minutes: number;
  /** Le recruteur jeunes le désigne comme le meilleur espoir du club. */
  prospect: boolean;
  /** Approche étrangère en attente de réponse. */
  approach: { id: string; country: string; compensation: number; wageAsked: number; decideBy: IsoDate } | null;
}
export interface AcademyView {
  quality: number;
  rank: number | null;
  scout: StaffHere | null;
  youth: AcademyYouth[];
  /** Niveau moyen du onze habituel, pour situer les jeunes. */
  firstTeamLevel: number;
  approachesPending: number;
  extraBudgetEuros: number;
}

export function academyView(c: Career): AcademyView {
  const club = c.world.clubs[c.clubId]!;
  const date = c.world.currentDate;
  const a = academyOf(c);
  const q = academyQuality(c.world, club);
  const prospect = bestProspect(c);
  const all = club.playerIds.map((id) => c.world.players[id]!).filter(Boolean);
  const best = all.map((p) => perceivedAbility(c, p)).sort((x, y) => y - x).slice(0, 11);
  const youth = all.filter((p) => ageAt(p.birthDate, date) <= YOUTH_MAX_AGE).map((p): AcademyYouth => {
    const r = recentRole(c, p);
    const ap = a.approaches.find((x) => x.status === 'pending' && x.playerId === p.id);
    return {
      id: p.id, name: pname(p), age: ageAt(p.birthDate, date), posLabel: POSITION_LABEL[p.position], level: Math.round(perceivedAbility(c, p)),
      role: r.role, minutes: r.minutes, prospect: p.id === prospect,
      approach: ap ? { id: ap.id, country: ap.country, compensation: ap.compensation, wageAsked: ap.wageAsked, decideBy: ap.decideBy } : null,
    };
  }).sort((x, y) => y.age - x.age || y.level - x.level || x.id.localeCompare(y.id));
  return {
    quality: q.quality, rank: q.rank, scout: staffHere(c, 'SCOUT'), youth,
    firstTeamLevel: best.length ? Math.round(best.reduce((s, v) => s + v, 0) / best.length) : 0,
    approachesPending: a.approaches.filter((x) => x.status === 'pending').length,
    extraBudgetEuros: a.extraBudgetEuros,
  };
}

/* ------------------------------------------------------------------ */
/* Salle de presse                                                     */
/* ------------------------------------------------------------------ */

export interface PressRoomView {
  pending: { id: string; outlet: Outlet; question: string; decideBy: IsoDate; daysLeft: number; answers: { id: string; label: string; effect: string }[] }[];
  /** Dernière interview à laquelle le président a répondu (ou s'est tu). */
  last: { outlet: Outlet; question: string; answer: string; date: IsoDate } | null;
  review: PressItem[];
  media: number;
  mediaLabel: string;
  /** Prochaine interview libre utile (null : possible maintenant). */
  freeNext: IsoDate | null;
  com: StaffHere | null;
}

export const mediaLabel = (v: number) => (v >= 75 ? 'La presse vous soutient' : v >= 60 ? 'Presse bienveillante' : v >= 45 ? 'Presse réservée' : v >= 30 ? 'Presse critique' : 'Presse hostile');

export function pressRoomView(c: Career): PressRoomView {
  const s = pressOf(c);
  const date = c.world.currentDate;
  const pending = s.interviews.filter((i) => i.status === 'pending').map((i) => ({
    id: i.id, outlet: i.outlet, question: i.question, decideBy: i.decideBy, daysLeft: daysBetween(date, i.decideBy),
    answers: answersFor(i.kind).map((a) => ({ id: a.id, label: a.label, effect: a.effect })),
  }));
  const done = s.interviews.find((i) => i.status !== 'pending');
  const media = Math.round(imageOf(c).media);
  return {
    pending,
    last: done ? { outlet: done.outlet, question: done.question, answer: answersFor(done.kind).find((a) => a.id === done.answerId)?.label ?? 'Pas de commentaire', date: done.date } : null,
    review: s.review.slice(0, 6),
    media, mediaLabel: mediaLabel(media),
    freeNext: nextFreeInterview(c),
    com: staffHere(c, 'COM'),
  };
}

/* ------------------------------------------------------------------ */
/* Local des supporters                                                */
/* ------------------------------------------------------------------ */

export interface LocalOrg {
  id: string;
  kind: OrgKind;
  name: string;
  leader: { id: string; name: string; age: number; line: Line; lineLabel: string; since: IsoDate; recent: boolean };
  members: number;
  trust: number;
  tension: number;
  /** Somme des faits retenus sur 60 jours : la confiance monte, baisse ou reste stable. */
  trend: number;
  /** Ce qu'elle a retenu en dernier. */
  lastWord: { date: IsoDate; text: string; delta: number } | null;
  claims: string[];
  split: boolean;
}
export interface SupportersLocalView {
  orgs: LocalOrg[];
  /** Relations les plus marquées entre organisations. */
  ties: { a: string; b: string; value: number; label: string }[];
}

export function supportersLocalView(c: Career): SupportersLocalView {
  const st = associationOf(c);
  const date = c.world.currentDate;
  const since = simAddDays(date, -60);
  const orgs = st.orgs.map((o): LocalOrg => {
    const mem = [...o.memory].sort((a, b) => b.date.localeCompare(a.date));
    return {
      id: o.id, kind: o.kind, name: o.name,
      leader: { id: o.leader.id, name: o.leader.name, age: o.leader.age, line: o.leader.line, lineLabel: LINE_LABEL[o.leader.line], since: o.leader.since, recent: !o.leader.id.endsWith('-resp-1') && o.leader.since > simAddDays(date, -60) },
      members: o.members, trust: o.trust, tension: o.tension,
      trend: mem.filter((m) => m.date >= since).reduce((s, m) => s + m.delta, 0),
      lastWord: mem[0] ? { date: mem[0].date, text: mem[0].text, delta: mem[0].delta } : null,
      claims: o.claims.map((k) => CLAIM_TEXT[k.topic]),
      split: !!o.splitFrom,
    };
  });
  const ties: SupportersLocalView['ties'] = [];
  for (let i = 0; i < st.orgs.length; i++) for (let j = i + 1; j < st.orgs.length; j++) {
    const a = st.orgs[i]!, b = st.orgs[j]!;
    const v = tieBetween(c, a.id, b.id);
    if (v <= 35 || v >= 65) ties.push({ a: a.name, b: b.name, value: v, label: tieLabel(v) });
  }
  ties.sort((x, y) => Math.abs(y.value - 55) - Math.abs(x.value - 55));
  return { orgs, ties: ties.slice(0, 3) };
}
