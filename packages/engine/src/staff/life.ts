/**
 * Vie du staff dans tout le monde simulé : salaires, négociations, licenciements
 * des clubs gérés par l'IA, fins de contrat, vieillissement et marché des libres.
 */
import { Rng, deriveSeed } from '../rng.ts';
import { cents, type Cents } from '../money.ts';
import { record } from '../finance/ledger.ts';
import { addDays, ageAt, daysBetween } from '../world/dates.ts';
import type { Club, IsoDate, World } from '../world/types.ts';
import {
  ROLE_LABEL,
  STAFF_ROLES,
  assignStaff,
  coachProfileFromStaff,
  contractEndFor,
  marketWage,
  refillFreeAgents,
  releaseStaff,
  staffRating,
  staffWageBill,
  type StaffMember,
  type StaffRole,
} from './staff.ts';

const fullName = (s: StaffMember) => `${s.firstName} ${s.lastName}`;

/** Le dernier jour du mois, chaque club paie son staff. */
export function payStaffWages(world: World, d: IsoDate = world.currentDate): void {
  if (addDays(d, 1).slice(8) !== '01') return;
  for (const club of Object.values(world.clubs)) {
    const bill = staffWageBill(world, club);
    if (bill > 0) record(world, club.id, { date: d, category: 'staff-wages', amount: cents(-bill), label: 'Salaires du staff' });
  }
}

/** Mois de contrat restant (arrondi au supérieur). */
export function monthsRemaining(s: StaffMember, today: IsoDate): number {
  if (!s.contractEnd) return 0;
  return Math.max(0, Math.ceil(daysBetween(today, s.contractEnd) / 30.4));
}

/** Plafond d'indemnité de licenciement, en mois de salaire (règle simplifiée du jeu). */
export const DISMISSAL_CAP_MONTHS = 12;

export function dismissalCost(s: StaffMember, today: IsoDate): Cents {
  return cents(Math.min(DISMISSAL_CAP_MONTHS, monthsRemaining(s, today)) * s.wageMonthly);
}

/** Licencie un responsable : indemnité inscrite au grand livre, poste vacant. */
export function dismissStaff(world: World, club: Club, role: StaffRole): { staff: StaffMember; cost: Cents } {
  const id = club.staffIds[role];
  if (!id) throw new Error('Poste déjà vacant');
  const s = world.staff[id]!;
  const cost = dismissalCost(s, world.currentDate);
  if (cost > 0) {
    record(world, club.id, { date: world.currentDate, category: 'staff-compensation', amount: cents(-cost), label: `Indemnité de licenciement : ${fullName(s)} (${ROLE_LABEL[role]})` });
  }
  releaseStaff(world, club, role);
  s.morale = 40;
  return { staff: s, cost };
}

/** Salaire demandé par un responsable pour rejoindre ou rester dans un club. */
export function askingWage(s: StaffMember, club: Club, renewal: boolean): Cents {
  const market = marketWage(s.role, Math.max(s.reputation, (s.reputation + club.reputation) / 2), staffRating(s));
  const ambition = 1 + (s.personality.ambition - 10) * 0.012;
  let ask = market * ambition;
  if (renewal) {
    // Un responsable en place demande au moins son salaire actuel, plus une revalorisation s'il réussit.
    const morale = 1 + (s.morale - 60) * 0.002;
    ask = Math.max(s.wageMonthly * 1.03 * morale, ask);
  }
  return cents(Math.round(ask / 5000) * 5000);
}

/** Probabilité qu'une offre soit acceptée (0 à 1). `negotiation` : compétence du négociateur du club. */
export function acceptanceProbability(s: StaffMember, club: Club, wage: Cents, years: number, renewal: boolean, negotiation = 10): number {
  const ask = askingWage(s, club, renewal) * (1 - (negotiation - 10) * 0.01);
  const ratio = wage / Math.max(1, ask);
  let x = (ratio - 1) * 9;
  if (!renewal) x += (club.reputation - s.reputation) / 14;
  else x += (s.personality.loyalty - 10) / 8 + (s.relation - 50) / 25;
  // Les ambitieux évitent de s'engager trop longtemps ; les prudents apprécient la sécurité.
  x += (years - 2) * ((s.personality.prudence - s.personality.ambition) * 0.04);
  x += 0.6;
  return 1 / (1 + Math.exp(-x));
}

export function probabilityLabel(p: number): string {
  if (p >= 0.8) return 'Accord très probable';
  if (p >= 0.55) return 'Accord probable';
  if (p >= 0.3) return 'Hésitant';
  return 'Refus probable';
}

/** Tirage reproductible de la réponse à une offre. */
export function offerAccepted(world: World, s: StaffMember, p: number, salt: string): boolean {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'offer', s.id, world.currentDate, salt));
  return rng.chance(p);
}

/** L'IA d'un club recrute le meilleur responsable libre qui accepte ses conditions. */
export function aiHire(world: World, club: Club, role: StaffRole, rng: Rng): StaffMember | null {
  const candidates = Object.values(world.staff)
    .filter((s) => !s.clubId && s.role === role && ageAt(s.birthDate, world.currentDate) < 67)
    .sort((a, b) => staffRating(b) - staffRating(a) || a.id.localeCompare(b.id));
  for (const s of candidates) {
    if (s.reputation > club.reputation + 25) continue;
    const wage = askingWage(s, club, false);
    const years = rng.weighted([1, 2, 3], [2, 5, 3]);
    if (rng.chance(acceptanceProbability(s, club, wage, years, false))) {
      assignStaff(world, club, s, wage, contractEndFor(seasonYearOf(world), years));
      return s;
    }
  }
  return null;
}

/** Saison sportive en cours (commence le 1er juillet). */
export function seasonYearOf(world: World): number {
  return world.seasonYear;
}

/**
 * Décisions de l'IA en cours de saison (vérifiées le lundi) : licenciement de l'entraîneur
 * en cas de crise, recrutement aux postes vacants.
 */
export function aiStaffWeekly(
  world: World,
  humanClubId: string | null,
  league: Map<string, { position: number; expected: number; played: number; lastFivePoints: number }>,
): string[] {
  const news: string[] = [];
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'staff-ai', world.currentDate));
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    if (club.id === humanClubId) continue;
    const info = league.get(club.id);
    const coachId = club.staffIds.COACH;
    if (info && coachId && info.played >= 8 && info.position >= info.expected + 5 && info.lastFivePoints <= 3) {
      const coach = world.staff[coachId]!;
      const sinceJoin = coach.joinedOn ? daysBetween(coach.joinedOn, world.currentDate) : 999;
      if (sinceJoin > 60 && rng.chance(0.3)) {
        dismissStaff(world, club, 'COACH');
        news.push(`${club.name} se sépare de son entraîneur ${fullName(coach)}.`);
      }
    }
    for (const role of STAFF_ROLES) {
      if (club.staffIds[role]) continue;
      const hired = aiHire(world, club, role, rng);
      if (hired && role === 'COACH') news.push(`${club.name} nomme ${fullName(hired)} entraîneur principal.`);
    }
  }
  // Le marché ne doit jamais se vider.
  if (STAFF_ROLES.some((r) => Object.values(world.staff).filter((s) => !s.clubId && s.role === r).length < 4)) refillFreeAgents(world, rng);
  return news;
}

/**
 * Intersaison du staff (après le 30 juin) : évolution, retraites, fins de contrat.
 * Pour le club du joueur, les contrats échus non prolongés libèrent le poste.
 */
export function staffSeasonRollover(world: World, humanClubId: string | null, results: Map<string, number>): void {
  const rng = Rng.fromSeed(deriveSeed(world.seed, 'staff-rollover', world.seasonYear));
  const today = world.currentDate;
  for (const s of Object.values(world.staff).sort((a, b) => a.id.localeCompare(b.id))) {
    const age = ageAt(s.birthDate, today);
    s.experienceYears++;
    // Les compétences progressent un peu avec l'expérience, puis s'érodent après 60 ans.
    for (const k of Object.keys(s.skills) as (keyof StaffMember['skills'])[]) {
      const drift = age < 45 ? 0.25 : age > 60 ? -0.3 : 0.05;
      s.skills[k] = Math.min(20, Math.max(1, Math.round(s.skills[k] + drift + rng.normal(0, 0.45))));
    }
    // Réputation : le classement par rapport aux attentes fait la carrière (surtout pour l'entraîneur).
    const delta = s.clubId ? results.get(s.clubId) ?? 0 : -1;
    const weight = s.role === 'COACH' ? 1 : s.role === 'DS' ? 0.6 : 0.3;
    s.reputation = Math.round(Math.min(100, Math.max(1, s.reputation + delta * weight + rng.normal(0, 1.5))));
    if (s.clubId && s.role === 'COACH') {
      world.clubs[s.clubId]!.coach = coachProfileFromStaff(s);
    }
    const retire = age >= 67 || (age >= 62 && rng.chance(0.15));
    if (retire) {
      if (s.clubId) releaseStaff(world, world.clubs[s.clubId]!, s.role);
      delete world.staff[s.id];
      continue;
    }
    if (s.clubId && s.contractEnd && s.contractEnd < today) {
      const club = world.clubs[s.clubId]!;
      if (club.id === humanClubId) {
        releaseStaff(world, club, s.role);
        continue;
      }
      // L'IA prolonge les responsables qui donnent satisfaction.
      const keep = staffRating(s) >= 8 + club.reputation * 0.06 - 1 + rng.normal(0, 1.5) && rng.chance(0.75);
      if (keep) {
        s.contractEnd = contractEndFor(world.seasonYear, rng.weighted([1, 2, 3], [3, 4, 2]));
        s.wageMonthly = askingWage(s, club, true);
      } else releaseStaff(world, club, s.role);
    }
  }
  // Les libres trop longtemps sans poste quittent le marché ; on le renouvelle.
  for (const s of Object.values(world.staff)) if (!s.clubId && rng.chance(0.35)) delete world.staff[s.id];
  refillFreeAgents(world, rng);
  for (const club of Object.values(world.clubs).sort((a, b) => a.id.localeCompare(b.id))) {
    if (club.id === humanClubId) continue;
    for (const role of STAFF_ROLES) if (!club.staffIds[role]) aiHire(world, club, role, rng);
  }
}
