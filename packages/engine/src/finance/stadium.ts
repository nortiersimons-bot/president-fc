/**
 * Stade : projets de tribune ou de nouveau stade, avec permis, recours, travaux, financement et ouverture.
 *
 * - Les projets réels dont le coût et la date sont publiés sont simulés pour tous les clubs (Club Brugge :
 *   nouveau stade de 40 116 places, 200 M€ de fonds propres, ouverture en 2029-30).
 * - Le président peut lancer son propre projet. Coûts par place et durées : chantiers belges réels
 *   (world/stadiumData.ts). Probabilités de refus et de recours : estimations du jeu, affichées comme telles.
 * - Comptabilité : l'argent investi sort de la caisse et devient un actif (installations), amorti sur
 *   30 ans à partir de l'ouverture ; un emprunt bancaire entre en caisse au début des travaux.
 */
import { frDate, step, u } from '../world/context.ts';
import { cents, formatEuros, type Cents } from '../money.ts';
import { COMMUNE_SHARE, COST_PER_SEAT, REAL_STADIUMS_2026, STADIUM_DURATIONS } from '../world/stadiumData.ts';
import type { Club, IsoDate, World } from '../world/types.ts';
import { annuity, record, type ClubFinance } from './ledger.ts';

export type StadiumProjectKind = 'stand' | 'new';
export type StadiumPhase = 'permit' | 'appeal' | 'works' | 'done' | 'refused' | 'abandoned';

export const PHASE_LABEL: Record<StadiumPhase, string> = {
  permit: 'Demande de permis',
  appeal: 'Recours de riverains',
  works: 'Travaux',
  done: 'Ouvert',
  refused: 'Permis refusé',
  abandoned: 'Abandonné',
};

export interface StadiumProject {
  id: string;
  kind: StadiumProjectKind;
  label: string;
  /** Projet réel repris des sources (sinon : projet du président). */
  real: boolean;
  source: string | null;
  capacityBefore: number;
  newCapacity: number;
  /** Places retirées pendant les travaux (tribune reconstruite). */
  closedDuringWorks: number;
  costEuros: number;
  communeEuros: number;
  loanEuros: number;
  paidEuros: number;
  phase: StadiumPhase;
  /** Date de la prochaine étape (décision de permis ou de recours, ouverture pendant les travaux). */
  nextDate: IsoDate;
  worksStart: IsoDate | null;
  opening: IsoDate | null;
  worksMonths: number;
  log: { date: IsoDate; text: string }[];
}

export interface StadiumState {
  projects: StadiumProject[];
  /** Valeur nette des installations construites par le club (amortie sur 30 ans), en centimes. */
  asset: Cents;
  /** Amortissement mensuel en cours, en centimes. */
  monthlyDepreciation: Cents;
  /** Dernier mois traité (AAAA-MM), pour ne jamais compter deux fois un mois. */
  lastMonth?: string;
  /** Remplissage des saisons passées (championnat et coupe à domicile). */
  occupancyHistory?: Occupancy[];
}

/** Remplissage du stade sur une saison, calculé à partir des matchs joués à domicile. */
export interface Occupancy {
  season: string;
  matches: number;
  capacity: number;
  average: number;
  /** Taux de remplissage moyen, en %. */
  fillPct: number;
  /** Matchs à guichets fermés : plus aucun billet à vendre (les places d'abonnés absents ne sont pas revendues). */
  soldOut: number;
  /** Demandes non servies en moyenne par match, faute de place. */
  turnedAwayAvg: number;
  seasonTicketHolders: number;
  /** Recette de billetterie perdue sur la saison faute de place, estimée au prix moyen d'une place, en euros. */
  lostGateEuros: number;
}

export function occupancyOf(
  fixtures: { homeId: string; attendance?: number; turnedAway?: number; result?: unknown }[],
  clubId: string, capacity: number, seasonTicketHolders: number, matchdayPriceCents: number, season: string,
): Occupancy {
  const home = fixtures.filter((x) => x.homeId === clubId && x.result && x.attendance !== undefined);
  const n = home.length;
  const total = home.reduce((a, x) => a + x.attendance!, 0);
  const away = home.reduce((a, x) => a + (x.turnedAway ?? 0), 0);
  const average = n ? Math.round(total / n) : 0;
  return {
    season, matches: n, capacity, average,
    fillPct: n && capacity ? Math.round((average / capacity) * 1000) / 10 : 0,
    soldOut: home.filter((x) => (x.turnedAway ?? 0) >= 50 || x.attendance! >= capacity * 0.98).length,
    turnedAwayAvg: n ? Math.round(away / n) : 0,
    seasonTicketHolders,
    lostGateEuros: Math.round((away * matchdayPriceCents) / 100),
  };
}

/** Estimations du jeu (aucune statistique publiée) : refus de permis, recours, annulation. */
export const PERMIT_ODDS = {
  refuse: 0.1,
  appeal: { stand: 0.2, new: 0.4 },
  appealMonths: 12,
  annul: 0.15,
  method: 'Estimations du jeu : 10 % de refus, recours dans 20 % (tribune) ou 40 % (nouveau stade) des cas, annulation dans 15 % des recours. Trois projets récents ont connu des recours (Bruges, Union, Saint-Trond).',
};

/** Places fermées pendant la reconstruction d'une tribune : 15 % de la capacité (estimation). */
const CLOSED_SHARE = 0.15;
const DEPRECIATION_YEARS = 30;

function hashChance(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

const addMonths = (d: IsoDate, m: number): IsoDate => {
  const y = Number(d.slice(0, 4)), mo = Number(d.slice(5, 7)) - 1 + m;
  return `${y + Math.floor(mo / 12)}-${String((mo % 12) + 1).padStart(2, '0')}-01`;
};
const fr = (d: IsoDate) => frDate(d);

export function stadiumOf(f: ClubFinance): StadiumState {
  return (f.stadium ??= { projects: [], asset: cents(0), monthlyDepreciation: cents(0) });
}

/** Coût estimé d'un projet, en euros, d'après les chantiers belges réels. */
export function estimateCost(kind: StadiumProjectKind, seats: number): { euros: number; perSeat: number; method: string } {
  // Coûts belges en euros, exprimés dans la devise des comptes (3D).
  if (kind === 'stand') { const ps = Math.round(u(COST_PER_SEAT.stand.euros)); return { euros: seats * ps, perSeat: ps, method: COST_PER_SEAT.stand.source }; }
  const { newSmall: a, newLarge: b } = COST_PER_SEAT;
  const t = Math.min(1, Math.max(0, (seats - a.seats) / (b.seats - a.seats)));
  const perSeat = Math.round(u(a.euros + (b.euros - a.euros) * t));
  return { euros: seats * perSeat, perSeat, method: `Interpolation entre ${a.source} et ${b.source}` };
}

export function worksMonthsFor(kind: StadiumProjectKind, seats: number): number {
  if (kind === 'stand') return STADIUM_DURATIONS.standMonths;
  const t = Math.min(1, Math.max(0, (seats - 8_000) / 32_000));
  return Math.round(STADIUM_DURATIONS.newSmallWorksMonths + (STADIUM_DURATIONS.newLargeWorksMonths - STADIUM_DURATIONS.newSmallWorksMonths) * t);
}

/** Projets réels publiés (coût, dates) : mis en place à la création du monde. */
export function initRealStadiumProjects(world: World): void {
  for (const [clubId, info] of Object.entries(REAL_STADIUMS_2026)) {
    const club = world.clubs[clubId];
    const f = world.finance[clubId];
    if (!club || !f) continue;
    for (const p of info.projects) {
      if (!p.simulated) continue;
      const st = stadiumOf(f);
      if (st.projects.some((x) => x.real)) continue;
      const s = p.simulated;
      const months = Math.round((Date.parse(s.opening) - Date.parse(s.worksStart)) / (30.44 * 86_400_000));
      st.projects.push({
        id: `stadium-${clubId}-real`,
        kind: 'new',
        label: p.label,
        real: true,
        source: `${p.source}. Financement : ${s.financing}`,
        capacityBefore: club.stadiumCapacity,
        newCapacity: s.newCapacity,
        closedDuringWorks: 0,
        costEuros: s.costEuros,
        communeEuros: 0,
        loanEuros: 0,
        paidEuros: 0,
        phase: 'works',
        nextDate: s.opening,
        worksStart: s.worksStart,
        opening: s.opening,
        worksMonths: months,
        log: [{ date: world.currentDate, text: p.status }],
      });
    }
  }
}

export interface ProjectRequest {
  kind: StadiumProjectKind;
  /** Tribune : places ajoutées ; nouveau stade : capacité totale. */
  seats: number;
  /** Part du coût restant financée par emprunt bancaire (0 à 0,7). */
  loanShare: number;
  /** Demander à la commune de financer les abords. */
  askCommune: boolean;
}

/** Taux d'un emprunt du club : celui de sa dette publiée, sinon 5 % (estimation). */
export function loanRate(f: ClubFinance): number {
  return f.loans?.[0]?.rate ?? 0.05;
}

/** Lance un projet du président. Renvoie le projet ou une erreur lisible. */
export function launchProject(world: World, club: Club, f: ClubFinance, req: ProjectRequest): StadiumProject {
  const st = stadiumOf(f);
  if (st.projects.some((p) => p.phase === 'permit' || p.phase === 'appeal' || p.phase === 'works')) throw new Error('Un projet de stade est déjà en cours');
  const seats = Math.round(req.seats / 100) * 100;
  if (req.kind === 'stand' && (seats < 500 || seats > 9_000)) throw new Error('Une tribune ajoute entre 500 et 9 000 places');
  if (req.kind === 'new' && (seats < 8_000 || seats > 50_000)) throw new Error('Un nouveau stade compte entre 8 000 et 50 000 places');
  if (req.kind === 'new' && seats <= club.stadiumCapacity) throw new Error('Le nouveau stade doit être plus grand que l’actuel');
  const today = world.currentDate;
  const cost = estimateCost(req.kind, seats);
  const id = `stadium-${club.id}-${today}`;
  const commune = req.askCommune && hashChance(`${id}-commune`) < 0.6 ? Math.round((cost.euros * COMMUNE_SHARE.pct) / 100) : 0;
  const loan = Math.round((cost.euros - commune) * Math.min(0.7, Math.max(0, req.loanShare)));
  const newCapacity = req.kind === 'stand' ? club.stadiumCapacity + seats : seats;
  const months = worksMonthsFor(req.kind, seats);
  const project: StadiumProject = {
    id,
    kind: req.kind,
    label: req.kind === 'stand' ? `Nouvelle tribune (+${seats.toLocaleString('fr-BE')} places)` : `Nouveau stade de ${seats.toLocaleString('fr-BE')} places`,
    real: false,
    source: null,
    capacityBefore: club.stadiumCapacity,
    newCapacity,
    closedDuringWorks: req.kind === 'stand' ? Math.round(club.stadiumCapacity * CLOSED_SHARE) : 0,
    costEuros: cost.euros,
    communeEuros: commune,
    loanEuros: loan,
    paidEuros: 0,
    phase: 'permit',
    nextDate: addMonths(today, STADIUM_DURATIONS.permitMonths),
    worksStart: null,
    opening: null,
    worksMonths: months,
    log: [],
  };
  const communeText = !req.askCommune ? 'Pas de demande à la commune.' : commune > 0
    ? `La commune accepte de financer les abords : ${formatEuros(cents(commune * 100))} (${COMMUNE_SHARE.pct} %, comme à La Louvière).`
    : 'La commune refuse de participer au financement.';
  project.log.push({ date: today, text: `Projet lancé : coût estimé ${formatEuros(cents(cost.euros * 100))} (${formatEuros(cents(cost.perSeat * 100))} par place, ${cost.method}). ${communeText} Demande de permis déposée ; décision attendue vers le ${fr(project.nextDate)}.` });
  st.projects.push(project);
  return project;
}

/** Abandon d'un projet qui n'est pas encore en travaux. */
export function abandonProject(world: World, f: ClubFinance, id: string): void {
  const p = stadiumOf(f).projects.find((x) => x.id === id);
  if (!p || (p.phase !== 'permit' && p.phase !== 'appeal')) throw new Error('Ce projet ne peut plus être abandonné');
  p.phase = 'abandoned';
  p.log.push({ date: world.currentDate, text: 'Projet abandonné par le président.' });
}

function startWorks(world: World, club: Club, f: ClubFinance, p: StadiumProject, today: IsoDate): void {
  p.phase = 'works';
  p.worksStart = today;
  p.opening = addMonths(today, p.worksMonths);
  // Ouverture au début d'une saison si les travaux finissent entre avril et juin (pratique courante).
  p.nextDate = p.opening;
  club.stadiumCapacity = Math.max(0, club.stadiumCapacity - p.closedDuringWorks);
  if (p.loanEuros > 0) {
    const rate = loanRate(f);
    const amount = cents(p.loanEuros * 100);
    f.loans ??= [];
    f.loans.push({ id: `loan-${p.id}`, label: `Emprunt stade (${p.label})`, outstanding: amount, rate, monthlyPayment: cents(Math.round(annuity(amount, rate, 240) / 100) * 100), startDate: today });
    record(world, club.id, { date: today, category: 'loan', cash: amount, pnl: cents(0), label: `Emprunt bancaire pour le stade (20 ans, ${(rate * 100).toLocaleString('fr-BE')} %)` });
  }
  p.log.push({ date: today, text: `Début des travaux${p.closedDuringWorks ? ` : ${p.closedDuringWorks.toLocaleString('fr-BE')} places fermées pendant le chantier` : ''} ; ouverture prévue le ${fr(p.opening)}.${p.loanEuros ? ` Emprunt de ${formatEuros(cents(p.loanEuros * 100))} versé.` : ''}` });
}

/**
 * Projet réel : la source annonce des fonds propres sans détailler le montage. Quand la caisse ne suffit
 * pas, le jeu finance le mois de travaux par un emprunt bancaire sur 20 ans (estimation, signalée).
 */
function coverWithLoan(world: World, club: Club, f: ClubFinance, p: StadiumProject, payEuros: number, today: IsoDate): void {
  const short = payEuros * 100 - Math.max(0, f.cash);
  if (short <= 0) return;
  const amount = cents(Math.ceil(short / step(100_000)) * step(100_000));
  const rate = loanRate(f);
  f.loans ??= [];
  let loan = f.loans.find((l) => l.id === `loan-${p.id}`);
  if (!loan) {
    loan = { id: `loan-${p.id}`, label: `Emprunt stade (${p.label}) — montage estimé`, outstanding: cents(0), rate, monthlyPayment: cents(0), startDate: today };
    f.loans.push(loan);
  }
  loan.outstanding = cents(loan.outstanding + amount);
  loan.monthlyPayment = cents(Math.round(annuity(loan.outstanding, loan.rate, 240) / 100) * 100);
  p.loanEuros += amount / 100;
  record(world, club.id, { date: today, category: 'loan', cash: amount, pnl: cents(0), label: 'Emprunt bancaire pour les travaux du stade (montage estimé)' });
}

/**
 * Étapes du mois (le 1er) : décisions de permis et de recours, paiements des travaux, ouverture,
 * amortissement des installations.
 */
export function stadiumMonthly(world: World, club: Club, f: ClubFinance, today: IsoDate): void {
  const st = f.stadium;
  if (!st || st.lastMonth === today.slice(0, 7)) return;
  st.lastMonth = today.slice(0, 7);
  for (const p of st.projects) {
    if ((p.phase === 'permit' || p.phase === 'appeal') && today >= p.nextDate) {
      const roll = hashChance(`${p.id}-${p.phase}`);
      if (p.phase === 'permit' && roll < PERMIT_ODDS.refuse) {
        p.phase = 'refused';
        p.log.push({ date: today, text: 'Permis refusé par les autorités. Le projet s’arrête.' });
      } else if (p.phase === 'permit' && roll < PERMIT_ODDS.refuse + PERMIT_ODDS.appeal[p.kind]) {
        p.phase = 'appeal';
        p.nextDate = addMonths(today, PERMIT_ODDS.appealMonths);
        p.log.push({ date: today, text: `Permis accordé, mais des riverains introduisent un recours. Décision attendue vers le ${fr(p.nextDate)}.` });
      } else if (p.phase === 'appeal' && roll < PERMIT_ODDS.annul) {
        p.phase = 'refused';
        p.log.push({ date: today, text: 'Le recours aboutit : le permis est annulé. Le projet s’arrête.' });
      } else {
        p.log.push({ date: today, text: p.phase === 'appeal' ? 'Le recours est rejeté.' : 'Permis accordé.' });
        startWorks(world, club, f, p, today);
      }
      continue;
    }
    if (p.phase !== 'works' || !p.worksStart || today < p.worksStart) continue;
    // Paiement mensuel des travaux (part du club, la commune payant les abords directement).
    const clubCost = p.costEuros - p.communeEuros;
    const monthly = Math.ceil(clubCost / Math.max(1, p.worksMonths));
    const pay = Math.min(monthly, clubCost - p.paidEuros);
    if (pay > 0 && today < (p.opening ?? today)) {
      if (p.real) coverWithLoan(world, club, f, p, pay, today);
      p.paidEuros += pay;
      record(world, club.id, { date: today, category: 'investment', cash: cents(-pay * 100), pnl: cents(0), label: `Travaux du stade : ${p.label}` });
      f.otherNetAssets = cents((f.otherNetAssets ?? 0) + pay * 100);
      st.asset = cents(st.asset + pay * 100);
    }
    if (p.opening && today >= p.opening) {
      // Solde éventuel des travaux à l'ouverture.
      const rest = clubCost - p.paidEuros;
      if (rest > 0) {
        p.paidEuros += rest;
        record(world, club.id, { date: today, category: 'investment', cash: cents(-rest * 100), pnl: cents(0), label: `Solde des travaux : ${p.label}` });
        f.otherNetAssets = cents((f.otherNetAssets ?? 0) + rest * 100);
        st.asset = cents(st.asset + rest * 100);
      }
      p.phase = 'done';
      club.stadiumCapacity = p.newCapacity;
      st.monthlyDepreciation = cents(Math.round(st.asset / (DEPRECIATION_YEARS * 12)));
      p.log.push({ date: today, text: `Ouverture : ${p.newCapacity.toLocaleString('fr-BE')} places. Coût pour le club : ${formatEuros(cents(clubCost * 100))}.` });
    }
  }
  if (st.monthlyDepreciation > 0 && st.asset > 0) {
    const d = cents(Math.min(st.asset, st.monthlyDepreciation));
    st.asset = cents(st.asset - d);
    f.otherNetAssets = cents((f.otherNetAssets ?? 0) - d);
    record(world, club.id, { date: today, category: 'amortization', cash: cents(0), pnl: cents(-d), label: 'Amortissement du stade' });
  }
}

/** Infos réelles sur le stade d'un club (propriétaire, pelouse, projets publiés). */
export function realStadiumInfo(clubId: string) {
  return REAL_STADIUMS_2026[clubId];
}

