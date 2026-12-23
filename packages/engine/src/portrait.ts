/**
 * Reprise 0.67 · lot 2 : portraits illustrés (choix de Simon, 30/11). Générés de façon déterministe à partir de
 * l'identifiant de la personne, de son âge et de sa fonction, dans un style unique et homogène (aplats, traits
 * simples). Ils ne représentent personne : aucune photo, aucun modèle réel, aucun nom n'entre dans le calcul.
 */
import { Rng, deriveSeed } from './rng.ts';

export type PortraitKind = 'player' | 'staff' | 'owner' | 'partner' | 'supporter';

export interface Portrait {
  skin: string;
  /** Ombre de la peau (nez, oreilles). */
  shade: string;
  hair: 'rase' | 'court' | 'plat' | 'boucle' | 'long' | 'degarni' | 'chignon';
  hairColor: string;
  beard: 'aucune' | 'courte' | 'pleine' | 'moustache';
  glasses: boolean;
}

export const SKINS = ['#f2d3bb', '#e7b894', '#d49d74', '#b67c54', '#8f5c3c', '#613d28'] as const;
export const SHADES = ['#d9b39a', '#cc9a76', '#b47f58', '#956140', '#734630', '#4a2d1d'] as const;
export const HAIR_COLORS = ['#1c1917', '#3a2a20', '#64462d', '#9c7046', '#cfa767'] as const;
export const GREY = '#8d939b';
export const WHITE = '#d3d7dc';

/** Prénoms féminins utilisés par le jeu : le visage et les accords suivent le prénom. */
const PRENOMS_FEMININS = new Set([
  'Christiane', 'Martine', 'Nadine', 'Josiane', 'Brigitte', 'Sylvie', 'Isabelle', 'Sabrina', 'Chantal', 'Véronique',
  'Marie-Claire', 'Fabienne', 'Anne', 'Sandrine', 'Laetitia', 'Carine', 'Valérie', 'Nadia', 'Pascale', 'Aurélie',
  'Mélanie', 'Céline', 'Sarah', 'Audrey', 'Julie', 'Ginette', 'Monique', 'Françoise', 'Paulette', 'Annick', 'Myriam',
  'Danielle', 'Sophie', 'Nathalie', 'Ghislaine', 'Jacqueline', 'Corinne', 'Samira', 'Laura', 'Cindy', 'Jessica', 'Tatiana', 'Emma', 'Mila',
]);

export function estPrenomFeminin(nom: string): boolean {
  return PRENOMS_FEMININS.has(nom.trim().split(/\s+/)[0] ?? '');
}

export function portraitOf(id: string, opts: { age?: number; kind: PortraitKind; femme?: boolean }): Portrait {
  const r = Rng.fromSeed(deriveSeed('portrait', id));
  const age = opts.age ?? 32;
  const k = r.int(0, SKINS.length - 1);
  const styles: Portrait['hair'][] = opts.femme ? ['long', 'long', 'chignon', 'chignon', 'boucle', 'court', 'plat'] : opts.kind === 'player' ? ['rase', 'court', 'plat', 'boucle', 'court', 'chignon', 'long'] : ['court', 'court', 'plat', 'rase', 'boucle', 'long', 'chignon'];
  let hair = styles[r.int(0, styles.length - 1)]!;
  if (!opts.femme && age >= 45 && r.next() < (age - 40) / 40) hair = 'degarni';
  let hairColor: string = HAIR_COLORS[r.int(0, HAIR_COLORS.length - 1)]!;
  if (k >= 3 && r.next() < 0.8) hairColor = HAIR_COLORS[r.int(0, 1)]!;
  const greyChance = Math.max(0, Math.min(0.95, (age - 38) / 25));
  if (r.next() < greyChance) hairColor = age >= 58 ? WHITE : GREY;
  const beardRoll = r.next();
  const beard: Portrait['beard'] = opts.femme || age < 19 ? 'aucune' : beardRoll < 0.5 ? 'aucune' : beardRoll < 0.75 ? 'courte' : beardRoll < 0.92 ? 'pleine' : 'moustache';
  const glasses = opts.kind !== 'player' && r.next() < 0.18 + Math.max(0, age - 40) / 80;
  return { skin: SKINS[k]!, shade: SHADES[k]!, hair, hairColor, beard, glasses };
}
