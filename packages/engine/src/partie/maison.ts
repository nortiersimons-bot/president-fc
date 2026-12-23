/** La maison du président, à deux pas du stade : elle change avec la carrière, on y rentre le soir et on y reçoit. */
import { assurerCarriere } from './carriere.ts';
import { passerSoiree, prendreSoiree, soireesLibres } from './decisions.ts';
import { contacts, recu, type ContactCarnet } from './entourage.ts';
import { assurerPresidence } from './presidence.ts';
import { addDays } from '../world/dates.ts';
import type { Partie } from './types.ts';
import type { Resultat } from './vie.ts';

export const MAISONS = [
  { nom: 'La maison de rangée', texte: 'Étroite, trois étages, et une fenêtre d’où l’on voit les projecteurs.' },
  { nom: 'La quatre façades', texte: 'Un jardin, un garage et assez de chaises pour recevoir.' },
  { nom: 'La villa', texte: 'De grandes baies vitrées. Les voisins savent quand le club a gagné.' },
  { nom: 'La propriété', texte: 'Une allée, des vieux arbres et une table pour douze.' },
] as const;

/** On ne redescend pas : une maison gagnée se garde. */
export function maisonDe(p: Partie): { rang: 0 | 1 | 2 | 3; nom: string; texte: string } {
  const r = assurerCarriere(p).reputation, vise = r >= 78 ? 3 : r >= 58 ? 2 : r >= 34 ? 1 : 0, rang = Math.max(p.president.maison ?? 0, vise) as 0 | 1 | 2 | 3;
  return { rang, ...MAISONS[rang] };
}
/** Le 1er du mois, on déménage si la carrière a changé de taille. */
export function maisonJour(p: Partie): void {
  if (!p.date.endsWith('-01')) return;
  const { rang, nom } = maisonDe(p);
  if (p.president.maison !== undefined && rang > p.president.maison) p.nouvelles.push({ date: p.date, type: 'club', texte: `Des cartons, un camion et deux joueurs pour porter le canapé : vous emménagez dans ${nom.charAt(0).toLowerCase()}${nom.slice(1)}.` });
  p.president.maison = rang;
}

export type HumeurMaison = 'bonne' | 'attente' | 'froide';
export function humeurMaison(p: Partie): HumeurMaison { const t = assurerPresidence(p).tension; return t >= 65 ? 'froide' : t >= 40 ? 'attente' : 'bonne'; }
const MOTS: Record<HumeurMaison, string[]> = {
  bonne: ['« Tu as une feuille morte dans les cheveux. C’est la pelouse ou la buvette ? »', '« On a gardé ton assiette au chaud. Alors, ce terrain ? »', '« Les petits ont dessiné le stade. Tu es le bonhomme avec les grandes oreilles. »'],
  attente: ['« Tu rentres ou tu passes ? »', '« Le club a téléphoné deux fois. Moi, une. »', '« Dimanche, on avait dit la mer. Tu t’en souviens ? »'],
  froide: ['« Ton assiette est au frigo. Depuis hier. »', '« Je connais mieux ta secrétaire que toi. »', '« On a appris le résultat par le voisin. »'],
};
export function motMaison(p: Partie): string { const l = MOTS[humeurMaison(p)]; return l[Math.floor(Date.parse(p.date) / 864e5) % l.length]!; }

/** Rester à table ce soir : la maison respire. */
export const soireeMaison = (p: Partie) => passerSoiree(p, 'maison');

/** Ceux qu'on peut inviter ce soir : le carnet, chacun à son rythme (une fois par mois et par personne). */
export function invitables(p: Partie): (ContactCarnet & { venu?: string })[] {
  return contacts(p).filter((c) => c.genre !== 'partner' || c.id.startsWith('club:') || c.id.startsWith('sponsor:')).map((c) => { const d = p.president.recus?.[c.id]; return d && addDays(d, 30) > p.date ? { ...c, venu: d } : c; });
}
export function recevoir(p: Partie, id: string): Resultat {
  const c = invitables(p).find((x) => x.id === id);
  if (!c) return { ok: false, texte: 'Vous n’avez pas son numéro.' };
  if (c.venu) return { ok: false, texte: `${c.nom} a déjà mangé chez vous ce mois-ci.` };
  if (soireesLibres(p).libres <= 0) return { ok: false, texte: 'Plus de soirée libre cette semaine.' };
  if (humeurMaison(p) === 'froide') return { ok: false, texte: 'À la maison, ce n’est pas le moment d’amener du monde.' };
  prendreSoiree(p); (p.president.recus ??= {})[id] = p.date;
  const pr = assurerPresidence(p), qui = id.startsWith('sponsor:') ? 'Le patron' : c.nom; pr.tension = Math.min(100, pr.tension + 2);
  recu(p, id, maisonDe(p).rang);
  return { ok: true, texte: c.lien < 40 ? `La soirée a mal commencé et bien fini. ${qui} a repris du dessert.` : `${qui} a pris congé à minuit, avec une part de tarte pour le lendemain.` };
}
