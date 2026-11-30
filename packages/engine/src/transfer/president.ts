/**
 * Mercato et finances vus du bureau du président : offres reçues, recrutement préparé par le
 * directeur sportif, prolongations des joueurs, budget proposé par le directeur financier,
 * prix des places et apports en capital. Les mandats fixent ce que le staff conclut seul.
 */
import { roundTo, u, unit, worldCountry } from '../world/context.ts';
import { seasonName } from '../world/context.ts';
import { changeRelation, relationFeeFactor } from '../press.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { cents, formatEuros, type Cents } from '../money.ts';
import { postMessage } from '../inbox.ts';
import type { Career } from '../career.ts';
import { overdraftTolerance, overdueDebts, record } from '../finance/ledger.ts';
import { defaultBudget, playerWageBill } from '../finance/setup.ts';
import { addDays, ageAt } from '../world/dates.ts';
import { targetLevelForReputation } from '../world/generate.ts';
import { playerAbility } from '../world/positions.ts';
import type { Club, IsoDate, Player, Position } from '../world/types.ts';
import { checkPurchase, checkRenewal, checkSale, isMandateInForce, type Mandate, type Proposal, type ProposalOption } from '../staff/delegation.ts';
import { promise } from '../commitments.ts';
import { react } from '../agents.ts';
import { audit, close, fr, isCooling, mandateFor, newProposal, pendingProposals, rngFor, staffOf, type DecisionInput } from '../staff/president.ts';
import {
  askingFee,
  depthRank,
  executeTransfer,
  isWindowOpen,
  windowDay,
  playerAcceptance,
  releasePlayer,
  sellerAcceptance,
  SALE_REINVESTMENT,
  valueOf,
  wageDemand,
  weakestNeed,
  type IncomingOffer,
} from './market.ts';

const pname = (p: Player) => `${p.firstName} ${p.lastName}`;
const perMonth = (c: Cents) => `${formatEuros(c)} par mois`;
export const POSITION_LABEL: Record<Position, string> = {
  GK: 'gardien', CB: 'défenseur central', FB: 'latéral', DM: 'milieu défensif', CM: 'milieu central', AM: 'meneur de jeu', W: 'ailier', ST: 'attaquant',
};

function club(c: Career): Club {
  return c.world.clubs[c.clubId]!;
}

function finance(c: Career) {
  return c.world.finance[c.clubId]!;
}

/** Qui instruit les dossiers joueurs : le directeur sportif, à défaut le conseil. */
function dsLabel(c: Career): string {
  const ds = staffOf(c, 'DS');
  return ds ? `${ds.firstName} ${ds.lastName} (DS)` : 'Le conseil d’administration';
}

function dafLabel(c: Career): string {
  const daf = staffOf(c, 'DAF');
  return daf ? `${daf.firstName} ${daf.lastName} (DAF)` : 'Le conseil d’administration';
}

/** Capacité d'analyse du recrutement : responsable recrutement, sinon DS, sinon 8. */
function scoutingSkill(c: Career): number {
  const s = staffOf(c, 'SCOUT') ?? staffOf(c, 'DS');
  return s ? s.skills.analysis : 8;
}

function negotiationSkill(c: Career): number {
  return staffOf(c, 'DS')?.skills.negotiation ?? 8;
}

/** Niveau d'un joueur tel que l'estime la cellule de recrutement (stable sur la saison). */
export function perceivedAbility(c: Career, p: Player): number {
  const own = p.clubId === c.clubId;
  const sigma = (21 - scoutingSkill(c)) / (own ? 12 : 6);
  const scout = staffOf(c, 'SCOUT')?.id ?? 'none';
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'perceive', p.id, scout, c.season.year));
  const v = playerAbility(p) + rng.normal(0, sigma);
  return Math.round(Math.min(20, Math.max(1, v)) * 10) / 10;
}

export function transferBudgetLeft(c: Career): Cents {
  const f = finance(c);
  return cents(f.budget.transfers - f.transferSpent);
}

export function wageRoom(c: Career): Cents {
  return cents(finance(c).budget.wagesMonthly - playerWageBill(c.world, club(c)));
}

/** Découvert maximal toléré par la banque : 15 % des droits TV et du sponsoring de la saison. */
export function overdraftLimit(c: Career): Cents {
  return overdraftTolerance(finance(c));
}

function rollFor(c: Career, ...labels: (string | number)[]): number {
  return Rng.fromSeed(deriveSeed(c.world.seed, 'transfer', c.world.currentDate, ...labels)).next();
}

/* ------------------------------------------------------------------ */
/* Offres reçues                                                       */
/* ------------------------------------------------------------------ */

function buyerName(c: Career, o: { buyerClubId: string | null; buyerLabel: string }): string {
  return o.buyerClubId ? c.world.clubs[o.buyerClubId]!.name : o.buyerLabel;
}

function sell(c: Career, p: Player, buyerClubId: string | null, buyerLabel: string, fee: Cents): void {
  const buyer = buyerClubId ? c.world.clubs[buyerClubId]! : null;
  if (buyerClubId) changeRelation(c, buyerClubId, 4);
  executeTransfer(c.world, {
    playerId: p.id,
    toClubId: buyerClubId,
    fee,
    wageMonthly: buyer ? wageDemand(c.world, p, buyer) : cents(0),
    years: 3,
    ...(buyer ? {} : { abroadBuyer: buyerLabel }),
  });
  // Comme les clubs belges formateurs, la moitié de la vente revient au budget de recrutement de la saison.
  const add = cents(roundTo(fee * SALE_REINVESTMENT, 100_000));
  if (add > 0) {
    const f = finance(c);
    f.budget = { ...f.budget, transfers: cents(f.budget.transfers + add) };
    postMessage(c, { kind: 'finance', title: 'Budget de recrutement relevé', body: `${dafLabel(c)} reverse ${formatEuros(add)} au budget transferts (la moitié de la vente de ${pname(p)}). Vous pouvez le modifier dans Finances.` });
  }
}

/** Effectif minimum : sous ce seuil, le directeur sportif refuse de vendre tant qu'aucun renfort n'arrive. */
export const MIN_SQUAD = 18;
/** Probabilité qu'une vente acceptée échoue avant la signature (visite médicale, financement) : règle du jeu. */
export const SALE_COLLAPSE = 0.06;

/** Avis argumentés du directeur sportif et de l'entraîneur sur une offre reçue. */
function saleAdvice(c: Career, p: Player, fee: Cents): { ds: string; coach: string; coachAgainst: boolean } {
  const value = valueOf(c.world, p);
  const ratio = fee / Math.max(1, value);
  const samePos = club(c).playerIds.filter((id) => c.world.players[id]!.position === p.position).length;
  const starter = depthRank(c.world, p) === 1;
  const ds = ratio >= 1.15 ? `${dsLabel(c)} conseille d’accepter : l’offre dépasse nettement sa valeur.`
    : ratio >= 0.95 ? `${dsLabel(c)} juge l’offre correcte, sans plus.`
      : `${dsLabel(c)} conseille de refuser ou de demander davantage : l’offre est sous sa valeur.`;
  const coachAgainst = starter || samePos <= 2;
  const coach = starter ? `L’entraîneur s’y oppose : c’est un titulaire, et il ne resterait que ${samePos - 1} joueur(s) à son poste.`
    : samePos <= 2 ? `L’entraîneur s’inquiète : il ne resterait que ${samePos - 1} joueur(s) à ce poste.`
      : 'L’entraîneur ne s’y oppose pas.';
  return { ds, coach, coachAgainst };
}

function squadTooShort(c: Career): boolean {
  return club(c).playerIds.length <= MIN_SQUAD;
}

function handleOffer(c: Career, o: IncomingOffer): void {
  const p = c.world.players[o.playerId];
  if (!p || p.clubId !== c.clubId) return;
  if (isCooling(c, `offer-${p.id}`)) return;
  if (pendingProposals(c).some((x) => x.kind === 'player-offer' && x.data.playerId === p.id)) return;
  if (squadTooShort(c)) {
    c.cooldowns[`offer-${p.id}`] = addDays(c.world.currentDate, 21);
    postMessage(c, { kind: 'transfer', title: `Offre déclinée pour ${pname(p)}`, body: `${buyerName(c, o)} proposait ${formatEuros(o.fee)}. ${dsLabel(c)} l’a déclinée : l’effectif ne compte plus que ${club(c).playerIds.length} joueurs (minimum ${MIN_SQUAD}). Recrutez d’abord.` });
    return;
  }
  const value = valueOf(c.world, p);
  const starter = depthRank(c.world, p) === 1;
  const mandate = mandateFor(c, 'DS', 'player-sale');
  const breaches = checkSale(mandate, c.world.currentDate, o.fee, value, starter);
  const buyer = buyerName(c, o);
  const pct = Math.round((o.fee / Math.max(1, value)) * 100);
  const age = ageAt(p.birthDate, c.world.currentDate);
  if (breaches.length === 0 && mandate?.autonomy === 'execute') {
    sell(c, p, o.buyerClubId, o.buyerLabel, o.fee);
    audit(c, dsLabel(c), 'Vente conclue (mandat)', `${pname(p)} à ${buyer} pour ${formatEuros(o.fee)} (${pct} % de la valeur estimée)`, mandate);
    postMessage(c, { kind: 'transfer', title: `Vente conclue : ${pname(p)}`, body: `${dsLabel(c)} a vendu ${pname(p)} à ${buyer} pour ${formatEuros(o.fee)} (${pct} % de sa valeur estimée), dans le cadre de votre mandat. Paiement : moitié maintenant, moitié dans un an.` });
    return;
  }
  const counter = cents(roundTo(Math.max(o.fee * 1.2, askingFee(c.world, p)), 1_000_000));
  const options: ProposalOption[] = [
    { id: 'accept', label: 'Accepter', detail: `${formatEuros(o.fee)}, dont la moitié à la signature et le solde dans un an.` },
    { id: 'counter', label: `Demander ${formatEuros(counter)}`, detail: 'L’acheteur peut accepter, ou se retirer.' },
    { id: 'refuse', label: 'Refuser', detail: 'Le joueur reste. Un joueur courtisé peut mal le vivre.' },
  ];
  const prop = newProposal(c, {
    kind: 'player-offer',
    fromRole: staffOf(c, 'DS') ? 'DS' : null,
    fromStaffId: staffOf(c, 'DS')?.id ?? null,
    subjectStaffId: null,
    subjectRole: 'DS',
    title: `${buyer} offre ${formatEuros(o.fee)} pour ${pname(p)}`,
    reasoning:
      `${pname(p)}, ${age} ans, ${POSITION_LABEL[p.position]}, ${starter ? 'titulaire' : 'remplaçant'}, niveau estimé ${perceivedAbility(c, p).toFixed(1)}/20, ` +
      `contrat jusqu’au ${fr(p.contract?.end ?? null)}. Valeur estimée : ${formatEuros(value)} ; l’offre représente ${pct} % de cette valeur. ` +
      `${saleAdvice(c, p, o.fee).ds} ${saleAdvice(c, p, o.fee).coach}`,
    alternatives: options.map((x) => `${x.label} : ${x.detail}`),
    costs: `Salaire économisé : ${perMonth(p.contract?.wageMonthly ?? cents(0))}.`,
    risks: starter ? 'Titulaire : il faudra le remplacer, idéalement avant la fermeture du mercato.' : 'Départ sans conséquence sportive majeure.',
    options,
    terms: null,
    withinMandate: false,
    breaches: breaches.length ? breaches : ['Mandat de vente en mode « proposer »'],
    reserved: false,
    data: { playerId: p.id, buyerClubId: o.buyerClubId ?? '', buyerLabel: o.buyerLabel, fee: o.fee, counter },
  });
  postMessage(c, { kind: 'decision', title: `À décider : ${prop.title}`, body: `Hors mandat : ${prop.breaches.join(' ; ')}.`, proposalId: prop.id, blocking: true });
}

/* ------------------------------------------------------------------ */
/* Prolongations                                                       */
/* ------------------------------------------------------------------ */

export function renewalTerms(c: Career, p: Player): { wageMonthly: Cents; years: number } {
  const age = ageAt(p.birthDate, c.world.currentDate);
  const demand = wageDemand(c.world, p, club(c));
  const wage = cents(roundTo(demand * (1 - (negotiationSkill(c) - 10) * 0.008), 10_000));
  return { wageMonthly: cents(Math.max(p.contract?.wageMonthly ?? 0, wage)), years: age >= 31 ? 1 : age >= 28 ? 2 : 3 };
}

export function applyPlayerRenewal(c: Career, p: Player, terms: { wageMonthly: Cents; years: number }): void {
  const endYear = Math.max(Number((p.contract?.end ?? `${c.season.year + 1}`).slice(0, 4)), c.season.year + 1);
  p.contract = { wageMonthly: terms.wageMonthly, end: `${endYear + terms.years}-06-30` };
  p.morale = Math.min(100, p.morale + 6);
}

function proposePlayerRenewals(c: Career): void {
  const cl = club(c);
  const end = `${c.season.year + 1}-06-30`;
  const level = targetLevelForReputation(cl.reputation);
  const leaving: string[] = [];
  const mandate = mandateFor(c, 'DS', 'player-renewal');
  for (const id of cl.playerIds) {
    const p = c.world.players[id]!;
    if (!p.contract || p.contract.end !== end) continue;
    if (pendingProposals(c).some((x) => x.kind === 'player-renewal' && x.data.playerId === p.id)) continue;
    const age = ageAt(p.birthDate, c.world.currentDate);
    const worth = age <= 33 && (perceivedAbility(c, p) >= level - 1.5 || (age <= 21 && p.potential >= level));
    if (!worth) {
      leaving.push(pname(p));
      continue;
    }
    const terms = renewalTerms(c, p);
    const breaches = checkRenewal(mandate, c.world.currentDate, p.contract.wageMonthly, terms);
    const prob = playerAcceptance(c.world, p, cl, terms.wageMonthly, terms.years);
    if (breaches.length === 0 && mandate?.autonomy === 'execute') {
      if (rollFor(c, 'renew', p.id) < prob) {
        applyPlayerRenewal(c, p, terms);
        audit(c, dsLabel(c), 'Prolongation de joueur (mandat)', `${pname(p)}, ${perMonth(terms.wageMonthly)} jusqu’au ${fr(p.contract.end)}`, mandate);
        postMessage(c, { kind: 'transfer', title: `Prolongation : ${pname(p)}`, body: `${dsLabel(c)} a prolongé ${pname(p)} jusqu’au ${fr(p.contract.end)} à ${perMonth(terms.wageMonthly)}, dans le cadre de votre mandat.` });
      } else {
        c.cooldowns[`renew-${p.id}`] = addDays(c.world.currentDate, 14);
        audit(c, dsLabel(c), 'Prolongation refusée par le joueur', pname(p));
        postMessage(c, { kind: 'transfer', title: `${pname(p)} refuse de prolonger`, body: `Il a décliné l’offre du DS (${perMonth(terms.wageMonthly)}, ${terms.years} saison(s)). Vous pouvez faire une meilleure offre depuis sa fiche, ou le vendre avant qu’il ne parte libre le 30 juin.` });
      }
      continue;
    }
    const prop = newProposal(c, {
      kind: 'player-renewal',
      fromRole: staffOf(c, 'DS') ? 'DS' : null,
      fromStaffId: staffOf(c, 'DS')?.id ?? null,
      subjectStaffId: null,
      subjectRole: 'DS',
      title: `Prolonger ${pname(p)} de ${terms.years} saison${terms.years > 1 ? 's' : ''}`,
      reasoning: `${pname(p)}, ${age} ans, ${POSITION_LABEL[p.position]}, niveau estimé ${perceivedAbility(c, p).toFixed(1)}/20, contrat jusqu’au ${fr(p.contract.end)}. Il demande ${perMonth(terms.wageMonthly)} (actuellement ${perMonth(p.contract.wageMonthly)}).`,
      alternatives: ['Ne pas prolonger : il partira libre le 30 juin, sans indemnité.', 'Le vendre au mercato d’hiver tant qu’il a une valeur.'],
      costs: `Engagement total d’environ ${formatEuros(cents(terms.wageMonthly * 12 * terms.years))}.`,
      risks: age >= 30 ? 'Joueur de plus de 30 ans : le niveau peut baisser pendant le contrat.' : 'Risque limité.',
      options: [],
      terms,
      withinMandate: breaches.length === 0,
      breaches: breaches.length ? breaches : ['Mandat de prolongation en mode « proposer »'],
      reserved: false,
      data: { playerId: p.id },
    });
    postMessage(c, { kind: 'decision', title: `À décider : ${prop.title}`, body: `Hors mandat : ${prop.breaches.join(' ; ')}.`, proposalId: prop.id, blocking: true });
  }
  if (leaving.length) {
    postMessage(c, { kind: 'report', title: 'Fins de contrat au 30 juin', body: `${dsLabel(c)} ne recommande pas de prolonger : ${leaving.join(', ')}. Ils partiront libres sauf décision contraire de votre part (fiche du joueur).` });
  }
}

/* ------------------------------------------------------------------ */
/* Recrutement                                                         */
/* ------------------------------------------------------------------ */

export interface MarketView {
  player: Player;
  clubName: string;
  age: number;
  perceived: number;
  value: Cents;
  ask: Cents;
  wage: Cents;
  sellerProbability: number;
  playerProbability: number;
}

export interface MarketCriteria {
  position?: Position;
  maxAge?: number;
  maxFee?: Cents;
  minPerceived?: number;
  freeOnly?: boolean;
}

/** Joueurs disponibles selon les critères, tels que les voit la cellule de recrutement. */
export function searchMarket(c: Career, criteria: MarketCriteria = {}, limit = 40): MarketView[] {
  const cl = club(c);
  const today = c.world.currentDate;
  const out: MarketView[] = [];
  for (const p of Object.values(c.world.players)) {
    if (p.left || p.clubId === cl.id) continue;
    if (p.clubId && c.world.clubs[p.clubId]!.reserveOf === cl.id) continue;
    if (criteria.position && p.position !== criteria.position) continue;
    if (criteria.freeOnly && (p.clubId || p.abroadClub)) continue;
    const age = ageAt(p.birthDate, today);
    if (criteria.maxAge && age > criteria.maxAge) continue;
    const perceived = perceivedAbility(c, p);
    if (criteria.minPerceived && perceived < criteria.minPerceived) continue;
    const ask = askingFee(c.world, p);
    if (criteria.maxFee !== undefined && ask > criteria.maxFee) continue;
    const wage = wageDemand(c.world, p, cl);
    out.push({
      player: p,
      clubName: p.clubId ? c.world.clubs[p.clubId]!.name : p.abroadClub ?? 'Libre',
      age,
      perceived,
      value: valueOf(c.world, p),
      ask,
      wage,
      sellerProbability: sellerAcceptance(c.world, p, ask),
      playerProbability: playerAcceptance(c.world, p, cl, wage, 3),
    });
  }
  out.sort((a, b) => b.perceived - a.perceived || a.ask - b.ask || a.player.id.localeCompare(b.player.id));
  return out.slice(0, limit);
}

export function offerOutlookForPlayer(c: Career, playerId: string, fee: Cents, wage: Cents, years: number): { probability: number; label: string } {
  const p = c.world.players[playerId]!;
  const prob = sellerAcceptance(c.world, p, cents(fee * relationFeeFactor(c, p.clubId))) * playerAcceptance(c.world, p, club(c), wage, years);
  const label = prob >= 0.75 ? 'Accord très probable' : prob >= 0.5 ? 'Accord probable' : prob >= 0.25 ? 'Accord incertain' : 'Accord peu probable';
  return { probability: prob, label };
}

/** Offre du président (ou du DS par mandat) pour un joueur d'un autre club, libre ou à l'étranger. */
export function offerForPlayer(c: Career, playerId: string, fee: Cents, wageMonthly: Cents, years: number, actor = 'Président', mandate?: Mandate | null): { accepted: boolean; message: string } {
  const p = c.world.players[playerId];
  const cl = club(c);
  if (!p || p.left) throw new Error('Joueur introuvable');
  if (p.clubId === cl.id) throw new Error('Ce joueur est déjà au club');
  if (!isWindowOpen(c.world.currentDate) && (p.clubId || p.abroadClub)) return { accepted: false, message: 'Le mercato est fermé : seuls les joueurs libres peuvent signer.' };
  if (years < 1 || years > 5) throw new Error('Durée de contrat invalide (1 à 5 saisons)');
  if (cl.playerIds.length >= 30) return { accepted: false, message: 'Effectif complet (30 joueurs) : libérez ou vendez d’abord un joueur.' };
  if (isCooling(c, `buy-${p.id}`)) return { accepted: false, message: `${pname(p)} et son entourage ne souhaitent pas rediscuter tout de suite.` };
  const f = finance(c);
  const upfront = Math.round(fee * 0.5);
  if (f.cash - upfront < -overdraftLimit(c)) return { accepted: false, message: `${dafLabel(c)} bloque l’opération : la trésorerie dépasserait le découvert autorisé par la banque (${formatEuros(overdraftLimit(c))}).` };
  const prob = sellerAcceptance(c.world, p, cents(fee * relationFeeFactor(c, p.clubId))) * playerAcceptance(c.world, p, cl, wageMonthly, years);
  if (rollFor(c, 'buy', p.id, fee / unit(), wageMonthly / unit(), years) >= prob) {
    c.cooldowns[`buy-${p.id}`] = addDays(c.world.currentDate, 7);
    audit(c, actor, 'Offre refusée', `${pname(p)} : ${formatEuros(fee)}, ${perMonth(wageMonthly)}, ${years} saison(s)`);
    return { accepted: false, message: `L’offre pour ${pname(p)} est refusée. Pas de nouvelle discussion avant une semaine.` };
  }
  const overBudget = fee > transferBudgetLeft(c) || wageMonthly > wageRoom(c);
  const from = p.clubId ? c.world.clubs[p.clubId]!.name : p.abroadClub ?? 'libre';
  if (p.clubId) changeRelation(c, p.clubId, 4);
  executeTransfer(c.world, { playerId: p.id, toClubId: cl.id, fee, wageMonthly, years });
  audit(c, actor, 'Recrutement', `${pname(p)} (${from}) : ${formatEuros(fee)}, ${perMonth(wageMonthly)}, ${years} saison(s)${overBudget ? ' — hors budget' : ''}`, mandate);
  postMessage(c, {
    kind: 'transfer',
    title: `Arrivée : ${pname(p)}`,
    body: `${pname(p)} (${POSITION_LABEL[p.position]}, en provenance de ${from}) signe jusqu’au ${fr(p.contract!.end)} pour ${formatEuros(fee)} d’indemnité et ${perMonth(wageMonthly)}.` +
      (overBudget ? ` ${dafLabel(c)} signale un dépassement du budget de la saison.` : ''),
  });
  return { accepted: true, message: `${pname(p)} signe au club.` };
}

/** Points de vigilance d'un profil, tels que le DS les présenterait. */
function profileRisk(age: number, wage: Cents, room: Cents): string {
  const share = room > 0 ? wage / room : 1;
  const parts: string[] = [];
  if (age >= 30) parts.push('peu de valeur à la revente');
  else if (age <= 22) parts.push('progression possible, revente intéressante');
  if (share > 0.6) parts.push(`prend ${Math.round(share * 100)} % de la marge salariale`);
  return parts.length ? `À noter : ${parts.join(', ')}.` : '';
}

/** Raisonnement du DS : le besoin chiffré, son choix, le degré de certitude de la cellule. */
/**
 * Philosophie de recrutement du directeur sportif, tirée de sa personnalité : deux DS de même niveau
 * ne trient pas le marché de la même façon. Les poids entrent réellement dans le tri (dsScore).
 */
export interface DsPhilosophy {
  id: 'prudent' | 'parieur' | 'formateur' | 'pragmatique';
  label: string;
  /** Poids du prix (part du budget), des chances d'accord, de la jeunesse et de l'expérience. */
  price: number;
  chance: number;
  youth: number;
  experience: number;
  /** Chances d'accord minimales pour qu'un dossier soit retenu. */
  minChance: number;
}

export function dsPhilosophy(c: Career): DsPhilosophy {
  const ds = staffOf(c, 'DS');
  const t = ds?.personality ?? { prudence: 10, riskTolerance: 10, patience: 10, audacity: 10 };
  const price = Math.max(0, 1 + (t.prudence - 10) * 0.15);
  const chance = Math.max(1, 3 + (t.prudence - t.riskTolerance) * 0.15);
  const youth = Math.max(0, (t.patience - 10) * 0.12);
  const experience = Math.max(0, (10 - t.patience) * 0.1);
  const minChance = Math.min(0.35, Math.max(0.1, 0.2 + (t.prudence - t.riskTolerance) * 0.01));
  const id = t.prudence >= 13 && t.prudence >= t.riskTolerance + 2 ? 'prudent'
    : t.riskTolerance >= 13 || t.audacity >= 14 ? 'parieur'
    : t.patience >= 13 ? 'formateur' : 'pragmatique';
  const label = {
    prudent: 'prudent, il regarde d’abord le prix et la certitude de conclure',
    parieur: 'parieur, il accepte des dossiers incertains pour viser plus haut',
    formateur: 'formateur, il préfère les jeunes qui progresseront',
    pragmatique: 'pragmatique, il veut un joueur prêt tout de suite à un prix correct',
  }[id];
  return { id, label, price, chance, youth, experience, minChance };
}

export function dsScore(x: MarketView, ph: DsPhilosophy, budget: number): number {
  const p = x.sellerProbability * x.playerProbability;
  const priceShare = budget > 0 ? Math.min(2, x.ask / budget) : 1;
  return x.perceived + ph.chance * p - ph.price * priceShare * 0.8
    + (x.age <= 23 ? ph.youth * (24 - x.age) / 2 : 0)
    + (x.age >= 26 && x.age <= 30 ? ph.experience : 0);
}

function dsShortlistReasoning(c: Career, need: { position: Position; minAbility: number }, pool: MarketView[]): string {
  const cl = club(c);
  const same = cl.playerIds.map((id) => c.world.players[id]!).filter((p) => p.position === need.position);
  const best = same.map((p) => perceivedAbility(c, p)).sort((a, b) => b - a)[0];
  const scout = scoutingSkill(c);
  const sure = scout >= 15 ? 'élevée' : scout >= 10 ? 'moyenne' : 'faible';
  const top = pool[0]!;
  const ph = dsPhilosophy(c);
  // Un joueur mieux noté que le premier choix a été écarté : le DS dit pourquoi, selon ce qui a pesé dans son calcul.
  const higher = pool.slice(1).find((x) => x.perceived > top.perceived + 0.2);
  const why = (x: MarketView) => {
    const chanceGap = top.sellerProbability * top.playerProbability - x.sellerProbability * x.playerProbability;
    if (x.ask > top.ask * 1.3 && ph.price >= 1) return `trop cher pour un directeur ${ph.id} (${formatEuros(x.ask)})`;
    if (chanceGap > 0.15) return `trop peu de chances d’aboutir (${Math.round(x.sellerProbability * x.playerProbability * 100)} %)`;
    if (ph.youth > 0 && top.age < x.age) return `plus âgé (${x.age} ans), il mise sur la progression`;
    return 'moins intéressant au total selon ses critères';
  };
  return `${dsLabel(c)} : le club compte ${same.length} ${POSITION_LABEL[need.position]}(s)` +
    `${best !== undefined ? `, le meilleur est estimé à ${best.toFixed(1)}/20` : ''}. Il vise au moins ${need.minAbility.toFixed(1)}/20. ` +
    `Profil de recrutement : ${ph.label}. ` +
    `Son premier choix (★) : ${pname(top.player)} (${top.age} ans, ${top.perceived.toFixed(1)}/20, ${Math.round(top.sellerProbability * top.playerProbability * 100)} % de chances d’accord). ` +
    (higher ? `Il écarte ${pname(higher.player)}, pourtant mieux noté (${higher.perceived.toFixed(1)}/20) : ${why(higher)}. ` : '') +
    `Certitude de la cellule de recrutement : ${sure} (analyse ${scout}/20) ; les niveaux réels peuvent différer.`;
}

function dsRecruitment(c: Career): void {
  if (!isWindowOpen(c.world.currentDate)) return;
  if (pendingProposals(c).some((x) => x.kind === 'player-shortlist')) return;
  const cl = club(c);
  const budget = transferBudgetLeft(c);
  const room = wageRoom(c);
  // Grosse marge salariale inutilisée : le DS vise un cran au-dessus du niveau habituel du club.
  const ambition = room > finance(c).budget.wagesMonthly * 0.2 ? 1 : 0;
  const need = weakestNeed(c.world, cl, ambition);
  if (!need) return;
  const ph = dsPhilosophy(c);
  const pool = searchMarket(c, { position: need.position, minPerceived: need.minAbility - 0.3 }, 200)
    .filter((x) => x.ask <= Math.max(0, budget) && x.wage <= Math.max(0, room) && x.sellerProbability * x.playerProbability >= ph.minChance)
    // Le tri dépend de la philosophie du DS : prix, certitude, jeunesse ou expérience ne pèsent pas pareil pour tous.
    .sort((a, b) => dsScore(b, ph, budget) - dsScore(a, ph, budget) || a.ask - b.ask)
    .slice(0, 3);
  // Phase 5 : le dossier compare au moins trois profils quand le marché le permet. Si la cible idéale est rare,
  // la cellule complète avec des profils un cran en dessous (niveau ou certitude), classés après le premier choix.
  if (pool.length > 0 && pool.length < 3) {
    const extra = searchMarket(c, { position: need.position, minPerceived: need.minAbility - 1.2 }, 200)
      .filter((x) => !pool.some((y) => y.player.id === x.player.id))
      .filter((x) => x.ask <= Math.max(0, budget) && x.wage <= Math.max(0, room) && x.sellerProbability * x.playerProbability >= ph.minChance / 2)
      .sort((a, b) => dsScore(b, ph, budget) - dsScore(a, ph, budget) || a.ask - b.ask);
    pool.push(...extra.slice(0, 3 - pool.length));
  }
  if (pool.length === 0) {
    // Une seule alerte par poste et par fenêtre : le DS ne répète pas le même constat toutes les deux semaines.
    const key = `${c.world.currentDate.slice(0, 4)}-${c.world.currentDate.slice(5, 7) <= '03' ? 'hiver' : 'ete'}-${need.position}`;
    if (c.dsNoTarget === key) return;
    c.dsNoTarget = key;
    postMessage(c, { kind: 'report', title: `Recrutement : pas de ${POSITION_LABEL[need.position]} abordable`, body: `${dsLabel(c)} cherche un ${POSITION_LABEL[need.position]}, mais aucun profil intéressant ne rentre dans le budget restant (${formatEuros(cents(Math.max(0, budget)))}, marge salariale ${perMonth(cents(Math.max(0, room)))}). Vous pouvez relever le budget ou chercher vous-même dans l’écran Mercato.` });
    return;
  }
  const mandate = mandateFor(c, 'DS', 'player-purchase');
  const best = pool[0]!;
  const years = best.age >= 30 ? 1 : 3;
  const breaches = checkPurchase(mandate, c.world.currentDate, { fee: best.ask, wageMonthly: best.wage, years }, budget);
  if (breaches.length === 0 && mandate && mandate.autonomy === 'execute' && isMandateInForce(mandate, c.world.currentDate)) {
    const res = offerForPlayer(c, best.player.id, best.ask, best.wage, years, dsLabel(c), mandate);
    if (res.accepted) return;
  }
  const options: ProposalOption[] = pool.map((x, i) => ({
    id: x.player.id,
    label: `${i === 0 ? '★ ' : ''}${pname(x.player)} (${x.clubName})`,
    detail: `${x.age} ans, niveau estimé ${x.perceived.toFixed(1)}/20, indemnité ${formatEuros(x.ask)}, salaire ${perMonth(x.wage)}. Chances d’accord : ${Math.round(x.sellerProbability * x.playerProbability * 100)} %. ${profileRisk(x.age, x.wage, room)}`,
  }));
  options.push({ id: 'none', label: 'Ne recruter personne', detail: 'Le DS refera le point dans deux semaines si le besoin demeure.' });
  const prop = newProposal(c, {
    kind: 'player-shortlist',
    fromRole: staffOf(c, 'DS') ? 'DS' : null,
    fromStaffId: staffOf(c, 'DS')?.id ?? null,
    subjectStaffId: null,
    subjectRole: 'DS',
    title: `Recruter un ${POSITION_LABEL[need.position]}`,
    reasoning: dsShortlistReasoning(c, need, pool),
    alternatives: options.map((x) => `${x.label} : ${x.detail}`),
    costs: `Budget transferts restant : ${formatEuros(cents(Math.max(0, budget)))}. Marge salariale : ${perMonth(cents(Math.max(0, room)))}.`,
    risks: 'Le club vendeur ou le joueur peuvent encore refuser au moment de conclure.',
    options,
    terms: null,
    withinMandate: false,
    breaches: breaches.length ? breaches : ['Mandat d’achat en mode « proposer »'],
    reserved: false,
    data: Object.fromEntries(pool.flatMap((x) => [[`fee-${x.player.id}`, x.ask], [`wage-${x.player.id}`, x.wage]])),
  });
  postMessage(c, { kind: 'decision', title: `À décider : ${prop.title}`, body: `${pool.length} profil(s) proposé(s) par ${dsLabel(c)}.`, proposalId: prop.id, blocking: true });
}

/* ------------------------------------------------------------------ */
/* Budget, prix des places, apports                                    */
/* ------------------------------------------------------------------ */

/** Le DAF ne se contente pas d'exposer trois scénarios : il en recommande un, avec sa raison. */
function dafRecommendation(c: Career, cash: Cents): string {
  const f = finance(c);
  const debts = (f.loans ?? []).reduce((x, l) => x + l.outstanding, 0);
  const overdue = overdueDebts(f) > 0;
  if (overdue || cash < 0) return `${dafLabel(c)} recommande le scénario prudent : ${overdue ? 'des dettes sont échues' : 'la trésorerie est négative'}, et la licence se joue sur la capacité à payer.`;
  if (cash > debts + f.tvAnnual) return `${dafLabel(c)} juge le scénario ambitieux soutenable : la trésorerie couvre plus d’une saison de droits TV, dettes comprises.`;
  return `${dafLabel(c)} recommande le scénario équilibré : il garde une marge pour les imprévus sans freiner l’équipe.`;
}

function proposeBudget(c: Career): void {
  const cl = club(c);
  const base = defaultBudget(c.world, cl);
  const round = (v: number, s: number) => cents(roundTo(v, s));
  const variants = [
    { id: 'prudent', label: 'Prudent', t: round(base.transfers * 0.5, 10_000_000), w: round(base.wagesMonthly * 0.95, 1_000_000) },
    { id: 'equilibre', label: 'Équilibré', t: round(base.transfers, 10_000_000), w: round(base.wagesMonthly, 1_000_000) },
    { id: 'ambitieux', label: 'Ambitieux', t: round(base.transfers * 1.6 + u(50_000_000), 10_000_000), w: round(base.wagesMonthly * 1.12, 1_000_000) },
  ];
  const f = finance(c);
  const bill = playerWageBill(c.world, cl);
  const options: ProposalOption[] = variants.map((v) => ({
    id: v.id,
    label: `${v.label} : ${formatEuros(v.t)} de transferts`,
    detail: `Masse salariale des joueurs plafonnée à ${perMonth(v.w)} (actuellement ${perMonth(bill)}).`,
  }));
  const prop = newProposal(c, {
    kind: 'budget',
    fromRole: staffOf(c, 'DAF') ? 'DAF' : null,
    fromStaffId: staffOf(c, 'DAF')?.id ?? null,
    subjectStaffId: null,
    subjectRole: 'DAF',
    title: `Budget de la saison ${seasonName(c.season.year)}`,
    reasoning:
      `${dafRecommendation(c, f.cash)} Trésorerie : ${formatEuros(f.cash)}. Recettes attendues : droits TV ${formatEuros(f.tvAnnual)}, sponsoring ${formatEuros(f.sponsorAnnual)}, ` +
      `abonnements encaissés ${formatEuros(cents(f.seasonTicketHolders * f.prices.seasonTicket))} (${f.seasonTicketHolders} abonnés).` +
      ((f.loans ?? []).length
        ? ` Emprunts : ${formatEuros(cents((f.loans ?? []).reduce((x, l) => x + l.outstanding, 0)))} restant dus, ${formatEuros(cents((f.loans ?? []).reduce((x, l) => x + l.monthlyPayment, 0)))} à rembourser chaque mois, déjà déduits de la masse salariale proposée.`
        : ''),
    alternatives: options.map((x) => `${x.label} : ${x.detail}`),
    costs: 'Le budget encadre le staff : au-delà, le DS doit vous consulter. Vous pouvez le modifier en cours de saison.',
    risks: 'Un budget ambitieux sans ventes peut creuser le découvert (intérêts de 6 % par an) et inquiéter le conseil.',
    options,
    terms: null,
    withinMandate: false,
    breaches: ['Budget : décision réservée au président'],
    reserved: true,
    data: Object.fromEntries(variants.flatMap((v) => [[`t-${v.id}`, v.t], [`w-${v.id}`, v.w]])),
  });
  postMessage(c, { kind: 'decision', title: `À décider : ${prop.title}`, body: `${dafLabel(c)} propose trois scénarios.`, proposalId: prop.id, blocking: true });
}

export function setBudget(c: Career, transfers: Cents, wagesMonthly: Cents): void {
  if (transfers < 0 || wagesMonthly < 0) throw new Error('Montants invalides');
  const f = finance(c);
  const before = `${formatEuros(f.budget.transfers)} / ${perMonth(f.budget.wagesMonthly)}`;
  f.budget = { transfers, wagesMonthly };
  audit(c, 'Président', 'Budget modifié', `${before} → ${formatEuros(transfers)} / ${perMonth(wagesMonthly)}`);
}

/** Bornes des prix des places, en centièmes de la devise des comptes (5 à 150 € et 50 à 2 000 € en euros). */
export function ticketBounds(): { matchday: [Cents, Cents]; seasonTicket: [Cents, Cents] } {
  const r = (x: number) => cents(Math.round(u(x)));
  return { matchday: [r(500), r(15_000)], seasonTicket: [r(5_000), r(200_000)] };
}

/** Prix des places : le prix au match s'applique dès le prochain match, l'abonnement à la prochaine campagne. */
export function setTicketPrices(c: Career, matchday: Cents, seasonTicket: Cents): void {
  const b = ticketBounds();
  if (matchday < b.matchday[0] || matchday > b.matchday[1]) throw new Error(`Prix au match entre ${formatEuros(b.matchday[0])} et ${formatEuros(b.matchday[1])}`);
  if (seasonTicket < b.seasonTicket[0] || seasonTicket > b.seasonTicket[1]) throw new Error(`Abonnement entre ${formatEuros(b.seasonTicket[0])} et ${formatEuros(b.seasonTicket[1])}`);
  const f = finance(c);
  audit(c, 'Président', 'Prix des places', `Match ${formatEuros(f.prices.matchday)} → ${formatEuros(matchday)} ; abonnement ${formatEuros(f.prices.seasonTicket)} → ${formatEuros(seasonTicket)}`);
  f.prices = { matchday, seasonTicket };
}

/** Plafond d'apport du président par saison : 1 M€ ou 20 % des recettes de la saison passée. */
export function capitalCap(c: Career): Cents {
  const last = finance(c).history.at(-1);
  let revenue = 0;
  if (last) for (const [k, v] of Object.entries(last.pnlByCategory)) if (v > 0 && k !== 'capital' && k !== 'transfer-sale') revenue += v;
  return cents(Math.max(u(100_000_000), Math.round(revenue * 0.2)));
}

export function capitalLeft(c: Career): Cents {
  return cents(Math.max(0, capitalCap(c) - finance(c).capitalThisSeason));
}

export function injectCapital(c: Career, amount: Cents): string {
  if (amount <= 0) throw new Error('Montant invalide');
  const left = capitalLeft(c);
  if (amount > left) throw new Error(`Plafond de la saison dépassé : ${formatEuros(left)} disponibles`);
  const f = finance(c);
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'capital', cash: amount, pnl: cents(0), label: 'Apport en capital du président' });
  f.capitalThisSeason = cents(f.capitalThisSeason + amount);
  audit(c, 'Président', 'Apport en capital', formatEuros(amount));
  const covering = f.cash - amount < 0;
  postMessage(c, {
    kind: 'info',
    title: `Apport en capital : ${formatEuros(amount)}`,
    body: covering
      ? 'Le conseil d’administration prend acte d’un apport destiné à combler le découvert. Il attend un plan pour revenir à l’équilibre.'
      : 'Le conseil d’administration salue un apport qui renforce les fonds propres du club.',
  });
  return `Apport enregistré. Il reste ${formatEuros(capitalLeft(c))} d’apport possible cette saison.`;
}

/* ------------------------------------------------------------------ */
/* Actions directes sur l'effectif                                     */
/* ------------------------------------------------------------------ */

export function renewPlayer(c: Career, playerId: string, wageMonthly: Cents, years: number): { accepted: boolean; message: string } {
  const p = c.world.players[playerId];
  if (!p || p.clubId !== c.clubId || !p.contract) throw new Error('Joueur introuvable');
  if (years < 1 || years > 5) throw new Error('Durée de contrat invalide (1 à 5 saisons)');
  if (isCooling(c, `renew-${p.id}`)) return { accepted: false, message: `${pname(p)} ne veut pas rediscuter tout de suite.` };
  const prob = playerAcceptance(c.world, p, club(c), wageMonthly, years);
  if (rollFor(c, 'renew-direct', p.id, wageMonthly / unit(), years) >= prob) {
    c.cooldowns[`renew-${p.id}`] = addDays(c.world.currentDate, 14);
    audit(c, 'Président', 'Prolongation refusée par le joueur', `${pname(p)} : ${perMonth(wageMonthly)}, ${years} saison(s)`);
    return { accepted: false, message: `${pname(p)} refuse. Pas de nouvelle discussion avant deux semaines.` };
  }
  applyPlayerRenewal(c, p, { wageMonthly, years });
  for (const x of pendingProposals(c)) if (x.kind === 'player-renewal' && x.data.playerId === p.id) close(c, x, 'withdrawn', 'Prolongé directement par le président');
  audit(c, 'Président', 'Prolongation de joueur', `${pname(p)}, ${perMonth(wageMonthly)} jusqu’au ${fr(p.contract!.end)}`);
  return { accepted: true, message: `${pname(p)} prolonge jusqu’au ${fr(p.contract!.end)}.` };
}

export function renewalOutlook(c: Career, playerId: string, wageMonthly: Cents, years: number): { probability: number; demand: Cents } {
  const p = c.world.players[playerId]!;
  return { probability: playerAcceptance(c.world, p, club(c), wageMonthly, years), demand: renewalTerms(c, p).wageMonthly };
}

/** Place un joueur du club sur la liste des transferts, ou l'en retire. */
export function setTransferListed(c: Career, playerId: string, listed: boolean): string {
  const p = c.world.players[playerId];
  if (!p || p.clubId !== c.clubId) throw new Error('Ce joueur n’appartient pas au club');
  if (listed) p.transferListed = true;
  else delete p.transferListed;
  const name = `${p.firstName} ${p.lastName}`;
  audit(c, 'Président', listed ? 'Joueur mis sur la liste des transferts' : 'Joueur retiré de la liste des transferts', name);
  return listed ? `${name} est proposé aux autres clubs. Les offres arriveront pendant le mercato.` : `${name} n’est plus à vendre.`;
}

export function releaseOwnPlayer(c: Career, playerId: string): string {
  const p = c.world.players[playerId];
  if (!p || p.clubId !== c.clubId) throw new Error('Joueur introuvable');
  if (club(c).playerIds.length <= 16) throw new Error('Effectif trop court : 16 joueurs minimum');
  const cost = releasePlayer(c.world, playerId);
  audit(c, 'Président', 'Fin de contrat anticipée', `${pname(p)}, indemnité ${formatEuros(cost)}`);
  return `${pname(p)} quitte le club. Indemnité versée : ${formatEuros(cost)}.`;
}

/* ------------------------------------------------------------------ */
/* Décisions sur les dossiers joueurs et budget                        */
/* ------------------------------------------------------------------ */

/** Vendre un titulaire contre l'avis de l'entraîneur se voit dans le vestiaire, et le DS cherche aussitôt un remplaçant. */
function saleConsequences(c: Career, p: Player, fee: Cents): void {
  const adv = saleAdvice(c, p, fee);
  if (!adv.coachAgainst) return;
  const left = club(c).playerIds.filter((id) => id !== p.id && c.world.players[id]?.position === p.position).length;
  promise.replace(c, p.position, left + 1, POSITION_LABEL[p.position]);
  for (const id of club(c).playerIds) if (id !== p.id) { const x = c.world.players[id]!; x.morale = Math.max(0, x.morale - 2); }
  c.pendingDsReview = true;
}

export function decideTransfer(c: Career, prop: Proposal, input: DecisionInput): string {
  const optionId = input.action === 'option' ? input.optionId : input.action;
  if (prop.kind === 'player-offer') {
    const p = c.world.players[String(prop.data.playerId)];
    if (!p || p.clubId !== c.clubId || !isWindowOpen(c.world.currentDate)) {
      close(c, prop, 'withdrawn', 'Offre caduque');
      return 'L’offre n’est plus valable.';
    }
    const buyerId = String(prop.data.buyerClubId) || null;
    const label = String(prop.data.buyerLabel);
    const buyer = buyerId ? c.world.clubs[buyerId]!.name : label;
    if ((optionId === 'accept' || optionId === 'counter') && squadTooShort(c)) {
      close(c, prop, 'withdrawn', 'Effectif trop court');
      return `Vente impossible : l’effectif ne compte que ${club(c).playerIds.length} joueurs (minimum ${MIN_SQUAD}). Recrutez d’abord.`;
    }
    if (optionId === 'accept') {
      const fee = cents(Number(prop.data.fee));
      // Lot 5 : une vente acceptée peut encore échouer (visite médicale, financement de l'acheteur).
      if (rollFor(c, 'echec', prop.id) < SALE_COLLAPSE) {
        close(c, prop, 'withdrawn', 'La vente a échoué');
        c.cooldowns[`offer-${p.id}`] = addDays(c.world.currentDate, 21);
        p.morale = Math.max(0, p.morale - 8);
        audit(c, 'Président', 'Vente échouée', `${pname(p)} : ${buyer} se retire après accord`);
        postMessage(c, { kind: 'transfer', title: `La vente de ${pname(p)} a échoué`, body: `Après votre accord, ${buyer} s’est retiré (visite médicale ou financement). ${pname(p)} reste au club, déçu.` });
        return `${buyer} se retire après la visite médicale : ${pname(p)} reste au club.`;
      }
      react(c, 'COACH', -2, `Vente de ${pname(p)} acceptée.`, 'sell');
      react(c, 'DAF', 2, `Vente de ${pname(p)} acceptée.`);
      saleConsequences(c, p, fee);
      sell(c, p, buyerId, label, fee);
      close(c, prop, 'accepted', 'Vente acceptée');
      audit(c, 'Président', 'Vente acceptée', `${pname(p)} à ${buyer} pour ${formatEuros(fee)}`);
      return `${pname(p)} rejoint ${buyer} pour ${formatEuros(fee)}.`;
    }
    if (optionId === 'counter') {
      const fee = cents(Number(prop.data.fee));
      const counter = cents(Number(prop.data.counter));
      const prob = Math.max(0.05, Math.min(0.9, 1.7 - counter / Math.max(1, fee)));
      if (rollFor(c, 'counter', prop.id) < prob) {
        saleConsequences(c, p, counter);
        sell(c, p, buyerId, label, counter);
        close(c, prop, 'accepted', `Contre-offre acceptée : ${formatEuros(counter)}`);
        audit(c, 'Président', 'Contre-offre acceptée', `${pname(p)} à ${buyer} pour ${formatEuros(counter)}`);
        return `${buyer} accepte : ${pname(p)} est vendu ${formatEuros(counter)}.`;
      }
      close(c, prop, 'refused', 'L’acheteur se retire');
      c.cooldowns[`offer-${p.id}`] = addDays(c.world.currentDate, 21);
      audit(c, 'Président', 'Contre-offre rejetée', `${buyer} se retire pour ${pname(p)}`);
      return `${buyer} juge la demande trop élevée et se retire.`;
    }
    if (optionId === 'refuse') {
      close(c, prop, 'refused', 'Offre refusée');
      c.cooldowns[`offer-${p.id}`] = addDays(c.world.currentDate, 21);
      const big = Number(prop.data.fee) >= valueOf(c.world, p);
      if (big) p.morale = Math.max(0, p.morale - 8);
      if (big) { react(c, 'DAF', -2, `Offre de ${buyer} pour ${pname(p)} refusée.`, 'sell'); react(c, 'COACH', 2, `${pname(p)} reste au club.`); }
      audit(c, 'Président', 'Offre refusée', `${pname(p)} : ${buyer}, ${formatEuros(cents(Number(prop.data.fee)))}`);
      return big ? `${pname(p)} reste, mais il espérait ce transfert.` : `${pname(p)} reste au club.`;
    }
  }
  if (prop.kind === 'player-renewal') {
    const p = c.world.players[String(prop.data.playerId)];
    if (!p || p.clubId !== c.clubId) {
      close(c, prop, 'withdrawn', 'Le joueur n’est plus au club');
      return 'Dossier sans objet.';
    }
    if (optionId === 'accept') {
      const terms = prop.terms!;
      const prob = playerAcceptance(c.world, p, club(c), terms.wageMonthly, terms.years);
      if (rollFor(c, 'renew-accept', p.id) < prob) {
        applyPlayerRenewal(c, p, terms);
        close(c, prop, 'accepted', 'Validé par le président');
        audit(c, 'Président', 'Prolongation de joueur validée', `${pname(p)}, ${perMonth(terms.wageMonthly)} jusqu’au ${fr(p.contract!.end)}`);
        return `${pname(p)} prolonge jusqu’au ${fr(p.contract!.end)}.`;
      }
      close(c, prop, 'accepted', 'Le joueur a finalement refusé');
      c.cooldowns[`renew-${p.id}`] = addDays(c.world.currentDate, 14);
      return `${pname(p)} a finalement refusé l’offre. Vous pourrez la relever depuis sa fiche dans deux semaines.`;
    }
    if (optionId === 'refuse' || optionId === 'modify') {
      close(c, prop, 'refused', 'Refusé par le président');
      audit(c, 'Président', 'Prolongation de joueur refusée', `${pname(p)} partira libre le ${fr(p.contract?.end ?? null)}`);
      return `${pname(p)} partira libre en fin de contrat, sauf nouvelle offre de votre part depuis sa fiche.`;
    }
  }
  if (prop.kind === 'player-shortlist' && input.action === 'option') {
    if (input.optionId === 'none') {
      c.cooldowns['ds-shortlist'] = addDays(c.world.currentDate, 14);
      close(c, prop, 'refused', 'Aucun recrutement');
      return 'Le DS refera le point dans deux semaines.';
    }
    const p = c.world.players[input.optionId];
    if (!p || p.left || p.clubId === c.clubId) {
      close(c, prop, 'withdrawn', 'Joueur plus disponible');
      return 'Ce joueur n’est plus disponible.';
    }
    const fee = cents(Number(prop.data[`fee-${p.id}`]));
    const wage = cents(Number(prop.data[`wage-${p.id}`]));
    const res = offerForPlayer(c, p.id, fee, wage, ageAt(p.birthDate, c.world.currentDate) >= 30 ? 1 : 3);
    close(c, prop, 'accepted', res.accepted ? `Recrutement de ${pname(p)}` : 'Offre refusée');
    if (!res.accepted) c.cooldowns['ds-shortlist'] = addDays(c.world.currentDate, 3);
    return res.message;
  }
  if (prop.kind === 'budget' && input.action === 'option') {
    const t = cents(Number(prop.data[`t-${input.optionId}`]));
    const w = cents(Number(prop.data[`w-${input.optionId}`]));
    finance(c).budget = { transfers: t, wagesMonthly: w };
    close(c, prop, 'accepted', `Budget ${input.optionId}`);
    // Phase 5 : le DAF défend la prudence, le DS et l'entraîneur veulent des moyens.
    const sign = input.optionId === 'ambitieux' ? 1 : input.optionId === 'prudent' ? -1 : 0;
    if (sign) {
      const label = `Budget ${input.optionId === 'ambitieux' ? 'ambitieux' : 'prudent'} adopté.`;
      react(c, 'DAF', -3 * sign, label, sign > 0 ? 'spend' : undefined);
      react(c, 'DS', 2 * sign, label, sign < 0 ? 'spend' : undefined);
      react(c, 'COACH', 2 * sign, label, sign < 0 ? 'spend' : undefined);
    }
    audit(c, 'Président', 'Budget adopté', `${formatEuros(t)} de transferts, ${perMonth(w)} de salaires`);
    return `Budget adopté : ${formatEuros(t)} pour les transferts, masse salariale jusqu’à ${perMonth(w)}.`;
  }
  throw new Error('Décision non valide pour ce dossier');
}

/* ------------------------------------------------------------------ */
/* Routine quotidienne                                                 */
/* ------------------------------------------------------------------ */

/** Points de recrutement du DS : ouverture de chaque fenêtre, puis toutes les deux semaines. */
const DS_REVIEW_DAYS = ['07-03', '07-17', '07-31', '08-14', '08-28', '01-08', '01-22'];

/** Jours de point du DS : calendrier belge, ailleurs le 2e jour de la fenêtre puis toutes les deux semaines. */
function dsReviewDay(today: IsoDate, md: string): boolean {
  if (worldCountry() === 'BEL') return DS_REVIEW_DAYS.includes(md);
  const d = windowDay(today);
  return d >= 0 && d % 14 === 1;
}

export function transferDailyForPresident(c: Career): void {
  const today = c.world.currentDate;
  const md = today.slice(5);
  // Budget de la saison, présenté dès juillet.
  if (c.budgetYear !== c.season.year && md >= '07-01' && md <= '07-31') {
    c.budgetYear = c.season.year;
    proposeBudget(c);
  }
  // Offres reçues.
  const offers = c.season.offers.splice(0);
  for (const o of offers) handleOffer(c, o);
  // Fin de fenêtre : les offres en attente tombent.
  if (!isWindowOpen(today)) {
    for (const x of pendingProposals(c)) if (x.kind === 'player-offer' || x.kind === 'player-shortlist') close(c, x, 'withdrawn', 'Fermeture du mercato');
  }
  // Recrutement : le DS fait le point à l'ouverture de chaque fenêtre, puis toutes les deux semaines.
  if (isWindowOpen(today) && (dsReviewDay(today, md) || c.pendingDsReview) && !isCooling(c, 'ds-shortlist')) {
    c.pendingDsReview = false;
    dsRecruitment(c);
  }
  // Contrats de joueurs qui s'achèvent le 30 juin.
  if (md === '01-15') proposePlayerRenewals(c);
  // Alerte de trésorerie le 1er du mois.
  if (today.slice(8) === '01') {
    const f = finance(c);
    if (f.cash < -overdraftLimit(c)) {
      postMessage(c, { kind: 'finance', title: 'La banque s’inquiète du découvert', body: `Trésorerie : ${formatEuros(f.cash)}, au-delà du découvert toléré (${formatEuros(overdraftLimit(c))}). ${dafLabel(c)} recommande de vendre ou de procéder à un apport en capital. Aucun achat avec indemnité n’est possible en attendant.` });
    } else if (f.cash < 0) {
      postMessage(c, { kind: 'finance', title: 'Trésorerie négative', body: `${dafLabel(c)} signale une trésorerie de ${formatEuros(f.cash)}. Le découvert coûte 6 % par an d’intérêts.` });
    }
  }
}

export function rngTransfer(c: Career): Rng {
  return rngFor(c, 'transfer-misc');
}
