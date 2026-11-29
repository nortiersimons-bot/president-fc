/**
 * Scénarios de départ (cahier, § 3.2), déduits uniquement de la situation réelle des clubs :
 * division, rang attendu, palmarès vérifié et comptes annuels publiés. Aucun club ne reçoit une situation inventée.
 */
import { cents, type Cents } from './money.ts';
import { annuity, type ClubFinance } from './finance/ledger.ts';
import { divisionLevel } from './finance/setup.ts';
import type { Club, World } from './world/types.ts';
import { accountsSource } from './world/accounts.ts';

export type ScenarioId = 'top' | 'first-division' | 'historic' | 'developing' | 'indebted';

export interface Scenario {
  id: ScenarioId;
  label: string;
  challenge: string;
  /** Source des faits réels sur lesquels repose le scénario, s'il y en a. */
  source?: string;
}

export const SCENARIOS: Record<ScenarioId, Omit<Scenario, 'id'>> = {
  top: { label: 'Club de premier plan', challenge: 'Conserver son statut, jouer le titre et l’Europe, gérer les attentes.' },
  'first-division': { label: 'Club de première division', challenge: 'Objectifs élevés, pression des supporters, budget et masse salariale importants.' },
  historic: { label: 'Club historique en difficulté', challenge: 'Retrouver le rang perdu et la confiance du public, avec des moyens de deuxième division.' },
  developing: { label: 'Club professionnel en développement', challenge: 'Croissance maîtrisée, recrutement ciblé, investissements choisis.' },
  indebted: { label: 'Club fortement endetté', challenge: 'Rembourser la dette chaque mois, garder la licence, décisions difficiles.' },
};

/** Dette réelle à partir de laquelle un club est « fortement endetté » : la moitié de ses recettes annuelles. */
export const HEAVY_DEBT_SHARE = 0.5;

/** Conditions de remboursement retenues pour une dette réelle dont l'échéancier n'est pas publié (estimation). */
export const REAL_DEBT_TERMS = { rate: 0.06, months: 60 } as const;

/** Recettes annuelles courantes estimées (TV, sponsoring, abonnements, billetterie). */
export function estimatedAnnualRevenue(world: World, club: Club, f: ClubFinance): number {
  const level = divisionLevel(world, club);
  const homeGames = level === 1 ? 17 : 15;
  const tickets = f.seasonTicketHolders * f.prices.seasonTicket + homeGames * club.stadiumCapacity * 0.25 * f.prices.matchday;
  return f.tvAnnual + f.sponsorAnnual + tickets;
}

const millions = (euros: number) => `${(Math.round(euros / 100_000) / 10).toLocaleString('fr-BE')} M€`;

/** Scénario d'un club d'après sa situation réelle. */
export function clubScenario(world: World, level: number, expectedPosition: number, club: Club): Scenario {
  const f = world.finance[club.id];
  // Comptes publiés : des capitaux propres négatifs signalent un club fortement endetté
  // (procédure de la « sonnette d'alarme », art. 7:228 du Code des sociétés et des associations).
  const a = club.accounts;
  if (a && a.equity < 0) {
    const asOf = a.periodEnd.split('-').reverse().join('/');
    return {
      id: 'indebted',
      ...SCENARIOS.indebted,
      challenge: `Capitaux propres de ${millions(a.equity)} et dettes de ${millions(a.longTermDebt + a.shortTermDebt)} au ${asOf}, ${SCENARIOS.indebted.challenge.charAt(0).toLowerCase()}${SCENARIOS.indebted.challenge.slice(1)}`,
      source: accountsSource(a),
    };
  }
  if (club.realDebt && f) {
    const revenue = estimatedAnnualRevenue(world, club, f) / 100;
    if (club.realDebt.euros >= revenue * HEAVY_DEBT_SHARE) {
      const d = club.realDebt;
      return {
        id: 'indebted',
        ...SCENARIOS.indebted,
        challenge: `Dette de ${Math.round(d.euros / 100_000) / 10} M€ au ${d.asOf.split('-').reverse().join('/')}. ${SCENARIOS.indebted.challenge}`.replace('.', ','),
        source: d.source,
      };
    }
  }
  const id: ScenarioId = level === 1 ? (expectedPosition <= 3 ? 'top' : 'first-division') : club.heritage ? 'historic' : 'developing';
  return { id, ...SCENARIOS[id], ...(club.heritage && id === 'historic' ? { source: club.heritage } : {}) };
}

/**
 * Inscrit la dette réelle publiée d'un club comme emprunt à rembourser.
 * L'échéancier réel n'étant pas public, on retient des mensualités sur 5 ans à 6 % (estimation).
 * Les capitaux propres d'ouverture absorbent la dette : l'identité comptable reste juste.
 */
export function applyRealDebt(world: World, club: Club, f: ClubFinance): void {
  if (!club.realDebt || f.loans?.length) return;
  const debt: Cents = cents(club.realDebt.euros * 100);
  f.openingEquity = cents(f.openingEquity - debt);
  f.loans = [{
    id: 'dette-reelle',
    label: 'Dette financière (comptes publiés)',
    outstanding: debt,
    rate: REAL_DEBT_TERMS.rate,
    monthlyPayment: cents(Math.round(annuity(debt, REAL_DEBT_TERMS.rate, REAL_DEBT_TERMS.months) / 100) * 100),
    startDate: world.currentDate,
  }];
}
