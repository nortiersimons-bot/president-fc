/** Après le match, à domicile : aller saluer la tribune, avec les joueurs, sans eux, ou rentrer au vestiaire. Elle chante, applaudit ou siffle. */
import { effetGeste } from './gestes.ts';
import { matchHuisClos } from './huisclos.ts';
import { estDerby } from './rivalites.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';

export type ChoixSalut = 'ensemble' | 'joueurs' | 'rentrer';
export type AccueilTribune = 'chants' | 'bravos' | 'silence' | 'sifflets';
export interface Salut { accueil: AccueilTribune; texte: string }
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export const salutPossible = (p: Partie, m: MatchJoue): boolean => m.homeId === p.clubId && !matchHuisClos(p, m) && p.salut !== m.date;
/** Ce que la tribune a dans le ventre au coup de sifflet final. */
export function humeurTribune(p: Partie, m: MatchJoue): AccueilTribune {
  const d = m.result.homeGoals - m.result.awayGoals, h = p.supporters?.humeur ?? 55, derby = estDerby(p, m.awayId) ? 1.5 : 1;
  const passes = p.matchs.filter((x) => x.date < m.date && x.seriesId === m.seriesId).slice(-4), defaites = passes.filter((x) => (x.homeId === p.clubId ? x.result.homeGoals < x.result.awayGoals : x.result.awayGoals < x.result.homeGoals)).length;
  const n = h + (d > 0 ? 18 + Math.min(3, d) * 3 : d < 0 ? -14 + Math.max(-4, d) * 4 : -3) * derby - defaites * 4;
  return n >= 76 ? 'chants' : n >= 52 ? 'bravos' : n >= 32 ? 'silence' : 'sifflets';
}
const TEXTES: Record<ChoixSalut, Record<AccueilTribune, string>> = {
  ensemble: { chants: 'Toute la tribune chante avec vous. Un gamin repart avec le maillot du capitaine.', bravos: 'Ils applaudissent, longtemps. « Merci d’être venus nous voir ! »', silence: 'Peu de bruit, quelques mains tendues. Mais ils ont vu que vous étiez là.', sifflets: 'Les sifflets descendent d’abord. Vous restez, tête haute. Ils finissent par se taire, et quelques-uns applaudissent.' },
  joueurs: { chants: 'Les joueurs dansent devant la tribune, qui ne veut plus partir.', bravos: 'Les joueurs saluent, la tribune répond.', silence: 'Les joueurs lèvent la main de loin. La tribune se vide déjà.', sifflets: '« Et le président, il se cache ? » Les joueurs encaissent les sifflets tout seuls.' },
  rentrer: { chants: 'La tribune chante pour personne. Elle vous attendait.', bravos: 'Les applaudissements s’arrêtent vite : plus personne sur la pelouse.', silence: 'Tout le monde rentre chez soi, sans un mot.', sifflets: 'Les sifflets vous suivent jusque dans le couloir.' },
};
/** Supporters, moral des joueurs. */
const EFFETS: Record<ChoixSalut, Record<AccueilTribune, [number, number]>> = {
  ensemble: { chants: [2, 2], bravos: [1.5, 1], silence: [1, 0], sifflets: [2, -2] },
  joueurs: { chants: [1.5, 2], bravos: [1, 1], silence: [0, 0], sifflets: [-1, -3] },
  rentrer: { chants: [-2, 0], bravos: [-1, 0], silence: [0, 0], sifflets: [-2, 0] },
};
export function saluer(p: Partie, m: MatchJoue, c: ChoixSalut): Salut | null {
  if (!salutPossible(p, m)) return null;
  const accueil = humeurTribune(p, m), [h, mo] = EFFETS[c][accueil], s = assurerSupporters(p);
  p.salut = m.date;
  s.humeur = clamp(s.humeur + (h > 0 ? effetGeste(p, 'salut', h) : h));
  if (mo) for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale + mo); }
  return { accueil, texte: TEXTES[c][accueil] };
}
