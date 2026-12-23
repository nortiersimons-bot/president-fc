/**
 * Un mot avant le match : le président passe au vestiaire et parle à deux ou trois joueurs. Chacun a son caractère, qu'on
 * devine à ce qu'il fait sur son banc et qu'on retient une fois qu'on lui a parlé. Le même ton remonte l'un et braque
 * l'autre.
 */
import { Rng } from '../rng.ts';
import { prochainRendezVous } from './core.ts';
import { accorder } from './promenade.ts';
import { effetGeste } from './gestes.ts';
import type { Partie } from './types.ts';

export type CaractereJoueur = 'reserve' | 'fier' | 'meneur' | 'insouciant' | 'anxieux';
export type TonMot = 'rassurer' | 'piquer' | 'responsabiliser';
export const TONS_MOT: Record<TonMot, string> = { rassurer: 'Le rassurer', piquer: 'Le piquer', responsabiliser: 'Compter sur lui' };
export interface MotsVestiaire { date: string; faits: Record<string, { ton: TonMot; effet: number }>; /** Les caractères déjà découverts. */ connus: string[] }

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const TOUS: CaractereJoueur[] = ['reserve', 'fier', 'meneur', 'insouciant', 'anxieux'];
export const CARACTERES_JOUEUR: Record<CaractereJoueur, string> = { reserve: 'Réservé', fier: 'Fier', meneur: 'Meneur', insouciant: 'Insouciant', anxieux: 'Anxieux' };
const INDICES: Record<CaractereJoueur, readonly string[]> = {
  reserve: ['Il refait ses lacets, sans lever les yeux.', 'Il écoute les autres rire, un peu à l’écart.', 'Il a plié ses affaires au millimètre.'],
  fier: ['Il se regarde dans la glace, menton haut.', 'Il ajuste son col et attend qu’on le remarque.', 'Il raconte son dernier but, encore une fois.'],
  meneur: ['Il passe de l’un à l’autre, une tape sur chaque épaule.', 'Il parle, et les autres se taisent.', 'Il a déjà ses protège-tibias et compte les présents.'],
  insouciant: ['Il cherche encore sa deuxième chaussette.', 'Il jongle avec une orange.', 'Il rit au fond, casque sur les oreilles.'],
  anxieux: ['Son genou tremble sous le banc.', 'Il en est à sa troisième gorgée d’eau en une minute.', 'Il vérifie l’horloge toutes les dix secondes.'],
};
const EFFETS: Record<CaractereJoueur, Record<TonMot, number>> = {
  reserve: { rassurer: 6, piquer: -5, responsabiliser: 2 }, fier: { rassurer: -1, piquer: 6, responsabiliser: 4 }, meneur: { rassurer: 1, piquer: 2, responsabiliser: 7 },
  insouciant: { rassurer: -2, piquer: 6, responsabiliser: 2 }, anxieux: { rassurer: 7, piquer: -6, responsabiliser: -3 },
};
const REPONSES: Record<CaractereJoueur, Record<TonMot, string>> = {
  reserve: { rassurer: '« Merci, président. » Il relève enfin la tête.', piquer: 'Il hoche la tête et se referme comme une huître.', responsabiliser: '« Je ferai ma part. » C’est presque un discours, pour lui.' },
  fier: { rassurer: '« Rassuré ? Moi ? Occupez-vous plutôt des autres. »', piquer: 'Il se lève d’un coup. « Vous allez voir. »', responsabiliser: '« Évidemment. Sur qui d’autre ? »' },
  meneur: { rassurer: '« Ça va, président. Gardez ça pour les jeunes. »', piquer: 'Il sourit. « Bien envoyé. »', responsabiliser: 'Il se tourne vers les autres : « Vous avez entendu ? »' },
  insouciant: { rassurer: '« Oh, moi, tout va bien. » Un peu trop bien, même.', piquer: 'Son sourire s’efface. Il serre ses lacets.', responsabiliser: '« Moi ? Ah… d’accord. » Il a posé son orange.' },
  anxieux: { rassurer: 'Il souffle longuement. Son genou s’est arrêté.', piquer: 'Il devient blanc. Mauvaise idée.', responsabiliser: '« Sur moi ? » Son genou repart de plus belle.' },
};

/** Le caractère d'un joueur ne change pas, d'un club à l'autre non plus. */
export function caractereJoueur(p: Partie, id: string): CaractereJoueur { return Rng.fromSeed(`caractere:${p.seed}:${id}`).pick(TOUS); }
const etat = (p: Partie): MotsVestiaire => {
  const m = p.mots ??= { date: p.date, faits: {}, connus: [] };
  if (m.date !== p.date) { m.date = p.date; m.faits = {}; m.connus = m.connus.filter((id) => p.players[id]); }
  return m;
};

/** Deux mots pour un président, trois quand il dirige aussi l'équipe. */
export const motsMax = (p: Partie): number => (p.mode === 'total' ? 3 : 2);
export const motsEnReserve = (p: Partie): number => (p.mots?.date === p.date ? motsMax(p) - Object.keys(p.mots.faits).length : motsMax(p));
export const jourDeMatch = (p: Partie): boolean => prochainRendezVous(p)?.date === p.date && !p.comite?.fin;

export interface JoueurAuVestiaire { indice: string; caractere: string | null; mot: { ton: TonMot; effet: number; texte: string } | null }
export function joueurAuVestiaire(p: Partie, id: string): JoueurAuVestiaire {
  const c = caractereJoueur(p, id), fait = p.mots?.date === p.date ? p.mots.faits[id] : undefined;
  return { indice: Rng.fromSeed(`indice:${p.seed}:${id}:${p.date}`).pick(INDICES[c]), caractere: p.mots?.connus.includes(id) ? CARACTERES_JOUEUR[c] : null, mot: fait ? { ...fait, texte: accorder(p, REPONSES[c][fait.ton]) } : null };
}

export function direUnMot(p: Partie, id: string, ton: TonMot): { ok: boolean; effet: number; texte: string } {
  const j = p.players[id];
  if (!j || !(p.squads[p.clubId] ?? []).includes(id)) return { ok: false, effet: 0, texte: 'Il n’est plus au club.' };
  if (!jourDeMatch(p)) return { ok: false, effet: 0, texte: 'Le vestiaire est vide : il n’y a pas de match aujourd’hui.' };
  const m = etat(p);
  if (m.faits[id]) return { ok: false, effet: 0, texte: 'Vous lui avez déjà parlé.' };
  if (motsEnReserve(p) <= 0) return { ok: false, effet: 0, texte: 'L’entraîneur regarde sa montre : il est temps de les laisser.' };
  const c = caractereJoueur(p, id); let base = EFFETS[c][ton];
  // Un joueur au fond du trou a surtout besoin d'être rassuré, quel que soit son caractère.
  if (j.morale < 40) base += ton === 'rassurer' ? 2 : ton === 'piquer' ? -2 : 0;
  // Les bons mots s'usent quand on les répète au même joueur ; les mauvais font mal chaque fois.
  const effet = Math.round(base > 0 ? effetGeste(p, `mot:${id}:${ton}`, base) : base);
  j.morale = clamp(j.morale + effet);
  m.faits[id] = { ton, effet };
  if (!m.connus.includes(id)) m.connus.push(id);
  return { ok: true, effet, texte: accorder(p, REPONSES[c][ton]) };
}
