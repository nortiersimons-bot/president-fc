/**
 * Moteur de match.
 *
 * Le match est découpé en 18 tranches de 5 minutes. Dans chaque tranche, chaque
 * équipe se crée un nombre d'occasions tiré d'une loi de Poisson dont le taux
 * dépend du rapport de forces (attaque et milieu contre défense et milieu).
 * Chaque occasion a une qualité (xG), un tireur et éventuellement un passeur ;
 * le but dépend de cette qualité, du tireur et du gardien adverse.
 * Le score découle donc des occasions : rien n'est tiré indépendamment.
 */
import { Rng } from '../rng.ts';
import { playerAbility } from '../world/positions.ts';
import type { Club, Player, Position } from '../world/types.ts';
import { matchReadiness, selectLineup } from './lineup.ts';
import type { ArretMatch, Lineup, MatchEvent, MatchResult, PenaltyKick, PlayerMatchLine, Side, TeamStats } from './types.ts';

/** Paramètres de calibrage, ajustés par le script de simulation de masse. */
export const MATCH_TUNING = {
  segments: 18,
  /** Occasions par équipe et par match à forces égales. */
  baseShotsPerMatch: 14.0,
  /** Sensibilité du nombre d'occasions à l'écart de niveau. */
  strengthSensitivity: 0.13,
  homeShotFactor: 1.12,
  awayShotFactor: 0.84,
  /** Paramètres de la loi lognormale de la qualité d'occasion. */
  xgLogMean: -2.62,
  xgLogSd: 0.85,
  finishingEffect: 0.045,
  yellowPerSegment: 0.11,
  directRedPerSegment: 0.0028,
  injuryPerSegment: 0.006,
  assistProbability: 0.72,
  maxSubstitutions: 5,
} as const;

interface OnPitch {
  playerId: string;
  position: Position;
  minuteOn: number;
  minuteOff: number | null;
  yellow: boolean;
  sentOff: boolean;
}

interface TeamState {
  side: Side;
  club: Club;
  lineup: Lineup;
  onPitch: OnPitch[];
  history: OnPitch[];
  bench: string[];
  subsUsed: number;
  stats: TeamStats;
  goals: number;
}

const DEFENSIVE: ReadonlySet<Position> = new Set(['CB', 'FB', 'DM']);
const MIDFIELD: ReadonlySet<Position> = new Set(['DM', 'CM', 'AM', 'W']);
const ATTACKING: ReadonlySet<Position> = new Set(['ST', 'W', 'AM']);

function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** Fatigue pendant le match : l'endurance limite la baisse en fin de rencontre. */
function inMatchFactor(p: Player, minutesPlayed: number): number {
  if (minutesPlayed <= 55) return 1;
  const drop = (minutesPlayed - 55) / 35;
  return 1 - drop * (0.09 - p.attributes.stamina * 0.003);
}

interface Units {
  gk: number;
  defence: number;
  midfield: number;
  attack: number;
  players: number;
}

function units(team: TeamState, players: Record<string, Player>, minute: number): Units {
  const active = team.onPitch.filter((s) => s.minuteOff === null && !s.sentOff);
  const eff = (s: OnPitch) => {
    const p = players[s.playerId]!;
    return matchReadiness(p, s.position) * inMatchFactor(p, minute - s.minuteOn);
  };
  const gkSlot = active.find((s) => s.position === 'GK');
  const outfield = active.filter((s) => s.position !== 'GK');
  // Jouer à dix (ou moins) pèse sur chaque ligne.
  const shortHanded = Math.max(0, 10 - outfield.length) * 0.07;
  const line = (set: ReadonlySet<Position>) => mean(outfield.filter((s) => set.has(s.position)).map(eff)) * (1 - shortHanded);
  return {
    gk: gkSlot ? eff(gkSlot) : 4,
    defence: line(DEFENSIVE) || 5,
    midfield: line(MIDFIELD) || 5,
    attack: line(ATTACKING) || 5,
    players: active.length,
  };
}

function emptyStats(): TeamStats {
  return { goals: 0, shots: 0, shotsOnTarget: 0, xg: 0, possession: 50, yellowCards: 0, redCards: 0 };
}

const SHOOTER_WEIGHT: Record<Position, number> = { GK: 0, CB: 0.45, FB: 0.35, DM: 0.55, CM: 0.9, AM: 1.6, W: 1.7, ST: 2.6 };
const ASSIST_WEIGHT: Record<Position, number> = { GK: 0.05, CB: 0.25, FB: 0.8, DM: 0.6, CM: 1.2, AM: 1.8, W: 1.6, ST: 0.9 };
const CARD_WEIGHT: Record<Position, number> = { GK: 0.15, CB: 1.5, FB: 1.2, DM: 1.6, CM: 1.1, AM: 0.7, W: 0.7, ST: 0.7 };

export interface MatchInput {
  seed: string;
  home: Club;
  away: Club;
  players: Record<string, Player>;
  /** Compositions imposées (tests) ; sinon l'entraîneur IA les choisit. */
  homeLineup?: Lineup;
  awayLineup?: Lineup;
  neutralVenue?: boolean;
  competitionKind?: 'league' | 'cup';
  /**
   * Match à élimination directe : prolongation puis tirs au but en cas d'égalité.
   * `aggregateBefore` donne le score du match aller, vu depuis les équipes de ce match.
   */
  /**
   * Match à élimination : prolongation puis tirs au but si les équipes restent à égalité (sur l'ensemble
   * de la confrontation). `noExtraTime` : tirs au but directement ; `awayGoals` : les buts à l'extérieur
   * départagent avant les tirs au but.
   */
  knockout?: { aggregateBefore?: { home: number; away: number }; noExtraTime?: boolean; awayGoals?: boolean };
  /** Phase 5 : enregistre aussi les tirs non convertis et la pression par tranche (sans changer le tirage). */
  detail?: boolean;
  /**
   * Consigne de mi-temps d'un côté : multiplicateurs du rythme de tirs de ce côté (`own`) et de l'adversaire (`opp`)
   * à partir de la 45e minute. La première mi-temps est identique à celle du même match sans consigne.
   */
  secondHalf?: { side: Side; own: number; opp: number };
  /** Risque de blessure de chaque équipe (1 : habituel) : état du terrain, vestiaires. */
  injury?: { home: number; away: number };
  /** Qualité du terrain (1 : bonne) : un mauvais terrain gêne le jeu des deux équipes. */
  pitch?: number;
  /** Apport du banc (entraîneur, automatismes, ambiance) de chaque côté, en points de niveau. Seul l'écart compte. */
  bench?: Record<Side, number>;
  /** Sévérité de l'arbitre envers chaque équipe (1 : habituelle) : joue sur les cartons, pas sur les buts. */
  severity?: Record<Side, number>;
  /** Ordres en direct. Ils n'utilisent aucun tirage : ce qui précède un ordre reste identique. */
  orders?: TeamOrders;
  /** Tireurs désignés d'une équipe. Sans eux, celui qui se trouve là frappe. */
  takers?: { side: Side } & Partial<Record<ArretMatch, string>>;
}

/** Ordres donnés pendant le match à une équipe : changements et rythme de jeu, par tranche de cinq minutes. */
export interface TeamOrders {
  side: Side;
  subs: { minute: number; offId: string; onId: string }[];
  /** Multiplicateurs du rythme de tirs (équipe, adversaire) à partir d'une minute, jusqu'à la phase suivante. */
  phases: { from: number; own: number; opp: number }[];
}

export function simulateMatch(input: MatchInput): MatchResult {
  const rng = Rng.fromSeed(input.seed);
  const { players } = input;
  const homeLineup = input.homeLineup ?? selectLineup(input.home, players, rng, input.competitionKind);
  const awayLineup = input.awayLineup ?? selectLineup(input.away, players, rng, input.competitionKind);

  const makeTeam = (side: Side, club: Club, lineup: Lineup): TeamState => {
    const onPitch = lineup.starters.map((s) => ({ ...s, minuteOn: 0, minuteOff: null, yellow: false, sentOff: false }));
    return { side, club, lineup, onPitch, history: [...onPitch], bench: [...lineup.bench], subsUsed: 0, stats: emptyStats(), goals: 0 };
  };
  const home = makeTeam('home', input.home, homeLineup);
  const away = makeTeam('away', input.away, awayLineup);
  const events: MatchEvent[] = [];
  const shotsBy = new Map<string, number>();
  const goalsBy = new Map<string, number>();
  const assistsBy = new Map<string, number>();
  let possessionHome = 0;
  let possessionSegments = 0;
  const pressure: number[] = [];

  const T = MATCH_TUNING;
  const perSegmentBase = T.baseShotsPerMatch / T.segments;

  const activeOf = (team: TeamState) => team.onPitch.filter((s) => s.minuteOff === null && !s.sentOff);

  const substitute = (team: TeamState, off: OnPitch, minute: number, reason: 'tactical' | 'injury'): boolean => {
    if (team.subsUsed >= T.maxSubstitutions || team.bench.length === 0) return false;
    // Meilleur remplaçant pour le poste, selon l'état de forme.
    let bestIdx = -1;
    let bestScore = -Infinity;
    team.bench.forEach((id, idx) => {
      const p = players[id]!;
      if ((off.position === 'GK') !== (p.position === 'GK')) return;
      const score = matchReadiness(p, off.position);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    if (bestIdx < 0) return false;
    const onId = team.bench.splice(bestIdx, 1)[0]!;
    off.minuteOff = minute;
    const slot: OnPitch = { playerId: onId, position: off.position, minuteOn: minute, minuteOff: null, yellow: false, sentOff: false };
    team.onPitch.push(slot);
    team.history.push(slot);
    team.subsUsed++;
    events.push({ minute, type: 'sub', side: team.side, offId: off.playerId, onId, reason });
    return true;
  };

  /** Changement demandé par le banc, s'il est encore possible à cette minute. */
  const orderedSub = (team: TeamState, minute: number, offId: string, onId: string): void => {
    const off = activeOf(team).find((s) => s.playerId === offId);
    const idx = team.bench.indexOf(onId);
    if (!off || idx < 0 || team.subsUsed >= T.maxSubstitutions) return;
    team.bench.splice(idx, 1);
    off.minuteOff = minute;
    const slot: OnPitch = { playerId: onId, position: off.position, minuteOn: minute, minuteOff: null, yellow: false, sentOff: false };
    team.onPitch.push(slot);
    team.history.push(slot);
    team.subsUsed++;
    events.push({ minute, type: 'sub', side: team.side, offId, onId, reason: 'tactical' });
  };

  const tacticalSubs = (team: TeamState, minute: number, count: number) => {
    // Dès le premier changement demandé, c'est le banc qui décide des suivants.
    if (input.orders?.side === team.side && input.orders.subs.some((s) => s.minute <= minute)) return;
    // L'entraîneur remplace les joueurs les plus diminués (hors gardien).
    const candidates = activeOf(team)
      .filter((s) => s.position !== 'GK')
      .map((s) => {
        const p = players[s.playerId]!;
        return { s, score: matchReadiness(p, s.position) * inMatchFactor(p, minute - s.minuteOn) + (s.yellow ? -0.8 : 0) };
      })
      .sort((a, b) => a.score - b.score);
    for (const c of candidates.slice(0, count)) substitute(team, c.s, minute, 'tactical');
  };

  let totalSegments = T.segments;
  let extraTime = false;
  const tiedOnAggregate = () => {
    const agg = input.knockout?.aggregateBefore ?? { home: 0, away: 0 };
    if (home.goals + agg.home !== away.goals + agg.away) return false;
    // Buts à l'extérieur : ceux du club qui reçoit au retour ont été marqués à l'aller (agg.home).
    return !input.knockout?.awayGoals || agg.home === away.goals;
  };
  for (let seg = 0; seg < T.segments + 6; seg++) {
    if (seg === T.segments) {
      if (input.knockout && !input.knockout.noExtraTime && tiedOnAggregate()) {
        totalSegments = T.segments + 6;
        extraTime = true;
      } else break;
    }
    if (seg >= totalSegments) break;
    const minuteStart = seg * 5;
    if (input.orders) {
      const team = input.orders.side === 'home' ? home : away;
      for (const s of input.orders.subs) if (s.minute === minuteStart) orderedSub(team, minuteStart, s.offId, s.onId);
    }
    if (minuteStart === 95) { tacticalSubs(home, 95, 1); tacticalSubs(away, 95, 1); }
    if (minuteStart === 60) { tacticalSubs(home, 60, 2); tacticalSubs(away, 60, 2); }
    if (minuteStart === 70) { tacticalSubs(home, 70, 2); tacticalSubs(away, 70, 2); }
    if (minuteStart === 80) { tacticalSubs(home, 80, 1); tacticalSubs(away, 80, 1); }

    const uh = units(home, players, minuteStart);
    const ua = units(away, players, minuteStart);
    const midShare = uh.midfield / (uh.midfield + ua.midfield);
    possessionHome += midShare;
    possessionSegments++;

    const rates: Record<Side, number> = { home: 0, away: 0 };
    for (const [team, own, opp, otherTeam] of [
      [home, uh, ua, away],
      [away, ua, uh, home],
    ] as const) {
      const isHome = team.side === 'home';
      const venue = input.neutralVenue ? 1 : isHome ? T.homeShotFactor : T.awayShotFactor;
      const diff = 0.6 * (own.attack - opp.defence) + 0.4 * (own.midfield - opp.midfield)
        + (input.bench ? input.bench[team.side] - input.bench[otherTeam.side] : 0);
      const bias = team.club.coach.attackingBias;
      const oppBias = otherTeam.club.coach.attackingBias;
      let rate = perSegmentBase * (input.pitch ?? 1) * Math.exp(T.strengthSensitivity * diff) * venue * (1 + 0.12 * bias) * (1 + 0.08 * oppBias);
      // État du score : l'équipe menée pousse en fin de match, celle qui mène gère.
      const margin = team.goals - otherTeam.goals;
      if (minuteStart >= 55 && margin < 0) rate *= 1.22;
      if (minuteStart >= 55 && margin > 0) rate *= 0.88;
      // Score de parité en fin de match : les deux équipes prennent moins de risques.
      if (minuteStart >= 65 && margin === 0) rate *= 0.74;

      if (input.secondHalf && minuteStart >= 45) rate *= team.side === input.secondHalf.side ? input.secondHalf.own : input.secondHalf.opp;
      if (input.orders) {
        const phase = [...input.orders.phases].reverse().find((x) => x.from <= minuteStart);
        if (phase) rate *= team.side === input.orders.side ? phase.own : phase.opp;
      }
      rates[team.side] = rate;
      const shots = rng.poisson(rate);
      for (let k = 0; k < shots; k++) {
        const active = activeOf(team).filter((s) => s.position !== 'GK');
        if (active.length === 0) break;
        const shooterSlot = rng.weighted(active, active.map((s) => SHOOTER_WEIGHT[s.position] * (0.5 + players[s.playerId]!.attributes.finishing / 20)));
        const xg = clamp(Math.exp(rng.normal(T.xgLogMean, T.xgLogSd)), 0.01, 0.85);
        // L'origine de l'occasion se lit dans sa qualité, sans nouveau tirage : le reste du match ne change pas.
        const h = Math.floor(xg * 1e7) % 100, arret: ArretMatch | null = xg >= 0.5 ? 'penalty' : xg < 0.16 && h < 7 ? 'coupFranc' : xg >= 0.05 && h >= 7 && h < 25 ? 'corner' : null;
        const tireur = arret && input.takers?.side === team.side ? active.find((s) => s.playerId === input.takers![arret]) : undefined;
        const shooter = players[(tireur && arret !== 'corner' ? tireur : shooterSlot).playerId]!;
        // Un bon tireur de corner met le ballon sur la tête, un mauvais l'envoie dans les bras du gardien.
        const service = tireur && arret === 'corner' ? Math.exp(0.05 * (players[tireur.playerId]!.attributes.passing - mean(active.map((s) => players[s.playerId]!.attributes.passing)))) : 1;
        const finishingSkill = (shooter.attributes.finishing + shooter.attributes.composure) / 2;
        const pGoal = clamp(xg * service * Math.exp(T.finishingEffect * (finishingSkill - opp.gk)), 0.005, 0.95);
        team.stats.shots++;
        team.stats.xg += xg;
        shotsBy.set(shooter.id, (shotsBy.get(shooter.id) ?? 0) + 1);
        const minute = minuteStart + rng.int(1, 5);
        if (rng.chance(pGoal)) {
          team.stats.shotsOnTarget++;
          team.goals++;
          goalsBy.set(shooter.id, (goalsBy.get(shooter.id) ?? 0) + 1);
          let assistId: string | null = null;
          const mates = active.filter((s) => s.playerId !== shooter.id);
          if (mates.length && rng.chance(T.assistProbability)) {
            const a = rng.weighted(mates, mates.map((s) => ASSIST_WEIGHT[s.position] * (0.5 + players[s.playerId]!.attributes.passing / 20)));
            assistId = a.playerId;
          }
          // Personne ne fait la passe d'un penalty ; sur corner, c'est le tireur désigné.
          if (arret === 'penalty') assistId = null;
          if (arret === 'corner' && tireur && tireur.playerId !== shooter.id) assistId = tireur.playerId;
          if (assistId) assistsBy.set(assistId, (assistsBy.get(assistId) ?? 0) + 1);
          events.push({ minute, type: 'goal', side: team.side, playerId: shooter.id, assistId, xg: Math.round(xg * 100) / 100, ...(arret ? { arret } : {}) });
        } else if (rng.chance(0.28 + xg * 0.6)) {
          team.stats.shotsOnTarget++;
          if (input.detail) events.push({ minute, type: 'shot', side: team.side, playerId: shooter.id, xg: Math.round(xg * 100) / 100, onTarget: true, ...(arret ? { arret } : {}) });
        } else if (input.detail) {
          events.push({ minute, type: 'shot', side: team.side, playerId: shooter.id, xg: Math.round(xg * 100) / 100, onTarget: false, ...(arret ? { arret } : {}) });
        }
      }

      // Cartons : plus fréquents pour l'équipe dominée, qui défend davantage.
      const pressure = clamp(1 - 0.15 * diff, 0.6, 1.5);
      const actives = activeOf(team);
      if (actives.length && rng.chance(T.yellowPerSegment * pressure * (input.severity?.[team.side] ?? 1))) {
        let slot = rng.weighted(actives, actives.map((s) => CARD_WEIGHT[s.position]));
        // Un joueur déjà averti se retient le plus souvent : la faute est alors commise par un coéquipier.
        const unbooked = actives.filter((s) => !s.yellow);
        if (slot.yellow && unbooked.length && rng.chance(0.75)) {
          slot = rng.weighted(unbooked, unbooked.map((s) => CARD_WEIGHT[s.position]));
        }
        const minute = minuteStart + rng.int(1, 5);
        if (slot.yellow) {
          slot.sentOff = true;
          team.stats.yellowCards++;
          team.stats.redCards++;
          events.push({ minute, type: 'yellow', side: team.side, playerId: slot.playerId });
          events.push({ minute, type: 'red', side: team.side, playerId: slot.playerId, secondYellow: true });
        } else {
          slot.yellow = true;
          team.stats.yellowCards++;
          events.push({ minute, type: 'yellow', side: team.side, playerId: slot.playerId });
        }
      }
      if (actives.length && rng.chance(T.directRedPerSegment * pressure * (input.severity?.[team.side] ?? 1))) {
        const slot = rng.weighted(actives, actives.map((s) => CARD_WEIGHT[s.position]));
        if (!slot.sentOff) {
          slot.sentOff = true;
          team.stats.redCards++;
          events.push({ minute: minuteStart + rng.int(1, 5), type: 'red', side: team.side, playerId: slot.playerId, secondYellow: false });
        }
      }
      // Blessures.
      const stillActive = activeOf(team);
      if (stillActive.length && rng.chance(T.injuryPerSegment * (input.injury?.[team.side] ?? 1))) {
        const slot = rng.pick(stillActive);
        const p = players[slot.playerId]!;
        const days = rng.weighted([3, 7, 14, 21, 35, 60, 120], [22, 26, 20, 12, 10, 7, 3]);
        const minute = minuteStart + rng.int(1, 5);
        events.push({ minute, type: 'injury', side: team.side, playerId: p.id, days });
        if (!substitute(team, slot, minute, 'injury')) {
          slot.minuteOff = minute; // plus de changement possible : l'équipe joue à dix
        }
      }
    }
    if (input.detail) pressure.push(Math.round((rates.home / Math.max(1e-9, rates.home + rates.away)) * 100) / 100);
  }

  events.sort((a, b) => a.minute - b.minute);
  home.stats.goals = home.goals;
  away.stats.goals = away.goals;
  home.stats.possession = Math.round((possessionHome / possessionSegments) * 100);
  away.stats.possession = 100 - home.stats.possession;
  for (const t of [home, away]) t.stats.xg = Math.round(t.stats.xg * 100) / 100;

  const lines: PlayerMatchLine[] = [];
  for (const team of [home, away]) {
    const conceded = team === home ? away.goals : home.goals;
    const scored = team.goals;
    for (const s of team.history) {
      const minutes = Math.max(0, (s.minuteOff ?? totalSegments * 5) - s.minuteOn);
      if (minutes === 0 && s.minuteOn > 0) continue;
      const p = players[s.playerId]!;
      const goals = goalsBy.get(p.id) ?? 0;
      const assists = assistsBy.get(p.id) ?? 0;
      let rating = 6 + (playerAbility(p, s.position) - 11) * 0.08 + goals * 0.9 + assists * 0.5;
      rating += (scored - conceded) * 0.2;
      if ((s.position === 'GK' || DEFENSIVE.has(s.position)) && conceded === 0 && minutes >= 60) rating += 0.5;
      if (s.position === 'GK' || DEFENSIVE.has(s.position)) rating -= conceded * 0.25;
      if (s.sentOff) rating -= 1.5;
      rating += rng.normal(0, 0.35);
      lines.push({
        playerId: p.id,
        side: team.side,
        position: s.position,
        minutes,
        ...(s.minuteOn === 0 ? { started: true } : {}),
        rating: Math.round(clamp(rating, 3, 10) * 10) / 10,
        goals,
        assists,
        shots: shotsBy.get(p.id) ?? 0,
      });
    }
  }

  let penalties: MatchResult['penalties'] = null;
  if (input.knockout && tiedOnAggregate()) { const { kicks, ...score } = shootout(rng, home, away, players); penalties = input.detail ? { ...score, kicks } : score; }

  return {
    seed: input.seed,
    homeGoals: home.goals,
    awayGoals: away.goals,
    extraTime,
    penalties,
    events,
    stats: { home: home.stats, away: away.stats },
    players: lines,
    lineups: { home: homeLineup, away: awayLineup },
    ...(input.detail ? { pressure } : {}),
  };
}

/** Séance de tirs au but : 5 tirs chacun, puis mort subite. */
function shootout(rng: Rng, home: TeamState, away: TeamState, players: Record<string, Player>): { home: number; away: number; kicks: PenaltyKick[] } {
  const takers = (team: TeamState) =>
    team.onPitch
      .filter((s) => s.minuteOff === null && !s.sentOff)
      .map((s) => players[s.playerId]!)
      .sort((a, b) => b.attributes.finishing + b.attributes.composure - (a.attributes.finishing + a.attributes.composure));
  const keeper = (team: TeamState) => {
    const gk = team.onPitch.find((s) => s.position === 'GK' && s.minuteOff === null && !s.sentOff);
    return gk ? players[gk.playerId]!.attributes.goalkeeping : 5;
  };
  const th = takers(home);
  const ta = takers(away);
  const gkHome = keeper(home);
  const gkAway = keeper(away);
  const kick = (p: Player, gk: number) => rng.chance(Math.min(0.92, Math.max(0.55, 0.76 + (p.attributes.finishing + p.attributes.composure - 2 * gk) * 0.008)));
  const kicks: PenaltyKick[] = [];
  const tir = (side: Side, i: number): boolean => { const p = side === 'home' ? th[i % th.length]! : ta[i % ta.length]!, scored = kick(p, side === 'home' ? gkAway : gkHome); kicks.push({ side, playerId: p.id, scored }); return scored; };
  let h = 0;
  let a = 0;
  for (let i = 0; i < 5; i++) {
    if (tir('home', i)) h++;
    if (h > a + (5 - i)) break;
    if (tir('away', i)) a++;
    if (a > h + (4 - i) || h > a + (4 - i)) break;
  }
  let i = 5;
  while (h === a) {
    const sh = tir('home', i);
    const sa = tir('away', i);
    if (sh) h++;
    if (sa) a++;
    i++;
    if (i > 60) { h++; if (kicks.at(-2)) kicks.at(-2)!.scored = true; break; }
  }
  return { home: h, away: a, kicks };
}
