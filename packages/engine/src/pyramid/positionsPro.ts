/** Position approchée des stades des clubs professionnels (latitude, longitude) : les derbys et les trajets en dépendent. */
import type { Pyramid } from './types.ts';

export const POSITIONS_PRO: Record<string, [number, number]> = {
  'club-brugge': [51.193, 3.181], 'cercle-brugge': [51.193, 3.181], 'club-nxt': [51.193, 3.181],
  'union-sg': [50.818, 4.329], anderlecht: [50.834, 4.298], 'rsca-futures': [50.834, 4.298],
  gent: [51.016, 3.734], 'jong-gent': [51.016, 3.734], genk: [51.005, 5.533], 'jong-genk': [51.005, 5.533],
  'sint-truiden': [50.813, 5.166], standard: [50.61, 5.543], charleroi: [50.415, 4.453], westerlo: [51.095, 4.929],
  'oh-leuven': [50.868, 4.694], antwerp: [51.232, 4.472], mechelen: [51.037, 4.487], 'zulte-waregem': [50.883, 3.429],
  lommel: [51.23, 5.31], 'la-louviere': [50.48, 4.19], kortrijk: [50.831, 3.249], beveren: [51.21, 4.26],
  beerschot: [51.185, 4.382], dender: [50.885, 4.07], eupen: [50.623, 6.03], 'patro-eisden': [50.985, 5.71],
  'francs-borains': [50.43, 3.8], hasselt: [50.93, 5.355], virton: [49.565, 5.53], lokeren: [51.11, 3.98],
  lierse: [51.133, 4.565], seraing: [50.6, 5.51], 'rfc-liege': [50.66, 5.55],
};

/** Donne leur position aux clubs professionnels qui n'en ont pas (parties commencées avant leur ajout). */
export function placerClubsPro(pyr: Pyramid): void {
  for (const [id, [lat, lon]] of Object.entries(POSITIONS_PRO)) {
    const c = pyr.clubs[id];
    if (c && c.lat == null) { c.lat = lat; c.lon = lon; }
  }
}
