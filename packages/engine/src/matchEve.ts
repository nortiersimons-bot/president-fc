/**
 * Phase 5 · Stabilisation (lot C) : ce que le président sait avant le coup d'envoi.
 * - Absents connus : blessés et suspendus relevés juste avant le match (pas après : une blessure pendant le
 *   match n'apparaît pas sur l'affiche).
 * - Prime prévue : la prime de victoire promise (ou refusée) au capitaine pour ce match, et son montant.
 * - Enjeux du match, calculés sans ce match : derby, coupe, haut de tableau, maintien, fin de saison.
 * - Réglage « stratège » : le direct n'est proposé que pour les matchs à enjeu ; les autres s'ouvrent sur le rapport.
 */
import type { Career } from './career.ts';
import { myLeagueCompetitionId } from './career.ts';
import { dilemmasOf, PRIME_PER_PLAYER } from './dilemmas.ts';
import { involvementOf } from './involvement.ts';
import { isDerby } from './press.ts';
import { standingsFor } from './competition/season.ts';
import { roundTo, u } from './world/context.ts';
import type { Fixture } from './competition/types.ts';

export interface EveAbsence { playerId: string; name: string; reason: 'blessure' | 'suspension'; detail: string }
export interface MatchEve {
  absent: EveAbsence[];
  /** Prime de victoire demandée pour ce match : promise ou refusée, montant total (euros). */
  bonus: { promised: boolean; euros: number; perPlayer: number } | null;
  stakes: string[];
}

/** Enjeux sportifs du match, d'après le classement sans ce match. */
export function matchStakes(c: Career, fx: Fixture): string[] {
  const me = c.clubId;
  const opp = fx.homeId === me ? fx.awayId : fx.homeId;
  const out: string[] = [];
  if (isDerby(me, opp)) out.push('Derby');
  const comp = c.season.competitions.find((x) => x.id === fx.competitionId);
  if (comp && comp.kind !== 'league') out.push('Coupe : match à élimination');
  if (comp?.kind !== 'league') return out;
  let rows: ReturnType<typeof standingsFor> = [];
  try { rows = standingsFor({ ...c.season, fixtures: c.season.fixtures.filter((f) => f.id !== fx.id) }, myLeagueCompetitionId(c)); } catch { return out; }
  const n = rows.length;
  const mine = rows.findIndex((r) => r.clubId === me), theirs = rows.findIndex((r) => r.clubId === opp);
  if (mine < 0 || theirs < 0 || !rows[mine]!.played) return out;
  const gap = Math.abs(rows[mine]!.points - rows[theirs]!.points);
  const relegated = comp.rules.relegatedCount;
  if (mine < 3 && theirs < 4 && gap <= 3) out.push('Choc du haut de tableau');
  if (relegated > 0 && mine >= n - relegated - 2 && theirs >= n - relegated - 3 && gap <= 3) out.push('Match pour le maintien');
  const left = c.season.fixtures.filter((f) => f.competitionId === comp.id && f.date >= fx.date && (f.homeId === me || f.awayId === me)).length;
  if (left <= 5) out.push('Fin de saison');
  return out;
}

export function matchEve(c: Career, fx: Fixture): MatchEve {
  const side = fx.homeId === c.clubId ? 'home' : 'away';
  const absent = (fx.result?.absent?.[side] ?? []).map((a) => {
    const p = c.world.players[a.playerId];
    const name = p ? `${p.firstName.charAt(0)}. ${p.lastName}` : 'Joueur parti';
    const detail = a.reason === 'blessure' ? `blessé, ${a.days} jour${(a.days ?? 0) > 1 ? 's' : ''} d’indisponibilité restants` : `suspendu, ${a.matches} match${(a.matches ?? 0) > 1 ? 's' : ''}`;
    return { playerId: a.playerId, name, reason: a.reason, detail };
  });
  const log = dilemmasOf(c).log.find((o) => o.kind === 'prime' && o.fixtureId === fx.id);
  const perPlayer = roundTo(u(PRIME_PER_PLAYER), 10);
  const bonus = log ? { promised: log.optionId === 'prime', perPlayer, euros: perPlayer * c.world.clubs[c.clubId]!.playerIds.length } : null;
  const stakes = matchStakes(c, fx);
  if (bonus?.promised) stakes.push('Prime de victoire promise');
  return { absent, bonus, stakes };
}

/** Au réglage « stratège », le direct n'est proposé que pour les matchs à enjeu. */
export function liveOffered(c: Career, fx: Fixture): boolean {
  return involvementOf(c) !== 'stratege' || matchEve(c, fx).stakes.length > 0;
}
