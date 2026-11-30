/**
 * Reconstruction · Lot E : un monde qui vit sans le président.
 *
 * - Rachats de clubs de l'ordinateur. Fréquence calée sur le réel : une dizaine d'opérations en cinq ans pour une
 *   trentaine de clubs professionnels belges (2021-2026, voir shareholding.ts), soit environ deux par an. Les clubs
 *   en difficulté sont plus souvent repris (RWDM, Lommel, Beerschot : repreneurs arrivés en période de pertes).
 *   Le repreneur est décrit par son type, jamais nommé. Ses moyens sont une règle du jeu : un repreneur ambitieux
 *   multiplie le budget de recrutement pendant trois saisons, un groupe multiclub moins, un entrepreneur local peu.
 * - Un rival direct racheté par un repreneur ambitieux ouvre un dossier pour le président.
 * - Ce qui bouge dans la division est inscrit au journal : changements d'entraîneur, départs des meilleurs joueurs.
 */
import type { Career } from '../career.ts';
import { react } from '../agents.ts';
import { requestFunding } from '../board.ts';
import { leagueSituation } from '../competition/season.ts';
import { applyImage } from '../finance/image.ts';
import { balanceSheet, record } from '../finance/ledger.ts';
import { aiCashForecast } from '../finance/ownerFunding.ts';
import { divisionLevel, isSimulatedClub, playerWageBill } from '../finance/setup.ts';
import { imageOf } from '../imagePresident.ts';
import { cents, formatEuros } from '../money.ts';
import { isOwnerMode } from '../owner.ts';
import { isDerby } from '../press.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { staffOf } from '../staff/president.ts';
import { ROLE_LABEL, type StaffRole } from '../staff/staff.ts';
import { valueOf } from '../transfer/market.ts';
import { setClubModel } from '../clubModels.ts';
import { roundTo, u } from '../world/context.ts';
import type { Club, World } from '../world/types.ts';
import { journalRecord, priorFacts, schedule, simAddDays, simOf, type DossierActor, type EffectNote } from './core.ts';
import type { Detector, Draft } from './detectors.ts';

type Takeover = NonNullable<World['takeovers']>[number];

/** Rachats par an dans le football professionnel belge (ordre de grandeur réel 2021-2026). */
export const TAKEOVERS_PER_YEAR = 2;
/** Années sans nouveau rachat pour un club qui vient d'être repris (règle du jeu). */
const QUIET_YEARS = 3;

const PROFILES: Record<Takeover['profile'], { buyers: string[]; factor: number; injection: number; envelope: number; text: string }> = {
  ambitieux: { buyers: ['un fonds d’investissement américain', 'un investisseur du Golfe'], factor: 3, injection: 15_000_000, envelope: 20_000_000, text: 'Le nouveau propriétaire veut jouer les premiers rôles et met les moyens.' },
  multiclub: { buyers: ['un groupe multiclub'], factor: 1.6, injection: 6_000_000, envelope: 8_000_000, text: 'Le club devient un maillon d’un groupe : recrutement en réseau, joueurs qui circulent.' },
  prudent: { buyers: ['un entrepreneur belge', 'un consortium d’entrepreneurs locaux'], factor: 1.15, injection: 3_000_000, envelope: 3_000_000, text: 'Le repreneur assainit d’abord les comptes.' },
};

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

function actor(c: Career, role: StaffRole, optionId: string, argument: string, confidence: number): DossierActor | null {
  const s = staffOf(c, role);
  if (!s) return null;
  const agent = role === 'DS' || role === 'DAF' || role === 'COACH' ? role : undefined;
  return { who: `${s.firstName} ${s.lastName}`, role: ROLE_LABEL[role], optionId, argument, confidence: Math.round(clamp(confidence)), ...(agent ? { agent } : {}) };
}

function addYears(d: string, n: number): string {
  return `${Number(d.slice(0, 4)) + n}${d.slice(4)}`;
}

/** Repreneur actif d'un club (rachat de moins de trois saisons), s'il y en a un. */
export function activeTakeover(world: World, clubId: string): Takeover | undefined {
  return (world.takeovers ?? []).filter((t) => t.clubId === clubId && t.until >= world.currentDate).at(-1);
}

/** Applique les moyens du repreneur au budget de la saison du club. */
function boostBudget(world: World, club: Club, t: Takeover, injectionEuros = 0): void {
  const f = world.finance[club.id]!;
  const left = Math.max(0, f.budget.transfers - f.transferSpent);
  f.budget = {
    transfers: cents(Math.round(f.transferSpent + left * t.budgetFactor + injectionEuros * 100 * 0.6)),
    wagesMonthly: cents(Math.round(Math.max(f.budget.wagesMonthly, playerWageBill(world, club)) * (1 + (t.budgetFactor - 1) * 0.15))),
  };
}

function eligible(c: Career): Club[] {
  const w = c.world;
  return Object.values(w.clubs)
    .filter((cl) => cl.id !== c.clubId && !cl.reserveOf && isSimulatedClub(w, cl))
    .filter((cl) => !(w.takeovers ?? []).some((t) => t.clubId === cl.id && addYears(t.date, QUIET_YEARS) > w.currentDate))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** Le 1er de chaque mois : peut-être un rachat dans le pays. */
function maybeTakeover(c: Career): void {
  const w = c.world;
  if ((w.country ?? 'BEL') !== 'BEL') return; // hors Belgique : fréquences non calées (simulation intermédiaire)
  const rng = Rng.fromSeed(deriveSeed(w.seed, 'takeover', w.currentDate));
  if (!rng.chance(TAKEOVERS_PER_YEAR / 12)) return;
  const pool = eligible(c);
  if (!pool.length) return;
  // Les clubs en difficulté (fonds propres négatifs ou trésorerie qui ne tiendra pas) sont plus souvent repris.
  const weights = pool.map((cl) => {
    const f = w.finance[cl.id]!;
    const distress = balanceSheet(f).equity < 0 || aiCashForecast(w, cl.id) < 0;
    return (distress ? 3 : 1) * (divisionLevel(w, cl) >= 2 ? 1.3 : 1);
  });
  const club = pool[rng.weighted(pool.map((_, i) => i), weights)]!;
  const profile = rng.weighted(['ambitieux', 'multiclub', 'prudent'] as const, [4, 3, 3]);
  const P = PROFILES[profile];
  const scale = divisionLevel(w, club) === 1 ? 1 : 0.4;
  const injection = roundTo(u(P.injection * scale) * 100, 100_000) / 100;
  const t: Takeover = {
    clubId: club.id, date: w.currentDate, buyer: rng.pick(P.buyers), profile,
    injectionEuros: injection, budgetFactor: P.factor, envelopeEuros: roundTo(u(P.envelope * scale) * 100, 100_000) / 100, until: addYears(w.currentDate, QUIET_YEARS),
  };
  (w.takeovers ??= []).push(t);
  setClubModel(w, club.id, profile === 'ambitieux' ? 'acheteur' : profile === 'multiclub' ? 'vendeur' : 'stable', `rachat par ${t.buyer}`);
  record(w, club.id, { date: w.currentDate, category: 'capital', cash: cents(injection * 100), pnl: cents(0), label: `Augmentation de capital du nouveau propriétaire (${t.buyer})` });
  boostBudget(w, club, t, injection);
  t.appliedSeason = c.season.year;
  const me = w.clubs[c.clubId]!;
  const near = club.divisionId === me.divisionId;
  const derby = isDerby(club.id, c.clubId);
  const id = journalRecord(c, {
    kind: 'rachat', title: `${club.name} racheté par ${t.buyer}`, detail: `${P.text} Apport immédiat : ${formatEuros(cents(injection * 100))}.`,
    actors: [club.name], causes: [], systems: ['monde', 'mercato'], effects: [], certainty: 'fait', major: near || derby, by: 'monde',
  });
  if (profile === 'ambitieux' && (derby || (near && Math.abs(club.reputation - me.reputation) <= 15))) {
    const s = simOf(c);
    s.pendingFollowUps = [...(s.pendingFollowUps ?? []), { kind: 'rival-dimension', ref: club.id, cause: id }];
  }
}

/** Le 2 juillet : les budgets de la nouvelle saison (recalculés le 1er) reçoivent les moyens des repreneurs actifs. */
function seasonBoosts(c: Career): void {
  for (const t of c.world.takeovers ?? []) {
    if (t.until < c.world.currentDate || t.appliedSeason === c.season.year) continue;
    const club = c.world.clubs[t.clubId];
    if (!club) continue;
    boostBudget(c.world, club, t);
    t.appliedSeason = c.season.year;
  }
}

/** Faits récents (un an) qui expliquent un mouvement dans un club : son rachat, sa réaction budgétaire à vos succès. */
function clubCauses(c: Career, clubNames: string[]): number[] {
  const from = simAddDays(c.world.currentDate, -365);
  return simOf(c).journal.filter((e) => e.date >= from && (e.kind === 'rachat' || e.kind === 'rival-reaction') && e.actors.some((a) => clubNames.includes(a))).slice(-2).map((e) => e.id);
}

/** Chaque lundi : ce qui a bougé dans la division (entraîneurs, meilleurs joueurs). */
function watchDivision(c: Career): void {
  const s = simOf(c);
  const w = c.world;
  const me = w.clubs[c.clubId]!;
  const clubs = Object.values(w.clubs).filter((cl) => cl.divisionId === me.divisionId && cl.id !== c.clubId).sort((a, b) => a.id.localeCompare(b.id));
  const prev = s.watch;
  const next: NonNullable<typeof s.watch> = { coaches: {}, stars: {} };
  for (const cl of clubs) {
    next.coaches[cl.id] = cl.staffIds.COACH ?? null;
    next.stars[cl.id] = cl.playerIds.map((id) => w.players[id]!).filter((p) => p && !p.left && !p.loan).sort((a, b) => valueOf(w, b) - valueOf(w, a) || a.id.localeCompare(b.id)).slice(0, 2).map((p) => p.id);
    if (!prev) continue;
    const derby = isDerby(cl.id, c.clubId);
    if (prev.coaches[cl.id] !== undefined && prev.coaches[cl.id] !== next.coaches[cl.id]) {
      journalRecord(c, { kind: 'entraineur-ailleurs', title: `${cl.name} change d’entraîneur`, actors: [cl.name], causes: clubCauses(c, [cl.name]), systems: ['monde'], effects: [], certainty: 'fait', major: derby, by: 'monde' });
    }
    for (const pid of prev.stars[cl.id] ?? []) {
      const p = w.players[pid];
      if (!p || p.clubId === cl.id) continue;
      const dest = p.clubId ? w.clubs[p.clubId]?.name ?? 'un autre club' : p.abroadClub ?? 'l’étranger';
      journalRecord(c, { kind: 'transfert-ailleurs', title: `${p.firstName} ${p.lastName} quitte ${cl.name} pour ${dest}`, actors: [cl.name, `${p.firstName} ${p.lastName}`], causes: [...clubCauses(c, [cl.name, dest]), ...priorFacts(c, [`${p.firstName} ${p.lastName}`])].slice(-2), systems: ['monde', 'mercato'], effects: [], certainty: 'fait', major: p.clubId === c.clubId || derby, by: 'monde' });
    }
  }
  s.watch = next;
}

export function worldLifeDaily(c: Career): void {
  const d = c.world.currentDate;
  if (d.slice(8, 10) === '01') maybeTakeover(c);
  if (d.slice(5) >= '07-02' && d.slice(5) <= '07-08') seasonBoosts(c);
  if (new Date(`${d}T12:00:00Z`).getUTCDay() === 1) watchDivision(c);
}

/* ------------------------------------------------------------------ */
/* Dossier : un rival change de dimension                              */
/* ------------------------------------------------------------------ */

const rivalDimension: Detector = {
  kind: 'rival-dimension',
  cooldownDays: 180,
  detect(c) {
    const s = simOf(c);
    const out: Draft[] = [];
    for (const fu of (s.pendingFollowUps ?? []).filter((x) => x.kind === 'rival-dimension')) {
      s.pendingFollowUps = (s.pendingFollowUps ?? []).filter((x) => x !== fu);
      const rival = c.world.clubs[fu.ref];
      const t = activeTakeover(c.world, fu.ref);
      if (!rival || !t) continue;
      const me = c.world.clubs[c.clubId]!;
      const f = c.world.finance[c.clubId]!;
      const owner = isOwnerMode(c);
      const ask = roundTo(Math.max(u(1_000_000) * 100, (t.injectionEuros * 100) * 0.25), 100_000);
      const sit = leagueSituation(c.world, c.season);
      const pr = sit.get(rival.id)?.position, pm = sit.get(c.clubId)?.position;
      const derby = isDerby(rival.id, c.clubId);
      out.push({
        kind: 'rival-dimension', key: `rival:${rival.id}`, deadline: simAddDays(c.world.currentDate, 14), owner: 'DS',
        title: `${rival.name} change de dimension`,
        situation: `${rival.name}${derby ? ', le rival historique,' : ''} vient d’être racheté par ${t.buyer}, qui annonce de gros moyens : budget de recrutement multiplié par ${t.budgetFactor}, ${formatEuros(cents(t.injectionEuros * 100))} apportés tout de suite. Vos supporters et vos joueurs regardent votre réponse.`,
        stakes: ['monde', 'mercato', 'supporters', 'finances'],
        actors: [
          actor(c, 'DS', 'repondre', `Ils vont prendre les joueurs qu’on vise. Il faut se renforcer maintenant.`, 60),
          actor(c, 'DAF', 'cap', `Suivre leur rythme sans leurs moyens, c’est la crise assurée.`, 65),
          actor(c, 'COACH', 'formation', `Notre force, c’est un groupe qui se connaît. Gardons-le.`, 50),
        ].filter((x): x is DossierActor => x !== null),
        known: [`Classement : ${rival.name} ${pr ?? '—'}e, ${me.name} ${pm ?? '—'}e`, `Votre trésorerie : ${formatEuros(f.cash)}`],
        uncertain: ['La durée de l’engagement du repreneur', 'La capacité du club racheté à bien dépenser'],
        options: [
          { id: 'repondre', label: 'Se renforcer pour suivre', summary: owner ? `Le budget de recrutement augmente de ${formatEuros(cents(ask))}, pris sur la trésorerie du club.` : `Demander ${formatEuros(cents(ask))} à l’actionnaire pour le recrutement.`, cost: ask,
            gains: ['Directeur sportif', 'Supporters'], losers: ['Directeur financier', 'Trésorerie'], risk: 'Une course aux armements que le club ne peut pas forcément tenir.', later: ['Dans 120 jours : comparaison au classement.'], actions: [{ kind: 'budget', amount: ask }] },
          { id: 'formation', label: 'Miser sur la formation et la stabilité', summary: 'Vous l’annoncez publiquement : le club garde son modèle, lance ses jeunes et ne surenchérit pas.', cost: 0,
            gains: ['Académie', 'Abonnés', 'Entraîneur'], losers: ['Directeur sportif'], risk: 'Si le rival passe devant, le discours sera jugé.', later: ['Dans 120 jours : comparaison au classement.'], actions: [{ kind: 'identity' }] },
          { id: 'cap', label: 'Garder le cap sans rien dire', summary: 'Rien ne change.', cost: 0,
            gains: ['Directeur financier'], losers: ['Supporters (impatients)'], risk: 'Le silence peut passer pour de la résignation.', later: ['Dans 120 jours : comparaison au classement.'], actions: [{ kind: 'wait' }] },
        ],
        pressure: 60 + (derby ? 15 : 0), data: { rivalId: rival.id, ask }, causeTitle: '', causeId: fu.cause,
      });
    }
    return out;
  },
  apply(c, d, o, outcome) {
    const notes: EffectNote[] = [];
    const f = c.world.finance[c.clubId]!;
    const ask = Number(d.data.ask);
    if (o.id === 'repondre') {
      if (isOwnerMode(c)) {
        f.budget = { ...f.budget, transfers: cents(f.budget.transfers + ask) };
        notes.push({ system: 'mercato', label: `Budget de recrutement +${formatEuros(cents(ask))}`, delta: ask });
      } else {
        const r = requestFunding(c, 'recrutement', Math.round(ask / 100));
        notes.push({ system: 'conseil', label: r.answer, delta: r.granted * 100 });
      }
      react(c, 'DAF', -3, 'Course aux armements avec le rival');
      applyImage(imageOf(c), c.world.currentDate, 'Le club répond au rival', { ultras: 2, subscribers: 1 });
    } else if (o.id === 'formation') {
      applyImage(imageOf(c), c.world.currentDate, 'Le président défend le modèle du club', { subscribers: 2, media: 1 });
      react(c, 'COACH', 2, 'Le président défend la stabilité du groupe');
      notes.push({ system: 'supporters', label: 'Discours sur le modèle du club', delta: 2 });
    } else {
      schedule(c, outcome, 30, { kind: 'image', key: 'ultras' }, -2, 'Les tribunes attendaient une réponse au rival');
    }
    schedule(c, outcome, 120, { kind: 'check', check: 'rival-dimension', ref: String(d.data.rivalId) }, 0, `Comparaison avec ${c.world.clubs[String(d.data.rivalId)]?.name ?? 'le rival'}`);
    return notes;
  },
  check(c, fx) {
    if (fx.target.kind !== 'check') return;
    const rival = c.world.clubs[fx.target.ref];
    const sit = leagueSituation(c.world, c.season);
    const pr = rival ? sit.get(rival.id)?.position : undefined, pm = sit.get(c.clubId)?.position;
    if (!rival || pr === undefined || pm === undefined) return;
    const ahead = pr < pm;
    journalRecord(c, {
      kind: ahead ? 'rival-devant' : 'rival-derriere', title: ahead ? `${rival.name} vous devance désormais (${pr}e contre ${pm}e)` : `Vous restez devant ${rival.name} (${pm}e contre ${pr}e)`,
      actors: [rival.name], causes: [fx.cause], systems: ['monde', 'supporters'], effects: [{ system: 'supporters', label: 'Humeur des tribunes', delta: ahead ? -2 : 2 }], certainty: 'fait', major: true, by: 'monde',
    });
    applyImage(imageOf(c), c.world.currentDate, ahead ? `${rival.name} passe devant` : `Le club reste devant ${rival.name}`, { ultras: ahead ? -2 : 2 });
  },
};

export const LOT_E_DETECTORS: Detector[] = [rivalDimension];
