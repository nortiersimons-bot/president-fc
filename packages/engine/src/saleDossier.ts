/**
 * Phase 5 · Dossier de vente (lieu Mercato), sur le modèle du dossier de recrutement.
 *
 * Il part d'une offre reçue (proposition « player-offer », existante) et l'enrichit :
 * - le joueur vu par le club : rôle réel (minutes des cinq derniers matchs), niveau perçu, contrat, salaire ;
 * - l'offre décomposée : part de la valeur estimée, paiement en deux fois, pourcentage dû à l'ancien club, part
 *   reversée au budget de recrutement, salaire économisé d'ici la fin de saison ;
 * - l'effectif après la vente : qui le remplace, combien restent au poste ;
 * - quatre voix : le DS (prix), l'entraîneur (sportif), le DAF (trésorerie) et le joueur (son envie de partir) ;
 * - l'envie du joueur n'est qu'une rumeur tant qu'on ne l'a pas reçu (1 créneau d'agenda) ;
 * - le président tranche (accepter, contre-offre, refuser) ou confie le dossier au DS, qui suit son propre avis.
 *   Refuser un joueur qui veut partir pèse sur son moral, moins s'il a été écouté ; garder un joueur qui veut
 *   rester le conforte.
 *
 * Aucun chiffre réel n'est affiché : les règles s'appuient sur l'état de la partie.
 */
import type { Career } from './career.ts';
import { myFixtures } from './career.ts';
import { agentViews, react, type AgentKind } from './agents.ts';
import { takeSlot } from './agenda.ts';
import { Rng, deriveSeed } from './rng.ts';
import { cents, type Cents } from './money.ts';
import { staffOf } from './staff/president.ts';
import type { Proposal } from './staff/delegation.ts';
import { decideTransfer, perceivedAbility, POSITION_LABEL } from './transfer/president.ts';
import { depthRank, SALE_REINVESTMENT, valueOf, wageDemand, windowLabel } from './transfer/market.ts';
import { playerWageBill } from './finance/setup.ts';
import { ageAt, daysBetween } from './world/dates.ts';
import type { IsoDate, Player } from './world/types.ts';

export type Stance = 'accept' | 'counter' | 'refuse';
export type Wish = 'leave' | 'open' | 'stay';
export type SquadRole = 'titulaire' | 'rotation' | 'remplaçant' | 'absent';

export interface SaleState {
  /** Joueurs reçus au sujet d'une offre : id de la proposition → date de l'entretien. */
  met: Record<string, IsoDate>;
}

export function saleOf(c: Career): SaleState {
  c.sale ??= { met: {} };
  return c.sale;
}

export interface SaleVoice {
  agent: AgentKind | 'player';
  name: string;
  role: string;
  stance: Stance;
  text: string;
  /** Pour le joueur : son envie est-elle connue (entretien) ou rapportée par l'entourage ? */
  known?: boolean;
}

export interface SaleDossier {
  prop: Proposal;
  player: Player;
  name: string;
  age: number;
  position: string;
  level: number;
  role: SquadRole;
  minutes: number;
  possible: number;
  contractEnd: IsoDate | null;
  monthsLeft: number;
  wageMonthly: Cents;
  buyer: string;
  /** L'acheteur est-il un club plus huppé (ou étranger, prêt à payer) ? */
  buyerBigger: boolean;
  value: Cents;
  fee: Cents;
  pct: number;
  counter: Cents;
  /** Chance que l'acheteur accepte la contre-offre. */
  counterChance: number;
  paidNow: Cents;
  paidLater: Cents;
  sellOnDue: Cents;
  reinvested: Cents;
  wageSaved: Cents;
  samePosLeft: number;
  replacement: { name: string; level: number } | null;
  squadAfter: number;
  window: string;
  voices: SaleVoice[];
  wish: Wish;
  wishKnown: boolean;
  dsPick: Stance;
}

const pname = (p: Player) => `${p.firstName} ${p.lastName}`;

/** Minutes du joueur sur les cinq derniers matchs joués, et rôle qui en découle (même règle que l'effectif). */
export function recentRole(c: Career, p: Player): { role: SquadRole; minutes: number; possible: number } {
  const last = myFixtures(c).filter((f) => f.result).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  const possible = last.reduce((s, f) => s + (f.result!.extraTime ? 120 : 90), 0);
  const minutes = last.reduce((s, f) => s + (f.result!.players.find((l) => l.playerId === p.id)?.minutes ?? 0), 0);
  if (p.injuryDays > 0 || p.suspensionMatches > 0) return { role: 'absent', minutes, possible };
  if (possible > 0) {
    const share = minutes / possible;
    return { role: share >= 0.6 ? 'titulaire' : share >= 0.2 ? 'rotation' : 'remplaçant', minutes, possible };
  }
  const rank = depthRank(c.world, p);
  return { role: rank === 1 ? 'titulaire' : rank === 2 ? 'rotation' : 'remplaçant', minutes, possible };
}

function agentOf(c: Career, playerId: string): AgentKind | null {
  return agentViews(c).find((a) => a.kind === 'player' && a.refId === playerId)?.id ?? null;
}

/** Envie réelle du joueur : club acheteur, temps de jeu, moral, salaire proposé, statut dans le vestiaire. */
function wishOf(c: Career, p: Player, buyerId: string | null, bigger: boolean, role: SquadRole): Wish {
  let s = !buyerId ? 2.5 : bigger ? 2 : -1.5;
  s += role === 'titulaire' ? -1 : role === 'rotation' ? 0.5 : role === 'remplaçant' ? 1.5 : 0;
  s += p.morale < 40 ? 1.5 : p.morale > 70 ? -1 : 0;
  if (p.transferListed) s += 2;
  const age = ageAt(p.birthDate, c.world.currentDate);
  if (age >= 29 && bigger) s += 0.5;
  const buyer = buyerId ? c.world.clubs[buyerId] : null;
  if (buyer && p.contract && wageDemand(c.world, p, buyer) > p.contract.wageMonthly * 1.15) s += 1;
  if (agentOf(c, p.id) === 'veteran') s -= 1;
  return s >= 1.5 ? 'leave' : s <= -1 ? 'stay' : 'open';
}

/** Ce que l'entourage en dit avant l'entretien : juste deux fois sur trois, sinon « hésite ». */
function rumoredWish(c: Career, prop: Proposal, wish: Wish): Wish {
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'sale-rumor', prop.id)).next();
  return r < 0.65 ? wish : 'open';
}

const WISH_TEXT: Record<Wish, (known: boolean) => string> = {
  leave: (k) => k ? 'Il vous l’a dit en face : il veut partir, c’est l’occasion qu’il attendait.' : 'Selon son entourage, il serait tenté par ce transfert.',
  open: (k) => k ? 'Il ne ferme aucune porte : il suivra la décision du club.' : 'Son entourage ne sait pas trop ce qu’il veut.',
  stay: (k) => k ? 'Il vous l’a dit : il se sent bien ici et ne demande pas à partir.' : 'Selon son entourage, il préférerait rester.',
};

export function saleDossierOf(c: Career, prop: Proposal): SaleDossier | null {
  if (prop.kind !== 'player-offer') return null;
  const p = c.world.players[String(prop.data.playerId)];
  if (!p || p.clubId !== c.clubId) return null;
  const today = c.world.currentDate;
  const me = c.world.clubs[c.clubId]!;
  const buyerId = String(prop.data.buyerClubId) || null;
  const buyerClub = buyerId ? c.world.clubs[buyerId] : null;
  const buyer = buyerClub?.name ?? String(prop.data.buyerLabel);
  const bigger = buyerClub ? buyerClub.reputation > me.reputation + 4 : true;
  const fee = cents(Number(prop.data.fee));
  const counter = cents(Number(prop.data.counter));
  const value = valueOf(c.world, p);
  const ratio = fee / Math.max(1, value);
  const { role, minutes, possible } = recentRole(c, p);
  const level = perceivedAbility(c, p);
  const mates = me.playerIds.filter((id) => id !== p.id).map((id) => c.world.players[id]!).filter((x) => x && x.position === p.position);
  const next = [...mates].sort((a, b) => perceivedAbility(c, b) - perceivedAbility(c, a))[0];
  const seasonEnd = `${c.season.year + 1}-06-30`;
  const monthsLeft = p.contract ? Math.max(0, Math.round(daysBetween(today, p.contract.end) / 30.4)) : 0;
  const monthsSeason = Math.max(0, Math.round(daysBetween(today, seasonEnd) / 30.4));
  const wage = p.contract?.wageMonthly ?? cents(0);
  const sellOnDue = p.sellOn && p.sellOn.clubId !== c.clubId ? cents(Math.round((fee * p.sellOn.pct) / 100)) : cents(0);
  const wish = wishOf(c, p, buyerId, bigger, role);
  const met = Boolean(saleOf(c).met[prop.id]);
  const shown = met ? wish : rumoredWish(c, prop, wish);

  // Les voix du club.
  const f = c.world.finance[c.clubId]!;
  const bill = playerWageBill(c.world, me);
  const tight = f.cash < bill * 2 || (f.budget.wagesMonthly > 0 && bill > f.budget.wagesMonthly * 1.02);
  const ds = staffOf(c, 'DS'), coach = staffOf(c, 'COACH'), daf = staffOf(c, 'DAF');
  const dsPick: Stance = ratio >= 1.15 ? 'accept' : ratio >= 0.95 ? 'counter' : 'refuse';
  const coachAgainst = role === 'titulaire' || mates.length <= 1;
  const voices: SaleVoice[] = [];
  voices.push({
    agent: 'DS', name: ds ? `${ds.firstName} ${ds.lastName}` : 'Cellule de recrutement', role: 'Directeur sportif', stance: dsPick,
    text: dsPick === 'accept' ? 'L’offre dépasse nettement ce qu’il vaut : on ne retrouvera pas ce prix.'
      : dsPick === 'counter' ? 'Le prix est correct, sans plus : on peut demander davantage.'
        : 'C’est sous sa valeur : je ne vendrais pas à ce prix.',
  });
  voices.push({
    agent: 'COACH', name: coach ? `${coach.firstName} ${coach.lastName}` : 'Entraîneur', role: 'Entraîneur', stance: coachAgainst ? 'refuse' : 'accept',
    text: role === 'titulaire' ? `C’est un titulaire. ${next ? `${pname(next)} prendrait sa place, ce n’est pas la même chose.` : 'Je n’ai personne pour le remplacer.'}`
      : mates.length <= 1 ? `Il ne me resterait que ${mates.length} joueur à ce poste.`
        : role === 'absent' ? 'Il est indisponible en ce moment, son départ ne change rien dans l’immédiat.'
          : 'Il joue peu : je ne m’y oppose pas.',
  });
  voices.push({
    agent: 'DAF', name: daf ? `${daf.firstName} ${daf.lastName}` : 'Service financier', role: 'Directeur financier', stance: tight || ratio >= 1 ? 'accept' : 'counter',
    text: tight ? 'La trésorerie est tendue : cette rentrée d’argent tombe à pic.'
      : ratio >= 1 ? 'Bonne affaire pour les comptes, et une masse salariale allégée.'
        : 'Les comptes n’en ont pas besoin : autant obtenir un meilleur prix.',
  });
  voices.push({
    agent: 'player', name: pname(p), role: 'Le joueur', known: met,
    stance: shown === 'leave' ? 'accept' : shown === 'stay' ? 'refuse' : 'counter',
    text: WISH_TEXT[shown](met),
  });

  return {
    prop, player: p, name: pname(p), age: ageAt(p.birthDate, today), position: POSITION_LABEL[p.position], level, role, minutes, possible,
    contractEnd: p.contract?.end ?? null, monthsLeft, wageMonthly: wage, buyer, buyerBigger: bigger,
    value, fee, pct: Math.round(ratio * 100), counter,
    counterChance: Math.max(0.05, Math.min(0.9, 1.7 - counter / Math.max(1, fee))),
    paidNow: cents(Math.round(fee / 2)), paidLater: cents(fee - Math.round(fee / 2)), sellOnDue,
    reinvested: cents(Math.round(fee * SALE_REINVESTMENT)), wageSaved: cents(wage * Math.min(monthsSeason, monthsLeft || monthsSeason)),
    samePosLeft: mates.length, replacement: next ? { name: pname(next), level: perceivedAbility(c, next) } : null,
    squadAfter: me.playerIds.length - 1, window: windowLabel(today),
    voices, wish: shown, wishKnown: met, dsPick,
  };
}

/** Recevoir le joueur avant de trancher : 1 créneau d'agenda. Son envie devient certaine, et il apprécie d'être écouté. */
export function meetSalePlayer(c: Career, prop: Proposal): string | null {
  const st = saleOf(c);
  if (st.met[prop.id]) return 'Vous l’avez déjà reçu.';
  const p = c.world.players[String(prop.data.playerId)];
  if (!p || p.clubId !== c.clubId) return 'Le joueur n’est plus au club.';
  const err = takeSlot(c, `Entretien avec ${pname(p)}`);
  if (err) return err;
  st.met[prop.id] = c.world.currentDate;
  p.morale = Math.min(100, p.morale + 3);
  return null;
}

export type SaleChoice = 'accept' | 'counter' | 'refuse' | 'delegate';

/**
 * Trancher le dossier de vente. Le choix passe par la règle existante (vente, contre-offre, refus), puis l'envie du
 * joueur pèse : on ne retient pas impunément un joueur qui veut partir.
 */
export function decideSale(c: Career, prop: Proposal, choice: SaleChoice): string {
  const d = saleDossierOf(c, prop);
  if (!d) return decideTransfer(c, prop, { action: 'option', optionId: choice === 'delegate' ? 'refuse' : choice });
  const p = d.player;
  const st = saleOf(c);
  const met = Boolean(st.met[prop.id]);
  // Envie réelle (la rumeur ne compte pas pour les conséquences).
  const buyerId = String(prop.data.buyerClubId) || null;
  const wish = wishOf(c, p, buyerId, d.buyerBigger, d.role);
  const option = choice === 'delegate' ? d.dsPick : choice;
  if (choice === 'delegate') react(c, 'DS', 2, `Dossier de vente de ${d.name} confié.`, 'sell');
  else if (option !== d.dsPick) react(c, 'DS', -1, `Avis non suivi sur la vente de ${d.name}.`, 'sell');
  const msg = decideTransfer(c, prop, { action: 'option', optionId: option });
  delete st.met[prop.id];
  const stillHere = c.world.players[p.id]?.clubId === c.clubId;
  const agent = agentOf(c, p.id);
  if (stillHere && wish === 'leave') {
    const hit = met ? 2 : 5;
    p.morale = Math.max(0, p.morale - hit);
    if (agent) react(c, agent, met ? -2 : -4, `Transfert vers ${d.buyer} refusé.`, 'sell');
    return `${msg} ${met ? 'Il est déçu, mais il sait qu’il a été entendu.' : 'Il voulait partir et le vit mal.'}`;
  }
  if (stillHere && wish === 'stay') {
    p.morale = Math.min(100, p.morale + 4);
    if (agent) react(c, agent, 2, `Le club l’a gardé malgré l’offre de ${d.buyer}.`);
    return `${msg} Il est soulagé de rester.`;
  }
  if (!stillHere && wish === 'stay') {
    for (const id of c.world.clubs[c.clubId]!.playerIds) { const x = c.world.players[id]; if (x) x.morale = Math.max(0, x.morale - 1); }
    return `${msg} Il ne demandait pas à partir : le vestiaire l’a remarqué.`;
  }
  return msg;
}
