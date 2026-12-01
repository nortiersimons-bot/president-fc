/**
 * Transformation v2 · lot B : la journée du président (choix de Simon, 1/12 : « par jour, journée en 3 moments »).
 *
 * - Le jour a une identité tirée du calendrier réel : match, veille, lendemain, rendez-vous, échéance, ou journée
 *   calme assumée. Rien n'est inventé pour remplir la journée.
 * - Chaque journée a trois moments (matin, après-midi, soir). Le président avance de moment en moment ; un entretien
 *   occupe le moment en cours. Après le soir, le jour suivant commence (simulation du monde comprise).
 * - Les responsables suivent un planning : au poste, en déplacement, au repos. On ne parle qu'à ceux qui sont là ;
 *   pour les autres, on prend rendez-vous à un moment où ils seront au club.
 * - Une rencontre n'apporte rien d'automatique : son effet dépend de ce que la personne avait à dire, de la
 *   fréquence des entretiens et des promesses faites. L'humeur (moral du moment) est distincte de la relation
 *   (durable) et de la confiance (crédit accordé à la parole du président).
 */
import type { Career } from './career.ts';
import { DAY_PARTS, agendaOf, bookingsOf, isFree, matchMoments, weekDays, weeklySlots, type Booking, type DayPart, type Moment } from './agenda.ts';
import { react, type AgentKind } from './agents.ts';
import type { BuildingId } from './campus.ts';
import { ambitionsOf, ambitionView } from './sim/ambitions.ts';
import { journalRecord, simAddDays, simOf, type Dossier } from './sim/core.ts';
import { staffOf } from './staff/president.ts';
import { ROLE_LABEL, type StaffMember, type StaffRole } from './staff/staff.ts';
import type { IsoDate } from './world/types.ts';

export const PART_LABEL: Record<DayPart, string> = { am: 'Matin', pm: 'Après-midi', eve: 'Soir' };
const NEXT: Record<DayPart, DayPart | null> = { am: 'pm', pm: 'eve', eve: null };
const POST: Record<StaffRole, BuildingId> = { DG: 'bureaux', DAF: 'bureaux', COACH: 'entrainement', DS: 'entrainement', SCOUT: 'academie', COM: 'boutique' };
const AGENT_OF: Partial<Record<StaffRole, AgentKind>> = { DS: 'DS', COACH: 'COACH', DAF: 'DAF' };
export const DAILY_ROLES: StaffRole[] = ['COACH', 'DS', 'DAF', 'DG', 'SCOUT', 'COM'];

/** Moment en cours de la journée du président. */
export function currentPart(c: Career): DayPart {
  return c.daypart ?? 'am';
}

/* ------------------------------------------------------------------ */
/* Calendrier                                                          */
/* ------------------------------------------------------------------ */

interface FixtureToday { home: boolean; opponent: string; date: IsoDate }
function fixtureOn(c: Career, date: IsoDate): FixtureToday | null {
  const f = c.season.fixtures.find((x) => x.date === date && (x.homeId === c.clubId || x.awayId === c.clubId));
  if (!f) return null;
  const opp = c.world.clubs[f.homeId === c.clubId ? f.awayId : f.homeId];
  return { home: f.homeId === c.clubId, opponent: opp?.name ?? 'l’adversaire', date };
}
const dow = (d: IsoDate) => new Date(`${d}T12:00:00Z`).getUTCDay(); // 0 dimanche
/** Petit hachage stable : les déplacements ponctuels (observation, réunions) sont les mêmes à chaque lecture. */
function h(s: string): number { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

/* ------------------------------------------------------------------ */
/* Présence                                                            */
/* ------------------------------------------------------------------ */

export interface Presence {
  /** Le bâtiment où on le trouve, ou null s'il n'est pas au club. */
  at: BuildingId | null;
  /** Où il est, en clair (« au centre d'entraînement », « en déplacement à Genk », « rentré chez lui »). */
  where: string;
  /** Ce qu'il fait. */
  doing: string;
}

const PLACE: Record<BuildingId, string> = { bureaux: 'aux bureaux', entrainement: 'au centre d’entraînement', academie: 'à l’académie', boutique: 'à la boutique', medical: 'au centre médical', stade: 'au stade' };
const here = (at: BuildingId, doing: string): Presence => ({ at, where: PLACE[at], doing });
const away = (where: string, doing = where): Presence => ({ at: null, where, doing });

/** Où se trouve un responsable à un moment donné : planning de son métier, calendrier des matchs, jours de repos. */
export function presenceOf(c: Career, role: StaffRole, staffId: string, date: IsoDate, part: DayPart): Presence {
  const f = fixtureOn(c, date);
  const prev = fixtureOn(c, simAddDays(date, -1));
  const day = dow(date);
  const weekend = day === 0 || day === 6;
  // Jour de match à domicile : tout le monde au stade le soir.
  if (f?.home && part === 'eve') return here('stade', `match contre ${f.opponent}`);
  // Déplacement : l'entraîneur et le directeur sportif partent avec l'équipe.
  if (f && !f.home && (role === 'COACH' || role === 'DS')) return away(`en déplacement à ${f.opponent}`, 'avec l’équipe');
  if (part === 'eve') return away('rentré chez lui', 'fin de journée');
  switch (role) {
    case 'COACH':
      if (prev && part === 'pm') return away('au repos après le match', 'récupération');
      if (day === 0 && !f) return away('au repos', 'jour de repos de l’équipe');
      if (f?.home) return here('entrainement', part === 'am' ? 'mise en place avant le match' : 'causerie et dernières consignes');
      return here('entrainement', part === 'am' ? (prev ? 'décrassage' : 'séance d’entraînement') : 'analyse vidéo et préparation');
    case 'DS':
      if (weekend && !f) return away('au repos', 'week-end');
      if (!weekend && h(`${staffId}:${date}`) % 9 === 0) return away('en observation à l’étranger', 'suit des joueurs');
      return part === 'am' ? here('bureaux', 'contrats et pistes du mercato') : here('entrainement', 'avec le groupe et le staff');
    case 'SCOUT':
      if (day === 0) return away('au repos', 'dimanche');
      if (day === 3 && part === 'pm') return away('à un match de jeunes à l’extérieur', 'observation');
      if (!weekend && h(`${staffId}:${date}`) % 8 === 0) return away('en tournée de détection', 'repère des jeunes');
      return here('academie', day === 6 ? 'matchs des équipes de jeunes' : 'suivi des jeunes et des éducateurs');
    case 'DAF':
      if (weekend) return away('au repos', 'week-end');
      return here('bureaux', part === 'am' ? 'trésorerie et paiements' : 'budget et contrôle');
    case 'DG':
      if (weekend && !f?.home) return away('au repos', 'week-end');
      if (weekend) return here('stade', 'préparation du match');
      if (day === 4 && part === 'pm' && h(`${staffId}:${date.slice(0, 7)}`) % 2 === 0) return away('en réunion à la Pro League', 'réunion des clubs');
      return here('bureaux', 'organisation du club');
    case 'COM':
      if (weekend && !f?.home) return away('au repos', 'week-end');
      if (weekend) return here('stade', 'accueil des partenaires');
      if ((day === 2 || day === 4) && part === 'pm') return away('chez un partenaire', 'rendez-vous commercial');
      return here(part === 'am' ? 'bureaux' : 'boutique', part === 'am' ? 'partenariats et billetterie' : 'boutique et produits du club');
  }
}

export function presenceNow(c: Career, role: StaffRole): Presence | null {
  const s = staffOf(c, role);
  return s ? presenceOf(c, role, s.id, c.world.currentDate, currentPart(c)) : null;
}

/* ------------------------------------------------------------------ */
/* La journée                                                          */
/* ------------------------------------------------------------------ */

export interface DayMoment {
  part: DayPart;
  label: string;
  current: boolean;
  past: boolean;
  /** Ce qui occupe ce moment : match, rendez-vous, routine. */
  items: string[];
  /** Responsables présents au club à ce moment. */
  present: number;
}
export interface DayView {
  date: IsoDate;
  part: DayPart;
  /** Ce qui fait la journée. */
  identity: { kind: 'match' | 'deplacement' | 'veille' | 'lendemain' | 'rendez-vous' | 'echeance' | 'repos' | 'calme'; label: string; detail: string };
  moments: DayMoment[];
  /** Dossiers dont l'échéance tombe dans les trois jours. */
  deadlines: { id: number; title: string; deadline: IsoDate }[];
  /** Promesses en cours. */
  promises: { name: string; title: string; due: IsoDate }[];
  /** Rendez-vous de l'agenda restant cette semaine. */
  slotsLeft: number;
}

const openDossiers = (c: Career): Dossier[] => (c.sim?.dossiers ?? []).filter((d) => d.status === 'ouvert' && !d.routedToStaff);

export function dayView(c: Career): DayView {
  const date = c.world.currentDate;
  const part = currentPart(c);
  const f = fixtureOn(c, date);
  const tomorrow = fixtureOn(c, simAddDays(date, 1));
  const prev = fixtureOn(c, simAddDays(date, -1));
  const books = bookingsOf(c).filter((b) => b.date === date);
  const deadlines = openDossiers(c).filter((d) => d.deadline <= simAddDays(date, 3)).map((d) => ({ id: d.id, title: d.title, deadline: d.deadline }));
  const day = dow(date);
  let identity: DayView['identity'];
  if (f?.home) identity = { kind: 'match', label: `Jour de match : ${f.opponent} à domicile`, detail: 'Coup d’envoi le soir. Le staff prépare le match, le club reçoit ses partenaires.' };
  else if (f) identity = { kind: 'deplacement', label: `Déplacement à ${f.opponent}`, detail: 'L’entraîneur et le directeur sportif sont partis avec l’équipe.' };
  else if (tomorrow) identity = { kind: 'veille', label: `Veille de match : ${tomorrow.opponent}${tomorrow.home ? ' à domicile' : ' à l’extérieur'}`, detail: 'Dernière séance, le groupe est connu. Évitez de déranger le vestiaire.' };
  else if (prev) identity = { kind: 'lendemain', label: 'Lendemain de match', detail: 'Décrassage le matin, analyse du match ; l’entraîneur est au repos l’après-midi.' };
  else if (books.length) identity = { kind: 'rendez-vous', label: books.length > 1 ? `${books.length} rendez-vous aujourd’hui` : `Rendez-vous : ${books[0]!.label}`, detail: 'Votre agenda du jour.' };
  else if (deadlines.some((d) => d.deadline <= date)) identity = { kind: 'echeance', label: 'Échéance aujourd’hui', detail: deadlines.filter((d) => d.deadline <= date).map((d) => d.title).join(' · ') };
  else if (day === 0 || day === 6) identity = { kind: 'repos', label: day === 0 ? 'Dimanche sans match' : 'Samedi sans match', detail: 'Le club tourne au ralenti : bureaux fermés, l’académie joue ses matchs.' };
  else identity = { kind: 'calme', label: 'Journée calme', detail: 'Entraînement et travail courant. Rien ne presse : un moment pour aller voir vos responsables.' };
  const order = DAY_PARTS.indexOf(part);
  const moments: DayMoment[] = DAY_PARTS.map((p, i) => {
    const items: string[] = [];
    if (matchMoments(c, date).includes(p)) items.push(f?.home ? `Match contre ${f.opponent}` : `En route pour ${f?.opponent ?? 'le match'}`);
    for (const b of books.filter((b) => b.part === p)) items.push(b.label);
    const present = DAILY_ROLES.filter((r) => { const s = staffOf(c, r); return s && presenceOf(c, r, s.id, date, p).at; }).length;
    return { part: p, label: PART_LABEL[p], current: p === part, past: i < order, items, present };
  });
  const promises = (simOf(c).promises ?? []).filter((x) => x.status === 'pending').map((x) => ({ name: x.name, title: x.title, due: x.due }));
  return { date, part, identity, moments, deadlines, promises, slotsLeft: Math.max(0, weeklySlots(c) - agendaOf(c).used) };
}

/**
 * Passe au moment suivant. Après le soir, renvoie 'day' : l'appelant fait avancer le jour (simulation du monde),
 * ce qui remet la journée au matin. Les rendez-vous du moment qui s'achève ont lieu.
 */
export function nextMoment(c: Career): 'moment' | 'day' {
  holdDueMeetings(c);
  const n = NEXT[currentPart(c)];
  if (!n) return 'day';
  c.daypart = n;
  holdDueMeetings(c);
  return 'moment';
}

/* ------------------------------------------------------------------ */
/* Rencontres                                                          */
/* ------------------------------------------------------------------ */

export interface Promise_ {
  id: number;
  staffId: string;
  role: StaffRole;
  name: string;
  dossierId: number;
  title: string;
  made: IsoDate;
  due: IsoDate;
  status: 'pending' | 'kept' | 'broken';
}

/** Ce que la personne attend : un dossier ouvert qui la concerne, sinon son objectif en cours. */
export function topicOf(c: Career, s: StaffMember): { text: string; dossier: Dossier | null } | null {
  const name = `${s.firstName} ${s.lastName}`;
  const d = openDossiers(c).find((x) => x.owner === s.role || x.actors.some((a) => a.who === name));
  if (d) return { text: d.title, dossier: d };
  const amb = ambitionsOf(c).find((a) => a.status === 'active' && a.personId === s.id);
  if (amb) return { text: ambitionView(c, amb).wants, dossier: null };
  return null;
}

export const staffTrust = (c: Career, staffId: string): number => Math.round(c.sim?.trust?.[staffId] ?? 50);
function bumpTrust(c: Career, staffId: string, d: number): number {
  const t = (simOf(c).trust ??= {});
  const before = t[staffId] ?? 50;
  t[staffId] = Math.max(0, Math.min(100, before + d));
  return t[staffId]! - before;
}
const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

function changeRelation(c: Career, s: StaffMember, d: number, why: string): number {
  if (!d) return 0;
  const a = AGENT_OF[s.role];
  if (a) return react(c, a, d, why);
  const before = s.relation;
  s.relation = clamp(s.relation + d);
  return s.relation - before;
}

/**
 * Un entretien a lieu. Aucun bonus fixe : on écoute quelqu'un qui avait quelque chose à dire (humeur en hausse, et la
 * relation progresse un peu si l'on ne s'est pas vus récemment) ; un entretien sans sujet, trop rapproché du
 * précédent, lui fait perdre son temps. Renvoie la phrase de résultat.
 */
export function holdStaffMeeting(c: Career, s: StaffMember, how: 'now' | 'rdv'): string {
  const st = simOf(c);
  const name = `${s.firstName} ${s.lastName}`;
  const last = (st.lastMet ??= {})[s.id];
  const recent = !!last && c.world.currentDate < simAddDays(last, 7);
  const topic = topicOf(c, s);
  let mood = 0, rel = 0, text: string;
  if (topic) {
    mood = s.morale < 45 ? 6 : 4;
    rel = recent ? 0 : 1;
    text = `${name} a pu vous exposer ce qui le préoccupe : ${topic.text.charAt(0).toLowerCase()}${topic.text.slice(1)}.`;
  } else if (recent) {
    mood = -2;
    text = `${name} vous a reçu, mais vous vous êtes vus il y a peu et rien de neuf n’était à l’ordre du jour : il avait du travail.`;
  } else {
    mood = 1;
    text = `Point sur le travail courant avec ${name}. Rien à signaler.`;
  }
  const beforeMood = Math.round(s.morale);
  s.morale = clamp(s.morale + mood);
  const dm = s.morale - beforeMood;
  const dr = changeRelation(c, s, rel, 'Le président a écouté ce qui le préoccupait');
  st.lastMet[s.id] = c.world.currentDate;
  const effects = [
    ...(dm ? [{ system: 'staff' as const, label: `${name} : humeur`, delta: dm }] : []),
    ...(dr ? [{ system: 'staff' as const, label: `${name} : relation`, delta: dr }] : []),
  ];
  journalRecord(c, { kind: 'entretien', title: `${how === 'rdv' ? 'Rendez-vous' : 'Entretien'} avec ${name} (${ROLE_LABEL[s.role].toLowerCase()})`, actors: [name], causes: [], systems: ['staff'], effects, certainty: 'fait', by: 'president' });
  return text;
}

/** Entretien immédiat : la personne doit être au club, le moment en cours libre ; l'entretien l'occupe. */
export function meetNow(c: Career, role: StaffRole): string {
  const s = staffOf(c, role);
  if (!s) throw new Error('Poste vacant.');
  const pres = presenceOf(c, role, s.id, c.world.currentDate, currentPart(c));
  const name = `${s.firstName} ${s.lastName}`;
  if (!pres.at) throw new Error(`${name} n’est pas au club (${pres.where}). Proposez-lui un rendez-vous.`);
  const now: Moment = { date: c.world.currentDate, part: currentPart(c) };
  if (!isFree(c, now)) throw new Error(`Votre ${PART_LABEL[now.part].toLowerCase()} est déjà pris. Passez au moment suivant.`);
  const a = agendaOf(c);
  if (a.used >= weeklySlots(c)) throw new Error(`Agenda plein cette semaine (${weeklySlots(c)} rendez-vous). Prochains créneaux lundi.`);
  a.used++;
  bookingsOf(c).push({ ...now, label: `Entretien : ${name}`, kind: 'other', who: s.id, done: true });
  const text = holdStaffMeeting(c, s, 'now');
  if (NEXT[now.part]) c.daypart = NEXT[now.part]!;
  return text;
}

/** Prochain moment libre de la semaine où la personne sera au club. */
export function nextMeetable(c: Career, role: StaffRole): Moment | null {
  const s = staffOf(c, role);
  if (!s) return null;
  const order = DAY_PARTS.indexOf(currentPart(c));
  for (const d of weekDays(c).concat(weekDays(c, 1))) {
    if (d < c.world.currentDate) continue;
    for (const p of DAY_PARTS) {
      if (d === c.world.currentDate && DAY_PARTS.indexOf(p) <= order) continue;
      const m = { date: d, part: p };
      if (isFree(c, m) && presenceOf(c, role, s.id, d, p).at) return m;
    }
  }
  return null;
}

/** Prend rendez-vous : un créneau de l'agenda, au prochain moment où la personne est là. L'entretien aura lieu à ce moment. */
export function bookMeeting(c: Career, role: StaffRole): string {
  const s = staffOf(c, role);
  if (!s) throw new Error('Poste vacant.');
  const name = `${s.firstName} ${s.lastName}`;
  if (bookingsOf(c).some((b) => b.who === s.id && !b.done)) throw new Error(`Vous avez déjà rendez-vous avec ${name}.`);
  const a = agendaOf(c);
  if (a.used >= weeklySlots(c)) throw new Error(`Agenda plein cette semaine (${weeklySlots(c)} rendez-vous). Prochains créneaux lundi.`);
  const m = nextMeetable(c, role);
  if (!m) throw new Error(`Aucun moment commun avec ${name} d’ici la fin de la semaine prochaine.`);
  a.used++;
  bookingsOf(c).push({ ...m, label: `Rendez-vous : ${name}`, kind: 'other', who: s.id });
  return `Rendez-vous pris avec ${name} : ${m.date.split('-').reverse().join('/')}, ${PART_LABEL[m.part].toLowerCase()}.`;
}

/** Les rendez-vous du moment en cours (et des moments passés non tenus) ont lieu. */
export function holdDueMeetings(c: Career): string[] {
  const out: string[] = [];
  const order = DAY_PARTS.indexOf(currentPart(c));
  for (const b of bookingsOf(c) as Booking[]) {
    if (!b.who || b.done) continue;
    const due = b.date < c.world.currentDate || (b.date === c.world.currentDate && DAY_PARTS.indexOf(b.part) <= order);
    if (!due) continue;
    b.done = true;
    const s = c.world.staff[b.who];
    if (s && s.clubId === c.clubId) out.push(holdStaffMeeting(c, s, 'rdv'));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Promesses                                                           */
/* ------------------------------------------------------------------ */

/** Promettre une décision sur un dossier avant une date : rassure (humeur) ; tenue ou non, elle comptera. */
export function promiseDecision(c: Career, role: StaffRole, dossierId: number, days = 5): string {
  const s = staffOf(c, role);
  if (!s) throw new Error('Poste vacant.');
  const d = openDossiers(c).find((x) => x.id === dossierId);
  if (!d) throw new Error('Ce dossier n’est plus ouvert.');
  const st = simOf(c);
  const list = (st.promises ??= []);
  if (list.some((p) => p.dossierId === dossierId && p.status === 'pending')) throw new Error('Vous avez déjà promis une décision sur ce dossier.');
  const due = [simAddDays(c.world.currentDate, days), d.deadline].sort()[0]!;
  const name = `${s.firstName} ${s.lastName}`;
  list.push({ id: (st.nextPromiseId = (st.nextPromiseId ?? 0) + 1), staffId: s.id, role, name, dossierId, title: d.title, made: c.world.currentDate, due, status: 'pending' });
  const before = Math.round(s.morale);
  s.morale = clamp(s.morale + 2);
  journalRecord(c, { kind: 'promesse', title: `Vous promettez à ${name} une décision avant le ${due.split('-').reverse().join('/')}`, actors: [name], causes: [], systems: ['staff'], effects: s.morale !== before ? [{ system: 'staff', label: `${name} : humeur`, delta: s.morale - before }] : [], certainty: 'fait', by: 'president' });
  return `${name} prend note : une décision avant le ${due.split('-').reverse().join('/')}.`;
}

/** Chaque jour : une promesse est tenue si le dossier est tranché à temps, rompue si l'échéance passe. */
export function promisesDaily(c: Career): void {
  const st = c.sim;
  if (!st?.promises?.length) return;
  const today = c.world.currentDate;
  for (const p of st.promises) {
    if (p.status !== 'pending') continue;
    const d = st.dossiers.find((x) => x.id === p.dossierId);
    const s = DAILY_ROLES.map((r) => staffOf(c, r)).find((x) => x?.id === p.staffId);
    // Trancher ou déléguer à temps tient la promesse ; laisser le dossier expirer la rompt.
    const decided = d && (d.status === 'tranche' || d.status === 'delegue');
    if (decided && (d.decidedOn ?? today) <= p.due) {
      p.status = 'kept';
      const dt = bumpTrust(c, p.staffId, 6);
      const dr = s ? changeRelation(c, s, 2, 'Le président a tenu parole') : 0;
      journalRecord(c, { kind: 'promesse', title: `Promesse tenue envers ${p.name} : ${p.title}`, actors: [p.name], causes: [], systems: ['staff'], effects: [{ system: 'staff', label: `${p.name} : confiance`, delta: dt }, ...(dr ? [{ system: 'staff' as const, label: `${p.name} : relation`, delta: dr }] : [])], certainty: 'fait', by: 'president' });
    } else if (today > p.due || !d || d.status === 'expire' || decided) {
      p.status = 'broken';
      const dt = bumpTrust(c, p.staffId, -12);
      const dr = s ? changeRelation(c, s, -4, 'Le président n’a pas tenu parole') : 0;
      let dm = 0;
      if (s) { const b = Math.round(s.morale); s.morale = clamp(s.morale - 5); dm = s.morale - b; }
      journalRecord(c, { kind: 'promesse', title: `Promesse non tenue envers ${p.name} : ${p.title}`, actors: [p.name], causes: [], systems: ['staff'], effects: [{ system: 'staff', label: `${p.name} : confiance`, delta: dt }, ...(dr ? [{ system: 'staff' as const, label: `${p.name} : relation`, delta: dr }] : []), ...(dm ? [{ system: 'staff' as const, label: `${p.name} : humeur`, delta: dm }] : [])], certainty: 'fait', by: 'president' });
    }
  }
  if (st.promises.length > 40) st.promises = st.promises.filter((p) => p.status === 'pending' || p.due >= simAddDays(today, -60));
}
