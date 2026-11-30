/**
 * Marché des transferts : fenêtres, valeurs, exécution comptable d'un transfert,
 * joueurs libres et joueurs à l'étranger, comportement des clubs gérés par l'IA.
 */
import { displayIso, econ, roundTo, u, worldCountry } from '../world/context.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { cents, formatEuros, type Cents } from '../money.ts';
import { MARKET_VALUE_SCALE, marketValue, roundEuros } from '../finance/economy.ts';
import { overdraftTolerance, record, recordFlow, type ClubFinance } from '../finance/ledger.ts';
import { divisionLevel, isSimulatedClub, playerWageBill, wageFor } from '../finance/setup.ts';
import { addDays, ageAt, daysBetween } from '../world/dates.ts';
import { generatePlayer, targetLevelForReputation } from '../world/generate.ts';
import { ALL_POSITIONS, playerAbility } from '../world/positions.ts';
import { newPlayerId } from '../world/ids.ts';
import type { Club, IsoDate, Player, Position, World } from '../world/types.ts';
import { PUBLISHED_ACCOUNTS } from '../world/accounts.ts';
import { aiCashForecast } from '../finance/ownerFunding.ts';

/** Fenêtres belges : 15 juin – 6 septembre et 7 janvier – 3 février (DH, 26/12/2024). */
/** Intensité de la demande étrangère, réglée pour retrouver le volume des ventes publiées (code 74). */
export const FOREIGN_INTEREST = 1;

export { FOREIGN_DEMAND_EUROS, FOREIGN_DEMAND_BY_COUNTRY } from './foreignDemand.ts';
import { FOREIGN_DEMAND_BY_COUNTRY } from './foreignDemand.ts';
import { clubModelOf, isSellingModel, setClubModel } from '../clubModels.ts';

/** Plafond de la fenêtre : la grande fenêtre de chaque pays (été européen, ou hiver austral en Argentine). */
function windowKey(date: IsoDate): { key: string; cap: number } {
  const winter = date.slice(5) < '06-01';
  const d = FOREIGN_DEMAND_BY_COUNTRY[worldCountry()] ?? FOREIGN_DEMAND_BY_COUNTRY.BEL!;
  // Les acheteurs européens recrutent surtout l'été (juin-septembre) : c'est la grande fenêtre partout.
  const euros = d.year * (winter ? 1 - d.mainShare : d.mainShare);
  return { key: `${date.slice(0, 4)}-${winter ? 'hiver' : 'ete'}`, cap: u(euros) * 100 };
}

/**
 * Périodes d'enregistrement (dates réelles, mois-jour) de chaque ligue, saison 2026-27 :
 * - Belgique : 15/06-06/09 et 07/01-03/02 (DH, 26/12/2024).
 * - France : 15/06-01/09 et 01/01-01/02 (LFP, 21/05/2026).
 * - Mexique : 02/07-11/09 (FMF, presse, 2026) ; hiver repris de 2026 (01/01-31/01, estimation).
 * - Maroc : 20/07-25/09 (LNFP, prolongation du 10/09/2026) ; hiver repris de 2026 (01/01-20/01).
 * - Japon : 29/06-16/09 et 01/02-03/03 (presse citant la JFA, 2026).
 * - Argentine : clôtures 2026 (20/01 et 31/07, presse citant l'AFA) ; ouvertures estimées.
 * - Nouvelle-Zélande : périodes non publiées, estimations calées sur la saison de mars à août.
 */
const WINDOWS: Record<string, [string, string][]> = {
  BEL: [['06-15', '09-06'], ['01-07', '02-03']],
  FRA: [['06-15', '09-01'], ['01-01', '02-01']],
  MEX: [['07-02', '09-11'], ['01-01', '01-31']],
  MAR: [['07-20', '09-25'], ['01-01', '01-20']],
  JPN: [['06-29', '09-16'], ['02-01', '03-03']],
  ARG: [['01-02', '01-20'], ['06-20', '07-31']],
  NZL: [['01-15', '03-31'], ['07-01', '07-31']],
};

function windowsOf(): [string, string][] {
  return WINDOWS[worldCountry()] ?? WINDOWS.BEL!;
}

/** Fenêtre ouverte à cette date (date interne), ou null. */
function currentWindow(date: IsoDate): [string, string] | null {
  const md = displayIso(date).slice(5);
  return windowsOf().find(([a, b]) => md >= a && md <= b) ?? null;
}

export function isWindowOpen(date: IsoDate): boolean {
  return currentWindow(date) !== null;
}

const dm = (md: string) => {
  const [m, d] = md.split('-').map(Number);
  return `${d === 1 ? '1er' : d} ${['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][m! - 1]}`;
};

export function windowLabel(date: IsoDate): string {
  const w = currentWindow(date);
  if (w) return `Mercato ouvert jusqu’au ${dm(w[1])}`;
  const md = displayIso(date).slice(5);
  const starts = windowsOf().map(([a]) => a).sort();
  const next = starts.find((a) => a > md) ?? starts[0]!;
  return `Mercato fermé (réouverture le ${dm(next)})`;
}

/** Jours écoulés depuis l'ouverture de la fenêtre en cours (-1 si le mercato est fermé). */
export function windowDay(date: IsoDate): number {
  const w = currentWindow(date);
  if (!w) return -1;
  const real = displayIso(date);
  let start = `${real.slice(0, 4)}-${w[0]}`;
  if (start > real) start = `${Number(real.slice(0, 4)) - 1}-${w[0]}`;
  return daysBetween(start, real);
}

export function monthsLeft(p: Player, today: IsoDate): number {
  return p.contract ? Math.max(0, Math.round(daysBetween(today, p.contract.end) / 30.4)) : 0;
}

export function valueOf(world: World, p: Player): Cents {
  return marketValue(playerAbility(p), p.potential, ageAt(p.birthDate, world.currentDate), monthsLeft(p, world.currentDate));
}

/** Rang du joueur dans son effectif à son poste (1 = titulaire indiscutable). */
export function depthRank(world: World, p: Player): number {
  if (!p.clubId) return 99;
  const club = world.clubs[p.clubId]!;
  const same = club.playerIds.map((id) => world.players[id]!).filter((x) => x.position === p.position);
  same.sort((a, b) => playerAbility(b) - playerAbility(a));
  return same.indexOf(p) + 1;
}

/** Prix demandé par le club vendeur. Un titulaire coûte plus cher ; un contrat court, moins. */
export function askingFee(world: World, p: Player): Cents {
  const v = valueOf(world, p);
  if (!p.clubId) return p.abroadClub ? cents(Math.round(v * 1.1)) : cents(0);
  const key = depthRank(world, p) === 1 ? 0.35 : 0.1;
  return cents(roundTo(v * (1.1 + key), 10_000));
}

/** Salaire demandé par le joueur pour signer dans ce club. */
export function wageDemand(world: World, p: Player, club: Club): Cents {
  const base = wageFor(world, p, club);
  const current = p.contract?.wageMonthly ?? 0;
  const from = p.clubId ? world.clubs[p.clubId]! : null;
  // Descendre d'un cran se paie ; un club plus prestigieux peut offrir un peu moins.
  const prestige = from ? 1 + Math.max(-0.15, (from.reputation - club.reputation) / 120) : 1;
  return roundEuros(Math.max(base, current * 1.1) * prestige / 100, 100);
}

export function playerAcceptance(world: World, p: Player, club: Club, wage: Cents, years: number): number {
  const demand = wageDemand(world, p, club);
  const age = ageAt(p.birthDate, world.currentDate);
  let x = (wage / Math.max(1, demand) - 1) * 8 + 0.8;
  if (p.clubId) x += (club.reputation - world.clubs[p.clubId]!.reputation) / 25;
  if (age >= 30) x += (years - 1) * 0.4;
  else if (age <= 23) x -= Math.max(0, years - 3) * 0.3;
  return 1 / (1 + Math.exp(-x));
}

export function sellerAcceptance(world: World, p: Player, fee: Cents): number {
  if (!p.clubId) return 1;
  const ask = askingFee(world, p);
  return 1 / (1 + Math.exp(-((fee / Math.max(1, ask) - 1) * 12 + 0.5)));
}

export interface TransferDeal {
  playerId: string;
  /** Club acheteur (null : départ à l'étranger). */
  toClubId: string | null;
  fee: Cents;
  wageMonthly: Cents;
  years: number;
  /** Nom du club étranger acheteur, le cas échéant. */
  abroadBuyer?: string;
  /** Commission d'agent négociée (sinon : règle par défaut). */
  agentFee?: Cents;
  /** Pourcentage à la revente accordé au club vendeur. */
  sellOnPct?: number;
}

const UPFRONT_SHARE = 0.5;
const AGENT_FEE_SHARE = 0.08;

function splitPayment(fee: Cents, today: IsoDate): { now: Cents; later: { date: IsoDate; amount: Cents } | null } {
  const now = cents(Math.round(fee * UPFRONT_SHARE));
  const rest = cents(fee - now);
  return { now, later: rest > 0 ? { date: addDays(today, 365), amount: rest } : null };
}

function writeOffRegistration(world: World, clubId: string, f: ClubFinance, playerId: string, label: string): Cents {
  const r = f.registrations[playerId];
  if (!r) return cents(0);
  delete f.registrations[playerId];
  const nbv = cents(r.cost - r.amortized);
  if (nbv > 0) record(world, clubId, { date: world.currentDate, category: 'amortization', cash: cents(0), pnl: cents(-nbv), label });
  return nbv;
}

/**
 * Exécute un transfert avec ses écritures : paiement en deux fois (50 % à la signature, 50 % un an
 * plus tard), commission d'agent à charge de l'acheteur, plus-value du vendeur au résultat.
 */
export function executeTransfer(world: World, deal: TransferDeal): void {
  const p = world.players[deal.playerId];
  if (!p) throw new Error('Joueur introuvable');
  const today = world.currentDate;
  const name = `${p.firstName} ${p.lastName}`;
  const from = p.clubId ? world.clubs[p.clubId]! : null;
  const to = deal.toClubId ? world.clubs[deal.toClubId]! : null;
  const pay = splitPayment(deal.fee, today);
  delete p.transferListed;
  // Vente à l'étranger (club humain compris) : comptée dans la demande étrangère de la fenêtre.
  if (!to && from && deal.fee > 0) {
    const win = windowKey(today);
    if (world.foreignSales?.window !== win.key) world.foreignSales = { window: win.key, total: cents(0) };
    world.foreignSales.total = cents(world.foreignSales.total + deal.fee);
  }

  // Vendeur
  if (from) {
    const f = world.finance[from.id]!;
    const r = f.registrations[p.id];
    const nbv = r ? cents(r.cost - r.amortized) : cents(0);
    if (r) delete f.registrations[p.id];
    const dest = to ? to.name : deal.abroadBuyer ?? 'l’étranger';
    record(world, from.id, { date: today, category: 'transfer-sale', cash: pay.now, pnl: cents(deal.fee - nbv), label: `Vente de ${name} à ${dest} (${formatEuros(deal.fee)})` });
    if (pay.later) f.receivables.push({ date: pay.later.date, amount: pay.later.amount, label: `Solde de la vente de ${name}` });
    // Lot 5 : une vente à l'étranger d'au moins 1 M€ comporte des bonus conditionnels (10 à 25 % du montant),
    // payés un an plus tard si la condition (matchs joués, objectifs de l'acheteur) est remplie, une fois sur deux.
    if (!to && deal.fee >= u(100_000_000)) {
      const r = Rng.fromSeed(deriveSeed(world.seed, 'bonus-vente', p.id, today));
      const amount = cents(roundEuros((deal.fee / 100) * (0.1 + r.next() * 0.15), 50_000));
      (f.addOns ??= []).push({ date: addDays(today, 365), amount, chance: 0.5, label: `vente de ${name} (${formatEuros(amount)})` });
    }
    from.playerIds = from.playerIds.filter((id) => id !== p.id);
    // Pourcentage à la revente promis à l'ancien club.
    if (p.sellOn && deal.fee > 0 && p.sellOn.clubId !== from.id) {
      const due = cents(Math.round((deal.fee * p.sellOn.pct) / 100));
      const old = world.clubs[p.sellOn.clubId];
      if (due > 0) {
        record(world, from.id, { date: today, category: 'transfer-purchase', cash: cents(-due), pnl: cents(-due), label: `Pourcentage à la revente de ${name} (${p.sellOn.pct} %)${old ? ` versé à ${old.name}` : ''}` });
        if (old && world.finance[old.id]) record(world, old.id, { date: today, category: 'transfer-sale', cash: due, pnl: due, label: `Pourcentage à la revente de ${name} (${p.sellOn.pct} %)` });
      }
    }
    delete p.sellOn;
  }

  // Acheteur
  if (to) {
    const f = world.finance[to.id]!;
    const origin = from ? from.name : p.abroadClub ?? 'libre';
    if (deal.fee > 0) {
      record(world, to.id, { date: today, category: 'transfer-purchase', cash: cents(-pay.now), pnl: cents(0), label: `Achat de ${name} (${origin})` });
      if (pay.later) f.payables.push({ date: pay.later.date, amount: pay.later.amount, label: `Solde de l’achat de ${name}` });
      f.registrations[p.id] = { playerId: p.id, cost: deal.fee, startDate: today, months: Math.max(12, deal.years * 12), amortized: cents(0) };
      f.transferSpent = cents(f.transferSpent + deal.fee);
    }
    const agent = deal.agentFee ?? cents(Math.max(deal.fee * AGENT_FEE_SHARE, deal.wageMonthly * 2));
    recordFlow(world, to.id, today, 'agent-fees', cents(-Math.round(agent)), `Commission d’agent : ${name}`);
    to.playerIds.push(p.id);
    p.clubId = to.id;
    delete p.abroadClub;
    p.contract = { wageMonthly: deal.wageMonthly, end: `${sportingYearOf(today) + deal.years}-06-30` };
    p.morale = Math.min(100, p.morale + 10);
    if (from && deal.sellOnPct) p.sellOn = { clubId: from.id, pct: deal.sellOnPct };
    p.yellowCards = 0;
  } else {
    // Départ à l'étranger : le joueur quitte le monde simulé (purgé à l'intersaison).
    p.clubId = null;
    p.contract = null;
    p.left = deal.abroadBuyer ?? 'l’étranger';
  }
}

/** Saison sportive (commence le 1er juillet) d'une date. */
export function sportingYearOf(date: IsoDate): number {
  const y = Number(date.slice(0, 4));
  return date.slice(5) >= '07-01' ? y : y - 1;
}

/** Indemnité d'une fin de contrat anticipée : salaire restant dû, plafonné à 12 mois. */
export function releasePlayerCost(world: World, playerId: string): Cents {
  const p = world.players[playerId]!;
  return p.contract ? cents(Math.min(12, monthsLeft(p, world.currentDate)) * p.contract.wageMonthly) : cents(0);
}

/** Fin de contrat anticipée : indemnité = salaire restant dû, plafonné à 12 mois. */
export function releasePlayer(world: World, playerId: string): Cents {
  const p = world.players[playerId]!;
  if (!p.clubId || !p.contract) throw new Error('Ce joueur n’est pas sous contrat');
  const club = world.clubs[p.clubId]!;
  const f = world.finance[club.id]!;
  const cost = cents(Math.min(12, monthsLeft(p, world.currentDate)) * p.contract.wageMonthly);
  recordFlow(world, club.id, world.currentDate, 'player-compensation', cents(-cost), `Fin de contrat anticipée : ${p.firstName} ${p.lastName}`);
  writeOffRegistration(world, club.id, f, p.id, `Dépréciation : départ de ${p.firstName} ${p.lastName}`);
  club.playerIds = club.playerIds.filter((id) => id !== p.id);
  p.clubId = null;
  p.contract = null;
  return cost;
}

export function freeAgents(world: World): Player[] {
  return Object.values(world.players).filter((p) => !p.clubId && !p.abroadClub && !p.left);
}

export function abroadPlayers(world: World): Player[] {
  return Object.values(world.players).filter((p) => !p.clubId && !!p.abroadClub && !p.left);
}

const FOREIGN_BUYERS = [
  'un club anglais (Championship)', 'un club néerlandais', 'un club français', 'un club allemand', 'un club italien',
  'un club espagnol', 'un club portugais', 'un club anglais (Premier League)', 'un club turc', 'un club suisse',
];
const FOREIGN_SELLERS = ['Pays-Bas', 'France', 'Danemark', 'Suède', 'Croatie', 'Serbie', 'Ghana', 'Sénégal', 'Brésil', 'Norvège', 'Autriche', 'Suisse'];

/** À l'ouverture d'une fenêtre, des joueurs évoluant à l'étranger sont proposés sur le marché. */
export function refreshAbroadPool(world: World): void {
  for (const p of abroadPlayers(world)) delete world.players[p.id];
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'abroad', world.currentDate));
  for (let i = 0; i < 60; i++) {
    const id = newPlayerId(world);
    const level = rng.weighted([8, 9.5, 11, 12.5, 14, 15.5], [3, 4, 4, 3, 1.5, 0.6]) + rng.normal(0, 0.6);
    const pos = rng.pick(ALL_POSITIONS);
    const p = generatePlayer(rng, id, pos, level, world.currentDate, null);
    p.abroadClub = `Championnat de ${rng.pick(FOREIGN_SELLERS)}`;
    const wageRef = 26_000 * Math.exp(0.2 * (playerAbility(p) - 12)) * econ().wage;
    p.contract = { wageMonthly: roundEuros(wageRef * 0.6, 100), end: `${sportingYearOf(world.currentDate) + rng.int(1, 3)}-06-30` };
    world.players[id] = p;
  }
}

/** Fin de fenêtre : le marché étranger se vide, les libres trop âgés raccrochent. */
export function closeWindowCleanup(world: World): void {
  for (const p of abroadPlayers(world)) delete world.players[p.id];
  for (const p of freeAgents(world)) if (ageAt(p.birthDate, world.currentDate) >= 33) p.left = 'fin de carrière';
}

/** Intersaison : les joueurs partis du monde simulé ne sont plus conservés. */
export function purgeDeparted(world: World): void {
  for (const p of Object.values(world.players)) if (p.left) delete world.players[p.id];
}

/** Offre reçue par le club du joueur humain (traitée par le directeur sportif et le président). */
export interface IncomingOffer {
  playerId: string;
  buyerClubId: string | null;
  buyerLabel: string;
  fee: Cents;
}

const SHAPE: Record<Position, number> = { GK: 3, CB: 4, FB: 4, DM: 2, CM: 3, AM: 1, W: 3, ST: 2 };

/** Poste le plus faible d'un club : manque d'effectif, ou titulaire trop juste. */
export function weakestNeed(world: World, club: Club, ambition = 0): { position: Position; minAbility: number } | null {
  const level = targetLevelForReputation(club.reputation) + ambition;
  let best: { position: Position; score: number } | null = null;
  for (const pos of ALL_POSITIONS) {
    const ps = club.playerIds.map((id) => world.players[id]!).filter((p) => p.position === pos);
    const top = ps.map((p) => playerAbility(p)).sort((a, b) => b - a);
    const missing = SHAPE[pos] - ps.length;
    const gap = level - (top[0] ?? 0);
    const score = missing * 2 + gap;
    if (score > 0.8 && (!best || score > best.score)) best = { position: pos, score };
  }
  if (!best) return null;
  const top = club.playerIds.map((id) => world.players[id]!).filter((p) => p.position === best!.position).map((p) => playerAbility(p)).sort((a, b) => b - a);
  return { position: best.position, minAbility: Math.max(top[0] ?? 0, level - 1.5) + 0.3 };
}

/**
 * Un club géré par l'IA réinvestit une partie de ses ventes dans le recrutement, comme le font les
 * clubs belges formateurs (modèle d'achat-revente). Part retenue : estimation du jeu.
 */
export const SALE_REINVESTMENT = 0.5;
function reinvest(world: World, clubId: string, fee: Cents): void {
  const f = world.finance[clubId];
  if (f) f.budget = { ...f.budget, transfers: cents(f.budget.transfers + roundTo(fee * SALE_REINVESTMENT, 100_000)) };
}

/**
 * Activité quotidienne des clubs gérés par l'IA pendant les fenêtres. Les offres visant le club du
 * joueur humain ne sont jamais exécutées ici : elles sont renvoyées pour décision.
 */
/**
 * Effet de la liste des transferts sur l'intérêt des clubs étrangers. Hypothèse de jeu, sans source
 * chiffrée : un joueur proposé par son club reçoit trois fois plus de sollicitations, à un prix sans prime.
 */
export const LISTED_INTEREST = 3;

/**
 * Attrait d'un club pour les acheteurs étrangers, tiré de ses comptes publiés : ses « autres produits
 * d'exploitation » (code 74, surtout des plus-values de transferts) rapportés à la moyenne des clubs
 * publiés, borné entre 0,3 et 3. Un club sans comptes publiés reste à 1. Ainsi Genk, Union ou Antwerp,
 * qui vivent de leurs ventes dans la réalité, reçoivent autant de sollicitations que dans leurs comptes.
 */
const CODE74 = Object.values(PUBLISHED_ACCOUNTS).map((a) => a.otherOperatingIncome).filter((x): x is number => typeof x === 'number' && x > 0);
const CODE74_MEAN = CODE74.reduce((a, b) => a + b, 0) / Math.max(1, CODE74.length);
export function sellingWeight(clubId: string): number {
  const x = PUBLISHED_ACCOUNTS[clubId]?.otherOperatingIncome;
  // Comptes publiés sans produits de transferts (club promu, petit club) : peu de sollicitations, pas la moyenne.
  if (typeof x !== 'number' || x <= 0) return PUBLISHED_ACCOUNTS[clubId] ? 0.3 : 1;
  return Math.max(0.3, Math.min(3, x / CODE74_MEAN));
}

/**
 * Reprise 0.67 · lot 5 : intérêt des acheteurs étrangers pour les joueurs d'un club, par joueur.
 *
 * Cause de l'écart mesuré (Antwerp, OHL, Genk, Cercle sous leurs ventes réelles) : `sellingWeight` mesure les
 * ventes réelles en valeur absolue, alors que la probabilité s'applique joueur par joueur. Un grand club cumulait
 * donc un poids élevé et beaucoup de joueurs cotés ; un petit club qui vit de ses ventes cumulait l'inverse.
 * Le poids retenu est le taux de rotation réel de l'effectif : ventes publiées (codes 74 et non récurrents) rapportées à la valeur
 * de l'effectif au départ de la partie, divisé par la moyenne des clubs publiés, borné entre 0,3 et 3.
 * Calculé une fois, au premier mercato, et gardé dans la sauvegarde.
 */
export function foreignInterestWeight(world: World, clubId: string): number {
  if (!world.foreignWeights) {
    const rot: Record<string, number> = {};
    for (const club of Object.values(world.clubs)) {
      const acc = PUBLISHED_ACCOUNTS[club.id];
      // Produits de transferts publiés : autres produits d'exploitation (code 74) et produits non récurrents.
      const x = (acc?.otherOperatingIncome ?? 0) + (acc?.nonRecurringIncome ?? 0);
      if (x <= 0) continue;
      const squad = club.playerIds.reduce((t, id) => t + valueOf(world, world.players[id]!), 0);
      if (squad > 0) rot[club.id] = x / squad;
    }
    const vals = Object.values(rot);
    const mean = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
    world.foreignWeights = Object.fromEntries(Object.entries(rot).map(([k, v]) => [k, Math.round(Math.max(0.3, Math.min(3, v / mean)) * 100) / 100]));
  }
  const w = world.foreignWeights[clubId];
  if (w !== undefined) return w;
  return PUBLISHED_ACCOUNTS[clubId] ? 0.3 : 1;
}

/**
 * Part de la demande étrangère de la fenêtre déjà disponible : les acheteurs ne dépensent pas tout la première
 * semaine. 30 % à l'ouverture, puis le reste au fil de la fenêtre (règle du jeu ; en Belgique, une bonne part des
 * ventes d'été se conclut en août).
 */
function paceShare(date: IsoDate): number {
  const w = currentWindow(date);
  if (!w) return 1;
  const len = daysBetween(`2026-${w[0]}`, `2026-${w[1]}`) || 1;
  return Math.min(1, 0.3 + 0.7 * Math.max(0, windowDay(date)) / len);
}

export function aiMarketDaily(world: World, humanClubId: string | null): IncomingOffer[] {
  const today = world.currentDate;
  const offers: IncomingOffer[] = [];
  if (!isWindowOpen(today)) return offers;
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'market', today));
  const clubs = Object.values(world.clubs).filter((c) => isSimulatedClub(world, c)).sort((a, b) => a.id.localeCompare(b.id));
  const monday = new Date(`${today}T00:00:00Z`).getUTCDay() === 1;

  // 0. Un club de l'ordinateur à court d'argent (trésorerie et enveloppe de l'actionnaire réunies) met en
  //    vente ses joueurs les plus cotés, comme le font les clubs belges qui vivent de leurs ventes.
  if (monday) {
    for (const club of clubs) {
      if (club.id === humanClubId || club.reserveOf) continue;
      const f = world.finance[club.id]!;
      // D'ici au 30 juin, la trésorerie et l'apport possible de l'actionnaire ne couvriront pas les charges : il faut vendre.
      const short = aiCashForecast(world, club.id) < -overdraftTolerance(f);
      const listed = club.playerIds.filter((id) => world.players[id]!.transferListed).length;
      if (short) setClubModel(world, club.id, 'vendeur', 'crise de trésorerie : il faut vendre');
      // Lot 5 : un club vendeur ou formateur propose chaque été ses meilleurs éléments de moins de 26 ans.
      const summer = windowKey(today).key.endsWith('ete');
      if (!short && summer && isSellingModel(world, club.id) && listed === 0) {
        const young = club.playerIds.map((id) => world.players[id]!).filter((p) => !p.loan && ageAt(p.birthDate, today) <= 25 && valueOf(world, p) / MARKET_VALUE_SCALE >= u(50_000_000)).sort((a, b) => valueOf(world, b) - valueOf(world, a) || a.id.localeCompare(b.id));
        for (const p of young.slice(0, 1)) p.transferListed = true;
      }
      if (!short || listed >= 3) continue;
      const best = club.playerIds.map((id) => world.players[id]!).filter((p) => !p.transferListed && !p.loan).sort((a, b) => valueOf(world, b) - valueOf(world, a) || a.id.localeCompare(b.id));
      for (const p of best.slice(0, 3 - listed)) p.transferListed = true;
    }
  }

  // 1. Les clubs étrangers viennent chercher les meilleurs éléments (le lundi).
  if (monday) {
    const win = windowKey(today);
    if (world.foreignSales?.window !== win.key) world.foreignSales = { window: win.key, total: cents(0) };
    // Ordre tiré au sort : le plafond ne favorise pas les premiers clubs de la liste.
    for (const club of rng.shuffle([...clubs])) {
      for (const id of [...club.playerIds]) {
        const p = world.players[id]!;
        if (p.loan) continue; // joueur prêté : son club d'accueil ne peut pas le vendre
        const v = valueOf(world, p);
        // Les acheteurs étrangers visent les joueurs les plus cotés (seuil et intérêt exprimés à l'échelle du jeu).
        const vRef = v / MARKET_VALUE_SCALE;
        // Lot 5 : les acheteurs étrangers prospectent plus bas dans les clubs connus pour revendre (vendeurs, formateurs).
        const model = clubModelOf(world, club.id).model;
        const selling = model === 'vendeur' || model === 'formateur';
        if (vRef < u(p.transferListed || selling ? 50_000_000 : 150_000_000)) continue;
        const age = ageAt(p.birthDate, today);
        // Un joueur placé sur la liste des transferts est proposé activement aux clubs étrangers.
        const pr = foreignInterestWeight(world, club.id) * (p.transferListed ? LISTED_INTEREST : 1) * FOREIGN_INTEREST * (0.025 + (age <= 23 && p.potential >= 15 ? 0.03 : 0) + Math.max(0, Math.min(0.04, (vRef - u(150_000_000)) / u(3_000_000_000))));
        if (!rng.chance(pr)) continue;
        // Un vendeur déclaré négocie en position de faiblesse : l'offre part de la valeur, sans prime.
        const fee = roundEuros((v / 100) * (p.transferListed ? 0.85 + rng.next() * 0.35 : 1.05 + rng.next() * 0.55), 50_000);
        if (world.foreignSales!.total + fee > win.cap * paceShare(today)) continue;
        const buyer = rng.pick(FOREIGN_BUYERS);
        if (club.id === humanClubId) offers.push({ playerId: p.id, buyerClubId: null, buyerLabel: buyer, fee });
        else if (p.transferListed || fee >= askingFee(world, p) * (selling ? 0.8 : model === 'acheteur' ? 1.05 : 0.95) || (age >= 28 && model !== 'acheteur')) {
          executeTransfer(world, { playerId: p.id, toClubId: null, fee, wageMonthly: cents(0), years: 0, abroadBuyer: buyer });
          reinvest(world, club.id, fee);
        }
      }
    }
  }

  // 2. Achats des clubs IA selon leurs besoins et leur budget.
  for (const club of clubs) {
    if (club.id === humanClubId || club.reserveOf || !rng.chance(clubModelOf(world, club.id).model === 'acheteur' ? 0.3 : 0.2)) continue;
    const f = world.finance[club.id]!;
    const budgetLeft = f.budget.transfers - f.transferSpent;
    // Un club qui a les moyens cherche à monter en gamme, pas seulement à boucher les trous.
    const ambition = budgetLeft > u(800_000_000) ? 1.5 : budgetLeft > u(300_000_000) ? 1 : budgetLeft > u(100_000_000) ? 0.5 : 0;
    const need = club.playerIds.length >= 26 ? null : weakestNeed(world, club, ambition);
    if (!need) continue;
    const wageRoom = f.budget.wagesMonthly * 1.1 - playerWageBill(world, club);
    const pool = Object.values(world.players).filter((p) => {
      if (p.left || p.loan || p.position !== need.position || p.clubId === club.id) return false;
      if (playerAbility(p) < need.minAbility) return false;
      if (p.clubId && !p.transferListed && world.clubs[p.clubId]!.reputation >= club.reputation - 3) return false;
      return true;
    });
    pool.sort((a, b) => valueOf(world, a) - valueOf(world, b) || a.id.localeCompare(b.id));
    for (const p of pool.slice(0, 6)) {
      const fee = askingFee(world, p);
      const wage = wageDemand(world, p, club);
      if (fee > budgetLeft || wage > wageRoom) continue;
      if (p.clubId === humanClubId) {
        offers.push({ playerId: p.id, buyerClubId: club.id, buyerLabel: club.name, fee: roundEuros((valueOf(world, p) / 100) * (0.95 + rng.next() * 0.35), 10_000) });
        break;
      }
      if (!rng.chance(sellerAcceptance(world, p, fee))) continue;
      const years = ageAt(p.birthDate, today) >= 30 ? 1 : rng.weighted([2, 3, 4], [3, 4, 2]);
      if (!rng.chance(playerAcceptance(world, p, club, wage, years))) continue;
      const sellerId = p.clubId;
      executeTransfer(world, { playerId: p.id, toClubId: club.id, fee, wageMonthly: wage, years });
      if (sellerId) reinvest(world, sellerId, fee);
      break;
    }
  }

  // 3. Effectif trop court : un joueur libre ou un jeune complète le groupe.
  for (const club of clubs) {
    if (club.id === humanClubId || club.reserveOf || club.playerIds.length >= 20) continue;
    const need = weakestNeed(world, club) ?? { position: rng.pick(ALL_POSITIONS), minAbility: 0 };
    const free = freeAgents(world).filter((p) => p.position === need.position).sort((a, b) => playerAbility(b) - playerAbility(a) || a.id.localeCompare(b.id))[0];
    if (free) executeTransfer(world, { playerId: free.id, toClubId: club.id, fee: cents(0), wageMonthly: wageDemand(world, free, club), years: 1 });
  }

  // 4. Effectif pléthorique : le moins utile est libéré.
  for (const club of clubs) {
    if (club.id === humanClubId || club.playerIds.length <= 27) continue;
    const worst = club.playerIds.map((id) => world.players[id]!).filter((p) => !p.loan).sort((a, b) => playerAbility(a) - playerAbility(b))[0];
    if (worst) releasePlayer(world, worst.id);
  }
  return offers;
}

/**
 * Fin de saison (1er juillet) : contrats échus. L'IA prolonge les joueurs utiles ; les autres
 * deviennent libres. Pour le club humain, un contrat échu non prolongé libère le joueur.
 * Les jeunes sortis du centre de formation reçoivent leur premier contrat.
 */
export function contractsRollover(world: World, humanClubId: string | null): { leftHuman: string[] } {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'contracts-rollover', world.seasonYear));
  const today = world.currentDate;
  const leftHuman: string[] = [];
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    const level = targetLevelForReputation(club.reputation);
    for (const id of [...club.playerIds]) {
      const p = world.players[id]!;
      if (!p.contract) {
        p.contract = { wageMonthly: wageFor(world, p, club), end: `${world.seasonYear + 3}-06-30` };
        continue;
      }
      if (p.contract.end >= today) continue;
      const f = world.finance[club.id];
      const keep = club.id !== humanClubId && playerAbility(p) >= level - 1.8 && ageAt(p.birthDate, today) <= 33 && rng.chance(0.75);
      if (keep) {
        p.contract = { wageMonthly: wageFor(world, p, club), end: `${world.seasonYear + rng.weighted([1, 2, 3], [3, 4, 2])}-06-30` };
        continue;
      }
      if (club.id === humanClubId) leftHuman.push(`${p.firstName} ${p.lastName}`);
      if (f) writeOffRegistration(world, club.id, f, p.id, `Dépréciation : fin de contrat de ${p.firstName} ${p.lastName}`);
      club.playerIds = club.playerIds.filter((x) => x !== p.id);
      p.clubId = null;
      p.contract = null;
    }
  }
  // Les libres de plus d'un an disparaissent du marché.
  for (const p of freeAgents(world)) if (ageAt(p.birthDate, today) >= 32 || rng.chance(0.3)) p.left = 'fin de carrière';
  return { leftHuman };
}

/** Premier contrat (trois ans) des joueurs d'un club encore sans contrat, comme les jeunes promus. */
export function signUnsignedPlayers(world: World): void {
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    for (const id of club.playerIds) {
      const p = world.players[id]!;
      if (!p.contract) p.contract = { wageMonthly: wageFor(world, p, club), end: `${world.seasonYear + 3}-06-30` };
    }
  }
}

/**
 * Intersaison : les joueurs d'une équipe U23 qui atteignent 23 ans la quittent. Les meilleurs
 * rejoignent le noyau A du club parent, les autres deviennent libres.
 */
export function graduateReserves(world: World): void {
  const today = world.currentDate;
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    const parent = club.reserveOf ? world.clubs[club.reserveOf] : undefined;
    if (!club.reserveOf) continue;
    for (const id of [...club.playerIds]) {
      const p = world.players[id]!;
      if (ageAt(p.birthDate, today) < 23) continue;
      club.playerIds = club.playerIds.filter((x) => x !== id);
      if (parent && parent.playerIds.length < 26 && playerAbility(p) >= targetLevelForReputation(parent.reputation) - 2) {
        parent.playerIds.push(id);
        p.clubId = parent.id;
        if (p.contract) p.contract = { ...p.contract, wageMonthly: wageFor(world, p, parent) };
      } else {
        p.clubId = null;
        p.contract = null;
      }
    }
  }
}

export { divisionLevel };
