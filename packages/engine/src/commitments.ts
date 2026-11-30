/**
 * Registre des engagements : ce que le président dit en public ou promet en privé revient plus tard.
 * Chaque engagement a une échéance et une vérification objective (classement, recrues, résultats,
 * effectif). Tenu : petit bonus. Rompu : la personne concernée s'en souvient, plus fort que le bonus.
 */
import { applyImage, type ImageEvent } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { postMessage } from './inbox.ts';
import { bumpMorale } from './morale.ts';
import { standingsFor } from './competition/season.ts';
import type { Career } from './career.ts';
import type { IsoDate, Position } from './world/types.ts';

export type CommitmentCheck =
  | { kind: 'rank'; competitionId: string; position: number }
  | { kind: 'signings'; count: number }
  | { kind: 'wins'; count: number; matches: number }
  | { kind: 'squadAt'; position: Position; count: number };

export interface Commitment {
  id: string;
  madeOn: IsoDate;
  dueOn: IsoDate;
  /** À qui l'engagement a été pris. */
  to: string;
  text: string;
  check: CommitmentCheck;
  kept?: ImageEvent['changes'];
  broken?: ImageEvent['changes'];
  brokenMorale?: number;
  status: 'open' | 'kept' | 'broken';
  /** Ce qui a été constaté à l'échéance. */
  outcome?: string;
}

export interface CommitmentState { list: Commitment[]; nextId: number }

function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function commitmentsOf(c: Career): CommitmentState {
  c.commitments ??= { list: [], nextId: 1 };
  return c.commitments;
}

export function addCommitment(c: Career, x: Omit<Commitment, 'id' | 'madeOn' | 'status'>): Commitment {
  const s = commitmentsOf(c);
  const full: Commitment = { ...x, id: `E${s.nextId++}`, madeOn: c.world.currentDate, status: 'open' };
  s.list.unshift(full);
  if (s.list.length > 30) {
    // On ne jette jamais un engagement encore ouvert.
    const closed = s.list.filter((k) => k.status !== 'open');
    while (s.list.length > 30 && closed.length) s.list.splice(s.list.indexOf(closed.pop()!), 1);
  }
  return full;
}

function myLeague(c: Career): string {
  const div = c.world.clubs[c.clubId]!.divisionId;
  return c.season.competitions.find((k) => k.kind === 'league' && k.divisionId === div)!.id;
}

/** Engagements types, posés par les autres modules. */
export const promise = {
  ambition(c: Career, target: number): void {
    addCommitment(c, {
      dueOn: seasonEndDue(c), to: 'Les supporters', text: `Viser haut : finir ${target}e ou mieux en championnat`,
      check: { kind: 'rank', competitionId: myLeague(c), position: target }, kept: { public: 3, ultras: 2 }, broken: { public: -3, ultras: -4, media: -2 },
    });
  },
  signings(c: Career): void {
    const y = Number(c.world.currentDate.slice(0, 4)) + (c.world.currentDate.slice(5) >= '09-01' ? 1 : 0);
    addCommitment(c, {
      dueOn: `${y}-09-01`, to: 'Les supporters', text: 'Recruter au moins deux renforts au mercato',
      check: { kind: 'signings', count: 2 }, kept: { ultras: 2, public: 1 }, broken: { ultras: -5, public: -3 },
    });
  },
  reaction(c: Career): void {
    addCommitment(c, {
      dueOn: addDays(c.world.currentDate, 28), to: 'Le sponsor principal', text: 'Une réaction de l’équipe : au moins une victoire sur les trois prochains matchs',
      check: { kind: 'wins', count: 1, matches: 3 }, kept: { sponsors: 2 }, broken: { sponsors: -3 },
    });
  },
  replace(c: Career, position: Position, count: number, label: string = position): void {
    addCommitment(c, {
      dueOn: addDays(c.world.currentDate, 45), to: 'L’entraîneur', text: `Remplacer le ${label} vendu (revenir à ${count} joueur${count > 1 ? 's' : ''} à ce poste)`,
      check: { kind: 'squadAt', position, count }, brokenMorale: -4, broken: { official: -1 },
    });
  },
};

function seasonEndDue(c: Career): IsoDate {
  const comp = myLeague(c);
  const last = c.season.fixtures.filter((f) => f.competitionId === comp).map((f) => f.date).sort().at(-1);
  return last ? addDays(last, 1) : addDays(c.world.currentDate, 270);
}

function evaluate(c: Career, k: Commitment): { ok: boolean; seen: string; done?: boolean } {
  const w = c.world;
  const ch = k.check;
  if (ch.kind === 'rank') {
    const rows = standingsFor(c.season, ch.competitionId);
    const pos = rows.findIndex((r) => r.clubId === c.clubId) + 1;
    return { ok: pos > 0 && pos <= ch.position, seen: `classement : ${pos}e` };
  }
  if (ch.kind === 'signings') {
    const n = (w.ledger[c.clubId] ?? []).filter((t) => t.category === 'transfer-purchase' && t.date >= k.madeOn && t.date <= k.dueOn).length;
    return { ok: n >= ch.count, seen: `${n} recrue${n > 1 ? 's' : ''}` };
  }
  if (ch.kind === 'wins') {
    const mine = c.season.fixtures
      .filter((f) => f.result && f.date > k.madeOn && (f.homeId === c.clubId || f.awayId === c.clubId))
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, ch.matches);
    const wins = mine.filter((f) => (f.homeId === c.clubId ? f.result!.homeGoals > f.result!.awayGoals : f.result!.awayGoals > f.result!.homeGoals)).length;
    return { ok: wins >= ch.count, done: mine.length >= ch.matches, seen: `${wins} victoire${wins > 1 ? 's' : ''} sur ${mine.length} match${mine.length > 1 ? 's' : ''}` };
  }
  const n = w.clubs[c.clubId]!.playerIds.filter((id) => w.players[id]?.position === ch.position).length;
  return { ok: n >= ch.count, seen: `${n} joueur${n > 1 ? 's' : ''} à ce poste` };
}


/** Tour quotidien : vérifie les engagements arrivés à échéance. */
export function commitmentsDaily(c: Career): void {
  const s = c.commitments;
  if (!s || c.phase === 'ended') return;
  const d = c.world.currentDate;
  for (const k of s.list) {
    if (k.status !== 'open') continue;
    // Une promesse de résultats se juge dès que les matchs sont joués.
    const r = evaluate(c, k);
    if (k.dueOn > d && !r.done) continue;
    k.status = r.ok ? 'kept' : 'broken';
    k.outcome = r.seen;
    const fx = r.ok ? k.kept : k.broken;
    if (fx) applyImage(imageOf(c), d, `${r.ok ? 'Engagement tenu' : 'Engagement non tenu'} : ${k.text.toLowerCase()}`, fx);
    if (!r.ok && k.brokenMorale) for (const id of c.world.clubs[c.clubId]!.playerIds) { const p = c.world.players[id]!; p.morale = bumpMorale(p.morale, k.brokenMorale); }
    postMessage(c, {
      kind: 'info',
      title: `${r.ok ? 'Promesse tenue' : 'Promesse non tenue'} (${k.to.toLowerCase()})`,
      body: `Le ${k.madeOn.split('-').reverse().join('/')}, vous vous étiez engagé : « ${k.text} ». Constat : ${r.seen}.`,
    });
  }
}
