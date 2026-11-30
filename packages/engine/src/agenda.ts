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

export const SLOTS_BY_INVOLVEMENT = { quotidien: 5, seuils: 3, stratege: 2 } as const;
/** Demandes reçues chaque semaine : toujours plus que les créneaux. */
export const REQUESTS_BY_INVOLVEMENT = { quotidien: 7, seuils: 5, stratege: 4 } as const;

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
    closeRequests(c);
    Object.assign(c.agenda, { week, used: 0, done: [] });
  }
  return c.agenda;
}

export function weeklySlots(c: Career): number {
  return SLOTS_BY_INVOLVEMENT[c.involvement ?? 'seuils'];
}

export function slotsLeft(c: Career): number {
  return Math.max(0, weeklySlots(c) - agendaOf(c).used);
}

/** Prend un créneau de la semaine ; renvoie un message d'erreur si l'agenda est plein. */
export function takeSlot(c: Career, label: string): string | null {
  const a = agendaOf(c);
  if (a.used >= weeklySlots(c)) return `Agenda plein cette semaine (${weeklySlots(c)} créneaux). Prochains créneaux lundi.`;
  a.used++;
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

export function doActivity(c: Career, id: ActivityId): string {
  const act = ACTIVITIES[id];
  if (!act) throw new Error('Rendez-vous inconnu');
  const why = activityAvailable(c, id);
  if (why) return `${act.label} : ${why}.`;
  const half = repeated(c, id) ? 0.5 : 1;
  const err = takeSlot(c, act.label);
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

type Draft = Omit<MeetingRequest, 'id' | 'status' | 'acceptText' | 'refuseText'>;

function candidates(c: Career, rng: Rng): Draft[] {
  const w = c.world;
  const club = w.clubs[c.clubId]!;
  const players = club.playerIds.map((id) => w.players[id]!);
  const d = w.currentDate;
  const out: Draft[] = [
    { kind: 'sponsor', from: 'Votre sponsor principal', title: 'Le sponsor principal veut vous voir', text: 'Il souhaite parler de la visibilité de sa marque et de la suite du partenariat.', accept: { image: { sponsors: 3 } }, refuse: { image: { sponsors: -3 } } },
    { kind: 'supporters', from: 'La fédération des clubs de supporters', title: 'Invitation au souper des supporters', text: 'Les clubs de supporters officiels vous invitent à leur souper annuel, avec questions-réponses.', accept: { image: { official: 4, subscribers: 1 } }, refuse: { image: { official: -3 } } },
    { kind: 'bourgmestre', from: 'Le bourgmestre', title: 'Le bourgmestre demande un entretien', text: 'Sécurité autour du stade, mobilité les jours de match et image de la ville.', accept: { image: { public: 1, media: 1 } }, refuse: { image: { media: -2, public: -1 } } },
    { kind: 'coach', from: 'L’entraîneur', title: 'L’entraîneur veut faire le point', text: 'Il veut parler du groupe, des blessés et de ses besoins.', accept: { morale: 2 }, refuse: { morale: -2 } },
    { kind: 'presse', from: 'Un quotidien sportif', title: 'Demande de grand entretien', text: 'Un journaliste propose un long portrait du président.', accept: { image: { media: 3 } }, refuse: { image: { media: -2 } } },
    { kind: 'pme', from: 'Un partenaire local', title: 'Inauguration chez un partenaire local', text: 'Une entreprise de la région, partenaire du club, inaugure de nouveaux locaux.', accept: { image: { sponsors: 1, public: 1 } }, refuse: { image: { sponsors: -1 } } },
    { kind: 'formation', from: 'Le responsable de la formation', title: 'Remise des prix des équipes de jeunes', text: 'Les équipes de jeunes aimeraient que le président remette les prix de fin de cycle.', accept: { youthMorale: 5, image: { media: 1 } }, refuse: { youthMorale: -3 } },
    { kind: 'riverains', from: 'Le comité de quartier', title: 'Les riverains demandent une réunion', text: 'Stationnement sauvage, bruit et déchets après les matchs : ils veulent des engagements.', accept: { image: { public: 1 } }, refuse: { image: { public: -1 } } },
    { kind: 'amateur', from: 'Le club amateur voisin', title: 'Le club voisin cherche un partenariat', text: 'Il manque de terrains et d’entraîneurs diplômés, et propose de travailler ensemble pour les jeunes.', accept: { youthMorale: 2 }, refuse: {} },
    { kind: 'police', from: 'Le chef de zone de police', title: 'Réunion de sécurité avant les matchs à risque', text: 'Plan de mobilité, stewards et accès des supporters visiteurs.', accept: { image: { ultras: -1 } }, refuse: {} },
  ];
  if (imageOf(c).groups.ultras < 55) out.push({ kind: 'ultras', from: 'Les groupes ultras', title: 'Les ultras demandent une rencontre', text: 'Ils veulent parler des prix, des déplacements et de l’ambiance.', accept: { image: { ultras: 5, media: -1 } }, refuse: { image: { ultras: -4 } } });
  const ending = players.filter((p) => p.contract && p.contract.end <= addDays(d, 540)).sort((a, b) => playerAbility(b) - playerAbility(a))[0];
  if (ending) out.push({ kind: 'agent', from: `L’agent de ${pname(ending)}`, playerId: ending.id, title: `L’agent de ${pname(ending)} veut parler contrat`, text: `Le contrat de son joueur se termine le ${ending.contract!.end.split('-').reverse().join('/')}. Il veut sentir l’intérêt du club.`, accept: { playerMorale: 8 }, refuse: { playerMorale: -6 } });
  const sad = players.filter((p) => p.morale < 55 && p.injuryDays <= 0).sort((a, b) => a.morale - b.morale)[0];
  if (sad) out.push({ kind: 'joueur', from: pname(sad), playerId: sad.id, title: `${pname(sad)} frappe à votre porte`, text: 'Il se sent mis de côté et veut vous parler en tête à tête.', accept: { playerMorale: 10 }, refuse: { playerMorale: -8 } });
  if (d.slice(8, 10) <= '07') out.push({ kind: 'actionnaire', from: boardOf(c).ownerLabel, title: 'L’actionnaire vous convoque', text: 'Point mensuel sur les résultats, les finances et la suite de la saison.', accept: { confidence: 2 }, refuse: { confidence: -3 } });
  const others = c.world.divisions.find((x) => x.id === club.divisionId)!.clubIds.filter((id) => id !== c.clubId);
  if (others.length >= 2) {
    const a = others[rng.int(0, others.length - 1)]!;
    let b = others[rng.int(0, others.length - 1)]!;
    if (b === a) b = others.find((x) => x !== a)!;
    out.push({ kind: 'presidents', from: 'Deux présidents de la division', clubIds: [a, b], title: 'Déjeuner entre présidents', text: `Les présidents de ${w.clubs[a]!.name} et ${w.clubs[b]!.name} proposent un déjeuner.`, accept: { relations: 5 }, refuse: { relations: -2 } });
  }
  return out;
}

function generateRequests(c: Career): void {
  const a = agendaOf(c);
  if (a.requestsWeek === a.week) return;
  a.requestsWeek = a.week;
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, `agenda-${c.clubId}-${a.week}`));
  const pool = candidates(c, rng);
  // Les demandes liées à un joueur ou à l'actionnaire passent en priorité ; le reste est tiré au sort.
  const urgent = pool.filter((x) => x.kind === 'actionnaire' || x.kind === 'joueur' || x.kind === 'agent');
  const rest = pool.filter((x) => !urgent.includes(x));
  for (let i = rest.length - 1; i > 0; i--) { const j = rng.int(0, i); [rest[i], rest[j]] = [rest[j]!, rest[i]!]; }
  const n = REQUESTS_BY_INVOLVEMENT[c.involvement ?? 'seuils'];
  a.nextId ??= 1;
  a.requests = [...urgent, ...rest].slice(0, n).map((x) => ({ ...x, id: `R${a.nextId!++}`, status: 'pending' as const, acceptText: fxText(x.accept), refuseText: fxText(x.refuse) }));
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

export function meetingRequests(c: Career): MeetingRequest[] {
  if (c.phase !== 'season') return [];
  generateRequests(c);
  return agendaOf(c).requests ?? [];
}

/** Recevoir (prend un créneau) ou refuser une demande. */
export function answerRequest(c: Career, id: string, accept: boolean): string {
  const r = meetingRequests(c).find((x) => x.id === id);
  if (!r || r.status !== 'pending') throw new Error('Demande introuvable ou déjà traitée');
  if (accept) {
    const err = takeSlot(c, r.title);
    if (err) return err;
    r.status = 'accepted';
    applyFx(c, r, r.accept, 1, r.title);
    territoryFromRequest(c, r.kind, true, 1, r.title);
    return `${r.title} : ${r.acceptText.toLowerCase()}.`;
  }
  r.status = 'refused';
  applyFx(c, r, r.refuse, 1, `Refus : ${r.title.toLowerCase()}`);
  territoryFromRequest(c, r.kind, false, 1, r.title);
  return `Demande refusée. ${r.refuseText}.`;
}

/** Fin de semaine : les demandes sans réponse sont refusées, ou confiées au DG en stratège (moitié de l'effet). */
function closeRequests(c: Career): void {
  const a = c.agenda;
  if (!a?.requests) return;
  const delegate = (c.involvement ?? 'seuils') === 'stratege';
  const missed: string[] = [];
  for (const r of a.requests) {
    if (r.status !== 'pending') continue;
    if (delegate) { r.status = 'delegated'; applyFx(c, r, r.accept, 0.5, `Reçu par le directeur général : ${r.title.toLowerCase()}`); territoryFromRequest(c, r.kind, true, 0.5, r.title); }
    else { r.status = 'refused'; applyFx(c, r, { ...r.refuse, confidence: 0 }, 0.5, `Sans réponse : ${r.title.toLowerCase()}`); territoryFromRequest(c, r.kind, false, 0.3, r.title); missed.push(r.from); }
  }
  if (missed.length) postMessage(c, { kind: 'info', title: `${missed.length} demande(s) restée(s) sans réponse`, body: `${missed.join(', ')} n’ont pas eu de réponse cette semaine. Ils l’ont mal pris.` });
  a.requests = [];
}

/** Rapport hebdomadaire du directeur général, chaque lundi pendant la saison. */
export function agendaDaily(c: Career): void {
  if (c.phase !== 'season') return;
  const d = c.world.currentDate;
  agendaOf(c);
  if (new Date(`${d}T00:00:00Z`).getUTCDay() !== 1) return;
  const id = c.clubId;
  const start = new Date(`${d}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 7);
  const from = start.toISOString().slice(0, 10);
  const played = c.season.fixtures.filter((f) => f.result && f.date >= from && f.date < d && (f.homeId === id || f.awayId === id));
  if (!played.length && c.history.length === 0 && d < '2026-07-20') return;
  const res = played.map((f) => {
    const gf = f.homeId === id ? f.result!.homeGoals : f.result!.awayGoals;
    const ga = f.homeId === id ? f.result!.awayGoals : f.result!.homeGoals;
    const opp = c.world.clubs[f.homeId === id ? f.awayId : f.homeId]?.name ?? '';
    return `${gf > ga ? 'V' : gf < ga ? 'D' : 'N'} ${gf}-${ga} contre ${opp}`;
  });
  const f = c.world.finance[id]!;
  const img = f.image;
  const pending = c.proposals.filter((p) => p.status === 'pending').length;
  postMessage(c, {
    kind: 'info',
    title: 'Rapport hebdomadaire du directeur général',
    body: [
      res.length ? `Matchs : ${res.join(' ; ')}.` : 'Pas de match la semaine passée.',
      `Trésorerie : ${formatEuros(f.cash)}.`,
      img ? `Image : public ${Math.round(img.public)}/100, médias ${Math.round(img.media)}/100, ultras ${Math.round(img.groups.ultras)}/100.` : '',
      pending ? `${pending} dossier(s) attendent votre décision.` : 'Aucun dossier en attente.',
      `Agenda : ${weeklySlots(c)} créneaux, ${meetingRequests(c).length} demandes de rendez-vous cette semaine.`,
    ].filter(Boolean).join(' '),
  });
}
