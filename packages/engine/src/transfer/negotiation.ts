/**
 * Négociation d'un transfert à deux tables, comme dans la réalité : d'abord avec le club vendeur
 * (indemnité, bonus, pourcentage à la revente), puis avec l'agent du joueur (salaire, prime à la
 * signature, commission, durée). Trois tours au plus à chaque table ; l'humeur de l'interlocuteur
 * baisse à chaque offre jugée trop basse, et la discussion peut casser.
 *
 * Règles du jeu : le prix plancher du vendeur (82 à 95 % du prix demandé), le salaire plancher du
 * joueur (88 à 97 % de sa demande), la commission attendue (7 % de l'indemnité ou 3 mois de salaire),
 * la valeur d'un bonus (moitié) et d'un pourcentage à la revente.
 */
import { roundTo, u } from '../world/context.ts';
import { cents, formatEuros, type Cents } from '../money.ts';
import { record } from '../finance/ledger.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { relationFeeFactor, changeRelation } from '../press.ts';
import { postMessage } from '../inbox.ts';
import { audit, isCooling } from '../staff/president.ts';
import { askingFee, executeTransfer, isWindowOpen, wageDemand } from './market.ts';
import { applyPlayerRenewal, overdraftLimit, renewalTerms } from './president.ts';
import { close, pendingProposals } from '../staff/president.ts';
import type { Career } from '../career.ts';
import type { IsoDate, Player } from '../world/types.ts';

export interface NegotiationLine {
  who: 'vous' | 'club' | 'agent';
  text: string;
}

export interface Negotiation {
  playerId: string;
  /** Recrutement (deux tables) ou prolongation (agent seulement). */
  kind?: 'transfer' | 'renewal';
  date: IsoDate;
  stage: 'club' | 'agent' | 'signed' | 'broken';
  round: number;
  /** Humeur de l'interlocuteur actuel (0 à 100). */
  mood: number;
  /** Ce que demande l'interlocuteur actuellement (euros). */
  clubAsk: number;
  wageAsk: number;
  commissionAsk: number;
  /** Planchers cachés (euros). */
  clubFloor: number;
  wageFloor: number;
  commissionFloor: number;
  /** Accord avec le club (euros). */
  fee: number;
  bonus: number;
  sellOnPct: number;
  history: NegotiationLine[];
}

export const MAX_ROUNDS = 3;
const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));
const round10k = (e: number) => roundTo(e, 10_000);
const round500 = (e: number) => roundTo(e, 500);
const pname = (p: Player) => `${p.firstName} ${p.lastName}`.trim();
function addDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function negotiationOf(c: Career): Negotiation | null {
  const n = c.negotiation;
  if (!n) return null;
  if (n.date !== c.world.currentDate && n.stage !== 'signed' && n.stage !== 'broken' && !isWindowOpen(c.world.currentDate) && c.world.players[n.playerId]?.clubId) {
    n.stage = 'broken';
    n.history.push({ who: 'club', text: 'Le mercato est fermé : la discussion s’arrête.' });
  }
  return n;
}

export function moodLabel(mood: number): string {
  return mood >= 70 ? 'Ouvert' : mood >= 45 ? 'Réservé' : mood >= 20 ? 'Agacé' : 'Au bord de la rupture';
}

/** Valeur d'une offre aux yeux du club vendeur (euros). */
export function offerValue(n: Pick<Negotiation, 'clubAsk'>, fee: number, bonus: number, sellOnPct: number, ask = n.clubAsk): number {
  return fee + bonus * 0.5 + (sellOnPct / 100) * ask * 0.6;
}

export function startNegotiation(c: Career, playerId: string): Negotiation {
  const w = c.world;
  const p = w.players[playerId];
  const me = w.clubs[c.clubId]!;
  if (!p || p.left) throw new Error('Joueur introuvable');
  if (p.clubId === c.clubId) throw new Error('Ce joueur est déjà au club');
  if (!isWindowOpen(w.currentDate) && (p.clubId || p.abroadClub)) throw new Error('Le mercato est fermé : seuls les joueurs libres peuvent signer.');
  if (me.playerIds.length >= 30) throw new Error('Effectif complet (30 joueurs) : libérez ou vendez d’abord un joueur.');
  if (isCooling(c, `buy-${p.id}`)) throw new Error(`${pname(p)} et son entourage ne souhaitent pas rediscuter tout de suite.`);
  const rng = Rng.fromSeed(deriveSeed(w.seed, 'nego', p.id, w.currentDate));
  const ask = Math.round(askingFee(w, p) / 100);
  const floor = ask > 0 ? round10k((ask * (0.82 + rng.next() * 0.13)) / relationFeeFactor(c, p.clubId)) : 0;
  const demand = Math.round(wageDemand(w, p, me) / 100);
  const wageFloor = round500(demand * (0.88 + rng.next() * 0.09));
  const commission = Math.max(ask * 0.07, demand * 3);
  const n: Negotiation = {
    playerId, date: w.currentDate, stage: ask > 0 ? 'club' : 'agent', round: 0, mood: 75,
    clubAsk: ask, clubFloor: floor, wageAsk: round500(demand * 1.1), wageFloor,
    commissionAsk: round10k(commission) || round10k(u(10_000)), commissionFloor: round10k(commission * 0.6),
    fee: 0, bonus: 0, sellOnPct: 0, history: [],
  };
  const seller = p.clubId ? w.clubs[p.clubId]!.name : p.abroadClub ?? null;
  n.history.push(ask > 0
    ? { who: 'club', text: `${seller} : « Nous ne sommes pas vendeurs à moins de ${eur(ask)}. »` }
    : { who: 'agent', text: `L’agent de ${pname(p)} : « Mon joueur est libre. Il demande ${eur(n.wageAsk)} par mois, et ma commission est de ${eur(n.commissionAsk)}. »` });
  c.negotiation = n;
  return n;
}

/** Prolongation : une seule table, avec l'agent du joueur. */
export function startRenewal(c: Career, playerId: string): Negotiation {
  const w = c.world;
  const p = w.players[playerId];
  if (!p || p.clubId !== c.clubId || !p.contract) throw new Error('Joueur introuvable');
  if (isCooling(c, `renew-${p.id}`)) throw new Error(`${pname(p)} ne veut pas rediscuter tout de suite.`);
  const rng = Rng.fromSeed(deriveSeed(w.seed, 'nego-renew', p.id, w.currentDate));
  const demand = Math.round(renewalTerms(c, p).wageMonthly / 100);
  const n: Negotiation = {
    playerId, kind: 'renewal', date: w.currentDate, stage: 'agent', round: 0, mood: 75,
    clubAsk: 0, clubFloor: 0, wageAsk: round500(demand * 1.1), wageFloor: round500(demand * (0.88 + rng.next() * 0.09)),
    commissionAsk: round10k(Math.max(demand * 2, u(10_000))), commissionFloor: round10k(Math.max(demand * 1.2, u(5_000))),
    fee: 0, bonus: 0, sellOnPct: 0, history: [],
  };
  n.history.push({ who: 'agent', text: `L’agent de ${pname(p)} : « Pour prolonger, mon joueur demande ${eur(n.wageAsk)} par mois. Ma commission : ${eur(n.commissionAsk)}. »` });
  c.negotiation = n;
  return n;
}

function hurt(n: Negotiation, ratio: number): void {
  n.mood -= ratio < 0.6 ? 35 : ratio < 0.8 ? 20 : 10;
}

function breakOff(c: Career, n: Negotiation, who: 'club' | 'agent', text: string): string {
  n.stage = 'broken';
  n.history.push({ who, text });
  const p = c.world.players[n.playerId]!;
  c.cooldowns[`${n.kind === 'renewal' ? 'renew' : 'buy'}-${n.playerId}`] = addDays(c.world.currentDate, 14);
  if (n.kind === 'renewal') p.morale = Math.max(0, p.morale - 5);
  if (who === 'club' && p.clubId && n.kind !== 'renewal') changeRelation(c, p.clubId, -3);
  audit(c, 'Président', 'Négociation rompue', `${pname(p)} : ${text}`);
  return text;
}

/** Offre au club vendeur. */
export function offerToClub(c: Career, fee: number, bonus: number, sellOnPct: number): string {
  const n = negotiationOf(c);
  if (!n || n.stage !== 'club') throw new Error('Aucune négociation en cours avec un club');
  const p = c.world.players[n.playerId]!;
  const seller = p.clubId ? c.world.clubs[p.clubId]!.name : p.abroadClub ?? 'Le club';
  fee = Math.max(0, round10k(fee)); bonus = Math.max(0, round10k(bonus)); sellOnPct = Math.max(0, Math.min(30, Math.round(sellOnPct)));
  const f = c.world.finance[c.clubId]!;
  if (f.cash / 100 - fee * 0.5 < -overdraftLimit(c) / 100) return 'Le directeur financier bloque l’offre : la trésorerie dépasserait le découvert autorisé.';
  n.round++;
  n.history.push({ who: 'vous', text: `${eur(fee)}${bonus ? ` + ${eur(bonus)} de bonus` : ''}${sellOnPct ? ` + ${sellOnPct} % à la revente` : ''}.` });
  const value = offerValue(n, fee, bonus, sellOnPct);
  if (value >= n.clubFloor) {
    n.fee = fee; n.bonus = bonus; n.sellOnPct = sellOnPct;
    n.stage = 'agent'; n.round = 0; n.mood = 75;
    n.history.push({ who: 'club', text: `${seller} : « Marché conclu. Voyez avec l’agent du joueur. »` });
    n.history.push({ who: 'agent', text: `L’agent de ${pname(p)} : « Mon joueur demande ${eur(n.wageAsk)} par mois. Ma commission : ${eur(n.commissionAsk)}. »` });
    return 'Accord avec le club. Place à l’agent du joueur.';
  }
  hurt(n, value / n.clubFloor);
  if (n.mood <= 0) return breakOff(c, n, 'club', `${seller} : « Vous ne nous prenez pas au sérieux. La discussion est close. »`);
  if (n.round >= MAX_ROUNDS) return breakOff(c, n, 'club', `${seller} : « Nous n’arriverons pas à un accord. »`);
  // Le club fait un pas vers vous, petit si l'offre est loin du compte.
  const ratio = value / n.clubFloor;
  n.clubAsk = Math.max(n.clubFloor, round10k(n.clubAsk - (n.clubAsk - Math.max(value, n.clubFloor)) * (ratio < 0.6 ? 0.15 : ratio < 0.85 ? 0.3 : 0.5)));
  const last = n.round === MAX_ROUNDS - 1;
  n.history.push({ who: 'club', text: `${seller} : « ${ratio < 0.6 ? 'C’est très loin du compte. ' : ''}${last ? `Dernier mot : ${eur(n.clubAsk)}.` : `Nous pouvons descendre à ${eur(n.clubAsk)}.`} »` });
  return `${seller} refuse et demande ${eur(n.clubAsk)}.`;
}

/** Offre à l'agent du joueur. */
export function offerToAgent(c: Career, wage: number, signingBonus: number, commission: number, years: number): string {
  const n = negotiationOf(c);
  if (!n || n.stage !== 'agent') throw new Error('Aucune négociation en cours avec un agent');
  const w = c.world;
  const p = w.players[n.playerId]!;
  if (years < 1 || years > 5) throw new Error('Durée de contrat invalide (1 à 5 saisons)');
  wage = Math.max(0, round500(wage)); signingBonus = Math.max(0, round10k(signingBonus)); commission = Math.max(0, round10k(commission));
  n.round++;
  n.history.push({ who: 'vous', text: `${eur(wage)} par mois sur ${years} saison${years > 1 ? 's' : ''}${signingBonus ? `, ${eur(signingBonus)} à la signature` : ''}, commission ${eur(commission)}.` });
  const age = Number(w.currentDate.slice(0, 4)) - Number(p.birthDate.slice(0, 4));
  // Un trentenaire veut de la durée ; un jeune ne veut pas s'enfermer trop longtemps.
  const durationFactor = age >= 30 ? 1 + Math.max(0, 2 - years) * 0.06 : age <= 23 && years > 4 ? 1.05 : 1;
  const effWage = wage + signingBonus / (12 * years);
  const wageOk = effWage >= n.wageFloor * durationFactor;
  const comOk = commission >= n.commissionFloor;
  if (wageOk && comOk && n.kind === 'renewal') {
    n.stage = 'signed';
    n.history.push({ who: 'agent', text: '« Marché conclu. Il prolonge. »' });
    applyPlayerRenewal(c, p, { wageMonthly: cents(wage * 100), years });
    const d = w.currentDate;
    if (signingBonus) record(w, c.clubId, { date: d, category: 'player-wages', cash: cents(-signingBonus * 100), pnl: cents(-signingBonus * 100), label: `Prime de prolongation : ${pname(p)}` });
    if (commission) record(w, c.clubId, { date: d, category: 'agent-fees', cash: cents(-commission * 100), pnl: cents(-commission * 100), label: `Commission d’agent (prolongation) : ${pname(p)}` });
    for (const x of pendingProposals(c)) if (x.kind === 'player-renewal' && x.data.playerId === p.id) close(c, x, 'withdrawn', 'Prolongé directement par le président');
    audit(c, 'Président', 'Prolongation négociée', `${pname(p)} : ${eur(wage)}/mois, ${years} saison(s), prime ${eur(signingBonus)}, commission ${eur(commission)}`);
    return `${pname(p)} prolonge jusqu’au ${p.contract!.end.split('-').reverse().join('/')}.`;
  }
  if (wageOk && comOk) {
    n.stage = 'signed';
    n.history.push({ who: 'agent', text: '« Nous avons un accord. Mon joueur signe. »' });
    const from = p.clubId ? w.clubs[p.clubId]!.name : p.abroadClub ?? 'libre';
    const sellerId = p.clubId;
    executeTransfer(w, { playerId: p.id, toClubId: c.clubId, fee: cents(n.fee * 100), wageMonthly: cents(wage * 100), years, agentFee: cents(commission * 100), sellOnPct: n.sellOnPct });
    const d = w.currentDate;
    if (signingBonus) record(w, c.clubId, { date: d, category: 'player-wages', cash: cents(-signingBonus * 100), pnl: cents(-signingBonus * 100), label: `Prime à la signature : ${pname(p)}` });
    if (n.bonus) w.finance[c.clubId]!.payables.push({ date: addDays(d, 365), amount: cents(n.bonus * 100), label: `Bonus du transfert de ${pname(p)}` });
    if (sellerId) changeRelation(c, sellerId, 4);
    audit(c, 'Président', 'Recrutement négocié', `${pname(p)} (${from}) : ${eur(n.fee)}${n.bonus ? ` + ${eur(n.bonus)} de bonus` : ''}${n.sellOnPct ? ` + ${n.sellOnPct} % à la revente` : ''}, ${eur(wage)}/mois, ${years} saison(s), prime ${eur(signingBonus)}, commission ${eur(commission)}`);
    postMessage(c, { kind: 'transfer', title: `Arrivée : ${pname(p)}`, body: `${pname(p)} signe pour ${years} saison${years > 1 ? 's' : ''} : ${eur(n.fee)} d’indemnité${n.bonus ? `, ${eur(n.bonus)} de bonus` : ''}${n.sellOnPct ? `, ${n.sellOnPct} % à la revente` : ''}, ${eur(wage)} par mois.` });
    return `${pname(p)} signe au club.`;
  }
  const ratio = Math.min(effWage / (n.wageFloor * durationFactor), commission / Math.max(1, n.commissionFloor) + 0.3);
  hurt(n, ratio);
  if (n.mood <= 0) return breakOff(c, n, 'agent', '« On perd notre temps. Mon joueur ira ailleurs. »');
  if (n.round >= MAX_ROUNDS) return breakOff(c, n, 'agent', '« Désolé, président. Mon joueur a d’autres pistes. »');
  const step = ratio < 0.6 ? 0.15 : ratio < 0.85 ? 0.3 : 0.5;
  if (!wageOk) n.wageAsk = Math.max(round500(n.wageFloor * durationFactor), round500(n.wageAsk - (n.wageAsk - Math.max(effWage, n.wageFloor * durationFactor)) * step));
  if (!comOk) n.commissionAsk = Math.max(n.commissionFloor, round10k(n.commissionAsk - (n.commissionAsk - Math.max(commission, n.commissionFloor)) * step));
  const bits = [!wageOk ? `${eur(n.wageAsk)} par mois${durationFactor > 1 && age >= 30 ? ', et il veut plus de durée' : ''}` : '', !comOk ? `ma commission à ${eur(n.commissionAsk)}` : ''].filter(Boolean);
  n.history.push({ who: 'agent', text: `« Pas encore. Il nous faut ${bits.join(' et ')}${n.round === MAX_ROUNDS - 1 ? '. C’est notre dernière proposition' : ''}. »` });
  return 'L’agent fait une contre-proposition.';
}

export function leaveNegotiation(c: Career): string {
  const n = negotiationOf(c);
  if (n && (n.stage === 'club' || n.stage === 'agent')) {
    n.stage = 'broken';
    n.history.push({ who: 'vous', text: 'Vous quittez la table.' });
  }
  c.negotiation = null;
  return 'Négociation abandonnée.';
}
