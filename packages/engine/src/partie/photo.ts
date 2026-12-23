/** La photo d'équipe : une par saison, que le président compose lui-même et qui reste au mur du club. */
import { portraitOf } from '../portrait.ts';
import { effetGeste } from './gestes.ts';
import { membre } from './encadrement.ts';
import { lookPresident, portraitDuLook, type TenuePresident } from './personnage.ts';
import type { Partie } from './types.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { playerAbility } from '../world/positions.ts';
import type { Resultat } from './vie.ts';

export type PosePhoto = 'serieux' | 'bras' | 'grimace';
export const POSES: Record<PosePhoto, string> = { serieux: 'Bien sérieux', bras: 'Bras levés', grimace: 'Grimace' };
export type RolePhoto = 'joueur' | 'gardien' | 'staff' | 'president';
export interface GensPhoto { nom: string; role: RolePhoto; peau: string; cheveux: string; tenue?: TenuePresident; echarpe?: boolean }
export interface PhotoEquipe { annee: number; date: string; couleurs: [string, string]; pose: PosePhoto; gens: GensPhoto[] }
export const PLACES_PHOTO = 19;
/** On garde assez de photos pour couvrir un mur, pas toute l'histoire du monde. */
const PHOTOS_MAX = 12;

/** Le photographe passe entre la reprise et la fin de septembre. */
export function photoAFaire(p: Partie): boolean {
  const j = p.date.slice(5);
  return j >= '07-20' && j <= '09-30' && Number(p.date.slice(0, 4)) === p.pyramid.year && !(p.photos ?? []).some((x) => x.annee === p.pyramid.year) && (p.squads[p.clubId] ?? []).length >= 11;
}
/** Placement proposé, de gauche à droite, le rang du bas d'abord. Le président et l'entraîneur sont au milieu du deuxième rang. */
export function placementPhoto(p: Partie): string[] {
  const eff = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean).sort((a, b) => playerAbility(b) - playerAbility(a)).slice(0, PLACES_PHOTO - 2), cap = assurerVestiaire(p).capitaine;
  const joueurs = [...eff.filter((j) => j.position === 'GK'), ...eff.filter((j) => j.position !== 'GK' && j.id !== cap), ...eff.filter((j) => j.position !== 'GK' && j.id === cap)].map((j) => j.id);
  const coach = membre(p, 'entraineur')?.id, milieu = ['president', ...(coach ? [coach] : [])], bas = joueurs.splice(0, Math.min(6, Math.floor(joueurs.length / 3)));
  const rang = Math.ceil((joueurs.length + milieu.length) / 2), g = joueurs.splice(0, Math.max(0, Math.floor((rang - milieu.length) / 2))), d = joueurs.splice(0, Math.max(0, rang - milieu.length - g.length));
  return [...bas, ...g, ...milieu, ...d, ...joueurs];
}
/** Taille des rangs, du bas vers le haut. */
export function rangsPhoto(n: number): [number, number, number] {
  const bas = Math.min(6, Math.floor((n - 2) / 3)), milieu = Math.ceil((n - bas) / 2);
  return [bas, milieu, n - bas - milieu];
}
export function gensPhoto(p: Partie, id: string): GensPhoto | null {
  if (id === 'president') { const l = lookPresident(p), t = portraitDuLook(l); return { nom: p.president.nom, role: 'president', peau: t.skin, cheveux: t.hairColor, tenue: l.tenue, echarpe: l.echarpe }; }
  const j = p.players[id];
  if (j) { const t = portraitOf(`${p.seed}:${id}`, { kind: 'player' }); return { nom: `${j.firstName} ${j.lastName}`, role: j.position === 'GK' ? 'gardien' : 'joueur', peau: t.skin, cheveux: t.hairColor }; }
  const c = membre(p, 'entraineur'); if (c?.id !== id) return null;
  const t = portraitOf(`${p.seed}:${id}`, { kind: 'staff' }); return { nom: c.nom, role: 'staff', peau: t.skin, cheveux: t.hairColor };
}
export function prendrePhoto(p: Partie, ordre: string[], pose: PosePhoto): Resultat {
  if (!photoAFaire(p)) return { ok: false, texte: 'Le photographe est déjà reparti.' };
  const attendus = placementPhoto(p); if (ordre.length !== attendus.length || new Set(ordre).size !== ordre.length || ordre.some((x) => !attendus.includes(x))) return { ok: false, texte: 'Il manque quelqu’un sur la photo.' };
  const v = assurerVestiaire(p), [bas, milieu] = rangsPhoto(ordre.length);
  const centre = (id: string | null | undefined) => { const i = id ? ordre.indexOf(id) : -1; if (i < 0) return false; const [a, n] = i < bas ? [i, bas] : i < bas + milieu ? [i - bas, milieu] : [i - bas - milieu, ordre.length - bas - milieu]; return Math.abs(a - (n - 1) / 2) <= 1; };
  const couple = v.situation?.joueurs.map((x) => ordre.indexOf(x)) ?? [], brouilles = couple.length > 1 && couple[0]! >= 0 && Math.abs(couple[0]! - couple[1]!) === 1;
  const president = centre('president'), capitaine = centre(v.capitaine);
  v.ambiance = Math.max(0, Math.min(100, v.ambiance + effetGeste(p, 'photo', 2 + (capitaine ? 1 : 0) + (pose === 'grimace' ? 1 : 0) - (brouilles ? 2 : 0))));
  const c = p.pyramid.clubs[p.clubId]!;
  p.photos = [...(p.photos ?? []), { annee: p.pyramid.year, date: p.date, couleurs: [...c.colors] as [string, string], pose, gens: ordre.map((x) => gensPhoto(p, x)!) }].slice(-PHOTOS_MAX);
  p.nouvelles.push({ date: p.date, type: 'club', texte: 'La photo d’équipe de la saison est accrochée au clubhouse.' });
  return { ok: true, texte: brouilles ? 'Clic. Deux joueurs regardent chacun de leur côté : on fera comme si c’était voulu.' : pose === 'grimace' ? 'Clic. Le gardien a gagné, haut la main.' : capitaine ? 'Clic. Le capitaine au centre, comme il se doit.' : president ? 'Clic. Vous êtes au centre. Personne n’a rien dit.' : 'Clic. Un seul avait les yeux fermés, presque un record.' };
}
