/** Gestion totale : qui frappe les penaltys, les coups francs et les corners. Sans choix du président, l'équipe s'arrange entre elle. */
import type { Player } from '../world/types.ts';
import { assurerTerrain } from './terrain.ts';
import type { Partie } from './types.ts';

export type ArretDeJeu = 'penalty' | 'coupFranc' | 'corner';
export type Tireurs = Partial<Record<ArretDeJeu, string>>;
export const ARRETS_DE_JEU: Record<ArretDeJeu, { nom: string; qualite: string }> = {
  penalty: { nom: 'Penaltys', qualite: 'Finition et sang-froid' },
  coupFranc: { nom: 'Coups francs', qualite: 'Finition et sang-froid' },
  corner: { nom: 'Corners', qualite: 'Qualité de passe' },
};
/** Ce que vaut un joueur sur ce geste (0 à 20). */
export function valeurTireur(j: Player, a: ArretDeJeu): number {
  const x = j.attributes;
  return a === 'corner' ? x.passing : a === 'penalty' ? (x.finishing + x.composure) / 2 : (x.finishing + x.composure + x.passing) / 3;
}
export function choisirTireur(p: Partie, a: ArretDeJeu, id: string | null): void {
  const t = assurerTerrain(p), x = (t.tireurs ??= {});
  if (!id) delete x[a]; else if ((p.squads[p.clubId] ?? []).includes(id) && p.players[id]?.position !== 'GK') x[a] = id;
}
/** Les tireurs désignés qui sont encore au club ; rien hors gestion totale. */
export function tireursDuClub(p: Partie): Tireurs | null {
  if (p.mode !== 'total' || !p.terrain?.tireurs) return null;
  const e = Object.entries(p.terrain.tireurs).filter(([, id]) => id && (p.squads[p.clubId] ?? []).includes(id));
  return e.length ? Object.fromEntries(e) : null;
}
/** Le meilleur du onze pour ce geste : la proposition de l'entraîneur. */
export function meilleurTireur(p: Partie, a: ArretDeJeu): string | null {
  const t = assurerTerrain(p), onze = t.titulaires.filter((id) => p.players[id]), l = (onze.length ? onze : p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter((j) => j && j.position !== 'GK');
  return l.sort((x, y) => valeurTireur(y, a) - valeurTireur(x, a))[0]?.id ?? null;
}
