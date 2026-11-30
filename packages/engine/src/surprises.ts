/**
 * Imprévus : des événements qui tombent sans prévenir (appel d'un agent, fuite dans la presse, sponsor
 * inquiet, pelouse abîmée, demande d'un supporter malade, stewards en nombre insuffisant) et qu'il faut
 * trancher sur le moment. L'avance rapide s'arrête ; sans réponse sous 2 jours, la dernière option s'applique.
 *
 * Fréquence : environ un tous les 7 jours au quotidien, 10 avec seuils, 20 en stratège. Aucun fait prêté à
 * une personne réelle : les situations sont génériques et leurs effets sont des règles du jeu.
 */
import { roundTo, u } from './world/context.ts';
import { bumpMorale } from './morale.ts';
import { cents, formatEuros } from './money.ts';
import { record } from './finance/ledger.ts';
import { applyImage, type ImageEvent } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { Rng, deriveSeed } from './rng.ts';
import { playerAbility } from './world/positions.ts';
import { promise } from './commitments.ts';
import { attentionLeft, spendAttention } from './sim/core.ts';
import type { Career } from './career.ts';
import type { IsoDate, Player } from './world/types.ts';

export const SURPRISE_EVERY_DAYS = { quotidien: 4, seuils: 10, stratege: 20 } as const;

export interface SurpriseFx {
  image?: ImageEvent['changes'];
  morale?: number;
  playerMorale?: number;
  cost?: number;
  transferList?: boolean;
}

export interface SurpriseOption {
  id: string;
  label: string;
  effect: string;
  fx: SurpriseFx;
}

export interface Surprise {
  id: string;
  kind: string;
  date: IsoDate;
  who: string;
  title: string;
  text: string;
  options: SurpriseOption[];
  playerId?: string;
}

export interface SurpriseState {
  pending: Surprise | null;
  last: IsoDate | null;
  nextId: number;
  log: { date: IsoDate; title: string; choice: string; effect: string }[];
}

const eur = (e: number) => formatEuros(cents(e * 100));
const pname = (p: Player) => `${p.firstName} ${p.lastName}`.trim();
function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

function fxText(fx: SurpriseFx): string {
  const lab: Record<string, string> = { public: 'public', sponsors: 'sponsors', media: 'médias', ultras: 'ultras', official: 'supporters officiels', subscribers: 'abonnés' };
  const sign = (v: number) => `${v > 0 ? '+' : ''}${v}`;
  const parts: string[] = [];
  if (fx.cost) parts.push(`coût ${eur(fx.cost)}`);
  for (const [k, v] of Object.entries(fx.image ?? {})) parts.push(`${lab[k] ?? k} ${sign(v!)}`);
  if (fx.morale) parts.push(`moral des joueurs ${sign(fx.morale)}`);
  if (fx.playerMorale) parts.push(`moral du joueur ${sign(fx.playerMorale)}`);
  if (fx.transferList) parts.push('le joueur est placé sur la liste des transferts');
  const t = parts.join(', ');
  return t ? `${t[0]!.toUpperCase()}${t.slice(1)}.` : 'Aucun effet immédiat.';
}
const opt = (id: string, label: string, fx0: SurpriseFx): SurpriseOption => {
  // Coûts du modèle en euros, exprimés dans la devise des comptes (3D).
  const fx = fx0.cost ? { ...fx0, cost: roundTo(u(fx0.cost), 10) } : fx0;
  return { id, label, fx, effect: fxText(fx) };
};

export function surprisesOf(c: Career): SurpriseState {
  c.surprises ??= { pending: null, last: null, nextId: 1, log: [] };
  return c.surprises;
}

type Draft = Omit<Surprise, 'id' | 'date'>;

function candidates(c: Career): Draft[] {
  const w = c.world;
  const d = w.currentDate;
  const club = w.clubs[c.clubId]!;
  const players = club.playerIds.map((id) => w.players[id]!).sort((a, b) => playerAbility(b) - playerAbility(a));
  const mine = c.season.fixtures.filter((f) => f.homeId === c.clubId || f.awayId === c.clubId);
  const nextHome = mine.find((f) => !f.result && f.homeId === c.clubId && f.date > d && f.date <= addDays(d, 3));
  const played = mine.filter((f) => f.result);
  const lost3 = played.length >= 3 && played.slice(-3).every((f) => (f.homeId === c.clubId ? f.result!.homeGoals < f.result!.awayGoals : f.result!.awayGoals < f.result!.homeGoals));
  const out: Draft[] = [];
  const star = players[0];
  if (star) out.push({
    kind: 'agent', who: `Téléphone : l’agent de ${pname(star)}`, playerId: star.id,
    title: 'Un club étranger se renseigne',
    text: `« Président, un club étranger m’a appelé pour ${pname(star)}. Rien d’officiel. Je leur dis quoi ? »`,
    options: [
      opt('ouvrir', 'Ouvrir la porte', { transferList: true, playerMorale: 5 }),
      opt('fermer', 'Il n’est pas à vendre', { playerMorale: -6, image: { official: 2, ultras: 2 } }),
      opt('rien', 'Raccrocher sans répondre', { playerMorale: -2 }),
    ],
  });
  out.push({
    kind: 'fuite', who: 'Téléphone : un journaliste',
    title: 'Une fuite dans la presse',
    text: '« Nous publions demain que la masse salariale du club a dérapé. Vous confirmez ? »',
    options: [
      opt('dementir', 'Démentir fermement', { image: { media: -1, sponsors: 1 } }),
      opt('assumer', 'Assumer et expliquer', { image: { media: 2, sponsors: -1 }, morale: -1 }),
      opt('rien', 'Pas de commentaire', { image: { media: -2 } }),
    ],
  });
  out.push({
    kind: 'enfant', who: 'Courrier : une famille de supporters',
    title: 'Un jeune supporter malade',
    text: 'Les parents d’un enfant hospitalisé demandent s’il pourrait rencontrer les joueurs.',
    options: [
      opt('inviter', 'L’inviter au prochain match, maillot signé', { cost: 2_000, image: { public: 3, media: 2 }, morale: 1 }),
      opt('lettre', 'Envoyer une lettre et un maillot', { cost: 300, image: { public: 1 } }),
      opt('rien', 'Laisser le secrétariat répondre', { image: { public: -1 } }),
    ],
  });
  if (lost3) out.push({
    kind: 'sponsor', who: 'Téléphone : votre sponsor principal',
    title: 'Le sponsor s’inquiète',
    text: '« Trois défaites de suite, mes clients m’en parlent. Qu’est-ce que vous comptez faire ? »',
    options: [
      opt('geste', 'Lui offrir des loges pour le prochain match', { cost: 20_000, image: { sponsors: 3 } }),
      opt('promettre', 'Lui promettre une réaction de l’équipe (une victoire sur 3 matchs)', { image: { sponsors: 1 } }),
      opt('rien', '« Le football, c’est comme ça »', { image: { sponsors: -4 } }),
    ],
  });
  if (nextHome) {
    out.push({
      kind: 'pelouse', who: 'Le responsable du stade',
      title: 'La pelouse est abîmée',
      text: `Après les dernières pluies, des plaques de la pelouse se décollent. Prochain match à domicile le ${nextHome.date.split('-').reverse().join('/')}.`,
      options: [
        opt('regarnir', 'Regarnir en urgence', { cost: 40_000, image: { media: 1 }, morale: 1 }),
        opt('rien', 'Jouer comme ça', { image: { media: -2 }, morale: -2 }),
      ],
    });
    out.push({
      kind: 'stewards', who: 'Le responsable de la sécurité',
      title: 'Il manque des stewards',
      text: 'Plusieurs stewards bénévoles se sont désistés pour le prochain match à domicile. Le minimum de sécurité n’est pas atteint.',
      options: [
        opt('societe', 'Payer une société de gardiennage', { cost: 15_000 }),
        opt('tribune', 'Fermer une partie d’une tribune', { image: { public: -3, subscribers: -2 } }),
      ],
    });
  }
  return out;
}

/** Tour quotidien : délai dépassé, puis éventuel nouvel imprévu. */
export function surprisesDaily(c: Career): void {
  if (c.phase !== 'season') return;
  const s = surprisesOf(c);
  const d = c.world.currentDate;
  if (s.pending && d >= addDays(s.pending.date, 2)) answerSurprise(c, s.pending.options.at(-1)!.id, true);
  if (s.pending) return;
  const every = SURPRISE_EVERY_DAYS[c.involvement ?? 'seuils'];
  if (s.last && d < addDays(s.last, 3)) return;
  // Budget d'attention du mois épuisé : l'imprévu est réglé sans le président (il n'apparaît pas).
  if (attentionLeft(c) <= 0) return;
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, `imprevu-${c.clubId}-${d}`));
  if (!rng.chance(1 / every)) return;
  const pool = candidates(c).filter((x) => !s.log.slice(0, 3).some((l) => l.title === x.title));
  if (!pool.length) return;
  const pick = pool[rng.int(0, pool.length - 1)]!;
  s.pending = { ...pick, id: `S${s.nextId++}`, date: d };
  s.last = d;
  spendAttention(c);
}

export function pendingSurprise(c: Career): Surprise | null {
  return c.surprises?.pending ?? null;
}

/** Nouvel imprévu du jour : l'avance rapide s'arrête. */
export function surpriseToday(c: Career): boolean {
  return c.surprises?.pending?.date === c.world.currentDate;
}

export function answerSurprise(c: Career, optionId: string, auto = false): string {
  const s = surprisesOf(c);
  const x = s.pending;
  if (!x) throw new Error('Aucun imprévu en cours');
  const o = x.options.find((y) => y.id === optionId);
  if (!o) throw new Error('Option inconnue');
  const w = c.world;
  const d = w.currentDate;
  s.pending = null;
  if (x.kind === 'sponsor' && optionId === 'promettre') promise.reaction(c);
  if (o.fx.cost) record(w, c.clubId, { date: d, category: 'operations', cash: cents(-o.fx.cost * 100), pnl: cents(-o.fx.cost * 100), label: `${x.title} : ${o.label.toLowerCase()}` });
  if (o.fx.image) applyImage(imageOf(c), d, x.title, o.fx.image);
  const club = w.clubs[c.clubId]!;
  for (const pid of club.playerIds) {
    const p = w.players[pid]!;
    const delta = (o.fx.morale ?? 0) + (pid === x.playerId ? o.fx.playerMorale ?? 0 : 0);
    if (delta) p.morale = bumpMorale(p.morale, delta);
  }
  if (o.fx.transferList && x.playerId && w.players[x.playerId]) w.players[x.playerId]!.transferListed = true;
  const effect = `${auto ? 'Sans réponse de votre part : ' : ''}${o.effect}`;
  s.log.unshift({ date: d, title: x.title, choice: o.label, effect });
  if (s.log.length > 30) s.log.length = 30;
  return effect;
}
