/**
 * Agenda du président : un nombre de créneaux libres par semaine selon son implication (10 au quotidien,
 * 6 avec seuils, 3 en stratège), à placer sur des rendez-vous qui ont un effet. Les matchs et les dossiers
 * ne prennent pas de créneau : ils s'imposent. Rapport hebdomadaire du directeur général chaque lundi.
 *
 * Tout est règle du jeu : nombre de créneaux, effets des rendez-vous (affichés avant de choisir).
 */
import { postMessage } from './inbox.ts';
import { applyImage, type ImageEvent } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { formatEuros } from './money.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';

export const SLOTS_BY_INVOLVEMENT = { quotidien: 10, seuils: 6, stratege: 3 } as const;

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

export const ACTIVITIES: Record<ActivityId, Activity> = {
  entrainement: { label: 'Assister à l’entraînement', effect: 'Moral des joueurs +2', morale: 2 },
  vestiaire: { label: 'Passer au vestiaire avant le match', effect: 'Moral des joueurs +3 (match dans les 3 jours)', morale: 3, beforeMatch: true },
  supporters: { label: 'Rencontrer un club de supporters', effect: 'Supporters officiels +3, abonnés +2, ultras +1', image: { official: 3, subscribers: 2, ultras: 1 } },
  partenaires: { label: 'Recevoir des partenaires en loge', effect: 'Sponsors +2', image: { sponsors: 2 } },
  formation: { label: 'Visiter le centre de formation', effect: 'Moral des jeunes +5, médias +1', youthMorale: 5, image: { media: 1 } },
  staff: { label: 'Réunion avec le staff', effect: 'Moral des joueurs +1, image sportive +1', morale: 1, image: { media: 1 } },
};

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
}

export function mondayOf(d: IsoDate): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  const dow = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - dow);
  return t.toISOString().slice(0, 10);
}

export function agendaOf(c: Career): AgendaState {
  const week = mondayOf(c.world.currentDate);
  c.agenda ??= { week, used: 0, done: [], log: [] };
  if (c.agenda.week !== week) Object.assign(c.agenda, { week, used: 0, done: [] });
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
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 3);
  const limit = t.toISOString().slice(0, 10);
  return c.season.fixtures.some((f) => !f.result && f.date >= d && f.date <= limit && (f.homeId === c.clubId || f.awayId === c.clubId));
}

export function activityAvailable(c: Career, id: ActivityId): string | null {
  const a = agendaOf(c);
  if (c.phase === 'ended') return 'Partie terminée';
  if (a.done.includes(id)) return 'déjà fait cette semaine';
  if (ACTIVITIES[id].beforeMatch && !matchSoon(c)) return 'pas de match dans les 3 jours';
  if (slotsLeft(c) === 0) return 'agenda plein';
  return null;
}

export function doActivity(c: Career, id: ActivityId): string {
  const act = ACTIVITIES[id];
  if (!act) throw new Error('Rendez-vous inconnu');
  const why = activityAvailable(c, id);
  if (why) return `${act.label} : ${why}.`;
  const err = takeSlot(c, act.label);
  if (err) return err;
  agendaOf(c).done.push(id);
  const club = c.world.clubs[c.clubId]!;
  for (const pid of club.playerIds) {
    const p = c.world.players[pid]!;
    const young = Number(c.world.currentDate.slice(0, 4)) - Number(p.birthDate.slice(0, 4)) <= 21;
    const d = (act.morale ?? 0) + (young ? act.youthMorale ?? 0 : 0);
    if (d) p.morale = Math.max(0, Math.min(100, p.morale + d));
  }
  if (act.image) applyImage(imageOf(c), c.world.currentDate, act.label, act.image);
  return `${act.label} : ${act.effect.toLowerCase()}.`;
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
      `Agenda : ${weeklySlots(c)} créneaux libres cette semaine.`,
    ].filter(Boolean).join(' '),
  });
}
