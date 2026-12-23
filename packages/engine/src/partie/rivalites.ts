/**
 * Derbys et rivalités : la proximité fait le derby (distance réelle entre les clubs), l'histoire fait la rivalité
 * (matchs chauds, cartons rouges, défaites au bout du temps, joueurs passés d'un club à l'autre). Un derby attire
 * plus de monde, met plus de tension, et son résultat pèse sur l'humeur des supporters et du village.
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import type { MatchJoue, Partie } from './types.ts';
import { distance } from './mercato.ts';
import { assurerSupporters } from './supporters.ts';
import { ECHELLE, mouvement, niveau } from './vie.ts';
import { souvenir } from './village.ts';

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

/** Affiches que l'histoire a rendues brûlantes, même quand les clubs ne sont pas voisins. */
const TRADITIONS: [string, string][] = [
  ['anderlecht', 'standard'], ['anderlecht', 'club-brugge'], ['club-brugge', 'gent'], ['standard', 'charleroi'],
  ['antwerp', 'beerschot'], ['club-brugge', 'cercle-brugge'], ['rwdm', 'union-sg'], ['rwdm', 'anderlecht'],
  ['anderlecht', 'union-sg'], ['olympic-charleroi', 'charleroi'], ['gent', 'rc-gent'], ['genk', 'eendracht-termien'],
  ['rfc-liege', 'standard'], ['lierse', 'lyra-lierse'], ['standard', 'seraing'], ['genk', 'sint-truiden'],
  ['zulte-waregem', 'kortrijk'], ['lierse', 'mechelen'], ['dender', 'eendracht-aalst-lede'], ['mechelen', 'oh-leuven'],
  ['charleroi', 'la-louviere'],
];
const tradition = (a: string, b: string) => TRADITIONS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

/** Part de la proximité (et de la tradition) dans la rivalité, de 0 à 60. */
function proximite(p: Partie, id: string): number {
  if (id === p.clubId || !p.pyramid.clubs[id]) return 0;
  const d = distance(p, p.clubId, id);
  const pres = d <= 6 ? 60 : d <= 12 ? 45 : d <= 20 ? 25 : 0;
  return tradition(p.clubId, id) ? Math.max(55, pres) : pres;
}

/** Rivalité avec un club, de 0 à 100. */
export function rivalite(p: Partie, id: string): number {
  return clamp(proximite(p, id) + (p.rivalites?.[id] ?? 0));
}

export function estDerby(p: Partie, id: string): boolean {
  return rivalite(p, id) >= 50;
}

/** Les rivaux de la série et des environs, du plus au moins détesté. */
/** Un derby de championnat se joue-t-il chez nous dans les prochains jours ? */
export function derbyDomicileProche(p: Partie, jours: number): boolean {
  const fin = addDays(p.date, jours);
  return (p.pyramid.rounds[p.seriesId] ?? []).some((r) => r.date > p.date && r.date <= fin && r.matches.some((m) => m[0] === p.clubId && m[2] < 0 && estDerby(p, m[1])));
}

export function nosRivaux(p: Partie): { id: string; niveau: number; derby: boolean; histoire: number }[] {
  const ids = new Set([...p.pyramid.series[p.seriesId]!.clubIds, ...Object.keys(p.rivalites ?? {})]);
  return [...ids].filter((id) => id !== p.clubId).map((id) => ({ id, niveau: rivalite(p, id), derby: estDerby(p, id), histoire: Math.round(p.rivalites?.[id] ?? 0) }))
    .filter((x) => x.niveau >= 25).sort((a, b) => b.niveau - a.niveau).slice(0, 6);
}

export function attiser(p: Partie, id: string, n: number): void {
  p.rivalites ??= {};
  p.rivalites[id] = clamp((p.rivalites[id] ?? 0) + n, 0, 50);
}

/** Facteur d'affluence d'un match (1 à 1,5). */
export function facteurDerby(p: Partie, id: string): number {
  return 1 + rivalite(p, id) / 200;
}

/** Après un match du club : la rivalité se nourrit, le derby pèse sur l'humeur, la tension peut déborder. */
export function rivaliteApresMatch(p: Partie, m: MatchJoue): string[] {
  const dom = m.homeId === p.clubId;
  const adv = dom ? m.awayId : m.homeId;
  const notes: string[] = [];
  const r = m.result;
  const [pour, contre] = dom ? [r.homeGoals, r.awayGoals] : [r.awayGoals, r.homeGoals];
  const rouges = r.events.filter((e) => e.type === 'red').length;
  const tardif = r.events.some((e) => e.type === 'goal' && e.minute >= 85 && Math.abs(pour - contre) <= 1);
  attiser(p, adv, rouges * 6 + (tardif ? 4 : 0) + (Math.abs(pour - contre) <= 1 ? 1 : 0));
  if (!estDerby(p, adv)) return notes;
  const nom = p.pyramid.clubs[adv]?.short ?? 'le rival';
  const s = assurerSupporters(p);
  if (pour > contre) { s.humeur = clamp(s.humeur + 6); souvenir(p, 'doyen', `Le derby gagné contre ${nom}`, 4); notes.push(`Derby gagné contre ${nom} : le village est en fête.`); }
  else if (pour < contre) { s.humeur = clamp(s.humeur - 6); souvenir(p, 'doyen', `Le derby perdu contre ${nom}`, -3); notes.push(`Derby perdu contre ${nom} : ça va chambrer au café.`); }
  const rng = Rng.fromSeed(`derby:${p.seed}:${m.date}`);
  const securite = p.jourMatch?.date === m.date ? p.jourMatch.securite : 1;
  if (dom && rng.chance(0.12 * securite)) {
    const amende = Math.round((120 * Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45))) / 10) * 10;
    mouvement(p, 'arbitrage', -amende);
    notes.push(`Échauffourée en tribune pendant le derby : ${amende} € d’amende pour le club.`);
  }
  return notes;
}

/** Fin de saison : les vieilles histoires s'estompent un peu. */
export function rivalitesNouvelleSaison(p: Partie): void {
  for (const id of Object.keys(p.rivalites ?? {})) p.rivalites![id] = Math.round(p.rivalites![id]! * 0.85);
}

/** Un transfert entre deux clubs voisins attise la rivalité. */
export function transfertEntre(p: Partie, autre: string | null): void {
  if (autre && proximite(p, autre) > 0) attiser(p, autre, 8);
}
