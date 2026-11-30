/**
 * Phase 5 · Dossier de recrutement (docs/phase5-game-design.md, M2).
 *
 * Il part de la liste préparée par le directeur sportif (proposition « player-shortlist », existante) et l'enrichit :
 * - comparaison côte à côte des candidats (niveau perçu et sa marge d'erreur, potentiel perçu, coût, chances, rôle
 *   probable dans l'effectif, concurrence d'un autre club) ;
 * - avis de l'entraîneur, qui ne trie pas comme le DS (il veut un joueur prêt, sauf s'il est patient) ;
 * - rapport approfondi : 1 créneau d'agenda, réduit l'incertitude sur un candidat ;
 * - arbitrage du président : suivre le DS, suivre l'entraîneur, imposer son choix ou confier le dossier au DS
 *   (mandat d'achat élargi). Celui qu'on désavoue s'en souvient (agents.react) ;
 * - négociation à deux tables à partir du dossier : 1 créneau d'agenda ;
 * - concurrence : si un autre club du pays a le même besoin et les moyens, il peut conclure avant vous à l'échéance ;
 * - bilan à six mois : minutes et notes de la recrue ; la confiance envers celui dont on a suivi l'avis en dépend.
 *
 * Aucun chiffre réel n'est affiché : les règles s'appuient sur l'état de la partie.
 */
import type { Career } from './career.ts';
import { react, type AgentKind, type Topic } from './agents.ts';
import { takeSlot } from './agenda.ts';
import { postMessage } from './inbox.ts';
import { Rng, deriveSeed } from './rng.ts';
import { cents, formatEuros, type Cents } from './money.ts';
import { close, mandateFor, pendingProposals, staffOf, audit } from './staff/president.ts';
import type { Proposal } from './staff/delegation.ts';
import { decideTransfer, perceivedAbility, POSITION_LABEL, transferBudgetLeft, wageRoom } from './transfer/president.ts';
import { startNegotiation } from './transfer/negotiation.ts';
import { askingFee, executeTransfer, isWindowOpen, sellerAcceptance, playerAcceptance, valueOf, wageDemand, weakestNeed } from './transfer/market.ts';
import { addDays, ageAt } from './world/dates.ts';
import { playerAbility } from './world/positions.ts';
import type { IsoDate, Player } from './world/types.ts';

/** Délai laissé par un club concurrent avant de conclure de son côté. */
export const RIVAL_DEADLINE_DAYS = 10;
/** Bilan d'une recrue arbitrée : six mois après la signature. */
export const JUDGE_AFTER_DAYS = 182;

export type Backer = 'DS' | 'COACH' | 'president';

interface Tracker {
  playerId: string;
  /** Celui dont le président a suivi l'avis, et celui qu'il a désavoué. */
  backer: Backer;
  overruled: AgentKind[];
  decidedOn: IsoDate;
  signedOn: IsoDate | null;
  lastCounted: IsoDate | null;
  minutes: number;
  possible: number;
  ratings: number[];
}

export interface RecruitState {
  /** Rapports approfondis : niveau estimé avec une marge réduite, par joueur et par saison. */
  reports: Record<string, { date: IsoDate; value: number; season: number }>;
  trackers: Tracker[];
}

export function recruitOf(c: Career): RecruitState {
  c.recruit ??= { reports: {}, trackers: [] };
  return c.recruit;
}

/** Marge d'erreur (± points sur 20) de la cellule de recrutement, réduite par un rapport approfondi. */
function margin(c: Career, deep: boolean): number {
  const s = staffOf(c, 'SCOUT') ?? staffOf(c, 'DS');
  const skill = s ? s.skills.analysis : 8;
  const sigma = (21 - skill) / 6;
  return Math.round((deep ? sigma / 3 : sigma) * 2 * 10) / 10; // environ deux écarts-types
}

function perceivedPotential(c: Career, p: Player): number {
  const s = staffOf(c, 'SCOUT') ?? staffOf(c, 'DS');
  const sigma = (21 - (s ? s.skills.analysis : 8)) / 5;
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'perceive-pot', p.id, s?.id ?? 'none', c.season.year));
  return Math.round(Math.min(20, Math.max(1, p.potential + rng.normal(0, sigma))) * 10) / 10;
}

export interface Candidate {
  player: Player;
  name: string;
  clubName: string;
  age: number;
  perceived: number;
  margin: number;
  deep: boolean;
  potential: number;
  value: Cents;
  ask: Cents;
  wage: Cents;
  years: number;
  chance: number;
  contractEnd: IsoDate | null;
  /** Rôle probable : comparé au meilleur joueur actuel du poste. */
  role: 'titulaire' | 'rotation' | 'doublure';
  rival: { clubId: string; name: string; deadline: IsoDate } | null;
  dsNote: string;
  coachNote: string;
}

export interface RecruitDossier {
  proposal: Proposal;
  position: string;
  positionLabel: string;
  candidates: Candidate[];
  dsPick: string | null;
  coachPick: string | null;
  dsName: string;
  coachName: string;
  budget: Cents;
  wageRoom: Cents;
  /** Les deux avis divergent : c'est au président de trancher. */
  split: boolean;
}

const fullName = (p: Player) => `${p.firstName} ${p.lastName}`;
const staffName = (c: Career, role: 'DS' | 'COACH') => {
  const s = staffOf(c, role);
  return s ? `${s.firstName} ${s.lastName}` : role === 'DS' ? 'La cellule de recrutement' : 'Le staff technique';
};

/** Club concurrent : même pays, même besoin au poste, moyens suffisants. Déterministe pour un dossier. */
function rivalFor(c: Career, prop: Proposal, p: Player): Candidate['rival'] {
  const me = c.world.clubs[c.clubId]!;
  const ask = askingFee(c.world, p);
  const list = Object.values(c.world.clubs)
    .filter((cl) => cl.id !== me.id && cl.id !== p.clubId && !cl.reserveOf && (cl.country ?? 'BEL') === (me.country ?? 'BEL'))
    .filter((cl) => {
      const need = weakestNeed(c.world, cl);
      const f = c.world.finance[cl.id];
      return need?.position === p.position && !!f && f.cash > ask * 1.5 && Math.abs(cl.reputation - me.reputation) <= 15;
    })
    .sort((a, b) => b.reputation - a.reputation || a.id.localeCompare(b.id));
  if (!list.length) return null;
  const pickRng = Rng.fromSeed(deriveSeed(c.world.seed, 'rival', prop.id, p.id));
  if (pickRng.next() > 0.55) return null;
  const r = list[Math.floor(pickRng.next() * Math.min(3, list.length))]!;
  return { clubId: r.id, name: r.name, deadline: addDays(prop.createdOn, RIVAL_DEADLINE_DAYS) };
}

function coachScore(c: Career, x: { perceived: number; age: number; role: Candidate['role'] }): number {
  const coach = staffOf(c, 'COACH');
  const patience = coach?.personality.patience ?? 10;
  // L'entraîneur veut gagner maintenant : niveau d'abord, joueur fait, rôle de titulaire ; un entraîneur patient accepte un jeune.
  return x.perceived * 1.2
    + (x.age >= 24 && x.age <= 31 ? 0.8 : 0)
    + (x.age <= 21 ? (patience - 12) * 0.15 : 0)
    + (x.role === 'titulaire' ? 0.6 : x.role === 'doublure' ? -0.6 : 0);
}

export function dossierOf(c: Career, prop: Proposal): RecruitDossier | null {
  if (prop.kind !== 'player-shortlist') return null;
  const st = recruitOf(c);
  const me = c.world.clubs[c.clubId]!;
  const today = c.world.currentDate;
  const ids = prop.options.map((o) => o.id).filter((id) => id !== 'none');
  const players = ids.map((id) => c.world.players[id]).filter((p): p is Player => !!p && !p.left && p.clubId !== c.clubId);
  if (!players.length) return null;
  const position = players[0]!.position;
  const mates = me.playerIds.map((id) => c.world.players[id]!).filter((p) => p && p.position === position).map((p) => perceivedAbility(c, p)).sort((a, b) => b - a);
  const room = wageRoom(c);
  const candidates: Candidate[] = players.map((p) => {
    const rep = st.reports[p.id];
    const deep = !!rep && rep.season === c.season.year;
    const perceived = deep ? rep!.value : perceivedAbility(c, p);
    const age = ageAt(p.birthDate, today);
    const ask = cents(Number(prop.data[`fee-${p.id}`] ?? askingFee(c.world, p)));
    const wage = cents(Number(prop.data[`wage-${p.id}`] ?? wageDemand(c.world, p, me)));
    const years = age >= 30 ? 1 : 3;
    const chance = sellerAcceptance(c.world, p, ask) * playerAcceptance(c.world, p, me, wage, years);
    const role: Candidate['role'] = perceived >= (mates[0] ?? 0) - 0.2 ? 'titulaire' : perceived >= (mates[1] ?? 0) - 0.3 ? 'rotation' : 'doublure';
    const share = room > 0 ? wage / room : 1;
    const dsBits = [
      age <= 22 ? 'marge de progression, revente possible' : age >= 30 ? 'peu de valeur à la revente' : 'âge idéal',
      chance >= 0.6 ? 'dossier facile à conclure' : chance < 0.35 ? 'accord difficile' : 'accord jouable',
      share > 0.6 ? `prend ${Math.round(share * 100)} % de la marge salariale` : '',
    ].filter(Boolean);
    const coachBits = [
      role === 'titulaire' ? 'peut jouer tout de suite' : role === 'rotation' ? 'apportera de la concurrence' : 'ne jouera pas beaucoup',
      age <= 21 ? 'encore tendre pour la compétition' : '',
    ].filter(Boolean);
    return {
      player: p, name: fullName(p), clubName: p.clubId ? c.world.clubs[p.clubId]!.name : p.abroadClub ?? 'Libre', age,
      perceived, margin: margin(c, deep), deep, potential: perceivedPotential(c, p), value: valueOf(c.world, p), ask, wage, years, chance,
      contractEnd: p.contract?.end ?? null, role, rival: rivalFor(c, prop, p),
      dsNote: dsBits.join(', '), coachNote: coachBits.join(', '),
    };
  });
  const dsPick = (prop.options[0]?.id && prop.options[0].id !== 'none' && candidates.some((x) => x.player.id === prop.options[0]!.id)) ? prop.options[0].id : candidates[0]!.player.id;
  const coachPick = staffOf(c, 'COACH') ? [...candidates].sort((a, b) => coachScore(c, b) - coachScore(c, a) || a.ask - b.ask)[0]!.player.id : null;
  return {
    proposal: prop, position, positionLabel: POSITION_LABEL[position], candidates, dsPick, coachPick,
    dsName: staffName(c, 'DS'), coachName: staffName(c, 'COACH'),
    budget: transferBudgetLeft(c), wageRoom: room, split: !!coachPick && coachPick !== dsPick,
  };
}

/** Dossier de recrutement en attente (le plus récent). */
export function openDossier(c: Career): RecruitDossier | null {
  const prop = pendingProposals(c).filter((p) => p.kind === 'player-shortlist').at(-1);
  return prop ? dossierOf(c, prop) : null;
}

/** Rapport approfondi sur un candidat : un créneau d'agenda, une marge d'erreur divisée par trois. */
export function deepReport(c: Career, playerId: string): string {
  const p = c.world.players[playerId];
  if (!p || p.left) throw new Error('Joueur introuvable');
  const st = recruitOf(c);
  if (st.reports[playerId]?.season === c.season.year) return 'Le rapport approfondi est déjà sur votre bureau.';
  const err = takeSlot(c, `Rapport approfondi : ${fullName(p)}`);
  if (err) return err;
  const s = staffOf(c, 'SCOUT') ?? staffOf(c, 'DS');
  const sigma = (21 - (s ? s.skills.analysis : 8)) / 18;
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'deep', p.id, c.season.year));
  const value = Math.round(Math.min(20, Math.max(1, playerAbility(p) + rng.normal(0, sigma))) * 10) / 10;
  st.reports[playerId] = { date: c.world.currentDate, value, season: c.season.year };
  return `Rapport approfondi sur ${fullName(p)} : niveau estimé ${value.toFixed(1)}/20, marge ±${margin(c, true).toFixed(1)}.`;
}

/** Sujet du désaccord, pour la mémoire de celui qu'on désavoue. */
function topicOf(chosen: Candidate, preferred: Candidate): Topic {
  if (chosen.ask > preferred.ask * 1.15 || chosen.wage > preferred.wage * 1.15) return 'spend';
  if (preferred.age <= 22 && chosen.age > preferred.age + 2) return 'youth';
  return 'prudence';
}

export type Arbitration =
  | { kind: 'sign'; playerId: string; how: 'offer' | 'negotiate' }
  | { kind: 'delegate' }
  | { kind: 'none' };

/**
 * Arbitrage du président sur un dossier. Renvoie le message à afficher. « negotiate » ouvre la table du club
 * (un créneau d'agenda) ; « offer » fait l'offre au prix demandé ; « delegate » élargit le mandat d'achat du DS,
 * qui conclut son premier choix.
 */
export function arbitrate(c: Career, prop: Proposal, a: Arbitration): string {
  const d = dossierOf(c, prop);
  if (!d) { close(c, prop, 'withdrawn', 'Dossier sans objet'); return 'Ce dossier n’est plus d’actualité.'; }
  const st = recruitOf(c);
  const byId = (id: string | null) => d.candidates.find((x) => x.player.id === id) ?? null;
  const ds = byId(d.dsPick), coach = byId(d.coachPick);
  if (a.kind === 'none') {
    if (ds) react(c, 'DS', -2, `Vous n’avez retenu aucun de ses ${d.candidates.length} profils de ${d.positionLabel}.`, 'spend');
    return decideTransfer(c, prop, { action: 'option', optionId: 'none' });
  }
  if (a.kind === 'delegate') {
    if (!ds) return 'Aucun candidat à confier.';
    const m = mandateFor(c, 'DS', 'player-purchase');
    if (m) {
      m.autonomy = 'execute';
      m.limits = { ...m.limits, maxFee: cents(Math.max(m.limits.maxFee ?? 0, ds.ask)), maxWageMonthly: cents(Math.max(m.limits.maxWageMonthly ?? 0, ds.wage)) };
      m.updatedOn = c.world.currentDate;
      m.active = true;
    }
    react(c, 'DS', 5, `Vous lui avez confié le dossier ${d.positionLabel} et élargi son mandat d’achat.`);
    if (coach && coach !== ds) react(c, 'COACH', -2, `Le dossier ${d.positionLabel} a été confié au DS sans tenir compte de sa préférence.`, topicOf(ds, coach));
    st.trackers.push(tracker(ds.player.id, 'DS', coach && coach !== ds ? ['COACH'] : [], c.world.currentDate));
    audit(c, 'Président', 'Dossier confié au DS', `${d.positionLabel} : mandat d’achat élargi à ${formatEuros(ds.ask)}`);
    return decideTransfer(c, prop, { action: 'option', optionId: ds.player.id });
  }
  const chosen = byId(a.playerId);
  if (!chosen) throw new Error('Candidat inconnu');
  // La table de négociation prend un créneau : sans créneau, rien n'est tranché.
  if (a.how === 'negotiate') {
    const err = takeSlot(c, `Négociation : ${chosen.name}`);
    if (err) return err;
  }
  const backer: Backer = chosen === ds ? 'DS' : chosen === coach ? 'COACH' : 'president';
  const overruled: AgentKind[] = [];
  if (ds && chosen !== ds) { overruled.push('DS'); react(c, 'DS', -5, `Vous avez préféré ${chosen.name} à son premier choix, ${ds.name}.`, topicOf(chosen, ds)); }
  else if (ds) react(c, 'DS', 2, `Vous avez suivi son premier choix : ${chosen.name}.`);
  if (coach && chosen !== coach) { overruled.push('COACH'); react(c, 'COACH', -4, `Vous avez préféré ${chosen.name} au joueur qu’il voulait, ${coach.name}.`, topicOf(chosen, coach)); }
  else if (coach && coach !== ds) react(c, 'COACH', 3, `Vous avez retenu le joueur qu’il voulait : ${chosen.name}.`);
  st.trackers.push(tracker(chosen.player.id, backer, overruled, c.world.currentDate));
  if (a.how === 'negotiate') {
    startNegotiation(c, chosen.player.id);
    close(c, prop, 'accepted', `Négociation ouverte pour ${chosen.name}`);
    return `Négociation ouverte avec ${chosen.clubName} pour ${chosen.name}.`;
  }
  return decideTransfer(c, prop, { action: 'option', optionId: chosen.player.id });
}

const tracker = (playerId: string, backer: Backer, overruled: AgentKind[], date: IsoDate): Tracker => ({
  playerId, backer, overruled, decidedOn: date, signedOn: null, lastCounted: null, minutes: 0, possible: 0, ratings: [],
});

/** Routine quotidienne : concurrence à l'échéance, suivi des recrues arbitrées, bilan à six mois. */
export function recruitDaily(c: Career): void {
  const today = c.world.currentDate;
  // Concurrence : à l'échéance, le club concurrent peut conclure si le joueur est encore disponible.
  if (isWindowOpen(today)) {
    for (const prop of pendingProposals(c).filter((p) => p.kind === 'player-shortlist')) {
      if (addDays(prop.createdOn, RIVAL_DEADLINE_DAYS) !== today) continue;
      const d = dossierOf(c, prop);
      for (const x of d?.candidates ?? []) {
        if (!x.rival) continue;
        const p = x.player;
        if (p.left || p.clubId === c.clubId || p.clubId === x.rival.clubId) continue;
        const rival = c.world.clubs[x.rival.clubId]!;
        const fee = askingFee(c.world, p);
        if (Rng.fromSeed(deriveSeed(c.world.seed, 'rival-close', prop.id, p.id)).next() > 0.6) continue;
        if ((c.world.finance[rival.id]?.cash ?? 0) < fee) continue;
        if (rival.playerIds.length >= 30) continue;
        executeTransfer(c.world, { playerId: p.id, toClubId: rival.id, fee, wageMonthly: wageDemand(c.world, p, rival), years: 3 });
        postMessage(c, { kind: 'transfer', title: `Recrutement : ${x.name} signe à ${rival.name}`, body: `Le dossier ${d!.positionLabel} traînait : ${rival.name} a conclu pour ${x.name} (${formatEuros(fee)}).` });
      }
    }
  }
  const st = c.recruit;
  if (!st?.trackers.length) return;
  for (const t of [...st.trackers]) {
    const p = c.world.players[t.playerId];
    if (!t.signedOn) {
      if (p && p.clubId === c.clubId) { t.signedOn = today; t.lastCounted = today; }
      else if (today > addDays(t.decidedOn, 30)) st.trackers.splice(st.trackers.indexOf(t), 1);
      continue;
    }
    if (!p || p.clubId !== c.clubId) { st.trackers.splice(st.trackers.indexOf(t), 1); continue; }
    for (const f of c.season.fixtures) {
      if (!f.result || f.date <= (t.lastCounted ?? '') || f.date > today) continue;
      if (f.homeId !== c.clubId && f.awayId !== c.clubId) continue;
      const line = f.result.players.find((l) => l.playerId === p.id);
      t.possible += f.result.extraTime ? 120 : 90;
      if (line) { t.minutes += line.minutes; t.ratings.push(line.rating); }
    }
    t.lastCounted = today;
    if (today < addDays(t.signedOn, JUDGE_AFTER_DAYS)) continue;
    st.trackers.splice(st.trackers.indexOf(t), 1);
    judge(c, t, p);
  }
}

function judge(c: Career, t: Tracker, p: Player): void {
  const share = t.possible ? t.minutes / t.possible : 0;
  const avg = t.ratings.length ? t.ratings.reduce((s, r) => s + r, 0) / t.ratings.length : 0;
  const verdict: 'good' | 'bad' | 'mixed' = share >= 0.5 && avg >= 6.6 ? 'good' : share < 0.25 || (t.ratings.length >= 5 && avg < 6.1) ? 'bad' : 'mixed';
  const name = fullName(p);
  const facts = `${Math.round(share * 100)} % des minutes, note moyenne ${avg ? avg.toFixed(1) : '–'}`;
  if (t.backer !== 'president' && verdict !== 'mixed') {
    react(c, t.backer, verdict === 'good' ? 4 : -3, verdict === 'good' ? `Son conseil sur ${name} s’est révélé juste (${facts}).` : `${name}, qu’il avait défendu, déçoit (${facts}).`);
  }
  // Ceux qu'on avait désavoués : un mauvais recrutement leur donne raison.
  for (const k of t.overruled) if (verdict === 'bad') react(c, k, -2, `Il vous avait déconseillé ${name} (${facts}).`);
  postMessage(c, {
    kind: 'report',
    title: `Bilan de recrutement : ${name}`,
    body: `Six mois après sa signature, ${name} a joué ${facts}. ` + (verdict === 'good' ? 'Le recrutement est réussi.' : verdict === 'bad' ? 'Le recrutement est un échec pour l’instant.' : 'Le bilan est mitigé.') +
      (t.backer === 'president' ? ' C’était votre choix.' : t.backer === 'DS' ? ' Vous aviez suivi le directeur sportif.' : ' Vous aviez suivi l’entraîneur.'),
  });
}
