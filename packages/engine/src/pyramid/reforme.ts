/**
 * Réforme des divisions amateurs francophones (à partir de 2027-28) : la D2 passe à deux séries de 12, la D3 à trois
 * séries de 12, et chaque saison se joue en deux temps, 22 journées puis 10 entre les six premiers et entre les six
 * derniers. Les points de la première phase restent acquis.
 */
import { roundRobinPairs } from '../competition/schedule.ts';
import { addDays } from '../world/dates.ts';
import type { Pyramid, PyramidSeries } from './types.ts';
import { seriesTable } from './season.ts';

export const PREMIERE_PHASE = 22, SECONDE_PHASE = 10, TAILLE_REFORME = 12;
/** La réforme s'applique à la fin de la saison en cours. */
export const reformeAVenir = (pyr: Pyramid): boolean => !!pyr.series.D2FFA && pyr.year >= 2026;
/** Clubs en plus dans un groupe de séries l'été de la réforme. */
export function croissanceReforme(pyr: Pyramid, cle: string): number {
  if (!reformeAVenir(pyr)) return 0; const n = Object.values(pyr.series).filter((s) => s.wing === 'FFA' && `L${s.level}:FFA` === cle).reduce((t, s) => t + s.clubIds.length, 0);
  return cle === 'L4:FFA' ? Math.max(0, 24 - n) : cle === 'L5:FFA' ? Math.max(0, 36 - n) : 0;
}
/** Les séries se refont par distance, d'ouest en est : moins de route, plus de derbys. */
export function appliquerReforme(pyr: Pyramid): void {
  const avant: Record<string, string> = pyr.reforme?.avant ?? {};
  const couper = (l: PyramidSeries[], neuves: { id: string; name: string }[], level: number) => {
    const lon = (id: string) => pyr.clubs[id]!.lon ?? 4.6, ids = l.flatMap((s) => s.clubIds).sort((a, b) => lon(a) - lon(b) || a.localeCompare(b)); for (const s of l) delete pyr.series[s.id];
    neuves.forEach((n, i) => { const k = Math.floor(ids.length / neuves.length), r = ids.length % neuves.length, de = i * k + Math.min(i, r); pyr.series[n.id] = { id: n.id, level, name: n.name, wing: 'FFA', clubIds: ids.slice(de, de + k + (i < r ? 1 : 0)).sort(), phases: true }; });
  };
  const de = (n: number) => Object.values(pyr.series).filter((s) => s.level === n && s.wing === 'FFA');
  couper(de(4), [{ id: 'D2FFAA', name: 'Division 2 FFA A' }, { id: 'D2FFAB', name: 'Division 2 FFA B' }], 4);
  couper(de(5), [{ id: 'D3FFAA', name: 'Division 3 FFA A' }, { id: 'D3FFAB', name: 'Division 3 FFA B' }, { id: 'D3FFAC', name: 'Division 3 FFA C' }], 5);
  if (pyr.series.D1FFA?.clubIds.length === TAILLE_REFORME) pyr.series.D1FFA.phases = true;
  pyr.reforme = { annee: pyr.year + 1, avant };
}
/** Photo des séries avant les mouvements, pour montrer qui passe où. */
export const noterAvantReforme = (pyr: Pyramid): void => { pyr.reforme = { annee: 0, avant: Object.fromEntries(Object.values(pyr.series).filter((s) => s.wing === 'FFA' && s.level >= 3 && s.level <= 6).flatMap((s) => s.clubIds.map((id) => [id, s.id]))) }; };

/** La première phase est finie : les six premiers d'un côté, les six autres de l'autre, tout le monde se retrouve deux fois. */
export function lancerSecondePhase(pyr: Pyramid, seriesId: string, date?: string): boolean {
  const s = pyr.series[seriesId], r = pyr.rounds[seriesId]; if (!s?.phases || !r || pyr.coupure?.[seriesId] || r.length !== PREMIERE_PHASE + SECONDE_PHASE || r.slice(0, PREMIERE_PHASE).some((x) => x.matches.some((m) => m[2] < 0))) return false;
  const t = seriesTable(pyr, seriesId).map((x) => x.clubId), haut = t.slice(0, 6), bas = t.slice(6), [a, b] = [roundRobinPairs(haut), roundRobinPairs(bas)];
  // Un match remis a pu déborder : la suite se décale d'autant de semaines.
  if (date) while (r[PREMIERE_PHASE]!.date <= date) for (const x of r.slice(PREMIERE_PHASE)) x.date = addDays(x.date, 7);
  for (let k = 0; k < SECONDE_PHASE; k++) r[PREMIERE_PHASE + k]!.matches = [...(a[k] ?? []), ...(b[k] ?? [])].map(([h, v]) => [h, v, -1, -1]);
  pyr.coupure = { ...(pyr.coupure ?? {}), [seriesId]: haut }; return true;
}
