/**
 * Calendrier : championnat aller-retour (méthode du cercle) et dates de journées.
 */
import type { Rng } from '../rng.ts';
import { addDays, parseDate, weekday } from '../world/dates.ts';
import type { IsoDate } from '../world/types.ts';
import type { Fixture } from './types.ts';

/**
 * Journées aller-retour pour un nombre pair de clubs.
 * Chaque club rencontre chaque adversaire une fois à domicile et une fois à l'extérieur,
 * et alterne le plus possible domicile et extérieur.
 */
export function roundRobinPairs(clubIds: readonly string[]): [string, string][][] {
  if (clubIds.length % 2 !== 0) throw new RangeError('Nombre de clubs impair non géré');
  const n = clubIds.length;
  const m = n - 1;
  const fixed = clubIds[m]!;
  // Méthode canonique (cercle) : chaque club a au plus une rupture
  // (deux matchs de suite au même endroit) sur la phase aller.
  const firstLeg: [string, string][][] = [];
  for (let r = 0; r < m; r++) {
    const round: [string, string][] = [];
    const t = clubIds[r]!;
    round.push(r % 2 === 0 ? [fixed, t] : [t, fixed]);
    for (let k = 1; k < n / 2; k++) {
      const a = clubIds[(r + k) % m]!;
      const b = clubIds[(r - k + m) % m]!;
      round.push(k % 2 === 1 ? [a, b] : [b, a]);
    }
    firstLeg.push(round);
  }
  const mirrored = firstLeg.map((round) => round.map(([h, a]) => [a, h] as [string, string]));
  // Phase retour : mêmes affiches, lieux inversés. On choisit l'ordre de départ
  // qui évite trois matchs de suite au même endroit à la jonction des deux phases.
  const maxStreak = (rounds: [string, string][][]): number => {
    let worst = 0;
    for (const c of clubIds) {
      let prev = '';
      let run = 0;
      for (const round of rounds) {
        const v = round.some(([h]) => h === c) ? 'H' : 'A';
        run = v === prev ? run + 1 : 1;
        prev = v;
        worst = Math.max(worst, run);
      }
    }
    return worst;
  };
  let best = [...firstLeg, ...mirrored];
  for (let offset = 0; offset < m; offset++) {
    const candidate = [...firstLeg, ...mirrored.slice(offset), ...mirrored.slice(0, offset)];
    if (maxStreak(candidate) <= 2) {
      best = candidate;
      break;
    }
  }
  return best;
}

/** Week-ends sans championnat : trêves internationales et pause hivernale (paramétrables). */
export interface CalendarBreaks {
  /** [mois, numéro du samedi dans le mois] pour les trêves internationales. */
  internationalSaturdays: [number, number][];
  /** Pause hivernale : du jour [mois, jour] au jour [mois, jour] de l'année suivante. */
  winterBreak: { from: [number, number]; to: [number, number] };
}

export const DEFAULT_BREAKS: CalendarBreaks = {
  internationalSaturdays: [[9, 1], [10, 2], [11, 3], [3, 4]],
  winterBreak: { from: [12, 26], to: [1, 8] },
};

function nthSaturdayOfMonth(date: IsoDate): number {
  return Math.floor((Number(date.slice(8, 10)) - 1) / 7) + 1;
}

export function isBreakSaturday(date: IsoDate, breaks: CalendarBreaks): boolean {
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  if (breaks.internationalSaturdays.some(([m, n]) => m === month && nthSaturdayOfMonth(date) === n)) return true;
  const { from, to } = breaks.winterBreak;
  const afterFrom = month === from[0] && day >= from[1];
  const beforeTo = month === to[0] && day <= to[1];
  return afterFrom || beforeTo;
}

/** Samedis jouables à partir d'une date, en nombre demandé. */
export function matchdayDates(firstDate: IsoDate, rounds: number, breaks: CalendarBreaks = DEFAULT_BREAKS): IsoDate[] {
  let d = firstDate;
  while (weekday(d) !== 6) d = addDays(d, 1);
  const dates: IsoDate[] = [];
  let guard = 0;
  while (dates.length < rounds) {
    if (!isBreakSaturday(d, breaks)) dates.push(d);
    d = addDays(d, 7);
    if (++guard > 80) throw new RangeError('Calendrier impossible à placer');
  }
  return dates;
}

/** Affiches de chaque journée (aller-retour ou aller simple), clubs mélangés au hasard. */
export function leagueRounds(clubIds: readonly string[], rng: Rng, singleRoundRobin = false): [string, string][][] {
  // Nombre impair de clubs : un club au repos à chaque journée (adversaire fictif retiré).
  const BYE = '__repos__';
  const ids = clubIds.length % 2 === 1 ? [...rng.shuffle(clubIds), BYE] : rng.shuffle(clubIds);
  const all = roundRobinPairs(ids);
  // Aller simple : la seule phase aller (chaque club rencontre une fois chaque adversaire).
  return (singleRoundRobin ? all.slice(0, ids.length - 1) : all).map((round) => round.filter(([h, a]) => h !== BYE && a !== BYE));
}

/** Matchs des journées, à partir de la journée `firstRound` (numérotée à partir de 1). */
export function fixturesForRounds(competitionId: string, rounds: [string, string][][], dates: IsoDate[], firstRound = 1): Fixture[] {
  const fixtures: Fixture[] = [];
  rounds.forEach((round, k) => {
    const r = firstRound + k;
    round.forEach(([homeId, awayId], i) => {
      // Matchs répartis du vendredi au dimanche autour du samedi.
      const offset = i % 4 === 0 ? -1 : i % 4 === 3 ? 1 : 0;
      fixtures.push({ id: `${competitionId}-J${r}-${i + 1}`, competitionId, round: r, date: addDays(dates[k]!, offset), homeId, awayId });
    });
  });
  return fixtures;
}

export function buildLeagueFixtures(
  competitionId: string,
  clubIds: readonly string[],
  firstDate: IsoDate,
  rng: Rng,
  breaks: CalendarBreaks = DEFAULT_BREAKS,
  singleRoundRobin = false,
): Fixture[] {
  const rounds = leagueRounds(clubIds, rng, singleRoundRobin);
  const dates = matchdayDates(firstDate, rounds.length, breaks);
  return fixturesForRounds(competitionId, rounds, dates).sort((a, b) => parseDate(a.date) - parseDate(b.date) || a.id.localeCompare(b.id));
}

/**
 * Championnat en deux phases (Apertura et Clausura) : chaque phase a sa propre date de reprise.
 * `extraRound` (journée des clásicos) s'insère à la journée indiquée.
 */
export function buildSplitLeagueFixtures(
  competitionId: string,
  clubIds: readonly string[],
  rng: Rng,
  halves: { fromRound: number; toRound: number; firstDate: IsoDate }[],
  singleRoundRobin: boolean,
  extraRound?: { round: number; pairs: [string, string][] },
  breaks: CalendarBreaks = DEFAULT_BREAKS,
): Fixture[] {
  const rounds = leagueRounds(clubIds, rng, singleRoundRobin);
  if (extraRound && extraRound.pairs.length) {
    // Deuxième affiche entre rivaux : le club qui s'est déplacé lors de la première reçoit.
    const swapped = extraRound.pairs.map(([a, b]) => (rounds.some((round) => round.some(([h, x]) => h === a && x === b)) ? [b, a] : [a, b]) as [string, string]);
    rounds.splice(extraRound.round - 1, 0, swapped);
  }
  const out: Fixture[] = [];
  for (const h of halves) {
    const part = rounds.slice(h.fromRound - 1, h.toRound);
    out.push(...fixturesForRounds(competitionId, part, matchdayDates(h.firstDate, part.length, breaks), h.fromRound));
  }
  return out.sort((a, b) => parseDate(a.date) - parseDate(b.date) || a.id.localeCompare(b.id));
}
