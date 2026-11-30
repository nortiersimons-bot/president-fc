/**
 * Formation : qualité réelle du centre de formation, budget supplémentaire voté par le président,
 * et départs de jeunes vers les grands clubs étrangers selon les règles FIFA.
 *
 * Ce qui vient du réel :
 * - le classement des licences jeunes de la Pro League (27 clubs, trois piliers : infrastructures,
 *   staff et encadrement, passage en équipe première ; proleague.be, édition 2025) ; en 2026, le
 *   top 5 est Club Brugge, Anderlecht, Genk, Gent et OH Leuven (VoetbalNieuws, 29/05/2026) ;
 * - les indemnités de formation FIFA (annexe 4 du RSTP, circulaire n° 1936 du 16/07/2025) :
 *   catégorie I 90 000 €, II 60 000 €, III 30 000 €, IV 10 000 € par année de formation pour
 *   l'UEFA ; de 12 à 15 ans, toujours la catégorie IV ; les clubs belges sont en catégorie II
 *   (Inside World Football) ;
 * - un mineur ne peut être transféré à l'étranger qu'à partir de 18 ans, sauf exceptions (art. 19).
 * Ce qui est une règle du jeu : l'échelle de qualité tirée du rang, l'effet du budget, la fréquence
 * des approches étrangères.
 */
import { roundTo, u } from './world/context.ts';
import { cents, formatEuros } from './money.ts';
import { Rng, deriveSeed } from './rng.ts';
import { postMessage } from './inbox.ts';
import { record } from './finance/ledger.ts';
import { ageAt } from './world/dates.ts';
import { abilityAt } from './world/positions.ts';
import type { Career } from './career.ts';
import type { Club, IsoDate, World } from './world/types.ts';

export const ACADEMY_SOURCE = 'Pro League, classement des licences jeunes (édition 2025, proleague.be) ; top 5 2026 : VoetbalNieuws, 29/05/2026';

/** Rang au classement des licences jeunes de la Pro League (édition 2025). */
export const ACADEMY_RANK: Record<string, number> = {
  'club-brugge': 1, anderlecht: 2, genk: 3, standard: 4, antwerp: 5, 'oh-leuven': 6, gent: 7, mechelen: 8,
  westerlo: 9, 'zulte-waregem': 10, charleroi: 11, 'sint-truiden': 12, eupen: 13, 'cercle-brugge': 14,
  beerschot: 15, 'union-sg': 16, seraing: 17, rwdm: 18, lommel: 19, kortrijk: 20, lierse: 21, beveren: 22,
  'rfc-liege': 23, 'francs-borains': 24, 'patro-eisden': 25, 'la-louviere': 26, lokeren: 27,
};
const RANKED = 27;

export interface AcademyQuality {
  /** Qualité sur 20 (règle du jeu : 18 pour le 1er, 8 pour le 27e). */
  quality: number;
  rank: number | null;
  basis: string;
}

/** Qualité du centre de formation : rang réel, ou estimation par la réputation si le club n'est pas classé. */
export function academyQuality(world: World, club: Club): AcademyQuality {
  const id = club.reserveOf ?? club.id;
  const rank = ACADEMY_RANK[id] ?? null;
  const bonus = (world.academyBonus?.[id] ?? 0) + (world.academyStaffBonus?.[id] ?? 0) + (world.academyTerritoryBonus?.[id] ?? 0) + (world.academyCampusBonus?.[id] ?? 0);
  if (rank !== null) {
    const q = 18 - ((rank - 1) * 10) / (RANKED - 1);
    return { quality: Math.round(Math.min(20, q + bonus) * 10) / 10, rank, basis: `${rank}e du classement des licences jeunes de la Pro League` };
  }
  const q = Math.max(6, Math.min(14, 6 + (world.clubs[id]?.reputation ?? 40) * 0.1));
  return { quality: Math.round(Math.min(20, q + bonus) * 10) / 10, rank: null, basis: 'estimation (club absent du classement de la Pro League)' };
}

/** Effet du centre sur les jeunes promus (s'ajoute à celui du responsable formation). */
export function academyYouthBonus(world: World, club: Club): { level: number; potential: number } {
  const q = academyQuality(world, club).quality - 13;
  return { level: q * 0.06, potential: q * 0.08 };
}

/* ---------- Indemnités de formation FIFA ---------- */

export const FIFA_TRAINING_COST: Record<1 | 2 | 3 | 4, number> = { 1: 90_000, 2: 60_000, 3: 30_000, 4: 10_000 };

/**
 * Indemnité de formation due par le nouveau club (annexe 4 du RSTP) pour un joueur formé au club
 * depuis ses 12 ans : catégorie IV de 12 à 15 ans, catégorie du nouveau club de 16 à 21 ans.
 */
export function trainingCompensation(ageAtMove: number, newClubCategory: 1 | 2 | 3 | 4): number {
  let s = 0;
  for (let a = 12; a < Math.min(ageAtMove, 22); a++) s += a <= 15 ? FIFA_TRAINING_COST[4] : FIFA_TRAINING_COST[newClubCategory];
  // Barème FIFA en euros (zone UEFA), exprimé dans la devise des comptes (3D).
  return u(s);
}

/* ---------- Approches étrangères et budget ---------- */

export interface YouthApproach {
  id: string;
  date: IsoDate;
  playerId: string;
  /** Pays du grand club étranger (sans nom de club). */
  country: string;
  compensation: number;
  /** Salaire mensuel demandé pour signer un premier contrat professionnel au club. */
  wageAsked: number;
  status: 'pending' | 'kept' | 'left' | 'lost';
  decideBy: IsoDate;
}

export interface AcademyState {
  /** Budget supplémentaire annuel voté par le président pour la formation (euros). */
  extraBudgetEuros: number;
  approaches: YouthApproach[];
  nextId: number;
}

export function academyOf(c: Career): AcademyState {
  c.academy ??= { extraBudgetEuros: 0, approaches: [], nextId: 1 };
  return c.academy;
}

export function setAcademyBudget(c: Career, euros: number): string {
  if (!(euros >= 0) || euros > u(10_000_000)) throw new Error('Budget invalide');
  academyOf(c).extraBudgetEuros = roundTo(euros, 50_000);
  return euros > 0 ? `Budget supplémentaire de la formation : ${formatEuros(cents(euros * 100))} par saison.` : 'Pas de budget supplémentaire pour la formation.';
}

const COUNTRIES = ['Angleterre', 'Allemagne', 'Italie', 'Espagne', 'France', 'Pays-Bas'];

function plusDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** Meilleur espoir du club : 16 à 18 ans, au plus haut potentiel. */
export function bestProspect(c: Career): string | null {
  const club = c.world.clubs[c.clubId]!;
  const list = club.playerIds.map((id) => c.world.players[id]!).filter((p) => { const a = ageAt(p.birthDate, c.world.currentDate); return a >= 16 && a <= 18; })
    .sort((a, b) => b.potential - a.potential || a.id.localeCompare(b.id));
  const p = list[0];
  return p && p.potential >= abilityAt(p.attributes, p.position) + 2 ? p.id : null;
}

/** Tour quotidien : dépense du budget le 1er du mois, effet sur la qualité au 1er juillet, approches étrangères le 15 juin. */
export function academyDaily(c: Career): void {
  if (c.phase === 'ended') return;
  const a = academyOf(c);
  const d = c.world.currentDate;
  const club = c.world.clubs[c.clubId]!;
  if (d.slice(8) === '01' && a.extraBudgetEuros > 0) {
    record(c.world, c.clubId, { date: d, category: 'operations', cash: cents(-Math.round(a.extraBudgetEuros / 12) * 100), pnl: cents(-Math.round(a.extraBudgetEuros / 12) * 100), label: 'Budget supplémentaire de la formation' });
  }
  if (d.slice(5) === '07-01') {
    // Un million d'euros de plus par saison fait gagner 0,5 point de qualité (au plus 1 par saison, 4 au total).
    c.world.academyBonus ??= {};
    const id = club.reserveOf ?? club.id;
    const gain = Math.min(1, (a.extraBudgetEuros / u(1_000_000)) * 0.5);
    c.world.academyBonus[id] = Math.min(4, (c.world.academyBonus[id] ?? 0) + gain);
  }
  // Un grand club étranger approche le meilleur espoir avant la fin de son contrat de jeune.
  const pending = a.approaches.find((x) => x.status === 'pending');
  if (pending && d >= pending.decideBy) {
    pending.status = 'left';
    leave(c, pending);
  }
  if (d.slice(5) === '06-15' && !pending) {
    const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'youth-approach', d));
    const pid = bestProspect(c);
    const q = academyQuality(c.world, club).quality;
    if (pid && rng.next() < 0.15 + (q - 8) * 0.025) {
      const p = c.world.players[pid]!;
      const age = ageAt(p.birthDate, d);
      const ap: YouthApproach = {
        id: `ya${a.nextId++}`, date: d, playerId: pid, country: COUNTRIES[Math.floor(rng.next() * COUNTRIES.length)]!,
        compensation: trainingCompensation(Math.max(18, age + 1), 1),
        wageAsked: roundTo(u(4_000 + p.potential * 600), 500),
        status: 'pending', decideBy: plusDays(d, 14),
      };
      a.approaches.unshift(ap);
      if (a.approaches.length > 15) a.approaches.pop();
      postMessage(c, {
        kind: 'info',
        title: `Un grand club (${ap.country}) veut ${p.firstName} ${p.lastName}`,
        body: `${p.firstName} ${p.lastName}, ${age} ans, est approché pour signer à ses 18 ans. Proposez-lui un premier contrat professionnel (${formatEuros(cents(ap.wageAsked * 100))} par mois demandés) ou laissez-le partir : le club toucherait l’indemnité de formation FIFA, environ ${formatEuros(cents(ap.compensation * 100))}. Décision d’ici au ${ap.decideBy.split('-').reverse().join('/')} (Club > Effectif).`,
      });
    }
  }
}

function leave(c: Career, ap: YouthApproach): void {
  const p = c.world.players[ap.playerId];
  const club = c.world.clubs[c.clubId]!;
  if (!p || p.clubId !== c.clubId) { ap.status = 'lost'; return; }
  club.playerIds = club.playerIds.filter((x) => x !== p.id);
  p.clubId = null;
  p.contract = null;
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'transfer-sale', cash: cents(ap.compensation * 100), pnl: cents(ap.compensation * 100), label: `Indemnité de formation FIFA : ${p.firstName} ${p.lastName} (${ap.country})` });
  postMessage(c, { kind: 'info', title: `${p.firstName} ${p.lastName} part à l’étranger`, body: `Il rejoint un grand club (${ap.country}). Indemnité de formation reçue : ${formatEuros(cents(ap.compensation * 100))}.` });
}

/** Le président répond à l'approche : premier contrat pro (3 saisons) ou départ contre l'indemnité. */
export function answerApproach(c: Career, id: string, keep: boolean): string {
  const a = academyOf(c);
  const ap = a.approaches.find((x) => x.id === id);
  if (!ap || ap.status !== 'pending') throw new Error('Approche introuvable ou déjà traitée');
  const p = c.world.players[ap.playerId];
  if (!p || p.clubId !== c.clubId) { ap.status = 'lost'; return 'Le joueur n’est plus au club.'; }
  if (!keep) { ap.status = 'left'; leave(c, ap); return `${p.firstName} ${p.lastName} part : indemnité de ${formatEuros(cents(ap.compensation * 100))}.`; }
  // Il accepte souvent de rester s'il est payé ; un club étranger de premier plan reste tentant (règle du jeu).
  const ok = Rng.fromSeed(deriveSeed(c.world.seed, 'youth-keep', ap.id)).next() < 0.7;
  if (!ok) { ap.status = 'left'; leave(c, ap); return `${p.firstName} ${p.lastName} refuse votre contrat et part à l’étranger.`; }
  ap.status = 'kept';
  p.contract = { wageMonthly: cents(ap.wageAsked * 100), end: `${Number(c.world.currentDate.slice(0, 4)) + 3}-06-30` };
  p.morale = Math.min(100, p.morale + 10);
  return `${p.firstName} ${p.lastName} signe son premier contrat professionnel jusqu’en ${p.contract.end.slice(0, 4)}.`;
}
