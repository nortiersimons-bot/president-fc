/**
 * Staff dirigeant : les cinq responsables d'un club, leur génération, leur valeur
 * et leurs effets sur le jeu (l'entraîneur pilote les compositions, le responsable
 * formation la qualité des jeunes, le DG la qualité des dossiers…).
 */
import { academyYouthBonus } from '../academy.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { cents, type Cents } from '../money.ts';
import { addDays } from '../world/dates.ts';
import { namePoolsFor } from '../world/countryNames.ts';
import { econ, roundTo, worldCountry } from '../world/context.ts';
import type { Club, CoachProfile, IsoDate, World } from '../world/types.ts';

export type StaffRole = 'DS' | 'DAF' | 'COACH' | 'SCOUT' | 'DG' | 'COM';
/** Le directeur commercial (COM) vient en dernier : les tirages des cinq premières fonctions restent inchangés. */
export const STAFF_ROLES: readonly StaffRole[] = ['COACH', 'DS', 'DAF', 'SCOUT', 'DG', 'COM'];

export const ROLE_LABEL: Record<StaffRole, string> = {
  COACH: 'Entraîneur principal',
  DS: 'Directeur sportif',
  DAF: 'Directeur financier',
  SCOUT: 'Responsable recrutement et formation',
  DG: 'Directeur général',
  COM: 'Directeur commercial',
};

export interface StaffSkills {
  /** Expertise sportive (tactique, lecture du jeu). */
  sport: number;
  finance: number;
  negotiation: number;
  /** Gestion humaine. */
  people: number;
  organisation: number;
  /** Formation des jeunes. */
  youth: number;
  analysis: number;
}

export interface StaffPersonality {
  prudence: number;
  ambition: number;
  loyalty: number;
  audacity: number;
  patience: number;
  ethics: number;
  riskTolerance: number;
}

export interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  nationality: string;
  birthDate: IsoDate;
  role: StaffRole;
  /** Compétences de 1 à 20. */
  skills: StaffSkills;
  /** Traits de personnalité de 1 à 20. */
  personality: StaffPersonality;
  /** Style de jeu de -1 (prudent) à +1 (offensif), utile surtout pour l'entraîneur. */
  style: number;
  experienceYears: number;
  /** Réputation professionnelle de 1 à 100. */
  reputation: number;
  /** Salaire mensuel brut, en centimes. */
  wageMonthly: Cents;
  /** Fin de contrat (30 juin d'une saison) ; null si libre. */
  contractEnd: IsoDate | null;
  clubId: string | null;
  /** Moral de 0 à 100. */
  morale: number;
  /** Relation avec le président de 0 à 100 (club du joueur seulement). */
  relation: number;
  /** Date d'arrivée au club. */
  joinedOn: IsoDate | null;
}

/** Compétences qui comptent pour chaque fonction, avec leur poids. */
export const ROLE_SKILL_WEIGHTS: Record<StaffRole, Partial<Record<keyof StaffSkills, number>>> = {
  COACH: { sport: 0.5, people: 0.3, analysis: 0.2 },
  DS: { sport: 0.35, negotiation: 0.35, analysis: 0.3 },
  DAF: { finance: 0.55, organisation: 0.25, analysis: 0.2 },
  SCOUT: { youth: 0.45, analysis: 0.35, sport: 0.2 },
  DG: { organisation: 0.4, people: 0.3, negotiation: 0.3 },
  COM: { negotiation: 0.5, people: 0.3, organisation: 0.2 },
};

/** Note globale du responsable dans sa fonction (1 à 20). */
export function staffRating(s: StaffMember, role: StaffRole = s.role): number {
  const w = ROLE_SKILL_WEIGHTS[role];
  let total = 0;
  let sum = 0;
  for (const [k, v] of Object.entries(w) as [keyof StaffSkills, number][]) {
    total += s.skills[k] * v;
    sum += v;
  }
  return Math.round((total / sum) * 10) / 10;
}

/** Part du salaire de l'entraîneur selon la fonction. */
const ROLE_WAGE_FACTOR: Record<StaffRole, number> = { COACH: 1, DS: 0.8, DG: 0.7, DAF: 0.5, SCOUT: 0.4, COM: 0.5 };

/**
 * Salaire mensuel de marché, en euros, pour un responsable d'une réputation donnée.
 * Ordre de grandeur (estimation) : entraîneur d'un grand club belge environ 1 M€ brut par an,
 * milieu de D1 environ 200 k€, D2 environ 80 à 100 k€.
 */
export function marketWageEuros(role: StaffRole, reputation: number, rating: number): number {
  const base = 3500 * Math.exp(reputation * 0.036);
  const quality = 0.75 + (rating - 6) * 0.04;
  // Hors Belgique, même échelle que les salaires des joueurs de la ligue (3C).
  return base * ROLE_WAGE_FACTOR[role] * Math.max(0.6, quality) * econ().wage;
}

export function marketWage(role: StaffRole, reputation: number, rating: number): Cents {
  return cents(roundTo(marketWageEuros(role, reputation, rating) * 100, 5000));
}

function clamp20(v: number): number {
  return Math.min(20, Math.max(1, Math.round(v)));
}

/** Fin de contrat au 30 juin, `years` saisons après la saison commençant en `seasonYear`. */
export function contractEndFor(seasonYear: number, years: number): IsoDate {
  return `${seasonYear + years}-06-30`;
}

export interface StaffGenOptions {
  role: StaffRole;
  /** Niveau visé sur 20 pour les compétences clés. */
  level: number;
  reputation: number;
  clubId: string | null;
  seasonYear: number;
  /** Pour un entraîneur déjà en place : son profil actuel, à reproduire. */
  coachProfile?: CoachProfile;
}

export function generateStaff(rng: Rng, id: string, o: StaffGenOptions): StaffMember {
  const pools = namePoolsFor(worldCountry());
  const { pool } = rng.weighted(pools, pools.map((p) => p.weight));
  const age = Math.round(Math.min(68, Math.max(32, rng.normal(o.role === 'COACH' ? 48 : 50, 7))));
  const keys = ROLE_SKILL_WEIGHTS[o.role];
  const skill = (k: keyof StaffSkills) => clamp20((keys[k] ? o.level : o.level - 3) + rng.normal(0, keys[k] ? 1.8 : 2.5));
  const skills: StaffSkills = {
    sport: skill('sport'),
    finance: skill('finance'),
    negotiation: skill('negotiation'),
    people: skill('people'),
    organisation: skill('organisation'),
    youth: skill('youth'),
    analysis: skill('analysis'),
  };
  const trait = () => clamp20(rng.normal(10.5, 3.5));
  const personality: StaffPersonality = {
    prudence: trait(), ambition: trait(), loyalty: trait(), audacity: trait(), patience: trait(), ethics: trait(), riskTolerance: trait(),
  };
  let style = Math.round((rng.next() * 1.4 - 0.7) * 100) / 100;
  if (o.coachProfile) {
    // Un entraîneur en place garde exactement le profil qui sert déjà au moteur de match.
    skills.sport = o.coachProfile.tactics;
    skills.people = o.coachProfile.manManagement;
    style = o.coachProfile.attackingBias;
  }
  personality.audacity = clamp20(10 + style * 8 + rng.normal(0, 2));
  const member: StaffMember = {
    id,
    firstName: rng.pick(pool.first),
    lastName: rng.pick(pool.last),
    nationality: pool.nationality,
    birthDate: addDays(`${o.seasonYear - age}-07-01`, -rng.int(0, 364)),
    role: o.role,
    skills,
    personality,
    style,
    experienceYears: Math.max(1, Math.round(age - 30 + rng.normal(0, 4))),
    reputation: Math.round(Math.min(100, Math.max(1, o.reputation + rng.normal(0, 6)))),
    wageMonthly: cents(0),
    contractEnd: o.clubId ? contractEndFor(o.seasonYear, rng.weighted([1, 2, 3], [4, 4, 2])) : null,
    clubId: o.clubId,
    morale: 60 + rng.int(0, 20),
    relation: 50,
    joinedOn: o.clubId ? `${o.seasonYear - rng.int(0, 4)}-07-01` : null,
  };
  member.wageMonthly = marketWage(o.role, member.reputation, staffRating(member));
  return member;
}

/** Niveau de compétence attendu d'un responsable selon la réputation du club. */
export function staffLevelForReputation(reputation: number): number {
  return 7 + reputation * 0.085;
}

/** Profil utilisé par le moteur de match pour un entraîneur donné. */
export function coachProfileFromStaff(s: StaffMember): CoachProfile {
  return {
    tactics: clamp20(s.skills.sport * 0.85 + s.skills.analysis * 0.15),
    attackingBias: Math.max(-1, Math.min(1, s.style)),
    manManagement: s.skills.people,
  };
}

/** Intérim quand le poste d'entraîneur est vacant : un adjoint fait ce qu'il peut. */
export const CARETAKER_PROFILE: CoachProfile = { tactics: 7, attackingBias: 0, manManagement: 8 };

/** Nombre de libres générés par fonction à chaque saison. */
const FREE_AGENTS_PER_ROLE = 10;

export function nextStaffId(world: World): string {
  let n = Object.keys(world.staff).length + 1;
  while (world.staff[`s-${n}`]) n++;
  return `s-${n}`;
}

/** Complète le marché des responsables libres pour qu'il y ait du choix à tous les niveaux. */
export function refillFreeAgents(world: World, rng: Rng): void {
  for (const role of STAFF_ROLES) {
    const free = Object.values(world.staff).filter((s) => !s.clubId && s.role === role);
    for (let i = free.length; i < FREE_AGENTS_PER_ROLE; i++) {
      // Réputations variées : quelques profils de haut niveau, beaucoup de profils modestes.
      const rep = Math.round(Math.min(90, Math.max(8, rng.weighted([15, 30, 45, 60, 75], [3, 4, 3, 2, 1]) + rng.normal(0, 7))));
      const id = nextStaffId(world);
      world.staff[id] = generateStaff(rng, id, { role, level: staffLevelForReputation(rep) + rng.normal(0, 1), reputation: rep, clubId: null, seasonYear: world.seasonYear });
    }
  }
}

/** Crée le staff de tous les clubs et le marché initial. Ne modifie pas les joueurs ni les clubs existants. */
export function generateWorldStaff(world: World): void {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'staff'));
  world.staff = {};
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    club.staffIds = { COACH: null, DS: null, DAF: null, SCOUT: null, DG: null, COM: null };
    for (const role of STAFF_ROLES) {
      if (role === 'COM') continue;
      // Les petits clubs n'ont pas toujours un directeur financier ou un DG à plein temps : on garde
      // néanmoins les cinq fonctions, avec un niveau en rapport avec la réputation.
      const id = nextStaffId(world);
      const opts: StaffGenOptions = {
        role,
        level: staffLevelForReputation(club.reputation),
        reputation: club.reputation,
        clubId: club.id,
        seasonYear: world.seasonYear,
      };
      if (role === 'COACH') opts.coachProfile = club.coach;
      world.staff[id] = generateStaff(rng, id, opts);
      club.staffIds[role] = id;
    }
  }
  refillFreeAgents(world, rng);
  generateCommercialDirectors(world);
}

/**
 * Directeurs commerciaux (ajoutés avec le module partenariats) : tirage séparé, pour que le reste
 * du monde reste identique. Sert aussi à compléter les sauvegardes antérieures.
 */
export function generateCommercialDirectors(world: World, onlyMissing = false): void {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'staff-com'));
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    // Pour une ancienne sauvegarde, un poste vacant (null) reste vacant : seul un poste absent (undefined) est créé.
    if (onlyMissing ? club.staffIds.COM !== undefined : club.staffIds.COM != null) continue;
    const id = nextStaffId(world);
    world.staff[id] = generateStaff(rng, id, { role: 'COM', level: staffLevelForReputation(club.reputation), reputation: club.reputation, clubId: club.id, seasonYear: world.seasonYear });
    club.staffIds.COM = id;
  }
}

/** Masse salariale mensuelle du staff d'un club. */
export function staffWageBill(world: World, club: Club): Cents {
  let total = 0;
  for (const role of STAFF_ROLES) {
    const id = club.staffIds[role];
    if (id) total += world.staff[id]!.wageMonthly;
  }
  return cents(total);
}

/** Place un responsable à un poste (le poste doit être libre). */
export function assignStaff(world: World, club: Club, s: StaffMember, wageMonthly: Cents, contractEnd: IsoDate): void {
  if (club.staffIds[s.role]) throw new Error(`Le poste ${ROLE_LABEL[s.role]} n'est pas vacant`);
  if (s.clubId) throw new Error(`${s.firstName} ${s.lastName} est déjà sous contrat`);
  s.clubId = club.id;
  s.wageMonthly = wageMonthly;
  s.contractEnd = contractEnd;
  s.joinedOn = world.currentDate;
  s.morale = 70;
  s.relation = 55;
  club.staffIds[s.role] = s.id;
  if (s.role === 'COACH') club.coach = coachProfileFromStaff(s);
}

/** Libère un poste ; le responsable rejoint le marché. */
export function releaseStaff(world: World, club: Club, role: StaffRole): StaffMember | null {
  const id = club.staffIds[role];
  if (!id) return null;
  const s = world.staff[id]!;
  s.clubId = null;
  s.contractEnd = null;
  s.joinedOn = null;
  club.staffIds[role] = null;
  if (role === 'COACH') club.coach = { ...CARETAKER_PROFILE };
  return s;
}

/**
 * Bonus de la formation sur les jeunes (échelle 1 à 20) selon le responsable formation.
 * Un responsable moyen (10) ne change rien ; un excellent (18) donne environ +0,8 de niveau et +1 de potentiel.
 */
export function youthBonus(world: World, club: Club): { level: number; potential: number } {
  const centre = academyYouthBonus(world, club);
  const id = club.staffIds?.SCOUT;
  if (!id) return { level: -0.6 + centre.level, potential: -0.8 + centre.potential };
  const s = world.staff[id]!;
  const q = s.skills.youth * 0.7 + s.skills.analysis * 0.3 - 10;
  return { level: q * 0.1 + centre.level, potential: q * 0.13 + centre.potential };
}
