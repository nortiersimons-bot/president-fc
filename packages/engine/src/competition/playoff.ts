/**
 * Barrages de montée de Challenger Pro League (format 2026-27) : les quatre meilleurs clubs
 * éligibles derrière le champion (les équipes U23 ne sont pas éligibles) jouent des demi-finales
 * et une finale en aller-retour ; seul le vainqueur de la finale monte.
 * Appariement du jeu : 1er éligible contre 4e, 2e contre 3e, le mieux classé reçoit au retour.
 */
import { addDays, weekday } from '../world/dates.ts';
import type { IsoDate, World } from '../world/types.ts';
import { roundQualifiers, type CupState } from './cup.ts';
import type { Fixture, StandingRow } from './types.ts';

export function createPlayoff(year: number, divisionId: string): CupState {
  return {
    id: `PO-${divisionId}-${year}`,
    name: 'Barrages de montée',
    rounds: [
      { name: 'Demi-finales des barrages', dates: [], neutral: false },
      { name: 'Finale des barrages', dates: [], neutral: false },
    ],
    entrants: [],
    byes: [],
    drawnRound: -1,
    winnerId: null,
  };
}

/** Clubs pouvant monter : hors équipes U23, dans l'ordre du classement. */
export function promotableOrder(world: World, rows: StandingRow[]): string[] {
  return rows.map((r) => r.clubId).filter((id) => !world.clubs[id]!.reserveOf);
}

function nextDay(from: IsoDate, wd: number): IsoDate {
  let d = addDays(from, 1);
  while (weekday(d) !== wd) d = addDays(d, 1);
  return d;
}

function twoLegs(po: CupState, round: number, pairs: [string, string][], first: IsoDate): Fixture[] {
  const second = addDays(first, 4);
  po.rounds[round]!.dates = [first, second];
  const out: Fixture[] = [];
  pairs.forEach(([better, worse], i) => {
    const base = `${po.id}-R${round + 1}-${i + 1}`;
    out.push({ id: `${base}-L1`, competitionId: po.id, round: round + 1, date: first, homeId: worse, awayId: better });
    out.push({ id: `${base}-L2`, competitionId: po.id, round: round + 1, date: second, homeId: better, awayId: worse });
  });
  return out;
}

/**
 * Crée les matchs du tour suivant quand c'est possible : demi-finales une fois le championnat
 * terminé, finale une fois les demi-finales jouées. Renvoie les matchs créés.
 */
export function drawPlayoff(world: World, po: CupState, fixtures: Fixture[], leagueDone: boolean, rows: StandingRow[] | null, today: IsoDate): Fixture[] {
  if (po.winnerId) return [];
  if (po.drawnRound === -1) {
    if (!leagueDone || !rows) return [];
    const eligible = promotableOrder(world, rows).slice(1, 5);
    po.entrants[0] = eligible;
    if (eligible.length < 4) {
      po.winnerId = eligible[0] ?? 'none';
      return [];
    }
    po.drawnRound = 0;
    return twoLegs(po, 0, [[eligible[0]!, eligible[3]!], [eligible[1]!, eligible[2]!]], nextDay(today, 3));
  }
  if (po.drawnRound === 0) {
    const q = roundQualifiers(fixtures, po, 0);
    if (!q) return [];
    const seeds = po.entrants[0]!;
    const [a, b] = [...q].sort((x, y) => seeds.indexOf(x) - seeds.indexOf(y));
    po.entrants[1] = [a!, b!];
    po.drawnRound = 1;
    return twoLegs(po, 1, [[a!, b!]], nextDay(today, 3));
  }
  const q = roundQualifiers(fixtures, po, 1);
  if (q && q.length === 1) po.winnerId = q[0]!;
  return [];
}
