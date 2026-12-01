/**
 * Agenda du président : chaque lundi, des demandes de rendez-vous arrivent d'elles-mêmes (sponsor,
 * supporters, agent, bourgmestre, joueur, staff, presse, actionnaire), plus nombreuses que les créneaux
 * libres. Recevoir prend un créneau ; refuser ou laisser passer a un prix. Il reste possible de prendre
 * soi-même une initiative, mais la répéter rapporte moitié moins.
 *
 * Créneaux par semaine : 5 au quotidien, 3 avec seuils, 2 en stratège. Matchs et dossiers ne prennent
 * pas de créneau. En stratège, le directeur général reçoit à votre place les demandes laissées sans
 * réponse (effet réduit de moitié). Tout est règle du jeu.
 */
import { bumpMorale } from './morale.ts';
import { postMessage } from './inbox.ts';
import { applyImage, type ImageEvent } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { formatEuros } from './money.ts';
import { Rng, deriveSeed } from './rng.ts';
import { boardOf, softConfidence } from './board.ts';
import { changeRelation } from './press.ts';
import { playerAbility } from './world/positions.ts';
import type { Career } from './career.ts';
import type { IsoDate, Player } from './world/types.ts';
import { territoryFromRequest } from './territory.ts';
import { briefingMessage } from './briefing.ts';
import { isDerby } from './press.ts';
import { campusSlotBonus } from './campus.ts';
import { ROLE_LABEL, type StaffRole } from './staff/staff.ts';

export const SLOTS_BY_INVOLVEMENT = { quotidien: 5, seuils: 3, stratege: 2 } as const;
/** Demandes reçues chaque semaine : toujours plus que les créneaux. */
export const REQUESTS_BY_INVOLVEMENT = { quotidien: 7, seuils: 5, stratege: 4 } as const; // ancienne règle (avant la phase 4), gardée pour référence

export type ActivityId = 'entrainement' | 'vestiaire' | 'supporters' | 'partenaires' | 'formation' | 'staff';

export interface Activity {
  label: string;
  effect: string;
  image?: ImageEvent['changes'];
  /** Moral de tout l'effectif. */
  morale?: number;
  /** Moral des jeunes de 21 ans au plus. */
  youthMorale?: number;
  /** Seulement si un match a lieu dans les trois jours. */
  beforeMatch?: boolean;
}

/** Initiatives du président (refaites dans les 3 semaines : effet divisé par deux). */
export const ACTIVITIES: Record<ActivityId, Activity> = {
  entrainement: { label: 'Assister à l’entraînement', effect: 'Moral des joueurs +2', morale: 2 },
  vestiaire: { label: 'Passer au vestiaire avant le match', effect: 'Moral des joueurs +3 (match dans les 3 jours)', morale: 3, beforeMatch: true },
  supporters: { label: 'Rencontrer un club de supporters', effect: 'Supporters officiels +3, abonnés +2, ultras +1', image: { official: 3, subscribers: 2, ultras: 1 } },
  partenaires: { label: 'Recevoir des partenaires en loge', effect: 'Sponsors +2', image: { sponsors: 2 } },
  formation: { label: 'Visiter le centre de formation', effect: 'Moral des jeunes +5, médias +1', youthMorale: 5, image: { media: 1 } },
  staff: { label: 'Réunion avec le staff', effect: 'Moral des joueurs +1, image sportive +1', morale: 1, image: { media: 1 } },
};

export type RequestKind = 'sponsor' | 'supporters' | 'ultras' | 'bourgmestre' | 'agent' | 'joueur' | 'coach' | 'presse' | 'pme' | 'formation' | 'actionnaire' | 'presidents' | 'riverains' | 'amateur' | 'police';

/** Moment de la journée : matin, midi et après-midi, soirée. */
export type DayPart = 'am' | 'pm' | 'eve';
export const DAY_PARTS: readonly DayPart[] = ['am', 'pm', 'eve'];
export const DAY_PART_LABEL: Record<DayPart, string> = { am: 'matin', pm: 'après-midi', eve: 'soirée' };

export interface Moment { date: IsoDate; part: DayPart }

export interface RequestFx {
  image?: ImageEvent['changes'];
  morale?: number;
  youthMorale?: number;
  playerMorale?: number;
  confidence?: number;
  relations?: number;
}

export interface MeetingRequest {
  id: string;
  kind: RequestKind;
  from: string;
  title: string;
  text: string;
  accept: RequestFx;
  refuse: RequestFx;
  acceptText: string;
  refuseText: string;
  playerId?: string;
  clubIds?: string[];
  status: 'pending' | 'accepted' | 'refused' | 'delegated';
  /** Moment proposé par l'interlocuteur (agenda en jours, phase 4). */
  proposed?: Moment;
  /** Dernier jour pour répondre ; ensuite, le staff reçoit à votre place si c'est possible. */
  deadline?: IsoDate;
  /** Date d'arrivée de la demande. */
  received?: IsoDate;
  /** Moment retenu une fois la demande acceptée. */
  booked?: Moment;
  /** Fonction du staff qui peut recevoir à votre place (absent : personne, il faut répondre soi-même). */
  delegate?: StaffRole;
}

/** Rendez-vous inscrit dans l'agenda (demande reçue, initiative, déjeuner, interview, dilemme). */
export interface Booking extends Moment {
  label: string;
  kind: 'request' | 'initiative' | 'other';
  /** Lot B : rendez-vous avec un responsable (identifiant), tenu ou non. */
  who?: string;
  done?: boolean;
}

export interface AgendaEntry {
  date: IsoDate;
  label: string;
}

export interface AgendaState {
  /** Lundi de la semaine en cours. */
  week: IsoDate;
  used: number;
  done: string[];
  log: AgendaEntry[];
  requests?: MeetingRequest[];
  requestsWeek?: IsoDate;
  /** Dernière fois que chaque initiative a été prise. */
  lastDone?: Partial<Record<ActivityId, IsoDate>>;
  nextId?: number;
  /** Agenda en jours (phase 4) : rendez-vous placés sur un jour et un moment. */
  bookings?: Booking[];
  /** Dernière demande de chaque interlocuteur (cadence réaliste ; clé : type, ou type:joueur). */
  lastAsked?: Record<string, IsoDate>;
}

export function mondayOf(d: IsoDate): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  const dow = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - dow);
  return t.toISOString().slice(0, 10);
}

function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function agendaOf(c: Career): AgendaState {
  const week = mondayOf(c.world.currentDate);
  c.agenda ??= { week, used: 0, done: [], log: [] };
  if (c.agenda.week !== week) {
    // Anciennes sauvegardes : les demandes sans date limite expirent en fin de semaine, comme avant.
    for (const r of c.agenda.requests ?? []) if (r.status === 'pending' && !r.deadline) r.deadline = addDays(c.agenda.week, 6);
    Object.assign(c.agenda, { week, used: 0, done: [] });
  }
  return c.agenda;
}

export function weeklySlots(c: Career): number {
  return SLOTS_BY_INVOLVEMENT[c.involvement ?? 'seuils'] + campusSlotBonus(c);
}

export function slotsLeft(c: Career): number {
  return Math.max(0, weeklySlots(c) - agendaOf(c).used);
}

/** Jours de la semaine en cours (lundi → dimanche). */
export function weekDays(c: Career, offsetWeeks = 0): IsoDate[] {
  const monday = addDays(agendaOf(c).week, 7 * offsetWeeks);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/** Matchs du club : un match à domicile occupe la soirée, un déplacement l'après-midi et la soirée. */
export function matchMoments(c: Career, date: IsoDate): DayPart[] {
  const f = c.season.fixtures.find((x) => x.date === date && (x.homeId === c.clubId || x.awayId === c.clubId));
  if (!f) return [];
  return f.homeId === c.clubId ? ['eve'] : ['pm', 'eve'];
}

export function bookingsOf(c: Career): Booking[] {
  return (agendaOf(c).bookings ??= []);
}

/** Moment libre : pas passé, pas de match, pas de rendez-vous. Aujourd'hui, seule la soirée reste ouverte après midi n'a pas de sens : on garde tout le jour. */
export function isFree(c: Career, m: Moment): boolean {
  if (m.date < c.world.currentDate) return false;
  if (matchMoments(c, m.date).includes(m.part)) return false;
  return !bookingsOf(c).some((b) => b.date === m.date && b.part === m.part);
}

/** Moments libres entre deux dates (incluses). */
export function freeMoments(c: Career, from: IsoDate, to: IsoDate, prefer?: DayPart): Moment[] {
  const out: Moment[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const parts = prefer ? [prefer, ...DAY_PARTS.filter((p) => p !== prefer)] : DAY_PARTS;
    for (const part of parts) if (isFree(c, { date: d, part })) out.push({ date: d, part });
  }
  return out;
}

/** Prend un créneau de la semaine et l'inscrit à un moment libre ; renvoie un message d'erreur si l'agenda est plein. */
export function takeSlot(c: Career, label: string, at?: Moment, kind: Booking['kind'] = 'other'): string | null {
  const a = agendaOf(c);
  if (a.used >= weeklySlots(c)) return `Agenda plein cette semaine (${weeklySlots(c)} rendez-vous). Prochains créneaux lundi.`;
  const week = weekDays(c);
  const when = at && isFree(c, at) ? at : freeMoments(c, c.world.currentDate, week[6]!)[0];
  if (!when) return 'Plus aucun moment libre cette semaine.';
  a.used++;
  bookingsOf(c).push({ ...when, label, kind });
  a.log.unshift({ date: c.world.currentDate, label });
  if (a.log.length > 30) a.log.length = 30;
  return null;
}

function matchSoon(c: Career): boolean {
  const d = c.world.currentDate;
  const limit = addDays(d, 3);
  return c.season.fixtures.some((f) => !f.result && f.date >= d && f.date <= limit && (f.homeId === c.clubId || f.awayId === c.clubId));
}

function repeated(c: Career, id: ActivityId): boolean {
  const last = agendaOf(c).lastDone?.[id];
  return !!last && c.world.currentDate < addDays(last, 21);
}

export function activityAvailable(c: Career, id: ActivityId): string | null {
  const a = agendaOf(c);
  if (c.phase === 'ended') return 'Partie terminée';
  if (a.done.includes(id)) return 'déjà fait cette semaine';
  if (ACTIVITIES[id].beforeMatch && !matchSoon(c)) return 'pas de match dans les 3 jours';
  if (slotsLeft(c) === 0) return 'agenda plein';
  return null;
}

/** Effet annoncé d'une initiative (moitié si refaite dans les 3 semaines). */
export function activityEffect(c: Career, id: ActivityId): string {
  return repeated(c, id) ? `${ACTIVITIES[id].effect} (déjà fait récemment : effet divisé par deux)` : ACTIVITIES[id].effect;
}

export function doActivity(c: Career, id: ActivityId, at?: Moment): string {
  const act = ACTIVITIES[id];
  if (!act) throw new Error('Rendez-vous inconnu');
  const why = activityAvailable(c, id);
  if (why) return `${act.label} : ${why}.`;
  const half = repeated(c, id) ? 0.5 : 1;
  const err = takeSlot(c, act.label, at, 'initiative');
  if (err) return err;
  const a = agendaOf(c);
  a.done.push(id);
  (a.lastDone ??= {})[id] = c.world.currentDate;
  const club = c.world.clubs[c.clubId]!;
  for (const pid of club.playerIds) {
    const p = c.world.players[pid]!;
    const young = Number(c.world.currentDate.slice(0, 4)) - Number(p.birthDate.slice(0, 4)) <= 21;
    const d = ((act.morale ?? 0) + (young ? act.youthMorale ?? 0 : 0)) * half;
    if (d) p.morale = bumpMorale(p.morale, d);
  }
  if (act.image) applyImage(imageOf(c), c.world.currentDate, act.label, Object.fromEntries(Object.entries(act.image).map(([k, v]) => [k, v! * half])));
  return `${act.label} : ${act.effect.toLowerCase()}${half < 1 ? ', effet divisé par deux (déjà fait récemment)' : ''}.`;
}

/* ------------------------------------------------------------------ */
/* Demandes de rendez-vous                                             */
/* ------------------------------------------------------------------ */

const pname = (p: Player) => `${p.firstName} ${p.lastName}`.trim();

function fxText(fx: RequestFx): string {
  const lab: Record<string, string> = { public: 'public', sponsors: 'sponsors', media: 'médias', ultras: 'ultras', official: 'supporters officiels', subscribers: 'abonnés' };
  const sign = (v: number) => `${v > 0 ? '+' : ''}${v}`;
  const parts: string[] = [];
  for (const [k, v] of Object.entries(fx.image ?? {})) parts.push(`${lab[k] ?? k} ${sign(v!)}`);
  if (fx.morale) parts.push(`moral des joueurs ${sign(fx.morale)}`);
  if (fx.youthMorale) parts.push(`moral des jeunes ${sign(fx.youthMorale)}`);
  if (fx.playerMorale) parts.push(`moral du joueur ${sign(fx.playerMorale)}`);
  if (fx.confidence) parts.push(`confiance de l’actionnaire ${sign(fx.confidence)}`);
  if (fx.relations) parts.push(`relations avec ces présidents ${sign(fx.relations)}`);
  const t = parts.join(', ');
  return t ? t[0]!.toUpperCase() + t.slice(1) : 'Aucun effet';
}

type Draft = Omit<MeetingRequest, 'id' | 'status' | 'acceptText' | 'refuseText'> & { cooldown: number; chance?: number; key?: string; part?: DayPart };

const DELEGATE: Partial<Record<RequestKind, StaffRole>> = {
  sponsor: 'COM', pme: 'COM', supporters: 'DG', ultras: 'DG', bourgmestre: 'DG', police: 'DG', riverains: 'DG', amateur: 'DG',
  presse: 'DG', presidents: 'DG', coach: 'DS', agent: 'DS', formation: 'DS', joueur: 'DS',
};

/** Membre du staff qui peut recevoir à votre place (le DG remplace un poste vacant ; l'actionnaire veut le président). */
export function delegateFor(c: Career, kind: RequestKind): StaffRole | undefined {
  const role = DELEGATE[kind];
  if (!role) return undefined;
  const ids = c.world.clubs[c.clubId]!.staffIds;
  if (ids[role]) return role;
  return ids.DG ? 'DG' : undefined;
}

export function delegateLabel(c: Career, role: StaffRole): string {
  const id = c.world.clubs[c.clubId]!.staffIds[role];
  const s = id ? c.world.staff[id] : undefined;
  return s ? `${ROLE_LABEL[role].toLowerCase()} (${s.firstName} ${s.lastName})` : ROLE_LABEL[role].toLowerCase();
}

/** Résultats récents du club, du plus récent au plus ancien : 'W', 'D' ou 'L'. */
function recentForm(c: Career, n: number): ('W' | 'D' | 'L')[] {
  const id = c.clubId;
  return c.season.fixtures
    .filter((f) => f.result && (f.homeId === id || f.awayId === id))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, n)
    .map((f) => {
      const mine = f.homeId === id ? f.result!.homeGoals : f.result!.awayGoals;
      const theirs = f.homeId === id ? f.result!.awayGoals : f.result!.homeGoals;
      return mine > theirs ? 'W' : mine < theirs ? 'L' : 'D';
    });
}

/**
 * Demandes possibles aujourd'hui. Chacune naît d'un fait de la partie ou d'un rythme réaliste
 * (point mensuel de l'actionnaire, sponsor chaque trimestre, souper annuel des supporters…),
 * avec un délai minimal avant que le même interlocuteur ne redemande (cooldown, en jours).
 */
function candidates(c: Career, rng: Rng): Draft[] {
  const w = c.world;
  const club = w.clubs[c.clubId]!;
  const players = club.playerIds.map((id) => w.players[id]!);
  const d = w.currentDate;
  const form = recentForm(c, 4);
  const lostRun = form.length >= 3 && form.slice(0, 3).every((r) => r === 'L');
  const winless = form.length >= 3 && form.slice(0, 3).every((r) => r !== 'W');
  const lastHome = c.season.fixtures.filter((f) => f.result && f.homeId === c.clubId && f.date < d).sort((a, b) => b.date.localeCompare(a.date))[0];
  const fullHouse = !!lastHome?.attendance && lastHome.attendance >= club.stadiumCapacity * 0.85 && lastHome.date >= addDays(d, -3);
  const soon = c.season.fixtures.find((f) => !f.result && f.homeId === c.clubId && f.date > d && f.date <= addDays(d, 10) && isDerby(f.homeId, f.awayId));
  const out: Draft[] = [];
  if (d.slice(8, 10) <= '05') out.push({ kind: 'actionnaire', from: boardOf(c).ownerLabel, title: 'L’actionnaire vous convoque', text: 'Point mensuel sur les résultats, les finances et la suite de la saison.', accept: { confidence: 2 }, refuse: { confidence: -3 }, cooldown: 25, part: 'am' });
  out.push({ kind: 'sponsor', from: 'Votre sponsor principal', title: 'Le sponsor principal veut vous voir', text: 'Point trimestriel sur la visibilité de sa marque et la suite du partenariat.', accept: { image: { sponsors: 3 } }, refuse: { image: { sponsors: -3 } }, cooldown: 85, chance: 0.25, part: 'pm' });
  out.push({ kind: 'supporters', from: 'La fédération des clubs de supporters', title: lostRun ? 'Les supporters demandent des explications' : 'Invitation au souper des supporters', text: lostRun ? 'Après trois défaites de suite, les clubs de supporters officiels veulent entendre le président.' : 'Les clubs de supporters officiels vous invitent à leur souper annuel, avec questions-réponses.', accept: { image: { official: 4, subscribers: 1 } }, refuse: { image: { official: -3 } }, cooldown: lostRun ? 30 : 150, chance: lostRun ? 1 : 0.15, part: 'eve' });
  if (imageOf(c).groups.ultras < 40) out.push({ kind: 'ultras', from: 'Les groupes ultras', title: 'Les ultras demandent une rencontre', text: 'Ils veulent parler des prix, des déplacements et de l’ambiance.', accept: { image: { ultras: 5, media: -1 } }, refuse: { image: { ultras: -4 } }, cooldown: 45, chance: 0.5, part: 'eve' });
  if (soon) out.push({ kind: 'police', from: 'Le chef de zone de police', title: `Réunion de sécurité avant ${w.clubs[soon.awayId]!.name}`, text: 'Match à risque : plan de mobilité, stewards et accès des supporters visiteurs.', accept: { image: { ultras: -1, public: 1 } }, refuse: { image: { public: -1 } }, cooldown: 20, part: 'am' });
  out.push({ kind: 'bourgmestre', from: 'Le bourgmestre', title: 'Le bourgmestre demande un entretien', text: 'Sécurité autour du stade, mobilité les jours de match et image de la ville.', accept: { image: { public: 1, media: 1 } }, refuse: { image: { media: -2, public: -1 } }, cooldown: 110, chance: 0.12, part: 'am' });
  if (winless) out.push({ kind: 'coach', from: 'L’entraîneur', title: 'L’entraîneur veut faire le point', text: 'Trois matchs sans victoire : il veut parler du groupe, des blessés et de ses besoins.', accept: { morale: 2 }, refuse: { morale: -2 }, cooldown: 21, part: 'am' });
  out.push({ kind: 'presse', from: 'Un quotidien sportif', title: 'Demande de grand entretien', text: 'Un journaliste propose un long portrait du président.', accept: { image: { media: 3 } }, refuse: { image: { media: -2 } }, cooldown: 60, chance: 0.08, part: 'am' });
  out.push({ kind: 'pme', from: 'Un partenaire local', title: 'Inauguration chez un partenaire local', text: 'Une entreprise de la région, partenaire du club, inaugure de nouveaux locaux.', accept: { image: { sponsors: 1, public: 1 } }, refuse: { image: { sponsors: -1 } }, cooldown: 60, chance: 0.06, part: 'eve' });
  out.push({ kind: 'formation', from: 'Le responsable de la formation', title: 'Remise des prix des équipes de jeunes', text: 'Les équipes de jeunes aimeraient que le président remette les prix du tournoi.', accept: { youthMorale: 5, image: { media: 1 } }, refuse: { youthMorale: -3 }, cooldown: 120, chance: 0.05, part: 'pm' });
  if (fullHouse) out.push({ kind: 'riverains', from: 'Le comité de quartier', title: 'Les riverains demandent une réunion', text: 'Stade plein ce week-end : stationnement sauvage, bruit et déchets. Ils veulent des engagements.', accept: { image: { public: 1 } }, refuse: { image: { public: -1 } }, cooldown: 60, chance: 0.5, part: 'eve' });
  out.push({ kind: 'amateur', from: 'Le club amateur voisin', title: 'Le club voisin cherche un partenariat', text: 'Il manque de terrains et d’entraîneurs diplômés, et propose de travailler ensemble pour les jeunes.', accept: { youthMorale: 2 }, refuse: {}, cooldown: 180, chance: 0.03, part: 'eve' });
  for (const p of players.filter((x) => x.contract && x.contract.end <= addDays(d, 400)).sort((a, b) => playerAbility(b) - playerAbility(a)).slice(0, 2)) {
    out.push({ kind: 'agent', key: `agent:${p.id}`, from: `L’agent de ${pname(p)}`, playerId: p.id, title: `L’agent de ${pname(p)} veut parler contrat`, text: `Le contrat de son joueur se termine le ${p.contract!.end.split('-').reverse().join('/')}. Il veut sentir l’intérêt du club.`, accept: { playerMorale: 8 }, refuse: { playerMorale: -6 }, cooldown: 120, chance: 0.08, part: 'pm' });
  }
  const sad = players.filter((p) => p.morale < 45 && p.injuryDays <= 0).sort((a, b) => a.morale - b.morale)[0];
  if (sad) out.push({ kind: 'joueur', key: `joueur:${sad.id}`, from: pname(sad), playerId: sad.id, title: `${pname(sad)} frappe à votre porte`, text: 'Il se sent mis de côté et veut vous parler en tête à tête.', accept: { playerMorale: 10 }, refuse: { playerMorale: -8 }, cooldown: 35, chance: 0.4, part: 'pm' });
  const others = c.world.divisions.find((x) => x.id === club.divisionId)!.clubIds.filter((id) => id !== c.clubId);
  if (others.length >= 2) {
    const a = others[rng.int(0, others.length - 1)]!;
    let b = others[rng.int(0, others.length - 1)]!;
    if (b === a) b = others.find((x) => x !== a)!;
    out.push({ kind: 'presidents', from: 'Deux présidents de la division', clubIds: [a, b], title: 'Déjeuner entre présidents', text: `Les présidents de ${w.clubs[a]!.name} et ${w.clubs[b]!.name} proposent un déjeuner.`, accept: { relations: 5 }, refuse: { relations: -2 }, cooldown: 50, chance: 0.06, part: 'pm' });
  }
  return out;
}

/** Au plus 4 demandes en attente : au-delà, les interlocuteurs attendent leur tour. */
const MAX_PENDING = 4;

/** Chaque jour de saison : de nouvelles demandes peuvent arriver, avec un moment proposé et une date limite. */
function generateRequests(c: Career): void {
  const a = agendaOf(c);
  const d = c.world.currentDate;
  if (a.requestsWeek === d) return;
  a.requestsWeek = d;
  a.requests ??= [];
  a.lastAsked ??= {};
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, `agenda-${c.clubId}-${d}`));
  const pool = candidates(c, rng);
  for (const x of pool) {
    if (a.requests.filter((r) => r.status === 'pending').length >= MAX_PENDING) break;
    const key = x.key ?? x.kind;
    const last = a.lastAsked[key];
    if (last && d < addDays(last, x.cooldown)) continue;
    if (x.chance !== undefined && x.chance < 1 && rng.next() >= x.chance) continue;
    const slot = freeMoments(c, addDays(d, 1 + rng.int(0, 1)), addDays(d, 6), x.part).find((m) => !(m.part === 'am' && x.part === 'eve'));
    if (!slot) continue;
    a.lastAsked[key] = d;
    a.nextId ??= 1;
    const { cooldown: _c, chance: _ch, key: _k, part: _p, ...draft } = x;
    const delegate = delegateFor(c, x.kind);
    a.requests.push({ ...draft, id: `R${a.nextId++}`, status: 'pending', acceptText: fxText(x.accept), refuseText: fxText(x.refuse), proposed: slot, deadline: addDays(slot.date, -1) < d ? d : addDays(slot.date, -1), received: d, ...(delegate ? { delegate } : {}) });
  }
}

function applyFx(c: Career, r: MeetingRequest, fx: RequestFx, factor: number, label: string): void {
  const w = c.world;
  const club = w.clubs[c.clubId]!;
  const k = (v: number | undefined) => (v ?? 0) * factor;
  if (fx.image) applyImage(imageOf(c), w.currentDate, label, Object.fromEntries(Object.entries(fx.image).map(([g, v]) => [g, v! * factor])));
  for (const pid of club.playerIds) {
    const p = w.players[pid]!;
    const young = Number(w.currentDate.slice(0, 4)) - Number(p.birthDate.slice(0, 4)) <= 21;
    const d = k(fx.morale) + (young ? k(fx.youthMorale) : 0) + (pid === r.playerId ? k(fx.playerMorale) : 0);
    if (d) p.morale = bumpMorale(p.morale, d);
  }
  if (fx.confidence) softConfidence(c, k(fx.confidence));
  if (fx.relations) for (const id of r.clubIds ?? []) changeRelation(c, id, Math.round(k(fx.relations)));
}

/** Demandes en cours (en attente, et celles traitées depuis lundi). */
export function meetingRequests(c: Career): MeetingRequest[] {
  if (c.phase !== 'season') return [];
  generateRequests(c);
  const monday = agendaOf(c).week;
  return (agendaOf(c).requests ?? []).filter((r) => r.status === 'pending' || (r.received ?? monday) >= monday || (r.booked?.date ?? '') >= monday);
}

export type RequestAnswer = 'accept' | 'refuse' | 'delegate';

/**
 * Recevoir (au moment proposé, ou à `at`), confier au staff (moitié de l'effet, sans créneau) ou décliner.
 * `accept` booléen : compatibilité avec l'ancienne interface (vrai = recevoir, faux = décliner).
 */
export function answerRequest(c: Career, id: string, answer: boolean | RequestAnswer, at?: Moment): string {
  const r = meetingRequests(c).find((x) => x.id === id);
  if (!r || r.status !== 'pending') throw new Error('Demande introuvable ou déjà traitée');
  const how: RequestAnswer = answer === true ? 'accept' : answer === false ? 'refuse' : answer;
  if (how === 'accept') {
    const want = at ?? (r.proposed && isFree(c, r.proposed) ? r.proposed : undefined);
    const err = takeSlot(c, r.title, want, 'request');
    if (err) return err;
    r.status = 'accepted';
    r.booked = bookingsOf(c).at(-1)!;
    applyFx(c, r, r.accept, 1, r.title);
    territoryFromRequest(c, r.kind, true, 1, r.title);
    return `${r.title} : ${r.acceptText.toLowerCase()}.`;
  }
  if (how === 'delegate') {
    const role = r.delegate ?? delegateFor(c, r.kind);
    if (!role) return 'Personne ne peut recevoir à votre place : il faut répondre vous-même.';
    r.status = 'delegated';
    applyFx(c, r, r.accept, 0.5, `Reçu par le staff : ${r.title.toLowerCase()}`);
    territoryFromRequest(c, r.kind, true, 0.5, r.title);
    return `Confié à votre ${delegateLabel(c, role)} : moitié de l’effet.`;
  }
  r.status = 'refused';
  applyFx(c, r, r.refuse, 1, `Refus : ${r.title.toLowerCase()}`);
  territoryFromRequest(c, r.kind, false, 1, r.title);
  return `Demande déclinée. ${r.refuseText}.`;
}

/** Échéances : une demande sans réponse est reçue par le staff si c'est possible (moitié de l'effet), sinon déclinée. */
function expireRequests(c: Career, all = false): void {
  const a = c.agenda;
  if (!a?.requests) return;
  const d = c.world.currentDate;
  const missed: string[] = [];
  const delegated: string[] = [];
  for (const r of a.requests) {
    if (r.status !== 'pending') continue;
    const deadline = r.deadline ?? addDays(a.week, 6);
    if (!all && deadline >= d) continue;
    const role = r.delegate ?? delegateFor(c, r.kind);
    if (role) { r.status = 'delegated'; applyFx(c, r, r.accept, 0.5, `Reçu par le staff : ${r.title.toLowerCase()}`); territoryFromRequest(c, r.kind, true, 0.5, r.title); delegated.push(r.from); }
    else { r.status = 'refused'; applyFx(c, r, { ...r.refuse, confidence: 0 }, 0.5, `Sans réponse : ${r.title.toLowerCase()}`); territoryFromRequest(c, r.kind, false, 0.3, r.title); missed.push(r.from); }
  }
  if (missed.length) postMessage(c, { kind: 'info', title: `${missed.length} demande(s) restée(s) sans réponse`, body: `${missed.join(', ')} attendai${missed.length > 1 ? 'en' : ''}t une réponse du président lui-même. Ils l’ont mal pris.` });
  // On garde trois semaines d'historique.
  const keep = addDays(d, -21);
  a.requests = a.requests.filter((r) => r.status === 'pending' || (r.received ?? keep) >= keep);
  if (a.bookings) a.bookings = a.bookings.filter((b) => b.date >= keep);
  void delegated;
}

/** Briefing du lundi pendant la saison : une synthèse classée par urgence (voir briefing.ts). */
export function agendaDaily(c: Career): void {
  if (c.phase !== 'season') return;
  const d = c.world.currentDate;
  agendaOf(c);
  expireRequests(c);
  generateRequests(c);
  if (new Date(`${d}T00:00:00Z`).getUTCDay() !== 1) return;
  const id = c.clubId;
  const start = new Date(`${d}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 7);
  const from = start.toISOString().slice(0, 10);
  const played = c.season.fixtures.filter((f) => f.result && f.date >= from && f.date < d && (f.homeId === id || f.awayId === id));
  if (!played.length && c.history.length === 0 && d < '2026-07-20') return;
  const msg = briefingMessage(c);
  postMessage(c, { kind: 'report', title: msg.title, body: msg.body });
}
