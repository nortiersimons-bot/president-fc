/**
 * Matchs amicaux de préparation réels de la saison 2026-27, tels que publiés par les clubs.
 * Choix de Simon (30/11/2026) : seulement les amicaux réels, sans recettes ni coûts inventés.
 * Ils ne sont pas simulés : aucun résultat n'est inventé.
 */
import type { IsoDate } from './types.ts';

export interface RealFriendly {
  clubId: string;
  date: IsoDate;
  opponent: string;
  home: boolean;
  venue: string;
  source: string;
}

const BRUGES = 'clubbrugge.be, « Club Brugge starts preparation for 2026-2027 season »';
export const REAL_FRIENDLIES: RealFriendly[] = [
  { clubId: 'anderlecht', date: '2026-06-27', opponent: 'Sporting Hasselt', home: false, venue: 'Hasselt', source: 'rsca.be, « The first key dates of the 2026/27 season » (10/06/2026)' },
  { clubId: 'club-brugge', date: '2026-07-04', opponent: 'KV Kortrijk', home: true, venue: 'Heist', source: BRUGES },
  { clubId: 'club-brugge', date: '2026-07-11', opponent: 'Feyenoord', home: false, venue: 'De Kuip, Rotterdam', source: BRUGES },
  { clubId: 'club-brugge', date: '2026-07-17', opponent: 'Heerenveen', home: true, venue: 'The NEST', source: BRUGES },
  { clubId: 'club-brugge', date: '2026-07-25', opponent: 'Stade Rennais', home: false, venue: 'Roazhon Park, Rennes', source: BRUGES },
];

export function realFriendliesOf(clubId: string, seasonYear: number): RealFriendly[] {
  return REAL_FRIENDLIES.filter((f) => f.clubId === clubId && f.date.startsWith(String(seasonYear)) && f.date < `${seasonYear}-09-01`);
}
