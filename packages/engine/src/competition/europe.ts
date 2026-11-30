/**
 * Coupes d'Europe (Ligue des champions, Ligue Europa, Ligue Conférence) au format 2024-2027 :
 * tours préliminaires en aller-retour, phase de ligue à 36 clubs (8 matchs en C1 et C3, 6 en C4),
 * barrages pour les 9e à 24e, puis élimination directe et finale sur terrain neutre.
 *
 * Les clubs étrangers ne sont pas simulés joueur par joueur : chacun a un niveau tiré de sa note
 * footballtransfers (même échelle que les clubs belges). Les scores suivent une loi de Poisson
 * dont l'écart dépend de la différence de niveau (choix du jeu, voir GOAL_MODEL). Les clubs belges
 * jouent avec leur effectif réel : niveau de leur onze du jour, fatigue et moral après le match.
 *
 * Simplifications assumées : les tours préliminaires ne sont joués que par les clubs belges (les
 * autres places viennent du plateau réel 2026-27) ; le tirage de la phase de ligue suit la règle des
 * chapeaux (deux adversaires par chapeau en C1/C3, un en C4) en évitant les clubs du même pays quand c'est
 * possible ; les saisons suivantes reprennent le plateau 2026-27, faute de participants réels connus.
 */
import { Rng, deriveSeed } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { levelFromSkill } from '../world/belgium.ts';
import { selectLineup, matchReadiness } from '../match/lineup.ts';
import { recordFlow } from '../finance/ledger.ts';
import { cents } from '../money.ts';
import { u } from '../world/context.ts';
import type { IsoDate, World } from '../world/types.ts';
import {
  BELGIAN_ENTRIES_2026, EURO_CALENDAR_2026, EURO_CLUBS_2026, QUALIFYING_OPPONENTS, QUALIFYING_PRIZES, UEFA_PRIZES, VALUE_PILLAR_EUROS,
  type EuroClub, type EuroComp,
} from '../world/europeData.ts';

export type QualRound = 'Q2' | 'Q3' | 'PO';
export type EuroStage = QualRound | 'league' | 'KPO' | 'R16' | 'QF' | 'SF' | 'F';

export const COMP_NAME: Record<EuroComp, string> = { UCL: 'Ligue des champions', UEL: 'Ligue Europa', UECL: 'Ligue Conférence' };
export const STAGE_NAME: Record<EuroStage, string> = {
  Q2: '2e tour préliminaire', Q3: '3e tour préliminaire', PO: 'Barrages', league: 'Phase de ligue',
  KPO: 'Barrages de la phase finale', R16: 'Huitièmes de finale', QF: 'Quarts de finale', SF: 'Demi-finales', F: 'Finale',
};

export interface EuroTeam {
  id: string;
  name: string;
  country: string;
  coefficient: number;
  /** Niveau sur l'échelle des clubs belges (absent pour un club belge : calculé d'après son onze). */
  level?: number;
  /** Niveau estimé faute de note publiée. */
  estimated?: boolean;
  belgian?: boolean;
}

export interface EuroMatch {
  id: string;
  comp: EuroComp;
  stage: EuroStage;
  /** Journée de phase de ligue (1 à 8) ou manche (1, 2) d'une confrontation. */
  round: number;
  date: IsoDate;
  homeId: string;
  awayId: string;
  neutral?: boolean;
  result?: { home: number; away: number; extraTime?: boolean; penalties?: { home: number; away: number } };
  attendance?: number;
}

export interface EuroCompState {
  comp: EuroComp;
  /** Participants de la phase de ligue (fixés au tirage). */
  league: string[];
  leagueDrawn: boolean;
  /** Clubs qualifiés pour chaque tour à élimination directe. */
  ko: Partial<Record<'KPO' | 'R16' | 'QF' | 'SF' | 'F', string[]>>;
  winnerId?: string;
  /** Classement final de la phase de ligue (identifiants). */
  finalTable?: string[];
}

/** Parcours d'un club belge. */
export interface BelgianRun {
  clubId: string;
  comp: EuroComp;
  stage: EuroStage;
  /** Adversaires imposés (2026-27 : adversaires réels), valables dans la compétition d'entrée. */
  opponents: Partial<Record<QualRound, string>>;
  entryComp: EuroComp;
  out?: boolean;
  /** Ce que le club a touché de l'UEFA cette saison (euros). */
  prizeEuros: number;
  history: string[];
}

export interface EuropeState {
  year: number;
  teams: Record<string, EuroTeam>;
  matches: EuroMatch[];
  comps: Record<EuroComp, EuroCompState>;
  runs: BelgianRun[];
  /** Clubs étrangers qualifiés pour une phase de ligue en éliminant un club belge en barrage. */
  foreignQualified: { comp: EuroComp; id: string }[];
}

const COMPS: EuroComp[] = ['UCL', 'UEL', 'UECL'];

/**
 * Modèle de score (choix du jeu) : moyenne de 1,5 but par équipe, avantage du terrain de 0,1 et 0,15 par
 * point de niveau d'écart (log des moyennes). Exemple : un club à 14,7 contre un club à 17,4, à domicile :
 * 1,1 but contre 2,0. Moyenne d'environ 3 buts par match, comme en phase de ligue 2025-26.
 */
export const GOAL_MODEL = { base: 1.5, home: 0.1, perLevel: 0.15 };

// ——— Niveau des clubs étrangers ———

/**
 * Faute de note publiée, la note est estimée d'après le coefficient UEFA : régression linéaire de la note
 * sur le logarithme du coefficient, ajustée sur les clubs dont on connaît les deux.
 */
function skillRegression(): (coef: number) => number {
  const known = EURO_CLUBS_2026.filter((c) => c.skill !== undefined && c.coefficient > 0);
  const xs = known.map((c) => Math.log(c.coefficient));
  const ys = known.map((c) => c.skill!);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0, den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i]! - my); den += (x - mx) ** 2; });
  const slope = den ? num / den : 0;
  return (coef: number) => my + slope * (Math.log(Math.max(1, coef)) - mx);
}
const estimateSkill = skillRegression();
/** Note retenue pour un adversaire de préliminaire sans note ni coefficient : médiane des notes du chapeau 4 de C4. */
const UNKNOWN_QUALIFIER_SKILL = (() => {
  const v = EURO_CLUBS_2026.filter((c) => c.comp === 'UECL' && c.pot >= 4 && c.skill !== undefined).map((c) => c.skill!).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)]! : 54;
})();

function slug(name: string): string {
  return 'EU-' + name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
}

function teamFrom(c: EuroClub): EuroTeam {
  if (c.belgianId) return { id: c.belgianId, name: c.name, country: c.country, coefficient: c.coefficient, belgian: true };
  const skill = c.skill ?? (c.coefficient > 0 ? estimateSkill(c.coefficient) : UNKNOWN_QUALIFIER_SKILL);
  return { id: slug(c.name), name: c.name, country: c.country, coefficient: c.coefficient, level: Math.round(levelFromSkill(skill) * 100) / 100, ...(c.skill === undefined ? { estimated: true } : {}) };
}

/** Coefficient plancher d'un club belge sans coefficient propre : 20 % de celui de l'association (12,45, comme Saint-Trond). */
const BELGIAN_FLOOR_COEF = 12.45;

/** Niveau d'un club belge pour un match : moyenne de la forme du jour de son onze probable. */
export function belgianLevel(world: World, clubId: string, seed: string): number {
  const club = world.clubs[clubId]!;
  const lineup = selectLineup(club, world.players, Rng.fromSeed(seed), 'cup');
  const v = lineup.starters.map((s) => matchReadiness(world.players[s.playerId]!, s.position));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 10;
}

// ——— Calendrier ———

/** Date de la saison `year` correspondant à une date du calendrier 2026-27 (même jour de semaine, à ±3 jours). */
function shiftDate(d: IsoDate, year: number): IsoDate {
  if (year === 2026) return d;
  const delta = year - 2026;
  // 364 jours par an : on garde le jour de la semaine (mardi, mercredi, jeudi), avec un recalage tous les 7 ans.
  let shifted = addDays(d, delta * 364);
  const target = `${Number(d.slice(0, 4)) + delta}${d.slice(4)}`;
  while (shifted < addDays(target, -3)) shifted = addDays(shifted, 7);
  while (shifted > addDays(target, 3)) shifted = addDays(shifted, -7);
  return shifted;
}

function cal(comp: EuroComp, year: number) {
  const c = EURO_CALENDAR_2026[comp];
  const s = (d: string) => shiftDate(d, year);
  return {
    qualifying: Object.fromEntries(Object.entries(c.qualifying).map(([k, v]) => [k, [s(v[0]), s(v[1])]])) as Record<'Q1' | 'Q2' | 'Q3' | 'PO', [IsoDate, IsoDate]>,
    league: c.league.map(s),
    KPO: c.koPlayoff.map(s) as [IsoDate, IsoDate],
    R16: c.r16.map(s) as [IsoDate, IsoDate],
    QF: c.qf.map(s) as [IsoDate, IsoDate],
    SF: c.sf.map(s) as [IsoDate, IsoDate],
    F: s(c.final),
    finalVenue: c.finalVenue,
  };
}

/** Date du tirage de la phase de ligue : le lendemain du dernier match de barrage. */
function leagueDrawDate(comp: EuroComp, year: number): IsoDate {
  return addDays(cal(comp, year).qualifying.PO[1], 2);
}

// ——— Accès des clubs belges ———

/**
 * Places belges d'une saison suivante, d'après le classement final et la coupe (liste d'accès UEFA
 * 2024-2027, Belgique 8e au classement des associations pour 2027-28) : champion en phase de ligue de C1,
 * 2e au 3e tour de C1, vainqueur de la coupe en barrage de C3, 3e au 2e tour de C3, 4e au 2e tour de C4.
 * Si le vainqueur de la coupe est déjà qualifié par le championnat, sa place revient au club suivant du
 * classement (simplification : les places du championnat glissent d'un cran).
 */
export function belgianEntries(table: string[], cupWinnerId: string | null): { clubId: string; comp: EuroComp; stage: EuroStage }[] {
  const slots: { comp: EuroComp; stage: EuroStage }[] = [
    { comp: 'UCL', stage: 'league' }, { comp: 'UCL', stage: 'Q3' }, { comp: 'UEL', stage: 'Q2' }, { comp: 'UECL', stage: 'Q2' },
  ];
  const out: { clubId: string; comp: EuroComp; stage: EuroStage }[] = [];
  const cupOutside = cupWinnerId && !table.slice(0, 4).includes(cupWinnerId);
  if (cupOutside) out.push({ clubId: cupWinnerId!, comp: 'UEL', stage: 'PO' });
  const league = table.filter((id) => id !== (cupOutside ? cupWinnerId : null));
  slots.forEach((s, i) => { if (league[i]) out.push({ clubId: league[i]!, ...s }); });
  if (!cupOutside && cupWinnerId) {
    // Le vainqueur de la coupe déjà qualifié : le 5e prend le barrage de C3 à sa place.
    const fifth = league[4];
    if (fifth) out.push({ clubId: fifth, comp: 'UEL', stage: 'PO' });
  }
  return out;
}

/**
 * Clubs français du plateau 2026-27 et leur identifiant dans le pack France (phase 3F). Dans une partie en
 * France, ces clubs sont simulés avec leur effectif, comme les clubs belges dans une partie en Belgique.
 */
const FRENCH_IDS: Record<string, string> = {
  'Paris Saint-Germain': 'fra-psg', Lille: 'fra-lille', 'RC Lens': 'fra-lens', 'Olympique lyonnais': 'fra-lyon',
  'Olympique de Marseille': 'fra-marseille', 'Stade rennais': 'fra-rennes', 'AS Monaco': 'fra-monaco',
};

/** Pays du championnat simulé (Belgique ou France), tel qu'il est écrit dans le plateau européen. */
function homeCountry(world: World): string {
  return (world.country ?? 'BEL') === 'FRA' ? 'France' : 'Belgique';
}

/** Engagés français réels de 2026-27 : tous directement en phase de ligue. */
export function frenchEntries2026(): { clubId: string; comp: EuroComp; stage: EuroStage }[] {
  return EURO_CLUBS_2026.filter((c) => FRENCH_IDS[c.name]).map((c) => ({ clubId: FRENCH_IDS[c.name]!, comp: c.comp, stage: 'league' as EuroStage }));
}

/**
 * Places françaises d'une saison suivante (liste d'accès UEFA 2024-2027, France 5e association) : 1er à 3e en
 * phase de ligue de C1, 4e au 3e tour de C1 ; vainqueur de la Coupe de France et 5e en phase de ligue de C3 ;
 * 6e en barrage de C4. Places de C3 et de C4 : ESTIMATION (non vérifiées). Un vainqueur de coupe déjà
 * qualifié laisse sa place au club suivant du classement.
 */
export function frenchEntries(table: string[], cupWinnerId: string | null): { clubId: string; comp: EuroComp; stage: EuroStage }[] {
  const slots: { comp: EuroComp; stage: EuroStage }[] = [
    { comp: 'UCL', stage: 'league' }, { comp: 'UCL', stage: 'league' }, { comp: 'UCL', stage: 'league' }, { comp: 'UCL', stage: 'Q3' },
    { comp: 'UEL', stage: 'league' }, { comp: 'UECL', stage: 'PO' },
  ];
  const out: { clubId: string; comp: EuroComp; stage: EuroStage }[] = [];
  const cupOutside = cupWinnerId && table.includes(cupWinnerId) && !table.slice(0, 5).includes(cupWinnerId);
  if (cupOutside) out.push({ clubId: cupWinnerId!, comp: 'UEL', stage: 'league' });
  const league = table.filter((id) => id !== (cupOutside ? cupWinnerId : null));
  const n = cupOutside ? slots.length : slots.length + 1;
  const all = cupOutside ? slots : [...slots.slice(0, 5), { comp: 'UEL' as EuroComp, stage: 'league' as EuroStage }, slots[5]!];
  all.slice(0, n).forEach((sl, i) => { if (league[i]) out.push({ clubId: league[i]!, ...sl }); });
  return out;
}

// ——— Création ———

export function createEurope(world: World, year: number, entries?: { clubId: string; comp: EuroComp; stage: EuroStage }[]): EuropeState {
  const teams: Record<string, EuroTeam> = {};
  const home = homeCountry(world);
  for (const c of [...EURO_CLUBS_2026, ...QUALIFYING_OPPONENTS]) {
    // Les clubs du championnat simulé ne figurent jamais comme clubs étrangers.
    if (home === 'France' && c.country === 'France') continue;
    const t = teamFrom(c);
    if (t.belgian) continue;
    teams[t.id] = t;
  }
  const comps = Object.fromEntries(COMPS.map((k) => [k, { comp: k, league: [], leagueDrawn: false, ko: {} }])) as unknown as Record<EuroComp, EuroCompState>;
  const runs: BelgianRun[] = [];
  const list = year === 2026 && !entries
    ? BELGIAN_ENTRIES_2026.map((e) => ({ clubId: e.clubId, comp: e.comp, stage: (e.round === 'league' ? 'league' : e.round) as EuroStage, opponents: e.opponents }))
    : (entries ?? []).map((e) => ({ ...e, opponents: {} as Partial<Record<QualRound, string>> }));
  for (const e of list) {
    const club = world.clubs[e.clubId];
    if (!club) continue;
    const real = EURO_CLUBS_2026.find((c) => c.belgianId === e.clubId || FRENCH_IDS[c.name] === e.clubId);
    // Coefficient plancher : 20 % de celui de l'association (France : estimation à 14).
    teams[e.clubId] = { id: e.clubId, name: club.name, country: home, coefficient: real?.coefficient ?? (home === 'France' ? 14 : BELGIAN_FLOOR_COEF), belgian: true };
    const opponents: Partial<Record<QualRound, string>> = {};
    for (const [r, name] of Object.entries(e.opponents) as [QualRound, string][]) {
      const t = Object.values(teams).find((x) => x.name === name);
      if (t) opponents[r] = t.id;
    }
    runs.push({ clubId: e.clubId, comp: e.comp, entryComp: e.comp, stage: e.stage, opponents, prizeEuros: 0, history: [] });
  }
  const state: EuropeState = { year, teams, matches: [], comps, runs, foreignQualified: [] };
  for (const run of runs) if (run.stage !== 'league') scheduleQualifier(world, state, run);
  return state;
}

/** Plateau de référence d'une compétition (clubs étrangers), hors clubs belges. */
function basePool(comp: EuroComp, state: EuropeState): string[] {
  return EURO_CLUBS_2026.filter((c) => c.comp === comp && !c.belgianId).map((c) => slug(c.name)).filter((id) => state.teams[id]);
}

function scheduleQualifier(world: World, state: EuropeState, run: BelgianRun): void {
  const round = run.stage as QualRound;
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'euro-qual', String(state.year), run.clubId, run.comp, round));
  let opp = run.comp === run.entryComp ? run.opponents[round] : undefined;
  if (!opp || state.matches.some((m) => m.homeId === opp || m.awayId === opp)) {
    // Adversaire tiré parmi les clubs étrangers des chapeaux inférieurs de la compétition visée (ou de la C4).
    const pool = EURO_CLUBS_2026.filter((c) => !c.belgianId && c.pot >= 3 && (c.comp === run.comp || c.comp === 'UECL')).map((c) => slug(c.name))
      .filter((id) => state.teams[id] && !state.matches.some((m) => m.homeId === id || m.awayId === id));
    opp = rng.pick(pool);
  }
  const [d1, d2] = cal(run.comp, state.year).qualifying[round];
  // Le club au plus haut coefficient (tête de série) reçoit au retour.
  const seeded = state.teams[run.clubId]!.coefficient >= state.teams[opp]!.coefficient;
  const first = seeded ? opp : run.clubId;
  const second = seeded ? run.clubId : opp;
  const base = `${state.year}-${run.comp}-${round}-${run.clubId}`;
  state.matches.push({ id: `${base}-L1`, comp: run.comp, stage: round, round: 1, date: d1, homeId: first, awayId: second });
  state.matches.push({ id: `${base}-L2`, comp: run.comp, stage: round, round: 2, date: d2, homeId: second, awayId: first });
}

// ——— Match ———

function levelOf(world: World, state: EuropeState, id: string, seed: string): number {
  const t = state.teams[id]!;
  return t.belgian ? belgianLevel(world, id, seed) : t.level!;
}

function playMatch(world: World, state: EuropeState, m: EuroMatch, knockout: { first?: EuroMatch } | null): void {
  const seed = deriveSeed(world.seed, 'euro-match', m.id);
  const rng = Rng.fromSeed(seed);
  const lh = levelOf(world, state, m.homeId, deriveSeed(seed, 'h'));
  const la = levelOf(world, state, m.awayId, deriveSeed(seed, 'a'));
  const adv = m.neutral ? 0 : GOAL_MODEL.home;
  const d = lh - la;
  const lamH = GOAL_MODEL.base * Math.exp(GOAL_MODEL.perLevel * d + adv);
  const lamA = GOAL_MODEL.base * Math.exp(-GOAL_MODEL.perLevel * d - adv);
  let home = rng.poisson(lamH);
  let away = rng.poisson(lamA);
  const result: EuroMatch['result'] = { home, away };
  const decisive = knockout && (m.round === 2 || m.stage === 'F');
  if (decisive) {
    const aggH = home + (knockout.first ? knockout.first.result!.away : 0);
    const aggA = away + (knockout.first ? knockout.first.result!.home : 0);
    if (aggH === aggA) {
      // Prolongation (un tiers d'un match), puis tirs au but.
      const eh = rng.poisson(lamH / 3), ea = rng.poisson(lamA / 3);
      home += eh; away += ea;
      result.home = home; result.away = away; result.extraTime = true;
      if (eh === ea) {
        let ph = 0, pa = 0;
        for (let i = 0; i < 5; i++) { if (rng.chance(0.76)) ph++; if (rng.chance(0.76)) pa++; }
        while (ph === pa) { if (rng.chance(0.76)) ph++; if (rng.chance(0.76)) pa++; }
        result.penalties = { home: ph, away: pa };
      }
    }
  }
  m.result = result;
  for (const [id, gf, ga, side] of [[m.homeId, home, away, 'h'], [m.awayId, away, home, 'a']] as const) {
    if (state.teams[id]?.belgian) belgianAfterMatch(world, id, gf, ga, deriveSeed(seed, side));
  }
  if (!m.neutral && state.teams[m.homeId]?.belgian) m.attendance = gate(world, state, m);
}

/** Fatigue et moral de l'onze belge après un match européen. */
export function belgianAfterMatch(world: World, clubId: string, gf: number, ga: number, seed: string): void {
  const club = world.clubs[clubId]!;
  const lineup = selectLineup(club, world.players, Rng.fromSeed(seed), 'cup');
  for (const s of lineup.starters) {
    const p = world.players[s.playerId]!;
    p.fatigue = Math.min(100, p.fatigue + (32 - p.attributes.stamina * 0.8));
    p.morale = Math.max(0, Math.min(100, p.morale + (gf > ga ? 4 : gf < ga ? -3 : 0)));
  }
}

/**
 * Billetterie d'un match européen à domicile (estimation du jeu) : affluence moyenne du club en
 * championnat cette saison, majorée de 15 % en C1, plafonnée à la capacité ; tous les billets sont
 * vendus à l'unité, au prix du championnat majoré de 50 % (C1), 20 % (C3) ou 0 % (C4).
 */
function gate(world: World, state: EuropeState, m: EuroMatch): number {
  const club = world.clubs[m.homeId]!;
  const f = world.finance[club.id];
  if (!f) return 0;
  const boost = m.comp === 'UCL' ? 1.15 : m.comp === 'UEL' ? 1.05 : 1;
  const base = f.seasonTicketHolders > 0 ? Math.max(f.seasonTicketHolders * 1.1, club.stadiumCapacity * 0.6) : club.stadiumCapacity * 0.6;
  const attendance = Math.round(Math.min(club.stadiumCapacity, base * boost));
  const price = f.prices.matchday * (m.comp === 'UCL' ? 1.5 : m.comp === 'UEL' ? 1.2 : 1);
  const away = state.teams[m.awayId]!.name;
  recordFlow(world, club.id, world.currentDate, 'ticketing', cents(Math.round(attendance * price / 100) * 100), `${COMP_NAME[m.comp]} : billetterie contre ${away} (${attendance} spectateurs)`);
  return attendance;
}

// ——— Primes UEFA ———

function pay(world: World, state: EuropeState, clubId: string, euros: number, label: string): void {
  if (euros <= 0 || !state.teams[clubId]?.belgian || !world.finance[clubId]) return;
  recordFlow(world, clubId, world.currentDate, 'uefa-prize', cents(Math.round(u(euros)) * 100), label);
  const run = state.runs.find((r) => r.clubId === clubId);
  if (run) run.prizeEuros += Math.round(euros);
}

// ——— Phase de ligue ———

function drawLeague(world: World, state: EuropeState, comp: EuroComp): void {
  const cs = state.comps[comp];
  const belgians = state.runs.filter((r) => r.comp === comp && r.stage === 'league' && !r.out).map((r) => r.clubId);
  // Qualifiés étrangers des préliminaires joués contre des clubs belges.
  const winners = state.foreignQualified.filter((q) => q.comp === comp).map((q) => q.id);
  // Un club déjà tiré dans une autre compétition n'y figure pas deux fois.
  const used = new Set(COMPS.filter((k) => k !== comp).flatMap((k) => state.comps[k].league));
  const ids = [...new Set([...winners, ...basePool(comp, state)])].filter((id) => !used.has(id));
  const byCoef = (a: string, b: string) => state.teams[b]!.coefficient - state.teams[a]!.coefficient || a.localeCompare(b);
  const size = 36 - belgians.length;
  // Trop de clubs : on retire les plus faibles coefficients ; pas assez : on complète avec le plateau inférieur.
  // Les qualifiés des barrages gardent leur place ; on retire les plus faibles coefficients du plateau.
  let foreign = [...winners.filter((id) => !used.has(id)), ...ids.filter((id) => state.teams[id] && !winners.includes(id)).sort(byCoef)];
  if (foreign.length > size) foreign = foreign.slice(0, size);
  if (foreign.length < size) {
    // Places libres : clubs des compétitions inférieures, puis adversaires des préliminaires, puis tout club inutilisé.
    const lowers = COMPS.slice(COMPS.indexOf(comp) + 1);
    const candidates = [
      ...lowers.flatMap((k) => basePool(k, state).sort(byCoef)),
      ...QUALIFYING_OPPONENTS.map((c) => slug(c.name)),
      ...Object.keys(state.teams).filter((id) => !state.teams[id]!.belgian).sort(byCoef),
    ];
    for (const id of candidates) {
      if (foreign.length >= size) break;
      if (!foreign.includes(id) && !used.has(id) && state.teams[id] && !state.teams[id]!.belgian) foreign.push(id);
    }
  }
  cs.league = [...foreign, ...belgians].sort(byCoef);
  cs.leagueDrawn = true;
  const potSize = comp === 'UECL' ? 6 : 9;
  const pots: string[][] = [];
  for (let i = 0; i < cs.league.length; i += potSize) pots.push(cs.league.slice(i, i + potSize));
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'euro-draw', String(state.year), comp));
  const pairs = buildPairs(state, pots, comp === 'UECL' ? 1 : 2, rng);
  const dates = cal(comp, state.year).league;
  assignMatchdays(state, comp, pairs, dates, rng);
}

/** Affiches de la phase de ligue : chaque club rencontre `perPot` adversaires de chaque chapeau. */
function buildPairs(state: EuropeState, pots: string[][], perPot: number, rng: Rng): [string, string][] {
  const country = (id: string) => { const t = state.teams[id]; if (!t) throw new Error(`Club européen inconnu : ${id}`); return t.country; };
  let best: [string, string][] = [];
  let bestClash = Infinity;
  for (let attempt = 0; attempt < 60; attempt++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < pots.length; i++) {
      for (let j = i; j < pots.length; j++) {
        const a = pots[i]!, b = rng.shuffle(pots[j]!);
        const n = a.length;
        if (i === j) {
          // Dans le même chapeau : un cycle (deux adversaires) ou des paires (un adversaire).
          const order = rng.shuffle(a);
          if (perPot === 2) for (let k = 0; k < n; k++) pairs.push([order[k]!, order[(k + 1) % n]!]);
          else for (let k = 0; k + 1 < n; k += 2) pairs.push(rng.chance(0.5) ? [order[k]!, order[k + 1]!] : [order[k + 1]!, order[k]!]);
        } else if (perPot === 2) {
          for (let k = 0; k < n; k++) { pairs.push([a[k]!, b[k]!]); pairs.push([b[(k + 1) % n]!, a[k]!]); }
        } else {
          for (let k = 0; k < n; k++) pairs.push(rng.chance(0.5) ? [a[k]!, b[k]!] : [b[k]!, a[k]!]);
        }
      }
    }
    const clash = pairs.filter(([h, a]) => country(h) === country(a)).length;
    if (clash < bestClash) { best = pairs; bestClash = clash; }
    if (clash === 0) break;
  }
  return best;
}

/**
 * Répartit les affiches sur les journées : chaque club joue au plus une fois par journée ; les matchs des
 * clubs belges sont placés d'abord. Une affiche sans journée libre pour les deux clubs étrangers est placée
 * sur la journée la moins chargée (sans effet : ces clubs ne sont pas simulés joueur par joueur).
 */
function assignMatchdays(state: EuropeState, comp: EuroComp, pairs: [string, string][], dates: IsoDate[], rng: Rng): void {
  const busy = new Map<string, Set<number>>();
  const isBel = (id: string) => !!state.teams[id]!.belgian;
  const ordered = [...rng.shuffle(pairs)].sort((x, y) => Number(isBel(y[0]) || isBel(y[1])) - Number(isBel(x[0]) || isBel(x[1])));
  const load = new Array(dates.length).fill(0);
  ordered.forEach(([h, a], idx) => {
    const bh = busy.get(h) ?? new Set(), ba = busy.get(a) ?? new Set();
    let day = -1;
    const free = dates.map((_, d) => d).filter((d) => !bh.has(d) && !ba.has(d));
    if (free.length) day = free.sort((x, y) => load[x] - load[y] || x - y)[0]!;
    else day = dates.map((_, d) => d).sort((x, y) => load[x] - load[y] || x - y)[0]!;
    bh.add(day); ba.add(day); busy.set(h, bh); busy.set(a, ba); load[day]++;
    state.matches.push({ id: `${state.year}-${comp}-L-${idx + 1}`, comp, stage: 'league', round: day + 1, date: dates[day]!, homeId: h, awayId: a });
  });
}

export interface EuroRow { id: string; played: number; w: number; d: number; l: number; gf: number; ga: number; pts: number }

export function leagueTable(state: EuropeState, comp: EuroComp): EuroRow[] {
  const rows = new Map<string, EuroRow>(state.comps[comp].league.map((id) => [id, { id, played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]));
  for (const m of state.matches) {
    if (m.comp !== comp || m.stage !== 'league' || !m.result) continue;
    const h = rows.get(m.homeId)!, a = rows.get(m.awayId)!;
    h.played++; a.played++;
    h.gf += m.result.home; h.ga += m.result.away; a.gf += m.result.away; a.ga += m.result.home;
    if (m.result.home > m.result.away) { h.w++; a.l++; h.pts += 3; }
    else if (m.result.home < m.result.away) { a.w++; h.l++; a.pts += 3; }
    else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  // Départage simplifié : points, différence de buts, buts marqués, puis coefficient.
  return [...rows.values()].sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || state.teams[y.id]!.coefficient - state.teams[x.id]!.coefficient || x.id.localeCompare(y.id));
}

// ——— Élimination directe ———

type KoStage = 'KPO' | 'R16' | 'QF' | 'SF' | 'F';
const KO_ORDER: KoStage[] = ['KPO', 'R16', 'QF', 'SF', 'F'];

function scheduleKo(world: World, state: EuropeState, comp: EuroComp, stage: KoStage, ties: [string, string][]): void {
  const c = cal(comp, state.year);
  ties.forEach(([a, b], i) => {
    const base = `${state.year}-${comp}-${stage}-${i + 1}`;
    if (stage === 'F') {
      state.matches.push({ id: base, comp, stage, round: 1, date: c.F, homeId: a, awayId: b, neutral: true });
      return;
    }
    const [d1, d2] = c[stage];
    // `a` est la tête de série : il reçoit au retour.
    state.matches.push({ id: `${base}-L1`, comp, stage, round: 1, date: d1, homeId: b, awayId: a });
    state.matches.push({ id: `${base}-L2`, comp, stage, round: 2, date: d2, homeId: a, awayId: b });
  });
}

/** Vainqueur d'une confrontation (aller-retour ou finale), ou null si elle n'est pas finie. */
export function euroTieWinner(legs: EuroMatch[]): string | null {
  if (!legs.length || legs.some((m) => !m.result)) return null;
  const last = legs.find((m) => m.round === 2) ?? legs[0]!;
  let h = 0, a = 0;
  for (const m of legs) {
    if (m.homeId === last.homeId) { h += m.result!.home; a += m.result!.away; }
    else { h += m.result!.away; a += m.result!.home; }
  }
  if (h !== a) return h > a ? last.homeId : last.awayId;
  const p = last.result!.penalties!;
  return p.home > p.away ? last.homeId : last.awayId;
}

function tiesOf(state: EuropeState, comp: EuroComp, stage: EuroStage): EuroMatch[][] {
  const by = new Map<string, EuroMatch[]>();
  for (const m of state.matches) if (m.comp === comp && m.stage === stage) {
    const k = m.id.replace(/-L\d$/, '');
    by.set(k, [...(by.get(k) ?? []), m]);
  }
  return [...by.values()];
}

function advanceKnockouts(world: World, state: EuropeState, comp: EuroComp): void {
  const cs = state.comps[comp];
  if (!cs.leagueDrawn || cs.winnerId) return;
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'euro-ko', String(state.year), comp, world.currentDate));
  const p = UEFA_PRIZES[comp];
  // Fin de la phase de ligue : classement, primes de classement, tirage des barrages.
  if (!cs.finalTable) {
    const league = state.matches.filter((m) => m.comp === comp && m.stage === 'league');
    if (!league.length || league.some((m) => !m.result)) return;
    const table = leagueTable(state, comp);
    cs.finalTable = table.map((r) => r.id);
    table.forEach((r, i) => {
      const pos = i + 1;
      const bonus = pos <= 8 ? p.bonus1to8 : pos <= 16 ? p.bonus9to16 : 0;
      pay(world, state, r.id, (37 - pos) * p.rankShare + bonus, `${COMP_NAME[comp]} : ${pos}e de la phase de ligue (part de classement${bonus ? ' et bonus' : ''})`);
      const run = state.runs.find((x) => x.clubId === r.id);
      if (run) {
        run.history.push(`Phase de ligue : ${pos}e (${r.pts} pts)`);
        if (pos > 24) run.out = true;
        else run.stage = pos <= 8 ? 'R16' : 'KPO';
      }
    });
    cs.ko.R16 = cs.finalTable.slice(0, 8);
    cs.ko.KPO = cs.finalTable.slice(8, 24);
    const seeded = cs.finalTable.slice(8, 16), unseeded = rng.shuffle(cs.finalTable.slice(16, 24));
    for (const id of cs.ko.KPO) pay(world, state, id, p.koPlayoff, `${COMP_NAME[comp]} : barrages de la phase finale`);
    scheduleKo(world, state, comp, 'KPO', seeded.map((s, i) => [s, unseeded[i]!]));
    return;
  }
  // Tours suivants : quand un tour est fini, on tire le suivant.
  for (let i = 0; i < KO_ORDER.length; i++) {
    const stage = KO_ORDER[i]!;
    const ties = tiesOf(state, comp, stage);
    if (!ties.length) continue;
    const winners = ties.map(euroTieWinner);
    if (winners.some((w) => !w)) return;
    const losers = ties.map((t, k) => (t[0]!.homeId === winners[k] ? t[0]!.awayId : t[0]!.homeId));
    for (const l of losers) {
      const run = state.runs.find((x) => x.clubId === l && x.comp === comp);
      if (run && !run.out) { run.out = true; run.history.push(`${STAGE_NAME[stage]} : éliminé`); }
    }
    if (stage === 'F') {
      cs.winnerId = winners[0]!;
      pay(world, state, cs.winnerId, p.winner, `${COMP_NAME[comp]} : victoire finale`);
      const run = state.runs.find((x) => x.clubId === cs.winnerId);
      if (run) { run.history.push('Vainqueur de la compétition'); run.out = true; }
      return;
    }
    const next = KO_ORDER[i + 1]!;
    if (tiesOf(state, comp, next).length) continue;
    let entrants = winners as string[];
    let pairs: [string, string][];
    if (next === 'R16') {
      const top = rng.shuffle(cs.ko.R16!);
      entrants = [...cs.ko.R16!, ...entrants];
      const others = rng.shuffle(winners as string[]);
      pairs = top.map((t, k) => [t, others[k]!]);
    } else {
      const sh = rng.shuffle(entrants);
      pairs = [];
      for (let k = 0; k + 1 < sh.length; k += 2) pairs.push([sh[k]!, sh[k + 1]!]);
    }
    cs.ko[next] = entrants;
    const amount = next === 'R16' ? p.r16 : next === 'QF' ? p.qf : next === 'SF' ? p.sf : p.final;
    for (const id of next === 'R16' ? entrants : (winners as string[])) {
      pay(world, state, id, amount, `${COMP_NAME[comp]} : qualification (${STAGE_NAME[next]})`);
      const run = state.runs.find((x) => x.clubId === id && x.comp === comp);
      if (run) run.stage = next;
    }
    scheduleKo(world, state, comp, next, pairs);
    return;
  }
}

// ——— Préliminaires ———

const DROP: Record<EuroComp, Partial<Record<QualRound, { comp: EuroComp; stage: EuroStage }>>> = {
  UCL: { Q3: { comp: 'UEL', stage: 'league' }, PO: { comp: 'UEL', stage: 'league' } },
  UEL: { Q2: { comp: 'UECL', stage: 'Q3' }, Q3: { comp: 'UECL', stage: 'PO' }, PO: { comp: 'UECL', stage: 'league' } },
  UECL: {},
};
const NEXT_QUAL: Record<QualRound, EuroStage> = { Q2: 'Q3', Q3: 'PO', PO: 'league' };

function resolveQualifiers(world: World, state: EuropeState): void {
  for (const run of state.runs) {
    if (run.out || !(['Q2', 'Q3', 'PO'] as EuroStage[]).includes(run.stage)) continue;
    const round = run.stage as QualRound;
    const legs = state.matches.filter((m) => m.comp === run.comp && m.stage === round && m.id.includes(`-${run.clubId}-`));
    const w = euroTieWinner(legs);
    if (!w) continue;
    const opp = legs[0]!.homeId === run.clubId ? legs[0]!.awayId : legs[0]!.homeId;
    const label = `${COMP_NAME[run.comp]}, ${STAGE_NAME[round]}`;
    pay(world, state, run.clubId, QUALIFYING_PRIZES.perRoundPlayed, `${label} : prime de participation`);
    if (w === run.clubId) {
      run.history.push(`${label} : qualifié contre ${state.teams[opp]!.name}`);
      run.stage = NEXT_QUAL[round];
    } else {
      run.history.push(`${label} : éliminé par ${state.teams[opp]!.name}`);
      if (round === 'PO') state.foreignQualified.push({ comp: run.comp, id: opp });
      if (run.comp === 'UCL' && round === 'PO') pay(world, state, run.clubId, QUALIFYING_PRIZES.uclPlayoffLoser, `${label} : prime du perdant des barrages`);
      if (run.comp === 'UECL') pay(world, state, run.clubId, QUALIFYING_PRIZES.ueclEliminated[round], `${label} : prime d'élimination`);
      const drop = DROP[run.comp][round];
      if (drop) {
        run.comp = drop.comp;
        run.stage = drop.stage;
        run.history.push(`Reversé en ${COMP_NAME[drop.comp]} (${STAGE_NAME[drop.stage]})`);
      } else run.out = true;
    }
    if (!run.out && run.stage !== 'league') scheduleQualifier(world, state, run);
  }
}

// ——— Journée ———

/** Avance la coupe d'Europe d'un jour : préliminaires, tirage, matchs du jour, tours suivants. */
export function europeDaily(world: World, state: EuropeState): EuroMatch[] {
  const today = world.currentDate;
  for (const comp of COMPS) {
    const cs = state.comps[comp];
    if (!cs.leagueDrawn && today >= leagueDrawDate(comp, state.year)) {
      // Clubs belges encore en préliminaires à la date du tirage : impossible au calendrier réel.
      drawLeague(world, state, comp);
      const p = UEFA_PRIZES[comp];
      for (const r of state.runs.filter((x) => x.comp === comp && x.stage === 'league' && !x.out)) {
        const vp = VALUE_PILLAR_EUROS[comp].byClub[r.clubId] ?? VALUE_PILLAR_EUROS[comp].default;
        pay(world, state, r.clubId, p.start, `${COMP_NAME[comp]} : prime de participation à la phase de ligue`);
        pay(world, state, r.clubId, vp, `${COMP_NAME[comp]} : part « valeur » (estimation du jeu)`);
        r.history.push(`${COMP_NAME[comp]} : phase de ligue`);
      }
    }
  }
  const played = state.matches.filter((m) => m.date === today && !m.result);
  for (const m of played) {
    const first = m.round === 2 ? state.matches.find((x) => x.id === m.id.replace(/-L2$/, '-L1')) : undefined;
    const knockout = m.stage === 'league' ? null : { ...(first ? { first } : {}) };
    playMatch(world, state, m, knockout);
    if (m.stage === 'league') {
      const p = UEFA_PRIZES[m.comp];
      const r = m.result!;
      if (r.home > r.away) pay(world, state, m.homeId, p.win, `${COMP_NAME[m.comp]} : prime de victoire`);
      else if (r.home < r.away) pay(world, state, m.awayId, p.win, `${COMP_NAME[m.comp]} : prime de victoire`);
      else { pay(world, state, m.homeId, p.draw, `${COMP_NAME[m.comp]} : prime de match nul`); pay(world, state, m.awayId, p.draw, `${COMP_NAME[m.comp]} : prime de match nul`); }
    }
  }
  resolveQualifiers(world, state);
  for (const comp of COMPS) advanceKnockouts(world, state, comp);
  return played;
}

export function isEuropeFinished(state: EuropeState | undefined): boolean {
  if (!state) return true;
  return COMPS.every((c) => !!state.comps[c].winnerId) && state.matches.every((m) => !!m.result);
}

/** Matchs européens d'un club, dans l'ordre. */
export function europeMatchesOf(state: EuropeState | undefined, clubId: string): EuroMatch[] {
  return (state?.matches ?? []).filter((m) => m.homeId === clubId || m.awayId === clubId).sort((a, b) => a.date.localeCompare(b.date));
}

/** Clubs du chapeau 1 de la Ligue des champions 2026-27, avec leur niveau (vainqueurs possibles de la C1). */
export function uefaPotOneTeams(): EuroTeam[] {
  return EURO_CLUBS_2026.filter((c) => c.comp === 'UCL' && c.pot === 1 && !c.belgianId).map(teamFrom);
}
