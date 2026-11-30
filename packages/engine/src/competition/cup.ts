/**
 * Coupe nationale, inspirée du format de la Coupe de Belgique :
 * tirage intégral sans tête de série, matchs secs avec prolongation et tirs au but,
 * demi-finales en aller-retour (prolongation seulement au retour, pas de règle des buts
 * à l'extérieur), finale sur terrain neutre au stade national.
 * Les équipes U23 n'y participent pas. Le tableau final compte 32 clubs : les clubs des deux
 * divisions professionnelles, complétés par les meilleurs clubs amateurs (qualifiés des tours
 * régionaux, non simulés ici) ; s'il y a plus de 32 clubs, un tour préliminaire oppose les moins réputés.
 */
import { Rng, deriveSeed } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { IsoDate, World } from '../world/types.ts';
import type { Fixture } from './types.ts';
import { PACK_CUPS, packCupRealDate } from './nationalCups.ts';
import type { PackCountry } from '../world/packs.ts';

export interface CupRoundDef {
  name: string;
  /** Une date par manche (deux pour un aller-retour). */
  dates: IsoDate[];
  neutral: boolean;
  /** Égalité : tirs au but sans prolongation. */
  noExtraTime?: boolean;
}

export interface CupState {
  id: string;
  name: string;
  rounds: CupRoundDef[];
  /** Clubs encore en lice à l'entrée de chaque tour (rempli au tirage). */
  entrants: string[][];
  /** Clubs exemptés du tour préliminaire, qui entrent au tour 2. */
  byes: string[];
  /** Clubs qui disputent le premier tour. */
  participants?: string[];
  /** Index du dernier tour tiré (-1 : aucun). */
  drawnRound: number;
  winnerId: string | null;
}

function wednesdayOnOrAfter(d: IsoDate): IsoDate {
  let x = d;
  while (weekday(x) !== 3) x = addDays(x, 1);
  return x;
}

export function cupRounds(year: number): CupRoundDef[] {
  const w = (d: string) => wednesdayOnOrAfter(d);
  return [
    { name: 'Tour préliminaire', dates: [w(`${year}-09-16`)], neutral: false },
    { name: 'Seizièmes de finale', dates: [w(`${year}-10-28`)], neutral: false },
    { name: 'Huitièmes de finale', dates: [w(`${year}-12-02`)], neutral: false },
    { name: 'Quarts de finale', dates: [w(`${year + 1}-01-20`)], neutral: false },
    { name: 'Demi-finales', dates: [w(`${year + 1}-02-10`), w(`${year + 1}-03-03`)], neutral: false },
    { name: 'Finale', dates: [w(`${year + 1}-04-28`)], neutral: true },
  ];
}

export function createCup(world: World, year: number): CupState {
  // Hors Belgique : coupe nationale réelle du pack (0.48), aucune au Mexique.
  if ((world.country ?? 'BEL') !== 'BEL') return createPackCup(world, year);
  const byRep = (a: string, b: string) => world.clubs[b]!.reputation - world.clubs[a]!.reputation || a.localeCompare(b);
  const simulated = world.divisions.filter((d) => d.simulated);
  const all = simulated.flatMap((d) => d.clubIds).filter((id) => !world.clubs[id]!.reserveOf);
  if (all.length < 32) {
    // Les meilleurs clubs amateurs complètent le tableau.
    const amateurs = world.divisions.filter((d) => !d.simulated).flatMap((d) => d.clubIds).filter((id) => !world.clubs[id]!.reserveOf).sort(byRep);
    all.push(...amateurs.slice(0, 32 - all.length));
  }
  const extra = all.length - 32;
  if (extra <= 0) {
    return { id: `CUP-${year}`, name: 'Coupe de Belgique', rounds: cupRounds(year).slice(1), entrants: [], byes: [], participants: [...all].sort(), drawnRound: -1, winnerId: null };
  }
  const lowest = [...all].sort(byRep).reverse();
  const prelim = lowest.slice(0, extra * 2);
  return {
    id: `CUP-${year}`,
    name: 'Coupe de Belgique',
    rounds: cupRounds(year),
    entrants: [],
    byes: all.filter((id) => !prelim.includes(id)),
    participants: [...prelim].sort(),
    drawnRound: -1,
    winnerId: null,
  };
}

/**
 * Coupe d'un pack : le tableau commence au tour que les clubs connus remplissent (puissance de deux) ;
 * les clubs restants, les moins réputés, jouent le tour précédent.
 */
function createPackCup(world: World, year: number): CupState {
  const def = PACK_CUPS[world.country as PackCountry];
  const empty: CupState = { id: `CUP-${year}`, name: def?.name ?? 'Coupe nationale', rounds: [], entrants: [], byes: [], participants: [], drawnRound: -1, winnerId: null };
  if (!def) return empty;
  const byRep = (a: string, b: string) => world.clubs[b]!.reputation - world.clubs[a]!.reputation || a.localeCompare(b);
  const levelOf = (id: string) => world.divisions.find((d) => d.clubIds.includes(id))!.level;
  const all = world.divisions.flatMap((d) => d.clubIds).filter((id) => !world.clubs[id]!.reserveOf)
    .sort((a, b) => levelOf(a) - levelOf(b) || byRep(a, b))
    .slice(0, 2 ** def.rounds.length);
  if (all.length < 2) return empty;
  const shift = world.calendarShift ?? 0;
  let prev = '0000-01-01';
  const rounds: CupRoundDef[] = def.rounds.map((r) => {
    const raw = addDays(packCupRealDate(r, year), -shift);
    // La finale garde sa vraie date (souvent un samedi, ou le 1er janvier au Japon).
    const wed = r.name === 'Finale' ? raw : wednesdayNear(raw);
    // Tours rapprochés (Coupe de l'Empereur fin décembre) : la vraie date si le mercredi ne suit pas le tour précédent.
    const date = wed > prev ? wed : raw > prev ? raw : addDays(prev, 3);
    prev = date;
    return { r, date };
  }).map(({ r, date }) => ({
    name: r.name,
    dates: [date],
    neutral: !!r.neutral,
    ...(r.noExtraTime ? { noExtraTime: true } : {}),
  }));
  const p = 2 ** Math.floor(Math.log2(all.length));
  const start = def.rounds.length - Math.log2(p);
  if (all.length === p) return { ...empty, rounds: rounds.slice(start), participants: [...all].sort() };
  const lowest = [...all].sort(byRep).reverse().slice(0, (all.length - p) * 2);
  return { ...empty, rounds: rounds.slice(start - 1), byes: all.filter((id) => !lowest.includes(id)), participants: [...lowest].sort() };
}

/** Mercredi le plus proche d'une date (les coupes se jouent en semaine). */
function wednesdayNear(d: IsoDate): IsoDate {
  const wd = weekday(d);
  return addDays(d, wd === 0 ? 3 : 3 - wd);
}

/** Vainqueur d'une confrontation (un ou deux matchs). */
export function tieWinner(legs: Fixture[]): string | null {
  if (legs.some((f) => !f.result)) return null;
  const last = legs.at(-1)!;
  const goals = new Map<string, number>([[last.homeId, 0], [last.awayId, 0]]);
  for (const f of legs) {
    goals.set(f.homeId, (goals.get(f.homeId) ?? 0) + f.result!.homeGoals);
    goals.set(f.awayId, (goals.get(f.awayId) ?? 0) + f.result!.awayGoals);
  }
  const gh = goals.get(last.homeId)!;
  const ga = goals.get(last.awayId)!;
  if (gh !== ga) return gh > ga ? last.homeId : last.awayId;
  if (last.awayGoalsRule && legs.length === 2) {
    // Buts marqués à l'extérieur : au retour pour le visiteur, à l'aller pour le club qui reçoit au retour.
    const homeAway = legs[0]!.homeId === last.awayId ? legs[0]!.result!.awayGoals : 0;
    const awayAway = last.result!.awayGoals;
    if (homeAway !== awayAway) return homeAway > awayAway ? last.homeId : last.awayId;
  }
  if (last.seedFavorite && !last.result!.penalties) return last.seedFavorite;
  const pens = last.result!.penalties;
  if (!pens) throw new Error(`Confrontation sans vainqueur : ${last.id}`);
  return pens.home > pens.away ? last.homeId : last.awayId;
}

function roundFixtures(fixtures: Fixture[], cup: CupState, round: number): Fixture[] {
  return fixtures.filter((f) => f.competitionId === cup.id && f.round === round + 1);
}

/** Confrontations d'un tour, regroupées par affiche. */
export function roundTies(fixtures: Fixture[], cup: CupState, round: number): Fixture[][] {
  const byTie = new Map<string, Fixture[]>();
  for (const f of roundFixtures(fixtures, cup, round)) {
    const key = f.id.replace(/-L\d$/, '');
    byTie.set(key, [...(byTie.get(key) ?? []), f]);
  }
  return [...byTie.values()].map((legs) => legs.sort((a, b) => a.id.localeCompare(b.id)));
}

/** Clubs qualifiés à l'issue d'un tour, ou null si le tour n'est pas fini. */
export function roundQualifiers(fixtures: Fixture[], cup: CupState, round: number): string[] | null {
  const ties = roundTies(fixtures, cup, round);
  if (ties.length === 0) return null;
  const winners: string[] = [];
  for (const legs of ties) {
    const w = tieWinner(legs);
    if (!w) return null;
    winners.push(w);
  }
  return winners;
}

/**
 * Effectue le tirage du tour suivant si le précédent est terminé.
 * Renvoie les nouveaux matchs créés (vide si rien à tirer).
 */
export function drawNextCupRound(world: World, cup: CupState, fixtures: Fixture[]): Fixture[] {
  const next = cup.drawnRound + 1;
  if (next >= cup.rounds.length || cup.winnerId) return [];
  let entrants: string[];
  if (next === 0 && cup.participants) {
    entrants = [...cup.participants];
  } else if (next === 0) {
    entrants = Object.values(world.clubs)
      .filter((c) => world.divisions.find((d) => d.id === c.divisionId)?.simulated && !cup.byes.includes(c.id))
      .map((c) => c.id)
      .sort();
  } else {
    const q = roundQualifiers(fixtures, cup, next - 1);
    if (!q) return [];
    entrants = next === 1 ? [...cup.byes, ...q].sort() : q;
  }
  const def = cup.rounds[next]!;
  // Sécurité : un tour tiré après sa date prévue (tour précédent en retard) se joue trois jours plus tard.
  if (def.dates.some((d) => d <= world.currentDate)) def.dates = def.dates.map((_, i) => addDays(world.currentDate, 3 + i * 4));
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'cup-draw', cup.id, next));
  const drawn = rng.shuffle(entrants);
  const created: Fixture[] = [];
  for (let i = 0; i + 1 < drawn.length; i += 2) {
    const a = drawn[i]!;
    const b = drawn[i + 1]!;
    const base = `${cup.id}-R${next + 1}-${i / 2 + 1}`;
    if (def.dates.length === 2) {
      created.push({ id: `${base}-L1`, competitionId: cup.id, round: next + 1, date: def.dates[0]!, homeId: a, awayId: b });
      created.push({ id: `${base}-L2`, competitionId: cup.id, round: next + 1, date: def.dates[1]!, homeId: b, awayId: a });
    } else {
      created.push({ id: base, competitionId: cup.id, round: next + 1, date: def.dates[0]!, homeId: a, awayId: b, ...(def.neutral ? { neutral: true } : {}), ...(def.noExtraTime ? { noExtraTime: true } : {}) });
    }
  }
  cup.entrants[next] = entrants;
  cup.drawnRound = next;
  return created;
}

/** Après la finale, enregistre le vainqueur. */
export function updateCupWinner(cup: CupState, fixtures: Fixture[]): void {
  if (cup.winnerId || cup.drawnRound !== cup.rounds.length - 1) return;
  const q = roundQualifiers(fixtures, cup, cup.drawnRound);
  if (q && q.length === 1) cup.winnerId = q[0]!;
}

/** Score du match aller vu depuis les équipes du match retour. */
export function aggregateBefore(fixture: Fixture, fixtures: Fixture[]): { home: number; away: number } | undefined {
  if (!fixture.id.endsWith('-L2')) return undefined;
  const first = fixtures.find((f) => f.id === fixture.id.replace(/-L2$/, '-L1'));
  if (!first?.result) return undefined;
  // Au retour, les rôles sont inversés : l'équipe qui reçoit jouait à l'extérieur à l'aller.
  return { home: first.result.awayGoals, away: first.result.homeGoals };
}
