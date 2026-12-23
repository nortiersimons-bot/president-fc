/** Visages de la nouvelle interface : le générateur de portraits (style unique, personne réelle) aux couleurs du club. */
import { estPrenomFeminin, lookPresident, portraitDuLook, type Partie } from '@president-fc/engine';
import { Avatar, type AvatarKind } from '../p5/Avatar.tsx';

export function Visage({ p, id, nom, age, genre = 'staff', moral, taille = 40, femme = genre !== 'player' && estPrenomFeminin(nom), tenue }: {
  p: Partie; id: string; nom: string; age?: number; genre?: AvatarKind; moral?: number; taille?: number; femme?: boolean; /** Les couleurs d'un autre club. */ tenue?: [string, string];
}) {
  const couleurs = tenue ?? p.pyramid.clubs[p.clubId]!.colors;
  return <Avatar kind={genre} colors={couleurs} label={nom} seed={`${p.seed}:${id}`} size={taille} femme={femme} {...(id === 'president' ? { portrait: portraitDuLook(lookPresident(p)) } : {})} {...(age !== undefined ? { age } : {})} {...(moral !== undefined ? { mood: moral } : {})} />;
}
