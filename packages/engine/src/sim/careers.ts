/**
 * Reconstruction · Lot C : sport, carrières et mercato connecté.
 *
 * - Prêts de joueurs : le joueur part jouer ailleurs (minutes, donc progression), son contrat reste au club, qui
 *   rembourse chaque mois sa part du salaire. Retour au 30 juin, sauf si l'emprunteur lève l'option d'achat.
 *   Mécanique calquée sur la pratique belge (prêts de jeunes vers des clubs de D1 plus modestes ou de D2) ;
 *   les montants et probabilités sont des règles du jeu.
 * - Offres concurrentes : quand un club fait une offre pour un joueur, un autre club du pays qui a le besoin et les
 *   moyens peut se placer. Le président fait monter les enchères, traite avec l'un ou garde le joueur. Le joueur a
 *   son mot à dire (caractère : ambition, argent, attache).
 * - Parcours : à chaque fin de saison, niveau, minutes et club des joueurs suivis sont arrêtés (mesures du lot H).
 */
import type { Career } from '../career.ts';
import { react } from '../agents.ts';
import { recordFlow } from '../finance/ledger.ts';
import { isSimulatedClub, playerWageBill } from '../finance/setup.ts';
import { changeRelation } from '../press.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { roundTo } from '../world/context.ts';
import { close as closeProposal, decide, pendingProposals, staffOf } from '../staff/president.ts';
import { ROLE_LABEL, type StaffRole } from '../staff/staff.ts';
import { executeTransfer, isWindowOpen, valueOf, wageDemand, weakestNeed } from '../transfer/market.ts';
import { applyPlayerRenewal, POSITION_LABEL } from '../transfer/president.ts';
import { playerAbility } from '../world/positions.ts';
import type { Club, Player, Position } from '../world/types.ts';
import { bumpMorale } from '../morale.ts';
import { cents, formatEuros } from '../money.ts';
import { simAddDays, journalRecord, simOf, type DossierActor, type EffectNote } from './core.ts';
import type { Detector, Draft } from './detectors.ts';
import { personaOf, shiftLoyalty } from './people.ts';
import { preferencesOf } from './careerProfile.ts';
import { renewalChance } from './initiatives.ts';

const pname = (p: Player) => `${p.firstName} ${p.lastName}`;
const fr = (d: string) => d.split('-').reverse().join('/');
const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const STARTERS: Record<Position, number> = { GK: 1, CB: 2, FB: 2, DM: 1, CM: 2, W: 2, AM: 1, ST: 2 };

function actor(c: Career, role: StaffRole, optionId: string, argument: string, confidence: number): DossierActor | null {
  const s = staffOf(c, role);
  if (!s) return null;
  const agent = role === 'DS' || role === 'DAF' || role === 'COACH' ? role : undefined;
  return { who: `${s.firstName} ${s.lastName}`, role: ROLE_LABEL[role], optionId, argument, confidence: Math.round(clamp(confidence)), ...(agent ? { agent } : {}) };
}

/** Niveau du dernier titulaire habituel au poste dans un club. */
function clubStarterAbility(c: Career, club: Club, pos: Position): number {
  const xs = club.playerIds.map((id) => c.world.players[id]!).filter((p) => p && p.position === pos && !p.left).map((p) => playerAbility(p)).sort((a, b) => b - a);
  return xs[Math.min(xs.length, STARTERS[pos]) - 1] ?? 0;
}

function divisionLevel(c: Career, clubId: string): number {
  const club = c.world.clubs[clubId];
  return c.world.divisions.find((d) => d.id === club?.divisionId)?.level ?? 9;
}

/** Fin de la saison sportive en cours (30 juin). */
function seasonEnd(c: Career): string {
  const d = c.world.currentDate;
  const y = Number(d.slice(0, 4)) + (Number(d.slice(5, 7)) >= 7 ? 1 : 0);
  return `${y}-06-30`;
}

/* ------------------------------------------------------------------ */
/* Prêts                                                               */
/* ------------------------------------------------------------------ */

export interface LoanOffer { clubId: string; wageShare: number; option: number }

/**
 * Club d'accueil pour un prêt : un club simulé du même niveau ou du niveau inférieur, plus modeste, où le joueur
 * serait titulaire. Le mieux placé : celui où l'écart avec son titulaire est le plus grand.
 */
export function findBorrower(c: Career, p: Player): LoanOffer | null {
  const lvl = divisionLevel(c, c.clubId);
  const me = c.world.clubs[c.clubId]!;
  const ab = playerAbility(p);
  let best: { club: Club; gap: number } | null = null;
  for (const club of Object.values(c.world.clubs)) {
    if (club.id === c.clubId || club.reserveOf || !isSimulatedClub(c.world, club)) continue;
    const l = divisionLevel(c, club.id);
    if (l < lvl || l > lvl + 1 || (l === lvl && club.reputation >= me.reputation)) continue;
    if (club.playerIds.length >= 27) continue;
    const gap = ab - clubStarterAbility(c, club, p.position);
    if (gap <= 0.3) continue;
    if (!best || gap > best.gap || (gap === best.gap && club.id < best.club.id)) best = { club, gap };
  }
  if (!best) return null;
  const f = c.world.finance[best.club.id]!;
  const wage = p.contract?.wageMonthly ?? 0;
  const room = f.budget.wagesMonthly * 1.1 - playerWageBill(c.world, best.club);
  // L'emprunteur prend le salaire qu'il peut assumer (de 30 à 100 %) ; le reste reste à la charge du club prêteur.
  const wageShare = wage <= 0 ? 1 : Math.max(0.3, Math.min(1, Math.round((room / wage) * 10) / 10));
  const option = roundTo(valueOf(c.world, p) * 1.15, 1_000_000);
  return { clubId: best.club.id, wageShare, option };
}

/** Prête le joueur jusqu'au 30 juin. */
export function loanOut(c: Career, p: Player, offer: LoanOffer, cause?: number): void {
  const from = c.world.clubs[c.clubId]!;
  const to = c.world.clubs[offer.clubId]!;
  from.playerIds = from.playerIds.filter((id) => id !== p.id);
  to.playerIds.push(p.id);
  p.clubId = to.id;
  delete p.transferListed;
  if (from.favours) delete from.favours[p.id];
  p.loan = { fromClubId: from.id, start: c.world.currentDate, until: seasonEnd(c), wageShare: offer.wageShare, option: offer.option };
  journalRecord(c, {
    kind: 'pret', title: `${pname(p)} prêté à ${to.name} jusqu’au ${fr(p.loan.until)}`,
    detail: `${to.name} prend ${Math.round(offer.wageShare * 100)} % du salaire. Option d’achat : ${formatEuros(cents(offer.option))}.`,
    actors: [pname(p), to.name], causes: cause ? [cause] : [], systems: ['mercato', 'formation', 'effectif'],
    effects: [{ system: 'finances', label: 'Part du salaire restant au club', delta: -Math.round((p.contract?.wageMonthly ?? 0) * (1 - offer.wageShare)) }],
    certainty: 'fait', major: true, by: 'monde',
  });
}

/** Joueurs du club actuellement prêtés. */
export function loanedOut(c: Career): Player[] {
  return Object.values(c.world.players).filter((p) => p.loan?.fromClubId === c.clubId && !p.left);
}

/** Minutes jouées en championnat depuis une date, et minutes possibles pour son club actuel. */
export function minutesSince(c: Career, p: Player, from: string): { minutes: number; possible: number; starts: number; apps: number } {
  let minutes = 0, possible = 0, starts = 0, apps = 0;
  for (const f of c.season.fixtures) {
    if (!f.result || f.date < from) continue;
    if (f.homeId === p.clubId || f.awayId === p.clubId) possible += 90;
    for (const l of f.result.players ?? []) if (l.playerId === p.id) { minutes += l.minutes; apps++; if (l.started) starts++; }
  }
  return { minutes, possible, starts, apps };
}

/** Retour de prêt (ou option levée). Appelé à la clôture de la saison, et le 30 juin au plus tard. */
export function endLoan(c: Career, p: Player): void {
  const loan = p.loan;
  if (!loan) return;
  const borrower = p.clubId ? c.world.clubs[p.clubId] : undefined;
  const parent = c.world.clubs[loan.fromClubId]!;
  const m = minutesSince(c, p, loan.start);
  const share = m.possible ? m.minutes / m.possible : 0;
  if (borrower) borrower.playerIds = borrower.playerIds.filter((id) => id !== p.id);
  if (!parent.playerIds.includes(p.id)) parent.playerIds.push(p.id);
  p.clubId = parent.id;
  delete p.loan;
  // L'emprunteur lève l'option s'il a fait jouer le joueur, en a les moyens et le besoin (règle du jeu).
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'loan-option', p.id, c.world.currentDate));
  const fb = borrower ? c.world.finance[borrower.id] : undefined;
  const option = cents(loan.option ?? 0);
  const canPay = !!fb && option > 0 && fb.budget.transfers - fb.transferSpent >= option;
  if (borrower && canPay && share >= 0.6 && rng.chance(0.35 + (share - 0.6))) {
    executeTransfer(c.world, { playerId: p.id, toClubId: borrower.id, fee: option, wageMonthly: wageDemand(c.world, p, borrower), years: 3 });
    journalRecord(c, {
      kind: 'option-levee', title: `${borrower.name} lève l’option d’achat de ${pname(p)} (${formatEuros(option)})`,
      actors: [borrower.name, pname(p)], causes: [], systems: ['mercato', 'finances'], effects: [{ system: 'finances', label: 'Option d’achat', delta: option }],
      certainty: 'fait', major: true, by: 'monde',
    });
    return;
  }
  p.morale = bumpMorale(p.morale, share >= 0.5 ? 6 : -4);
  journalRecord(c, {
    kind: 'retour-pret', title: `Retour de prêt : ${pname(p)} a joué ${Math.round(share * 100)} % des minutes à ${borrower?.name ?? 'son club d’accueil'}`,
    actors: [pname(p)], causes: [], systems: ['formation', 'effectif'], effects: [], certainty: 'fait', major: share >= 0.5, by: 'monde',
  });
}

/** Chaque 1er du mois : le club prêteur rembourse sa part du salaire du mois écoulé. Écritures dans les deux clubs. */
function settleLoanWages(c: Career): void {
  if (c.world.currentDate.slice(8, 10) !== '01') return;
  for (const p of Object.values(c.world.players)) {
    const loan = p.loan;
    if (!loan || !p.clubId || p.left || loan.start >= c.world.currentDate) continue;
    const due = cents(Math.round((p.contract?.wageMonthly ?? 0) * (1 - loan.wageShare)));
    if (due <= 0) continue;
    const to = c.world.clubs[p.clubId]!;
    recordFlow(c.world, loan.fromClubId, c.world.currentDate, 'player-wages', cents(-due), `Part du salaire de ${pname(p)} (prêté à ${to.name})`);
    recordFlow(c.world, to.id, c.world.currentDate, 'player-wages', due, `Salaire de ${pname(p)} remboursé par ${c.world.clubs[loan.fromClubId]!.name}`);
  }
}

export function careersDaily(c: Career): void {
  settleLoanWages(c);
  for (const p of Object.values(c.world.players)) if (p.loan && c.world.currentDate >= p.loan.until) endLoan(c, p);
}

/** Clôture de saison : retours de prêt, puis parcours arrêté pour chaque joueur suivi. */
export function careersSeasonClose(c: Career): void {
  const s = simOf(c);
  s.careers ??= {};
  const year = c.season.year;
  const tracked = [...c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!), ...loanedOut(c)];
  for (const p of tracked) {
    if (!p || p.left) continue;
    const m = minutesSince(c, p, '0000-01-01');
    const line = { season: year, clubId: p.clubId ?? '', ability: Math.round(playerAbility(p) * 10) / 10, minutes: m.minutes, starts: m.starts, apps: m.apps, ...(p.loan ? { loanedTo: p.clubId ?? '' } : {}) };
    const list = (s.careers[p.id] ??= []);
    if (!list.some((x) => x.season === year)) list.push(line);
  }
  for (const p of loanedOut(c)) endLoan(c, p);
}

/* ------------------------------------------------------------------ */
/* Offres concurrentes                                                 */
/* ------------------------------------------------------------------ */

/** Un autre club du pays qui a le besoin et les moyens de se placer sur le joueur. */
function rivalBidder(c: Career, p: Player, fee: number, excludeId: string): Club | null {
  let best: { club: Club; room: number } | null = null;
  for (const club of Object.values(c.world.clubs)) {
    if (club.id === c.clubId || club.id === excludeId || club.reserveOf || !isSimulatedClub(c.world, club)) continue;
    const f = c.world.finance[club.id]!;
    const room = f.budget.transfers - f.transferSpent;
    if (room < fee * 1.1) continue;
    if (f.budget.wagesMonthly * 1.15 - playerWageBill(c.world, club) < wageDemand(c.world, p, club)) continue;
    const need = weakestNeed(c.world, club, 1);
    if (need?.position !== p.position && playerAbility(p) <= clubStarterAbility(c, club, p.position) + 0.5) continue;
    if (!best || room > best.room || (room === best.room && club.id < best.club.id)) best = { club, room };
  }
  return best?.club ?? null;
}

/** Préférence du joueur entre deux clubs (ou rester), selon son caractère. */
function playerPrefers(c: Career, p: Player, a: Club | null, b: Club): 'a' | 'b' | 'rester' {
  const pr = personaOf(c, p);
  const me = c.world.clubs[c.clubId]!;
  // Lot 2 : le pays où il rêve de jouer pèse aussi.
  const pref = preferencesOf(c, p).country;
  const abroadBonus = pref && pref !== me.country ? 0.3 : pref === me.country ? -0.2 : 0;
  const score = (cl: Club | null) => {
    if (!cl) return pr.ambition * 0.6 + pr.money * 0.5 - pr.roots * 0.5 + 0.4 + abroadBonus; // club étranger : plus d'argent, loin de chez lui
    return (cl.reputation - me.reputation) / 20 * pr.ambition + (cl.country === me.country ? pr.roots * 0.3 + (pref === me.country ? 0.2 : 0) : 0) + pr.money * 0.2;
  };
  const stay = pr.loyalty * 0.7 + pr.roots * 0.2 - pr.ambition * 0.2 - (p.transferListed ? 0.3 : 0);
  const sa = score(a), sb = score(b);
  if (stay > sa && stay > sb) return 'rester';
  return sa >= sb ? 'a' : 'b';
}

const auction: Detector = {
  kind: 'offres-concurrentes',
  cooldownDays: 60,
  detect(c) {
    if (!isWindowOpen(c.world.currentDate)) return [];
    const out: Draft[] = [];
    for (const prop of pendingProposals(c)) {
      if (prop.kind !== 'player-offer') continue;
      const p = c.world.players[String(prop.data.playerId)];
      if (!p || p.clubId !== c.clubId) continue;
      const fee = Number(prop.data.fee);
      const buyerId = String(prop.data.buyerClubId);
      const first = buyerId ? c.world.clubs[buyerId] ?? null : null;
      const firstName = first?.name ?? String(prop.data.buyerLabel);
      const rival = rivalBidder(c, p, fee, buyerId);
      if (!rival) continue;
      const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'enchere', p.id, c.world.currentDate));
      const rivalFee = roundTo(fee * (1.03 + rng.next() * 0.15), 1_000_000);
      const value = valueOf(c.world, p);
      const pref = playerPrefers(c, p, first, rival);
      const prefName = pref === 'a' ? firstName : pref === 'b' ? rival.name : 'rester au club';
      const pr = personaOf(c, p);
      const sameDivision = rival.divisionId === c.world.clubs[c.clubId]!.divisionId;
      const raise = cents(Math.round((p.contract?.wageMonthly ?? 0) * 0.25));
      const keepChance = renewalChance(c, p, 0.25, 3);
      out.push({
        kind: 'offres-concurrentes', key: `enchere:${p.id}`, deadline: simAddDays(c.world.currentDate, 4), owner: 'DS',
        title: `${firstName} et ${rival.name} veulent ${pname(p)}`,
        situation: `${firstName} a offert ${formatEuros(cents(fee))}. ${rival.name} s’est manifesté à son tour et serait prêt à monter à ${formatEuros(cents(rivalFee))}. L’entourage du joueur dit qu’il préfère ${prefName}.`,
        stakes: ['mercato', 'effectif', 'finances'],
        actors: [
          actor(c, 'DS', 'encheres', `Deux clubs, c’est le moment de faire monter le prix. Valeur estimée : ${formatEuros(cents(value))}.`, 65),
          actor(c, 'DAF', fee >= value ? 'premier' : 'encheres', fee >= value ? `L’offre couvre sa valeur. Ne laissons pas filer un acheteur sérieux.` : `Le prix peut encore monter.`, 55),
          actor(c, 'COACH', 'garder', `Si on le vend, qui joue à sa place ?`, 50),
        ].filter((x): x is DossierActor => x !== null),
        known: [`Offre de ${firstName} : ${formatEuros(cents(fee))}`, `${rival.name} : prêt à ${formatEuros(cents(rivalFee))}`, `Contrat jusqu’au ${p.contract ? fr(p.contract.end) : '—'}`],
        uncertain: [`Ce que fera ${firstName} si les enchères montent`, `La préférence réelle du joueur (rapportée par son agent)`],
        options: [
          { id: 'encheres', label: 'Faire monter les enchères', summary: `Le DS met les deux clubs en concurrence. Le prix peut grimper, ou l’un des deux se retirer.`, cost: 0,
            gains: ['Trésorerie (prix plus haut)'], losers: [pname(p)], risk: 'Les deux peuvent se lasser : il arrive que tout tombe à l’eau.', later: ['Réponse des clubs sous quelques jours.'], actions: [{ kind: 'auction' }] },
          { id: 'premier', label: `Accepter l’offre de ${firstName}`, summary: `${formatEuros(cents(fee))}, tout de suite.`, cost: 0,
            gains: ['Trésorerie', firstName], losers: [rival.name], risk: pref === 'b' ? `Le joueur voulait ${rival.name} : il part contrarié.` : 'Peut-être de l’argent laissé sur la table.', later: [], actions: [{ kind: 'sell', to: 'first' }] },
          { id: 'rival', label: `Traiter avec ${rival.name}`, summary: `${formatEuros(cents(rivalFee))}.${sameDivision ? ' Attention : vous renforcez un concurrent direct.' : ''}`, cost: 0,
            gains: ['Trésorerie', rival.name], losers: [firstName, ...(sameDivision ? ['Vos chances face à ce club'] : [])], risk: sameDivision ? 'Vous le retrouverez face à vous deux fois par saison.' : 'Le premier club se sent utilisé.', later: [], actions: [{ kind: 'sell', to: 'rival' }] },
          { id: 'garder', label: 'Le garder et le prolonger', summary: `Refuser les deux offres et lui proposer +25 % (${formatEuros(raise)} par mois) sur trois saisons. Chance qu’il accepte : ${Math.round(keepChance * 100)} %.`, cost: raise * 12,
            gains: ['Effectif', 'Entraîneur'], losers: ['Trésorerie (vente manquée)', ...(pr.ambition > 0.6 ? [pname(p)] : [])], risk: 'S’il refuse, il reste contrarié et son agent continue de l’envoyer ailleurs.', later: ['Sa réponse immédiate ; son moral dans les semaines qui suivent.'], actions: [{ kind: 'keep', raise }] },
        ],
        pressure: 70 + Math.round(fee / Math.max(1, value) * 10),
        data: { proposalId: prop.id, playerId: p.id, firstId: buyerId, firstName, rivalId: rival.id, fee, rivalFee, pref },
        causeTitle: `${firstName} fait une offre pour ${pname(p)}`, causeActors: [firstName, pname(p)], causeBy: 'monde',
      });
      // L'offre initiale n'est plus une décision séparée : elle se tranche dans le dossier.
      for (const m of c.inbox) if (m.proposalId === prop.id) m.blocking = false;
    }
    return out;
  },
  apply(c, d, o, outcome) {
    const prop = pendingProposals(c).find((x) => x.id === String(d.data.proposalId));
    const p = c.world.players[String(d.data.playerId)];
    if (!prop || !p || p.clubId !== c.clubId) return [{ system: 'mercato', label: 'L’offre n’est plus sur la table' }];
    const rival = c.world.clubs[String(d.data.rivalId)]!;
    const firstName = String(d.data.firstName);
    const fee = Number(d.data.fee), rivalFee = Number(d.data.rivalFee);
    const pref = String(d.data.pref);
    const notes: EffectNote[] = [];
    const sellTo = (to: 'first' | 'rival', amount: number) => {
      if (to === 'rival') {
        prop.data.buyerClubId = rival.id;
        prop.data.buyerLabel = rival.name;
        if (d.data.firstId) changeRelation(c, String(d.data.firstId), -3);
      }
      prop.data.fee = amount;
      const msg = decide(c, prop.id, { action: 'option', optionId: 'accept' });
      notes.push({ system: 'mercato', label: msg, delta: amount });
      const wanted = (to === 'first' && pref === 'a') || (to === 'rival' && pref === 'b');
      if (!wanted) notes.push({ system: 'effectif', label: `${pname(p)} part, mais pas là où il voulait` });
    };
    switch (o.id) {
      case 'encheres': {
        const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'enchere-issue', p.id, c.world.currentDate));
        const roll = rng.next();
        if (roll < 0.18) {
          closeProposal(c, prop, 'refused', 'Les deux clubs se retirent');
          p.morale = bumpMorale(p.morale, -6);
          journalRecord(c, { kind: 'enchere-ratee', title: `Les enchères tournent court : ${firstName} et ${rival.name} se retirent`, actors: [firstName, rival.name], causes: [outcome], systems: ['mercato'], effects: [], certainty: 'fait', major: true, by: 'monde' });
          notes.push({ system: 'mercato', label: 'Aucune vente : les deux clubs se retirent' });
        } else if (roll < 0.55) {
          const matched = roundTo(rivalFee * (1.04 + rng.next() * 0.06), 1_000_000);
          sellTo(pref === 'b' ? 'rival' : 'first', pref === 'b' ? roundTo(rivalFee * 1.05, 1_000_000) : matched);
        } else sellTo('rival', rivalFee);
        break;
      }
      case 'premier': sellTo('first', fee); break;
      case 'rival': sellTo('rival', rivalFee); break;
      default: {
        decide(c, prop.id, { action: 'option', optionId: 'refuse' });
        const raise = Number(o.actions.find((a) => a.kind === 'keep')?.raise ?? 0);
        const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'enchere-garder', p.id, c.world.currentDate));
        if (rng.next() < renewalChance(c, p, 0.25, 3)) {
          applyPlayerRenewal(c, p, { wageMonthly: cents((p.contract?.wageMonthly ?? 0) + raise), years: 3 });
          shiftLoyalty(c, p.id, 0.06);
          react(c, 'COACH', 3, `${pname(p)} reste et prolonge.`);
          notes.push({ system: 'effectif', label: `${pname(p)} prolonge (+${formatEuros(cents(raise))} par mois)`, delta: -raise });
        } else {
          p.morale = bumpMorale(p.morale, -10);
          shiftLoyalty(c, p.id, -0.08);
          notes.push({ system: 'effectif', label: `${pname(p)} refuse de prolonger et reste contrarié`, delta: -10 });
          const s = simOf(c);
          if (personaOf(c, p).loyalty < 0.75) s.pendingFollowUps = [...(s.pendingFollowUps ?? []), { kind: 'jeune-veut-partir', ref: p.id, cause: outcome }];
        }
      }
    }
    return notes;
  },
};

export const LOT_C_DETECTORS: Detector[] = [auction];
/** Détecteurs examinés chaque jour (les offres n'attendent pas le lundi). */
export const DAILY_KINDS = new Set(['offres-concurrentes']);

/** Pour l'interface : options de prêt d'un joueur du club (null si aucun club d'accueil n'est trouvé). */
export function loanLine(c: Career, p: Player): string | null {
  const o = findBorrower(c, p);
  if (!o) return null;
  const to = c.world.clubs[o.clubId]!;
  return `Prêt à ${to.name} (${POSITION_LABEL[p.position].toLowerCase()} titulaire probable), ${Math.round(o.wageShare * 100)} % du salaire pris en charge, option d’achat ${formatEuros(cents(o.option))}.`;
}
