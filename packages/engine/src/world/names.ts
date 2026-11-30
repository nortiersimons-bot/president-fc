/**
 * Réservoirs de noms pour l'univers fictif d'inspiration belge.
 * Les villes sont inventées : aucun club réel n'est reproduit.
 */
/** Région linguistique belge. */
export type BelgianRegion = 'flandre' | 'wallonie' | 'bruxelles' | 'germanophone';

export interface TownDef {
  name: string;
  region: BelgianRegion;
}

export const TOWNS: readonly TownDef[] = [
  { name: 'Varenbeek', region: 'flandre' },
  { name: 'Hoogmeer', region: 'flandre' },
  { name: 'Kortemolen', region: 'flandre' },
  { name: 'Oostwaarde', region: 'flandre' },
  { name: 'Heidenkerke', region: 'flandre' },
  { name: 'Lindegem', region: 'flandre' },
  { name: 'Waverkerke', region: 'flandre' },
  { name: 'Schelvoort', region: 'flandre' },
  { name: 'Brielhove', region: 'flandre' },
  { name: 'Duinhout', region: 'flandre' },
  { name: 'Molenrode', region: 'flandre' },
  { name: 'Vlasmeer', region: 'flandre' },
  { name: 'Ravelgem', region: 'flandre' },
  { name: 'Steenvliet', region: 'flandre' },
  { name: 'Zilverbeke', region: 'flandre' },
  { name: 'Leiendaal', region: 'flandre' },
  { name: 'Torhoven', region: 'flandre' },
  { name: 'Belmaere', region: 'flandre' },
  { name: 'Mont-Sainte-Aude', region: 'wallonie' },
  { name: 'Roche-en-Brume', region: 'wallonie' },
  { name: 'Valfontaine', region: 'wallonie' },
  { name: 'Ardanne', region: 'wallonie' },
  { name: 'Sombreval', region: 'wallonie' },
  { name: 'Hautmoulin', region: 'wallonie' },
  { name: 'Belcroix', region: 'wallonie' },
  { name: 'Brumecourt', region: 'wallonie' },
  { name: 'Sart-Aubry', region: 'wallonie' },
  { name: 'Haute-Vesdre', region: 'wallonie' },
  { name: 'Ourthemont', region: 'wallonie' },
  { name: 'Saint-Aldric', region: 'wallonie' },
  { name: 'Fontaval', region: 'wallonie' },
  { name: 'Grisemont', region: 'wallonie' },
  { name: 'Bruxelles-Nord', region: 'bruxelles' },
  { name: 'Bruxelles-Midi', region: 'bruxelles' },
  { name: 'Eifelstadt', region: 'germanophone' },
  { name: 'Wolfsrath', region: 'germanophone' },
  { name: 'Kempenrode', region: 'flandre' },
  { name: 'Haverbeke', region: 'flandre' },
  { name: 'Ooievaarsdonk', region: 'flandre' },
  { name: 'Bois-d’Ardelle', region: 'wallonie' },
  { name: 'Fosse-la-Roche', region: 'wallonie' },
  { name: 'Clairval-sur-Ourthe', region: 'wallonie' },
  { name: 'Bruxelles-Est', region: 'bruxelles' },
];

export const CLUB_PATTERNS: Record<BelgianRegion, readonly string[]> = {
  flandre: ['KV {t}', 'KSV {t}', 'SK {t}', 'KVC {t}', 'FC {t}', 'Racing {t}', 'KFC {t}', 'Sporting {t}'],
  wallonie: ['Royal {t} FC', 'RFC {t}', 'Olympic {t}', 'Sporting {t}', 'RCS {t}', 'Union {t}', 'Royal Excelsior {t}'],
  bruxelles: ['Étoile {t}', 'Atlas {t}', 'Royal Léopold {t}'],
  germanophone: ['FC {t}', 'KAS {t}'],
};

export const CLUB_COLORS: readonly [string, string][] = [
  ['#c8102e', '#ffffff'], ['#003da5', '#ffffff'], ['#ffd100', '#000000'], ['#006747', '#ffffff'],
  ['#5c2d91', '#ffffff'], ['#000000', '#ffffff'], ['#e35205', '#000000'], ['#0072ce', '#ffd100'],
  ['#7a1f2b', '#a8c8e8'], ['#00843d', '#000000'], ['#ffffff', '#c8102e'], ['#1d428a', '#c8102e'],
];

export interface NamePool {
  nationality: string;
  first: readonly string[];
  last: readonly string[];
}

export const NAME_POOLS: readonly { weight: number; pool: NamePool }[] = [
  {
    weight: 30,
    pool: {
      nationality: 'Belgique',
      first: ['Arne', 'Bram', 'Jens', 'Lars', 'Wout', 'Sander', 'Pieter', 'Jelle', 'Thibo', 'Robbe', 'Senne', 'Kobe', 'Matthias', 'Dries', 'Ruben', 'Stijn', 'Joren', 'Lander', 'Milan', 'Tibo'],
      last: ['Peeters', 'Janssens', 'Maes', 'Jacobs', 'Willems', 'Claes', 'Goossens', 'Wouters', 'De Smet', 'Mertens', 'Vermeulen', 'Hermans', 'Van Damme', 'Verstraeten', 'De Backer', 'Lemmens', 'Aerts', 'Van den Broeck', 'Cools', 'Bogaert'],
    },
  },
  {
    weight: 20,
    pool: {
      nationality: 'Belgique',
      first: ['Maxime', 'Thomas', 'Nicolas', 'Julien', 'Antoine', 'Arnaud', 'Loïc', 'Hugo', 'Romain', 'Florian', 'Théo', 'Corentin', 'Gauthier', 'Quentin', 'Benoît', 'Cédric', 'Mehdi', 'Ilias', 'Noah', 'Rayan'],
      last: ['Dubois', 'Lambert', 'Dupont', 'Renard', 'Lejeune', 'Simon', 'Leclercq', 'Collard', 'Gérard', 'Hubert', 'Massart', 'Delvaux', 'Henrard', 'Lemaire', 'Fontaine', 'Jacquemin', 'Laurent', 'Dethier', 'Piron', 'Gillet'],
    },
  },
  {
    weight: 10,
    pool: {
      nationality: 'Pays-Bas',
      first: ['Daan', 'Sem', 'Thijs', 'Luuk', 'Stef', 'Bas', 'Joep', 'Niek', 'Teun', 'Mees'],
      last: ['de Vries', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'Bos', 'Vos', 'Dekker'],
    },
  },
  {
    weight: 10,
    pool: {
      nationality: 'France',
      first: ['Lucas', 'Enzo', 'Mathis', 'Clément', 'Kylian', 'Yanis', 'Baptiste', 'Jordan', 'Kevin', 'Samuel'],
      last: ['Martin', 'Bernard', 'Moreau', 'Girard', 'Roux', 'Faure', 'Mercier', 'Blanc', 'Garnier', 'Chevalier'],
    },
  },
  {
    weight: 12,
    pool: {
      nationality: 'Afrique de l’Ouest',
      first: ['Moussa', 'Ibrahima', 'Cheikh', 'Mamadou', 'Kwame', 'Kofi', 'Seydou', 'Abdoulaye', 'Yaya', 'Oumar'],
      last: ['Diallo', 'Traoré', 'Koné', 'Ndiaye', 'Mensah', 'Touré', 'Camara', 'Sow', 'Owusu', 'Cissé'],
    },
  },
  {
    weight: 8,
    pool: {
      nationality: 'Afrique centrale',
      first: ['Jonathan', 'Christian', 'Merveille', 'Dieumerci', 'Junior', 'Gloire', 'Chancel', 'Prince'],
      last: ['Mabiala', 'Kabongo', 'Kasongo', 'Mukendi', 'Ilunga', 'Kalala', 'Tshibangu', 'Nsimba'],
    },
  },
  {
    weight: 5,
    pool: {
      nationality: 'Scandinavie',
      first: ['Magnus', 'Oskar', 'Emil', 'Henrik', 'Jonas', 'Mikkel'],
      last: ['Hansen', 'Larsen', 'Nilsson', 'Lindqvist', 'Berg', 'Johansson'],
    },
  },
  {
    weight: 5,
    pool: {
      nationality: 'Balkans',
      first: ['Luka', 'Marko', 'Nikola', 'Stefan', 'Ivan', 'Dario'],
      last: ['Petrović', 'Jovanović', 'Kovačević', 'Marić', 'Horvat', 'Babić'],
    },
  },
];
