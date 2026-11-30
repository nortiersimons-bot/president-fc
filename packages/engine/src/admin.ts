/**
 * Personnel administratif (hors joueurs et responsables du staff) : effectif réel du club, réparti
 * en cinq services que le président peut renforcer ou réduire.
 *
 * Ce qui vient du réel :
 * - l'effectif moyen en équivalents temps plein du bilan social (code 1003) des comptes déposés à la
 *   Banque nationale, pour les 24 clubs qui le publient ;
 * - le coût des autres employés, tiré des rémunérations publiées (code 62) moins les joueurs et le staff ;
 * - le préavis de licenciement du statut unique (loi du 26/12/2013) : 18 semaines pour 5 à 6 ans
 *   d'ancienneté.
 * Ce qui est une règle du jeu : la répartition de départ entre services, l'ancienneté moyenne de 5 ans,
 * et les effets de chaque service sur l'image et la formation.
 */
import { roundTo, u } from './world/context.ts';
import { cents, formatEuros } from './money.ts';
import { record } from './finance/ledger.ts';
import { applyImage } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { postMessage } from './inbox.ts';
import type { Career } from './career.ts';

export const HEADCOUNT_SOURCE = 'Banque nationale de Belgique, bilan social des comptes déposés (code 1003, effectif moyen en équivalents temps plein), relevé le 29/11/2026';

/** Effectif moyen en ETP (joueurs compris), bilan social du dernier exercice déposé. */
export const REAL_FTE: Record<string, number> = {
  'club-brugge': 220.7, 'union-sg': 112.5, gent: 115.6, anderlecht: 165.5, genk: 175.3, 'sint-truiden': 72.6, standard: 155.5,
  charleroi: 63.2, westerlo: 101.9, 'oh-leuven': 129, antwerp: 117.8, 'cercle-brugge': 67.1, lommel: 70.1, 'la-louviere': 57.1,
  kortrijk: 76, beveren: 41, beerschot: 55.3, dender: 43.3, eupen: 85.2, 'patro-eisden': 41.9, lokeren: 30.6, lierse: 52.3,
  seraing: 27.9, 'rfc-liege': 27.9,
};

export type Department = 'commercial' | 'communication' | 'formation' | 'stade' | 'administration';
export const DEPARTMENTS: Record<Department, { label: string; share: number; effect: string }> = {
  commercial: { label: 'Commercial et billetterie', share: 0.2, effect: 'jauge sponsors' },
  communication: { label: 'Communication et médias', share: 0.1, effect: 'jauge médias' },
  formation: { label: 'Encadrement de la formation', share: 0.3, effect: 'qualité du centre de formation' },
  stade: { label: 'Stade, accueil et logistique', share: 0.2, effect: 'jauge public' },
  administration: { label: 'Administration et finances', share: 0.2, effect: 'aucun effet direct ; en dessous de 70 %, le DAF alerte' },
};
const DEPTS = Object.keys(DEPARTMENTS) as Department[];

/** Préavis légal pour 5 à 6 ans d'ancienneté (statut unique). */
export const NOTICE_WEEKS = 18;

export interface AdminState {
  baseline: Record<Department, number>;
  current: Record<Department, number>;
  /** Coût mensuel moyen d'un ETP (euros, charges comprises). */
  costPerFte: number;
  basis: string;
}

function split(total: number): Record<Department, number> {
  const out = {} as Record<Department, number>;
  let left = total;
  DEPTS.forEach((d, i) => {
    const n = i === DEPTS.length - 1 ? left : Math.max(1, Math.round(total * DEPARTMENTS[d].share));
    out[d] = n;
    left -= n;
  });
  return out;
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; };

export function adminOf(c: Career): AdminState {
  if (c.admin) return c.admin;
  const club = c.world.clubs[c.clubId]!;
  const f = c.world.finance[c.clubId]!;
  const squad = club.playerIds.length;
  const real = REAL_FTE[c.clubId];
  // Clubs sans bilan social : médiane des clubs publiés de la même division.
  const peers = c.world.divisions.find((d) => d.id === club.divisionId)!.clubIds.filter((id) => REAL_FTE[id] !== undefined);
  const fte = real ?? median(peers.map((id) => REAL_FTE[id]!));
  const others = Math.max(8, Math.round(fte - squad - 6));
  const monthly = (f.calibration?.otherStaffMonthly ?? 0) / 100;
  const peerCost = median(peers.map((id) => { const cal = c.world.finance[id]?.calibration; const n = Math.max(8, Math.round(REAL_FTE[id]! - c.world.clubs[id]!.playerIds.length - 6)); return cal ? cal.otherStaffMonthly / 100 / n : 0; }).filter((x) => x > 0));
  const costPerFte = roundTo(monthly > 0 ? monthly / others : peerCost || u(4_500) * Math.min(1.5, c.world.economy?.wage ?? 1), 10);
  const base = split(others);
  c.admin = {
    baseline: base, current: { ...base }, costPerFte,
    basis: real !== undefined ? `${String(real).replace('.', ',')} ETP au bilan social, dont environ ${squad + 6} joueurs et responsables` : peers.length ? 'estimation : médiane des clubs de la division qui publient un bilan social' : 'estimation du jeu (effectif minimal d’un club, pas de bilan social disponible)',
  };
  return c.admin;
}

export function adminTotals(c: Career): { baseline: number; current: number; monthlyEuros: number } {
  const a = adminOf(c);
  const sum = (r: Record<Department, number>) => DEPTS.reduce((s, d) => s + r[d], 0);
  return { baseline: sum(a.baseline), current: sum(a.current), monthlyEuros: sum(a.current) * a.costPerFte };
}

/** Indemnité de préavis pour `n` départs (18 semaines de salaire chacun). */
export function severanceEuros(c: Career, n: number): number {
  return Math.round((adminOf(c).costPerFte * 12 / 52) * NOTICE_WEEKS * n);
}

/** Change l'effectif d'un service : embauche immédiate, ou licenciement avec indemnité de préavis. */
export function setDepartment(c: Career, dept: Department, n: number): string {
  if (!DEPARTMENTS[dept]) throw new Error('Service inconnu');
  const a = adminOf(c);
  const target = Math.max(0, Math.min(a.baseline[dept] * 3, Math.round(n)));
  const delta = target - a.current[dept];
  if (delta === 0) return 'Aucun changement.';
  a.current[dept] = target;
  const f = c.world.finance[c.clubId]!;
  const t = adminTotals(c);
  f.otherStaffScale = t.baseline > 0 ? t.current / t.baseline : 1;
  if (delta < 0) {
    const cost = severanceEuros(c, -delta);
    record(c.world, c.clubId, { date: c.world.currentDate, category: 'staff-compensation', cash: cents(-cost * 100), pnl: cents(-cost * 100), label: `Indemnités de préavis : ${-delta} employé(s), ${DEPARTMENTS[dept].label.toLowerCase()}` });
    return `${-delta} départ(s) au service ${DEPARTMENTS[dept].label.toLowerCase()} : ${formatEuros(cents(cost * 100))} d’indemnités de préavis (${NOTICE_WEEKS} semaines chacun).`;
  }
  return `${delta} embauche(s) au service ${DEPARTMENTS[dept].label.toLowerCase()} : ${formatEuros(cents(delta * a.costPerFte * 100))} de plus par mois.`;
}

/** Rapport effectif actuel / départ d'un service. */
export function deptRatio(c: Career, d: Department): number {
  const a = adminOf(c);
  return a.baseline[d] > 0 ? a.current[d] / a.baseline[d] : 1;
}

/** Bonus de qualité du centre de formation dû à l'encadrement (±1,5 point au plus). */
export function formationStaffBonus(c: Career): number {
  if (!c.admin) return 0;
  return Math.max(-1.5, Math.min(1.5, (deptRatio(c, 'formation') - 1) * 2));
}

/** Effet mensuel des services sur l'image (le 1er du mois). */
export function adminDaily(c: Career): void {
  if (c.phase !== 'season' || !c.admin || c.world.currentDate.slice(8) !== '01') return;
  const push = (d: Department) => Math.max(-2, Math.min(2, (deptRatio(c, d) - 1) * 4));
  const changes = { sponsors: push('commercial'), media: push('communication'), public: push('stade') };
  const nonZero = Object.fromEntries(Object.entries(changes).filter(([, v]) => Math.abs(v) >= 0.1));
  if (Object.keys(nonZero).length) applyImage(imageOf(c), c.world.currentDate, 'Effectifs des services du club', nonZero);
  c.world.academyStaffBonus ??= {};
  c.world.academyStaffBonus[c.clubId] = formationStaffBonus(c);
  if (deptRatio(c, 'administration') < 0.7 && c.world.currentDate.slice(5, 7) === '10') {
    postMessage(c, { kind: 'info', title: 'Le DAF alerte sur l’administration', body: 'Le service administration et finances tourne à moins de 70 % de son effectif : dossiers de licence, paie et déclarations prennent du retard.' });
  }
}
