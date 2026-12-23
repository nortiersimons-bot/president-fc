/**
 * Les arbitres du coin : on finit par les connaître. Chacun a son style, qui joue sur les cartons (jamais sur les buts),
 * et se souvient de l'accueil qu'on lui a fait. Chez les amateurs, le président peut passer le saluer avant le match.
 */
import type { MatchResult, Side } from '../match/types.ts';
import { Rng } from '../rng.ts';
import { estPrenomFeminin } from '../portrait.ts';
import { daysBetween } from '../world/dates.ts';
import { jourDeMatch } from './mots.ts';
import { prochainRendezVous } from './core.ts';
import { accorder } from './promenade.ts';
import { mouvement, niveau } from './vie.ts';
import type { Partie } from './types.ts';

export type StyleArbitre = 'severe' | 'cool' | 'pointilleux' | 'bavard' | 'debutant';
export interface Arbitre { id: string; nom: string; style: StyleArbitre }
/** Ce qu'un arbitre garde de nous : de −3 (fâché) à 3 (en confiance). */
export interface SouvenirArbitre { rapport: number; vu: string; fois: number; /** Dernier accueil. */ salue?: string }
export type AccueilArbitre = 'cafe' | 'main' | 'rappel';

export const STYLES_ARBITRE: Record<StyleArbitre, { nom: string; texte: string; cartons: number }> = {
  severe: { nom: 'Sévère', texte: 'Le carton sort vite.', cartons: 1.3 },
  cool: { nom: 'Laisse jouer', texte: 'Il faut un vrai coup pour qu’{il} siffle.', cartons: 0.72 },
  pointilleux: { nom: 'Pointilleux', texte: '{Il} mesure tout, même la hauteur des filets.', cartons: 1.12 },
  bavard: { nom: 'Bavard', texte: '{Il} explique, {il} calme, {il} siffle peu.', cartons: 0.9 },
  debutant: { nom: 'Débute au sifflet', texte: 'Une saison de sifflet, et ça s’entend.', cartons: 1 },
};
const STYLES = Object.keys(STYLES_ARBITRE) as StyleArbitre[];
const PRENOMS = ['Michel', 'Serge', 'Samira', 'Luc', 'Didier', 'Kevin', 'Laura', 'Bruno', 'Yves', 'Nathalie', 'Mehdi', 'Jean-Luc', 'Raphaël', 'Pascal'];
const NOMS = ['Verbeke', 'Lefèvre', 'Goossens', 'Bodart', 'Renson', 'Servais', 'Claes', 'Thiry', 'Mertens', 'Lacroix', 'Noël', 'Ziani', 'Piron', 'Cools'];
const POOL = 9;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Les arbitres qui tournent dans la série : les mêmes toute l'année, et souvent d'une année à l'autre. */
export function arbitresDuNiveau(p: Partie, niv = niveau(p)): Arbitre[] {
  const rng = Rng.fromSeed(`arbitres:${p.seed}:${niv}`), prenoms = rng.shuffle([...PRENOMS]), noms = rng.shuffle([...NOMS]);
  return Array.from({ length: POOL }, (_, i) => ({ id: `sifflet-${niv}-${i}`, nom: `${prenoms[i % prenoms.length]} ${noms[i % noms.length]}`, style: niv <= 2 && i % STYLES.length === 4 ? 'severe' : STYLES[i % STYLES.length]! }));
}
export function arbitreDuMatch(p: Partie, m: { homeId: string; awayId: string; date: string }): Arbitre {
  return Rng.fromSeed(`designation:${p.seed}:${m.date}:${m.homeId}`).pick(arbitresDuNiveau(p));
}
export const motsStyle = (p: Partie, a: Arbitre): string => accorder(p, STYLES_ARBITRE[a.style].texte, estPrenomFeminin(a.nom));

const souvenirs = (p: Partie) => (p.arbitres ??= {});
/** Avec le temps, une rancune ou une bonne impression s'efface à moitié (une demi-saison). */
export function rapportArbitre(p: Partie, a: Arbitre, date = p.date): number {
  const s = p.arbitres?.[a.id];
  return s ? Math.round(s.rapport * (daysBetween(s.vu, date) > 200 ? 0.5 : 1) * 10) / 10 : 0;
}
export function noterArbitre(p: Partie, a: Arbitre, delta: number): void {
  const s = p.arbitres?.[a.id], r = clamp(rapportArbitre(p, a) + delta, -3, 3);
  souvenirs(p)[a.id] = { rapport: r, vu: p.date, fois: s?.fois ?? 0, ...(s?.salue ? { salue: s.salue } : {}) };
}

/** Pour le moteur : la main de l'arbitre sur les cartons de chaque équipe. */
export function severiteArbitre(p: Partie, homeId: string, awayId: string): Record<Side, number> {
  const a = arbitreDuMatch(p, { homeId, awayId, date: p.date }), base = STYLES_ARBITRE[a.style].cartons, nous = base * (1 - rapportArbitre(p, a) * 0.05);
  return homeId === p.clubId ? { home: nous, away: base } : { home: base, away: nous };
}
/** Après le match : il nous a vus une fois de plus. */
export function arbitreApresMatch(p: Partie, m: { homeId: string; awayId: string; date: string; result: MatchResult }): void {
  const a = arbitreDuMatch(p, m), s = p.arbitres?.[a.id];
  souvenirs(p)[a.id] = { rapport: rapportArbitre(p, a), vu: p.date, fois: (s?.fois ?? 0) + 1, ...(s?.salue ? { salue: s.salue } : {}) };
}

/** L'arbitre du jour, si le président peut encore passer le saluer (à domicile, chez les amateurs). */
export function arbitreASaluer(p: Partie): Arbitre | null {
  const n = jourDeMatch(p) ? prochainRendezVous(p) : null;
  if (!n || n.homeId !== p.clubId || niveau(p) <= 2) return null;
  const a = arbitreDuMatch(p, { homeId: n.homeId, awayId: n.awayId, date: p.date });
  return p.arbitres?.[a.id]?.salue === p.date ? null : a;
}
export function bonjourArbitre(p: Partie, a: Arbitre): string {
  const r = rapportArbitre(p, a), s = p.arbitres?.[a.id], f = estPrenomFeminin(a.nom);
  const t = r <= -1.5 ? 'Bonjour, Président. J’espère que cette fois, on restera poli après le match.' : r < 0 ? 'Bonjour. On ne va pas reparler de la dernière fois, hein ?' : r >= 1.5 ? 'Ah, Président ! Toujours un plaisir de venir siffler ici.' : s?.fois ? 'Rebonjour ! Le vestiaire est toujours au même endroit ?' : 'Bonjour. Première fois que je siffle chez vous. Il est où, le vestiaire ?';
  return accorder(p, p.president.titre === 'Présidente' ? t.replace('Président', 'Présidente') : t, f);
}
export const ACCUEILS_ARBITRE: Record<AccueilArbitre, string> = { cafe: 'Un café et un vestiaire chauffé', main: 'Une poignée de main', rappel: 'Lui demander d’être juste' };
export function saluerArbitre(p: Partie, c: AccueilArbitre): string | null {
  const a = arbitreASaluer(p); if (!a) return null;
  const r = rapportArbitre(p, a), rng = Rng.fromSeed(`saluer:${p.seed}:${p.date}`), f = estPrenomFeminin(a.nom);
  let delta = 0, texte = '';
  if (c === 'cafe') { mouvement(p, 'arbitrage', -8); delta = r < 0 ? 1 : 0.7; texte = a.style === 'pointilleux' ? '« Merci. Mais je dois quand même mesurer vos poteaux. »' : '« Un café chaud, un radiateur qui marche… Vous n’imaginez pas comme c’est rare. »'; }
  if (c === 'main') { delta = 0.2; texte = '« Merci. Bon match à vous. »'; }
  if (c === 'rappel') { const vexe = a.style !== 'bavard' && a.style !== 'debutant' && rng.chance(0.7); delta = vexe ? -0.8 : 0.3; texte = vexe ? '« Je suis toujours juste, figurez-vous. » {Il} referme la porte.' : '« Je ferai de mon mieux, promis. »'; }
  noterArbitre(p, a, delta); p.arbitres![a.id]!.salue = p.date;
  return accorder(p, texte, f);
}
/** Celui du dernier match à domicile (l'arbitre au bar). */
export function arbitreDuJour(p: Partie): Arbitre | null {
  const j = p.jourMatch; return j ? arbitreDuMatch(p, { homeId: p.clubId, awayId: j.adversaire, date: j.date }) : null;
}
