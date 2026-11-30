/**
 * Licence professionnelle (Commission des licences de l'Union belge), d'après les règles et décisions
 * réelles. Sources :
 * - LexGO, « Le système de licence en football professionnel et les voies de recours », 24/03/2026 :
 *   continuité, absence de dettes échues (joueurs, personnel, ONSS, fisc, autres clubs), recours devant
 *   la C-SAR dans les trois jours ouvrables, décisions au plus tard le 22 mai ;
 * - décision de la Commission des licences sur le RFC Liège, 24/04/2026 (rbfa.be) : dossier au 16/02,
 *   stade de D1 d'au moins 8 000 places, fonds propres négatifs à améliorer de 60 % au 30/06/2026 ;
 * - Sporza, 03/03/2026 et 10/04/2026 : RWDM perd 3 points, faute d'avoir prouvé au 02/03 le paiement
 *   de dettes échues (transferts, fédération, ONSS) ;
 * - DH, 13/02/2024 : fonds propres positifs d'ici 2028, première infraction sanctionnée d'un point au
 *   début de la saison suivante (appliqué à RWDM en février 2026, Sporza 03/03/2026) ;
 * - DH, 24/04/2026 et Sporza, 22/05/2026 : licences refusées (RWDM, Olympic Charleroi, Sporting
 *   Hasselt, Tubize-Braine) ; un club sans licence quitte le football professionnel.
 *
 * Simplifications du jeu, signalées comme telles :
 * - les dettes échues sont la part du découvert qui dépasse ce que la banque tolère (15 % des droits TV
 *   et du sponsoring, règle du jeu) : au-delà, des factures, salaires ou cotisations restent impayés ;
 * - la référence des fonds propres est le dernier bilan publié, faute du bilan 2023 ;
 * - la trajectoire suit 20 % d'amélioration par an depuis 2023 (60 % en 2026, comme pour le RFC Liège).
 */
import { aiOwnerFunds } from './finance/ownerFunding.ts';
import { balanceSheet, overdueDebts, record } from './finance/ledger.ts';
import { isSimulatedClub } from './finance/setup.ts';
import { ownerOf } from './world/owners.ts';
import { cents } from './money.ts';
import type { Club, IsoDate, World } from './world/types.ts';
import type { SeasonState } from './competition/season.ts';

export const LICENCE_CALENDAR = { dossier: '02-16', interimCheck: '03-02', decision: '04-24', final: '05-22', equityTopUp: '06-30' } as const;
/**
 * Stade exigé en D1 : le règlement demande 8 000 places, dont 5 000 assises (décision RFC Liège,
 * 24/04/2026). Dender a pourtant joué en D1 en 2024-25 et 2025-26 dans un stade de 6 429 places :
 * le jeu en déduit une dérogation possible au-dessus de 6 400 places (seuil tiré de ce seul cas).
 */
export const D1_STADIUM_RULE_CAPACITY = 8_000;
export const D1_STADIUM_MIN_CAPACITY = 6_400;
export const INTERIM_DEBT_PENALTY = 3;
export const EQUITY_PENALTY = 1;

export interface Penalty {
  clubId: string;
  competitionId: string;
  points: number;
  date: IsoDate;
  reason: string;
  source: string;
}

export interface LicenceDecision {
  clubId: string;
  date: IsoDate;
  /** Licence obtenue : D1 et D2, D2 seulement (stade), ou refus. */
  outcome: 'D1' | 'D2' | 'refused';
  reasons: string[];
  /** Points retirés au début de la saison suivante (fonds propres). */
  startPenalty: number;
  /** Refus en première instance, recours possible jusqu'au 22 mai (club du joueur). */
  appealUntil?: IsoDate;
  /** Garantie apportée par l'actionnaire pour couvrir les dettes échues. */
  guarantee?: { euros: number; by: string };
}

export interface LicenceEvent {
  clubId: string;
  title: string;
  body: string;
}

const SOURCE_INTERIM = 'Sporza, 03/03/2026 (RWDM, contrôle intermédiaire de la Commission des licences)';
const SOURCE_EQUITY = 'DH, 13/02/2024 (règle des fonds propres de la Pro League) ; décision RFC Liège, 24/04/2026';

/** Clubs soumis à la licence : clubs professionnels simulés, hors équipes U23 (couvertes par leur club). */
export function licensedClubs(world: World): Club[] {
  return Object.values(world.clubs).filter((c) => isSimulatedClub(world, c) && !c.reserveOf).sort((a, b) => a.id.localeCompare(b.id));
}

function leagueOf(season: SeasonState, clubId: string): string | null {
  return season.competitions.find((c) => c.kind === 'league' && c.clubIds.includes(clubId))?.id ?? null;
}

/** Part du déficit de fonds propres de 2023 qui peut encore subsister à la clôture de l'année `year`. */
export function allowedDeficitShare(year: number): number {
  return Math.max(0, 1 - (year - 2023) * 0.2);
}

/** Fonds propres minimaux exigés à la clôture du 30 juin `year`, pour un club parti d'un bilan négatif. */
export function requiredEquity(club: Club, year: number): number {
  const a = club.accounts;
  if (!a || a.equity >= 0) return 0;
  const refYear = Number(a.periodEnd.slice(0, 4));
  const refShare = allowedDeficitShare(refYear);
  if (refShare <= 0) return 0;
  return Math.round(a.equity * 100 * (allowedDeficitShare(year) / refShare));
}

/**
 * Étapes de la licence au fil de la saison. Renvoie les événements qui concernent le club du joueur.
 * L'actionnaire d'un club géré par l'IA garantit ses dettes s'il est connu (apport en capital) ;
 * celui du club du joueur ne le fait que sur décision (voir la gestion des actionnaires).
 */
export function licenceDaily(world: World, season: SeasonState, humanClubId: string | null): LicenceEvent[] {
  // Procédure de licence belge (Commission des licences, CBAS) : hors Belgique, reportée (ADR 0008).
  if ((world.country ?? 'BEL') !== 'BEL') return [];
  const today = world.currentDate;
  const md = today.slice(5);
  const events: LicenceEvent[] = [];
  const clubs = licensedClubs(world);
  season.penalties ??= [];
  season.licences ??= {};

  if (md === LICENCE_CALENDAR.interimCheck) {
    for (const club of clubs) {
      const f = world.finance[club.id]!;
      const comp = leagueOf(season, club.id);
      if (overdueDebts(f) <= 0 || !comp) continue;
      season.penalties.push({ clubId: club.id, competitionId: comp, points: INTERIM_DEBT_PENALTY, date: today, reason: 'Dettes échues non réglées au contrôle intermédiaire', source: SOURCE_INTERIM });
      season.news.push({ date: today, text: `${club.name} perd ${INTERIM_DEBT_PENALTY} points : dettes échues non réglées au contrôle de la Commission des licences.` });
      if (club.id === humanClubId) {
        events.push({ clubId: club.id, title: `Commission des licences : ${INTERIM_DEBT_PENALTY} points de pénalité`, body: `Au contrôle du ${today.split('-').reverse().join('/')}, le club n’a pas prouvé le paiement de ses dettes échues (découvert au-delà de ce que la banque tolère). La sanction s’applique tout de suite, comme pour le RWDM en mars 2026. Sans dettes réglées à la décision du 24 avril, la licence sera refusée.` });
      }
    }
  }

  // Le 30 juin, juste avant la clôture, l'actionnaire connu d'un club géré par l'IA renforce les fonds propres
  // pour tenir la trajectoire exigée, comme le font les propriétaires belges (200 M€ d'apports en 2025).
  if (md === LICENCE_CALENDAR.equityTopUp) {
    for (const club of clubs) {
      if (club.id === humanClubId) continue;
      const owner = ownerOf(club.id, club.reserveOf);
      const f = world.finance[club.id]!;
      const equity = balanceSheet(f).equity;
      const needed = requiredEquity(club, Number(today.slice(0, 4)));
      if (equity >= 0 || equity >= needed) continue;
      aiOwnerFunds(world, club.id, (needed - equity) / 100, `Augmentation de capital de ${owner?.name ?? 'des actionnaires'} (fonds propres exigés pour la licence)`);
    }
  }

  if (md === LICENCE_CALENDAR.decision) {
    for (const club of clubs) {
      const f = world.finance[club.id]!;
      const reasons: string[] = [];
      let guarantee: LicenceDecision['guarantee'];
      // Fonds propres à la dernière clôture, comparés à la trajectoire exigée.
      const last = f.history.at(-1);
      let startPenalty = 0;
      if (last?.closingEquity !== undefined && last.closingEquity < 0) {
        const needed = requiredEquity(club, last.year + 1);
        if (last.closingEquity < needed) {
          startPenalty = EQUITY_PENALTY;
          reasons.push(`Fonds propres insuffisants au 30/06/${last.year + 1} : ${Math.round(last.closingEquity / 1e8 * 10) / 10} M€ pour ${Math.round(needed / 1e8 * 10) / 10} M€ exigés`);
        }
      }
      let outcome: LicenceDecision['outcome'] = club.stadiumCapacity >= D1_STADIUM_MIN_CAPACITY ? 'D1' : 'D2';
      if (outcome === 'D2') reasons.push(`Stade de ${club.stadiumCapacity.toLocaleString('fr-BE')} places : le règlement exige ${D1_STADIUM_RULE_CAPACITY.toLocaleString('fr-BE')} places en D1`);
      if (overdueDebts(f) > 0) {
        const owner = ownerOf(club.id, club.reserveOf);
        if (club.id !== humanClubId) {
          // L'actionnaire comble le découvert pour garder la licence, dans la limite de son enveloppe.
          const by = owner?.name ?? 'les actionnaires';
          const euros = aiOwnerFunds(world, club.id, overdueDebts(f) / 100, `Apport de ${by} pour la licence`);
          if (euros > 0) guarantee = { euros, by };
        }
        if (overdueDebts(f) > 0) {
          outcome = 'refused';
          reasons.push(`Dettes échues non réglées : ${Math.round(overdueDebts(f) / 1e6) / 100} M€ au-delà du découvert toléré par la banque`);
        }
      }
      const decision: LicenceDecision = { clubId: club.id, date: today, outcome, reasons, startPenalty, ...(guarantee ? { guarantee } : {}) };
      if (outcome === 'refused' && club.id === humanClubId) decision.appealUntil = `${today.slice(0, 4)}-${LICENCE_CALENDAR.final}`;
      season.licences[club.id] = decision;
      if (outcome === 'refused') season.news.push({ date: today, text: `Licence refusée à ${club.name}${club.id === humanClubId ? ' en première instance' : ''}.` });
      if (club.id === humanClubId) events.push(decisionEvent(club, decision));
    }
  }

  // Recours devant la C-SAR : le club du joueur peut régulariser sa situation jusqu'au 22 mai.
  if (md === LICENCE_CALENDAR.final && humanClubId) {
    const d = season.licences[humanClubId];
    const club = world.clubs[humanClubId]!;
    if (d?.outcome === 'refused' && d.appealUntil) {
      delete d.appealUntil;
      if (overdueDebts(world.finance[humanClubId]!) <= 0) {
        d.outcome = club.stadiumCapacity >= D1_STADIUM_MIN_CAPACITY ? 'D1' : 'D2';
        d.reasons = d.reasons.filter((r) => !r.startsWith('Dettes échues'));
        events.push({ clubId: humanClubId, title: 'Recours gagné : licence accordée', body: 'Les dettes échues sont réglées : la C-SAR accorde la licence pour la saison prochaine.' });
      } else {
        events.push({ clubId: humanClubId, title: 'Recours rejeté : le club quitte le football professionnel', body: 'Les dettes échues ne sont toujours pas réglées. Comme le RWDM en mai 2026, le club est rétrogradé en Division 1 amateur en fin de saison.' });
      }
    }
  }
  return events;
}

function decisionEvent(club: Club, d: LicenceDecision): LicenceEvent {
  if (d.outcome === 'refused') {
    return { clubId: club.id, title: 'Licence refusée en première instance', body: `${d.reasons.join('. ')}. Le club peut faire appel devant la C-SAR : il doit régler ses dettes échues avant le 22 mai, faute de quoi il quittera le football professionnel.` };
  }
  const level = d.outcome === 'D1' ? 'pour la D1 et la D2' : 'pour la D2 seulement';
  const extra = d.reasons.length ? ` Remarques : ${d.reasons.join(' ; ')}.` : '';
  const pen = d.startPenalty ? ` Le club commencera la saison prochaine avec ${d.startPenalty} point de pénalité.` : '';
  return { clubId: club.id, title: `Licence accordée ${level}`, body: `La Commission des licences a statué le 24 avril.${extra}${pen}` };
}

/** Points retirés au début de la saison suivante, d'après les décisions de licence. */
export function startPenalties(prev: SeasonState, next: SeasonState): void {
  for (const d of Object.values(prev.licences ?? {})) {
    if (!d.startPenalty) continue;
    const comp = leagueOf(next, d.clubId);
    if (!comp) continue;
    (next.penalties ??= []).push({ clubId: d.clubId, competitionId: comp, points: d.startPenalty, date: next.fixtures[0]?.date ?? `${next.year}-07-01`, reason: 'Fonds propres insuffisants (décision de licence)', source: SOURCE_EQUITY });
  }
}

/** Club privé de licence : il quitte le football professionnel en fin de saison. */
export function isRefused(season: SeasonState, clubId: string): boolean {
  const d = season.licences?.[clubId];
  return d?.outcome === 'refused' && !d.appealUntil;
}

/** Club qui ne peut pas monter en D1 (licence D2 seulement ou refusée). */
export function cannotPlayD1(season: SeasonState, clubId: string): boolean {
  const d = season.licences?.[clubId];
  return !!d && d.outcome !== 'D1';
}

/** Situation de la licence du club, pour l'écran du président. */
export function licenceStatus(world: World, season: SeasonState, clubId: string): { decision: LicenceDecision | null; equity: number; required: number } {
  const club = world.clubs[clubId]!;
  return { decision: season.licences?.[clubId] ?? null, equity: balanceSheet(world.finance[clubId]!).equity, required: requiredEquity(club, season.year + 1) };
}
