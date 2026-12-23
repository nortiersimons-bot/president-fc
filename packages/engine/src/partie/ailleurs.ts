/** La dernière journée : partout le même coup d'envoi. Les buts des autres terrains arrivent pendant le match, et le classement bouge. */
import { upCount } from '../pyramid/moves.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { LightMatch } from '../pyramid/types.ts';
import type { MatchResult } from '../match/types.ts';
import type { MatchJoue, Partie } from './types.ts';

/** Un autre match de la journée : ses buts, minute par minute (0 : l'équipe qui reçoit, 1 : le visiteur). */
export interface MatchAilleurs { h: string; a: string; b: [number, 0 | 1][] }
export interface LigneDirect { clubId: string; pos: number; points: number; /** Places gagnées depuis le coup d'envoi. */ bouge: number; zone: 'montée' | 'descente' | null }

export const resumerAilleurs = (h: string, a: string, r: MatchResult): MatchAilleurs => ({ h, a, b: r.events.flatMap((e): [number, 0 | 1][] => (e.type === 'goal' ? [[e.minute, e.side === 'home' ? 0 : 1]] : [])) });
export const scoreAilleurs = (x: MatchAilleurs, minute: number): [number, number] => { const v = x.b.filter((y) => y[0] <= minute); return [v.filter((y) => !y[1]).length, v.filter((y) => y[1]).length]; };

/** Le classement si tous les matchs s'arrêtaient à cette minute. */
export function classementEnDirect(p: Partie, m: MatchJoue, minute: number): LigneDirect[] {
  const s = p.pyramid.series[m.seriesId], rounds = p.pyramid.rounds[m.seriesId];
  if (!s || !rounds || !m.ailleurs) return [];
  const table = (min: number | null) => {
    const matches = (rounds[m.round - 1]?.matches ?? []).map((x): LightMatch => {
      const but = (t: 'home' | 'away') => m.result.events.filter((e) => e.type === 'goal' && e.side === t && e.minute <= (min ?? 0)).length;
      const autre = m.ailleurs!.find((y) => y.h === x[0] && y.a === x[1]), sc = x[0] === m.homeId && x[1] === m.awayId ? [but('home'), but('away')] : autre ? scoreAilleurs(autre, min ?? 0) : [x[2], x[3]];
      return min === null ? [x[0], x[1], -1, -1] : [x[0], x[1], sc[0]!, sc[1]!];
    });
    return seriesTable({ ...p.pyramid, rounds: { ...p.pyramid.rounds, [m.seriesId]: rounds.map((r, k) => (k === m.round - 1 ? { ...r, matches } : r)) } }, m.seriesId);
  };
  const avant = new Map(table(null).map((r, i) => [r.clubId, i])), t = table(minute), n = t.length, haut = s.level === 1 ? 1 : upCount(s), bas = s.level >= 9 ? 0 : 2;
  return t.map((r, i) => ({ clubId: r.clubId, pos: i + 1, points: r.points, bouge: (avant.get(r.clubId) ?? i) - i, zone: i < haut ? 'montée' : i >= n - bas ? 'descente' : null }));
}
/** Ce que la place du moment veut dire pour nous. */
export function enjeuEnDirect(p: Partie, m: MatchJoue, t: readonly LigneDirect[]): string {
  const x = t.find((y) => y.clubId === p.clubId), niv = p.pyramid.series[m.seriesId]?.level ?? 9; if (!x) return '';
  const haut = t.filter((y) => y.zone === 'montée').length, bas = t.filter((y) => y.zone === 'descente').length, sauve = t[t.length - bas - 1], premier = t[haut - 1];
  if (x.pos === 1) return niv === 1 ? 'À cet instant, vous êtes champions de Belgique.' : 'À cet instant, vous êtes champions.';
  if (x.zone === 'montée') return 'À cet instant, vous montez.';
  if (x.zone === 'descente') { const d = (sauve?.points ?? 0) - x.points; return `À cet instant, vous êtes dans la zone rouge${d > 0 ? `, à ${d} point${d > 1 ? 's' : ''} du bord` : ''}.`; }
  const d = (premier?.points ?? 0) - x.points;
  return d <= 3 ? (d ? `La montée est à ${d} point${d > 1 ? 's' : ''}.` : 'À égalité avec la montée.') : x.pos <= 4 ? 'Une belle place, trop loin de la montée.' : 'Plus rien à craindre, plus rien à gagner.';
}
