/** Visages de la nouvelle interface : le générateur de portraits (style unique, personne réelle) aux couleurs du club. */
import { type Partie } from '@president-fc/engine';
import { Avatar, type AvatarKind } from '../p5/Avatar.tsx';

export function Visage({ p, id, nom, age, genre = 'staff', moral, taille = 40 }: {
  p: Partie; id: string; nom: string; age?: number; genre?: AvatarKind; moral?: number; taille?: number;
}) {
  const couleurs = p.pyramid.clubs[p.clubId]!.colors;
  return <Avatar kind={genre} colors={couleurs} label={nom} seed={`${p.seed}:${id}`} size={taille} {...(age !== undefined ? { age } : {})} {...(moral !== undefined ? { mood: moral } : {})} />;
}
