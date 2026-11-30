/**
 * Coefficients UEFA qui évoluent (0.57) : points des clubs du championnat simulé (Belgique ou France)
 * selon leurs résultats, coefficient de l'association sur 5 saisons, rang et liste d'accès qui en découle.
 *
 * Règles réelles (UEFA, cycle 2024-2027) :
 * - victoire 2 points, nul 1 point ; tours préliminaires comptés pour moitié ; tirs au but sans effet ;
 * - phase de ligue : C1 6 points de participation, puis 0,25 point par rang gagné du 24e au 1er (12 au 1er) ;
 *   C3 0,25 par rang (6 au 1er) ; C4 0,125 par rang du 24e au 9e puis 0,25 jusqu'au 1er (4 au 1er) ;
 * - chaque tour à élimination directe atteint (huitièmes, quarts, demies, finale) : 1,5 en C1, 1 en C3, 0,5 en C4 ;
 * - points d'une saison de l'association = points de ses clubs (bonus compris) / nombre de clubs engagés,
 *   tronqués au millième ; coefficient = somme des 5 dernières saisons ;
 * - le classement à la fin de la saison N fixe les places de la saison N+2 ;
 * - les deux associations aux meilleurs points de la saison N reçoivent une place de plus en phase de ligue
 *   de la Ligue des champions en N+1 ;
 * - coefficient d'un club : somme de ses points sur 5 saisons, au moins 20 % de celui de l'association.
 *
 * Estimations du jeu : les autres associations marquent chaque saison future la moyenne de leurs quatre
 * dernières saisons complètes ; le coefficient d'un club perd chaque été un cinquième de sa valeur (le détail
 * par saison des coefficients réels n'est pas repris) ; les clubs étrangers gardent leur coefficient 2026 ;
 * les paliers des tours préliminaires (points minimaux d'un club éliminé) ne sont pas appliqués.
 */
import type { World } from '../world/types.ts';
import { EURO_CLUBS_2026, type EuroComp } from '../world/europeData.ts';
import type { EuropeState, EuroStage } from './europe.ts';

/** Points des associations, saisons 2022-23 à 2025-26 (UEFA, relevé du 17/09/2026 ; Belgique : football-coefficient.eu, 30/11/2026). */
export const ASSOC_POINTS: Record<string, number[]> = {
  Angleterre: [23, 17.375, 29.464, 28.68],
  Italie: [22.357, 21, 21.875, 19],
  Espagne: [16.571, 16.062, 23.892, 22.093],
  Allemagne: [17.125, 19.357, 18.421, 21.785],
  France: [12.583, 16.25, 17.928, 18.321],
  Portugal: [12.5, 11, 16.25, 20.5],
  Belgique: [14.2, 14.4, 15.65, 11.4],
  'Pays-Bas': [13.5, 10, 15.25, 9.979],
  Turquie: [11.8, 12, 10.3, 11.075],
  Tchéquie: [6.75, 13.5, 10.55, 11.025],
  Pologne: [7.75, 6.875, 11.75, 15.75],
  Grèce: [2.125, 11.4, 12.687, 14.2],
  Norvège: [5.75, 8, 11.812, 8.05],
  Danemark: [5.9, 8.5, 7.656, 12.25],
  Chypre: [5.1, 3.75, 10.562, 12.156],
};
/** Première saison de ASSOC_POINTS (2022-23). */
const FIRST_YEAR = 2022;
/** Rangs réels à la fin de 2025-26 (places de 2027-28) : Belgique 8e, France 5e. */
const RANK_2026: Record<string, number> = { Belgique: 8, France: 5 };

export interface UefaCoefState {
  /** Points de l'association du championnat simulé, par saison jouée dans le jeu (année de début). */
  assoc: Record<number, number>;
  /** Coefficient courant des clubs du championnat simulé. */
  clubs: Record<string, number>;
  /** Rang de l'association à la fin de chaque saison jouée. */
  ranks: Record<number, number>;
}

export function homeAssoc(world: World): string {
  return (world.country ?? 'BEL') === 'FRA' ? 'France' : 'Belgique';
}

/** Points d'une association pour une saison (réels, joués dans le jeu, ou estimés). */
export function assocSeasonPoints(world: World, country: string, year: number): number {
  if (country === homeAssoc(world) && world.uefa?.assoc[year] !== undefined) return world.uefa.assoc[year]!;
  const real = ASSOC_POINTS[country];
  if (!real) return 0;
  const i = year - FIRST_YEAR;
  if (i >= 0 && i < real.length) return real[i]!;
  // Saison future : moyenne des quatre dernières saisons réelles (estimation).
  return Math.round((real.reduce((a, b) => a + b, 0) / real.length) * 1000) / 1000;
}

/** Coefficient d'une association à la fin de la saison `year` (5 saisons). */
export function assocCoefficient(world: World, country: string, year: number): number {
  let s = 0;
  for (let y = year - 4; y <= year; y++) s += assocSeasonPoints(world, country, y);
  return Math.round(s * 1000) / 1000;
}

/** Rang de l'association du jeu à la fin de la saison `year` (borné à 15, liste d'accès connue). */
export function homeRank(world: World, year: number): number {
  const home = homeAssoc(world);
  if (year <= 2025) return RANK_2026[home] ?? 8;
  const mine = assocCoefficient(world, home, year);
  const above = Object.keys(ASSOC_POINTS).filter((c) => c !== home && assocCoefficient(world, c, year) > mine).length;
  return Math.min(15, above + 1);
}

/** L'association du jeu est-elle parmi les deux meilleures de la saison (place de plus en C1 la saison suivante) ? */
export function homeTopSeason(world: World, year: number): boolean {
  const home = homeAssoc(world);
  if (world.uefa?.assoc[year] === undefined) return false;
  const mine = assocSeasonPoints(world, home, year);
  return Object.keys(ASSOC_POINTS).filter((c) => c !== home && assocSeasonPoints(world, c, year) > mine).length < 2;
}

const KO_BONUS: Record<EuroComp, number> = { UCL: 1.5, UEL: 1, UECL: 0.5 };
const QUALIFYING: EuroStage[] = ['Q2', 'Q3', 'PO'];

/** Bonus de classement en phase de ligue (rang à partir de 1). */
export function leagueRankBonus(comp: EuroComp, rank: number): number {
  if (rank < 1 || rank > 24) return comp === 'UCL' ? 6 : 0;
  const base = comp === 'UCL' ? 6 : 0;
  if (comp === 'UECL') return 0.125 * Math.min(16, 25 - rank) + 0.25 * Math.max(0, 9 - rank);
  return base + 0.25 * (25 - rank);
}

/** Points UEFA de chaque club du championnat simulé pour la saison européenne. */
export function seasonClubPoints(state: EuropeState): Record<string, number> {
  const pts: Record<string, number> = {};
  for (const r of state.runs) pts[r.clubId] = 0;
  for (const m of state.matches) {
    if (!m.result) continue;
    const half = QUALIFYING.includes(m.stage);
    for (const [id, gf, ga] of [[m.homeId, m.result.home, m.result.away], [m.awayId, m.result.away, m.result.home]] as const) {
      if (pts[id] === undefined) continue;
      const p = gf > ga ? 2 : gf === ga ? 1 : 0;
      pts[id] += half ? p / 2 : p;
    }
  }
  for (const comp of ['UCL', 'UEL', 'UECL'] as const) {
    const cs = state.comps[comp];
    const table = cs.finalTable ?? [];
    for (const id of cs.league) {
      if (pts[id] === undefined) continue;
      const rank = table.indexOf(id) + 1;
      pts[id] += rank > 0 ? leagueRankBonus(comp, rank) : comp === 'UCL' ? 6 : 0;
    }
    for (const stage of ['R16', 'QF', 'SF', 'F'] as const) for (const id of cs.ko[stage] ?? []) if (pts[id] !== undefined) pts[id] += KO_BONUS[comp];
  }
  return pts;
}

/** Coefficient 2026 d'un club du championnat simulé (plateau réel), sinon 0. */
function realCoefficient(id: string): number {
  return EURO_CLUBS_2026.find((c) => c.belgianId === id || FRENCH_COEF_IDS[c.name] === id)?.coefficient ?? 0;
}
const FRENCH_COEF_IDS: Record<string, string> = {
  'Paris Saint-Germain': 'fra-psg', Lille: 'fra-lille', 'RC Lens': 'fra-lens', 'Olympique lyonnais': 'fra-lyon',
  'Olympique de Marseille': 'fra-marseille', 'Stade rennais': 'fra-rennes', 'AS Monaco': 'fra-monaco',
};

/** Coefficient d'un club du championnat simulé pour la saison qui commence (plancher : 20 % de l'association). */
export function homeClubCoefficient(world: World, clubId: string): number {
  const own = world.uefa?.clubs[clubId] ?? realCoefficient(clubId);
  const lastYear = world.seasonYear - 1;
  const floor = 0.2 * assocCoefficient(world, homeAssoc(world), lastYear);
  return Math.round(Math.max(own, floor) * 1000) / 1000;
}

/**
 * Fin de saison européenne : points des clubs et de l'association, coefficients des clubs et rang.
 * Appelé avec l'état européen de la saison qui s'achève (ou sans, si aucun club n'était engagé).
 */
export function closeUefaSeason(world: World, state: EuropeState | undefined, year: number): void {
  const u = (world.uefa ??= { assoc: {}, clubs: {}, ranks: {} });
  const pts = state ? seasonClubPoints(state) : {};
  const n = Object.keys(pts).length;
  const total = Object.values(pts).reduce((a, b) => a + b, 0);
  u.assoc[year] = n > 0 ? Math.floor((total / n) * 1000) / 1000 : 0;
  const ids = new Set([...Object.keys(u.clubs), ...Object.keys(pts), ...EURO_CLUBS_2026.flatMap((c) => c.belgianId ? [c.belgianId] : FRENCH_COEF_IDS[c.name] ? [FRENCH_COEF_IDS[c.name]!] : [])]);
  for (const id of ids) {
    if (!world.clubs[id]) continue;
    const prev = u.clubs[id] ?? realCoefficient(id);
    u.clubs[id] = Math.round((prev * 0.8 + (pts[id] ?? 0)) * 1000) / 1000;
  }
  u.ranks[year] = homeRank(world, year);
}

export type EuroSlot = { comp: EuroComp; stage: EuroStage };

const S = (comp: EuroComp, stage: EuroStage): EuroSlot => ({ comp, stage });

/**
 * Liste d'accès UEFA 2024-2027 par rang (places du championnat dans l'ordre du classement, puis place du
 * vainqueur de la coupe). Places de C1 et de C3, et nombre de places de C4 : liste d'accès réelle.
 * Tour d'entrée en C4 : estimation (barrages pour les rangs 1 à 5, 3e tour au rang 6, 2e tour ensuite).
 */
export function accessList(rank: number): { league: EuroSlot[]; cup: EuroSlot } {
  const ls = (c: EuroComp) => S(c, 'league');
  if (rank <= 4) return { league: [ls('UCL'), ls('UCL'), ls('UCL'), ls('UCL'), ls('UEL'), S('UECL', 'PO')], cup: ls('UEL') };
  if (rank === 5) return { league: [ls('UCL'), ls('UCL'), ls('UCL'), S('UCL', 'Q3'), ls('UEL'), S('UECL', 'PO')], cup: ls('UEL') };
  if (rank === 6) return { league: [ls('UCL'), ls('UCL'), S('UCL', 'Q3'), S('UEL', 'Q2'), S('UECL', 'Q3')], cup: ls('UEL') };
  if (rank === 7) return { league: [ls('UCL'), S('UCL', 'Q3'), S('UEL', 'Q2'), S('UECL', 'Q2')], cup: ls('UEL') };
  if (rank <= 9) return { league: [ls('UCL'), S('UCL', 'Q3'), S('UEL', 'Q2'), S('UECL', 'Q2')], cup: S('UEL', 'PO') };
  if (rank === 10) return { league: [ls('UCL'), S('UCL', 'Q2'), S('UEL', 'Q2'), S('UECL', 'Q2')], cup: S('UEL', 'PO') };
  if (rank <= 12) return { league: [S('UCL', 'PO'), S('UCL', 'Q2'), S('UEL', 'Q2'), S('UECL', 'Q2')], cup: S('UEL', 'PO') };
  if (rank <= 14) return { league: [S('UCL', 'PO'), S('UCL', 'Q2'), S('UECL', 'Q2'), S('UECL', 'Q2')], cup: S('UEL', 'Q3') };
  return { league: [S('UCL', 'Q2'), S('UCL', 'Q2'), S('UECL', 'Q2'), S('UECL', 'Q2')], cup: S('UEL', 'Q3') };
}

const STRENGTH: Record<string, number> = {
  'UCL:league': 0, 'UCL:PO': 1, 'UCL:Q3': 2, 'UCL:Q2': 3, 'UEL:league': 4, 'UEL:PO': 5, 'UEL:Q3': 6, 'UEL:Q2': 7,
  'UECL:league': 8, 'UECL:PO': 9, 'UECL:Q3': 10, 'UECL:Q2': 11,
};

/**
 * Engagés d'une saison d'après le rang de l'association, le classement final et le vainqueur de la coupe.
 * Un vainqueur de coupe déjà qualifié par le championnat laisse sa place au club le mieux classé non
 * qualifié (règle UEFA) ; `extraUcl` ajoute la place de phase de ligue de C1 gagnée par l'association.
 */
export function entriesForRank(rank: number, table: string[], cupWinnerId: string | null, extraUcl = false): { clubId: string; comp: EuroComp; stage: EuroStage }[] {
  const { league, cup } = accessList(rank);
  const slots = [...league];
  if (extraUcl) slots.push(S('UCL', 'league'));
  const cupOutside = !!cupWinnerId && (!table.includes(cupWinnerId) || table.indexOf(cupWinnerId) >= slots.length);
  const out: { clubId: string; comp: EuroComp; stage: EuroStage }[] = [];
  if (cupOutside) out.push({ clubId: cupWinnerId!, ...cup });
  else if (cupWinnerId) slots.push(cup);
  slots.sort((a, b) => STRENGTH[`${a.comp}:${a.stage}`]! - STRENGTH[`${b.comp}:${b.stage}`]!);
  const rest = table.filter((id) => !(cupOutside && id === cupWinnerId));
  slots.forEach((s, i) => { if (rest[i]) out.push({ clubId: rest[i]!, ...s }); });
  return out;
}

/**
 * Classement en cours de saison de l'association du jeu : points de la saison (d'après les matchs déjà
 * joués), coefficient sur 5 saisons et rang provisoire, qui fixera les places de la saison `year + 2`.
 */
export function liveHomeStanding(world: World, state: EuropeState): { year: number; seasonPoints: number; coefficient: number; rank: number; clubPoints: Record<string, number> } {
  const year = state.year;
  const home = homeAssoc(world);
  const clubPoints = seasonClubPoints(state);
  const n = Object.keys(clubPoints).length;
  const seasonPoints = n > 0 ? Math.floor((Object.values(clubPoints).reduce((a, b) => a + b, 0) / n) * 1000) / 1000 : 0;
  let coefficient = seasonPoints;
  for (let y = year - 4; y < year; y++) coefficient += assocSeasonPoints(world, home, y);
  coefficient = Math.round(coefficient * 1000) / 1000;
  const above = Object.keys(ASSOC_POINTS).filter((c) => c !== home && assocCoefficient(world, c, year) > coefficient).length;
  return { year, seasonPoints, coefficient, rank: Math.min(15, above + 1), clubPoints };
}
