/**
 * Reprise 0.67 · lot 4 : le campus du club.
 *
 * Six bâtiments (stade, centre d'entraînement, académie, centre médical, bureaux, boutique), chacun avec un niveau
 * (1 à 5), un état (0 à 100, qui s'use chaque mois), une capacité, un responsable du staff et, le cas échéant, un
 * chantier. Le président commande une étude (devis, durée, risque de retard), finance les travaux (paiements
 * mensuels au grand livre) et suit le chantier (une visite réduit le risque de retard du mois).
 *
 * Le niveau de départ est déduit de l'état réel du club (public, réputation, classement des centres de formation) :
 * les comptes de départ incluent déjà le fonctionnement de ces bâtiments. Les effets moteur ne portent donc que sur
 * l'écart au niveau de départ (travaux du président, ou usure qu'il laisse s'installer) :
 * - centre médical : vitesse de guérison des blessés ;
 * - centre d'entraînement : progression des jeunes, moral de l'effectif quand l'état se dégrade ;
 * - académie : qualité du centre de formation (jeunes promus) ;
 * - bureaux : un rendez-vous de plus par semaine dans l'agenda ;
 * - boutique : ventes les jours de match ;
 * - stade : affluence quand l'état se dégrade (l'agrandissement passe par les projets de stade existants).
 * Chaque niveau ajouté coûte aussi en fonctionnement, chaque mois. Coûts et durées sont des règles du jeu.
 */
import type { Career } from './career.ts';
import { academyQuality } from './academy.ts';
import { takeSlot } from './agenda.ts';
import { record } from './finance/ledger.ts';
import { cents, formatEuros } from './money.ts';
import { Rng, deriveSeed } from './rng.ts';
import { staffOf } from './staff/president.ts';
import { ROLE_LABEL, type StaffRole } from './staff/staff.ts';
import { journalRecord, schedule, simAddDays, simOf, type DossierOption } from './sim/core.ts';
import type { Detector, Draft } from './sim/detectors.ts';
import { ageAt } from './world/dates.ts';
import { POSITION_WEIGHTS } from './world/positions.ts';
import { u } from './world/context.ts';
import type { IsoDate } from './world/types.ts';
import type { AttributeKey } from './world/types.ts';

export type BuildingId = 'stade' | 'entrainement' | 'academie' | 'medical' | 'bureaux' | 'boutique';
export type WorksKind = 'renovation' | 'extension';

export const BUILDING_LABEL: Record<BuildingId, string> = {
  stade: 'Stade', entrainement: 'Centre d’entraînement', academie: 'Académie', medical: 'Centre médical', bureaux: 'Bureaux', boutique: 'Boutique',
};
export const WORKS_LABEL: Record<WorksKind, string> = { renovation: 'Rénovation', extension: 'Agrandissement' };
/** Ce que chaque bâtiment change dans la partie (affiché sur sa fiche). */
export const BUILDING_EFFECT: Record<BuildingId, string> = {
  stade: 'Un stade usé fait baisser l’affluence. Pour agrandir, passez par les projets de stade.',
  entrainement: 'Progression des jeunes joueurs ; un centre usé pèse sur le moral de l’effectif.',
  academie: 'Qualité du centre de formation, donc niveau et potentiel des jeunes promus.',
  medical: 'Vitesse de guérison des blessés.',
  bureaux: 'Un niveau ajouté libère un rendez-vous de plus par semaine dans votre agenda.',
  boutique: 'Ventes de la boutique les jours de match.',
};
const OWNER: Record<BuildingId, StaffRole> = { stade: 'DG', entrainement: 'COACH', academie: 'SCOUT', medical: 'COACH', bureaux: 'DAF', boutique: 'COM' };
/** Coût d'un agrandissement par niveau visé (euros) et surcoût mensuel de fonctionnement par niveau ajouté. */
const EXT_PER_LEVEL: Record<BuildingId, number> = { stade: 0, entrainement: 2_500_000, academie: 1_500_000, medical: 500_000, bureaux: 600_000, boutique: 350_000 };
const RUN_PER_LEVEL: Record<BuildingId, number> = { stade: 0, entrainement: 15_000, academie: 12_000, medical: 6_000, bureaux: 5_000, boutique: 3_000 };

export interface Study { kind: WorksKind; cost: number; months: number; risk: number; date: IsoDate; until: IsoDate }
export interface Works {
  kind: WorksKind;
  /** Coût total, en centimes. */
  cost: number;
  paid: number;
  months: number;
  start: IsoDate;
  end: IsoDate;
  delays: number;
  risk: number;
  lastVisit?: IsoDate;
}
export interface Building {
  id: BuildingId;
  level: number;
  baseLevel: number;
  state: number;
  works?: Works;
  studies: Partial<Record<WorksKind, Study>>;
  history: { date: IsoDate; text: string }[];
}
export interface CampusState { buildings: Building[]; lastMonth?: string }

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(x)));
const lvl = (x: number) => Math.max(1, Math.min(5, Math.round(x)));
const addMonths = (d: IsoDate, n: number): IsoDate => {
  const [y, m] = d.split('-').map(Number) as [number, number];
  const t = (m - 1) + n;
  return `${y + Math.floor(t / 12)}-${String((t % 12 + 12) % 12 + 1).padStart(2, '0')}-01`;
};

export function campusOf(c: Career): CampusState {
  const s = simOf(c);
  if (s.campus) return s.campus;
  const club = c.world.clubs[c.clubId]!;
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'campus', c.clubId));
  const rep = club.reputation;
  const q = academyQuality(c.world, club).quality;
  const cap = club.stadiumCapacity;
  const base: Record<BuildingId, number> = {
    stade: lvl(cap >= 30_000 ? 5 : cap >= 20_000 ? 4 : cap >= 13_000 ? 3 : cap >= 8_000 ? 2 : 1),
    entrainement: lvl(1 + rep / 26),
    academie: lvl(q >= 17 ? 5 : q >= 15 ? 4 : q >= 12 ? 3 : q >= 9 ? 2 : 1),
    medical: lvl(1 + rep / 28),
    bureaux: lvl(1 + rep / 30),
    boutique: lvl(1 + rep / 28),
  };
  const ids: BuildingId[] = ['stade', 'entrainement', 'academie', 'medical', 'bureaux', 'boutique'];
  s.campus = { buildings: ids.map((id) => ({ id, level: base[id], baseLevel: base[id], state: clamp(55 + r.next() * 35), studies: {}, history: [] })), lastMonth: c.world.currentDate.slice(0, 7) };
  return s.campus;
}

export function buildingOf(c: Career, id: BuildingId): Building {
  return campusOf(c).buildings.find((b) => b.id === id)!;
}

/** Capacité lisible d'un bâtiment, selon son niveau. */
export function buildingCapacity(c: Career, b: Building): string {
  switch (b.id) {
    case 'stade': return `${c.world.clubs[c.clubId]!.stadiumCapacity.toLocaleString('fr-BE')} places`;
    case 'entrainement': return `${b.level + 1} terrains`;
    case 'academie': return `${60 + b.level * 30} jeunes`;
    case 'medical': return `${b.level * 2} postes de soins`;
    case 'bureaux': return `${20 + b.level * 10} postes de travail`;
    case 'boutique': return `${80 + b.level * 70} m²`;
  }
}

export function buildingOwner(c: Career, id: BuildingId): { role: StaffRole; label: string; name: string | null } {
  const role = staffOf(c, OWNER[id]) ? OWNER[id] : 'DG';
  const s = staffOf(c, role);
  return { role, label: ROLE_LABEL[role], name: s ? `${s.firstName} ${s.lastName}` : null };
}

/** Surcoût mensuel des niveaux ajoutés (euros). */
export function extraRunningCost(b: Building): number {
  return Math.max(0, b.level - b.baseLevel) * RUN_PER_LEVEL[b.id];
}

/** Devis théorique d'un chantier (euros), avant étude. */
function quote(c: Career, b: Building, kind: WorksKind): { euros: number; months: number } {
  if (kind === 'extension') return { euros: EXT_PER_LEVEL[b.id] * (b.level + 1), months: 4 + 2 * (b.level + 1) };
  const scale = b.id === 'stade' ? c.world.clubs[c.clubId]!.stadiumCapacity * 90 : EXT_PER_LEVEL[b.id] * b.level * 0.24;
  return { euros: Math.max(40_000, scale * (100 - b.state) / 100), months: b.state < 40 ? 4 : b.id === 'stade' ? 3 : 2 };
}

export function canExtend(b: Building): boolean {
  return b.id !== 'stade' && b.level < 5;
}

/* ------------------------------------------------------------------ */
/* Gestes du président                                                 */
/* ------------------------------------------------------------------ */

/** Étude : un rendez-vous, un coût (2 % du devis, au moins 5 000 €), un devis précis valable six mois. */
export function studyBuilding(c: Career, id: BuildingId, kind: WorksKind): string {
  const b = buildingOf(c, id);
  if (b.works) throw new Error('Un chantier est déjà en cours.');
  if (kind === 'renovation' && b.state >= 85) throw new Error('Le bâtiment est en bon état : pas de rénovation nécessaire.');
  if (kind === 'extension' && !canExtend(b)) throw new Error(id === 'stade' ? 'Pour agrandir le stade, passez par les projets de stade.' : 'Niveau maximal atteint.');
  const err = takeSlot(c, `Étude : ${BUILDING_LABEL[id]}`);
  if (err) throw new Error(err);
  const q = quote(c, b, kind);
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'etude', c.clubId, id, kind, c.world.currentDate));
  const euros = Math.round(q.euros * (0.92 + r.next() * 0.3) / 1000) * 1000;
  const months = q.months + (r.next() < 0.3 ? 1 : 0);
  const risk = Math.round((0.08 + r.next() * 0.14) * 100) / 100;
  const fee = Math.max(5_000, Math.round(euros * 0.02 / 100) * 100);
  const feeC = Math.round(u(fee) * 100);
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(-feeC), pnl: cents(-feeC), label: `Étude : ${WORKS_LABEL[kind].toLowerCase()} (${BUILDING_LABEL[id]})` });
  b.studies[kind] = { kind, cost: Math.round(u(euros) * 100), months, risk, date: c.world.currentDate, until: simAddDays(c.world.currentDate, 182) };
  b.history.unshift({ date: c.world.currentDate, text: `Étude commandée : ${WORKS_LABEL[kind].toLowerCase()}` });
  journalRecord(c, { kind: 'campus-etude', title: `Étude commandée : ${WORKS_LABEL[kind].toLowerCase()} (${BUILDING_LABEL[id]})`, detail: `Devis : ${formatEuros(cents(b.studies[kind]!.cost))}, ${months} mois, risque de retard ${Math.round(risk * 100)} % par mois.`, actors: ['Le président'], causes: [], systems: ['stade', 'finances'], effects: [{ system: 'finances', label: 'Étude', delta: -feeC }], certainty: 'estimation', by: 'president' });
  return `Devis reçu : ${formatEuros(cents(b.studies[kind]!.cost))} sur ${months} mois.`;
}

/** Financer les travaux : il faut une étude valable ; paiement mensuel au grand livre (investissement). */
export function fundBuilding(c: Career, id: BuildingId, kind: WorksKind): string {
  const b = buildingOf(c, id);
  if (b.works) throw new Error('Un chantier est déjà en cours.');
  const st = b.studies[kind];
  if (!st || st.until < c.world.currentDate) throw new Error('Commandez d’abord une étude (devis valable six mois).');
  const today = c.world.currentDate;
  b.works = { kind, cost: st.cost, paid: 0, months: st.months, start: today, end: addMonths(today, st.months), delays: 0, risk: st.risk };
  delete b.studies[kind];
  b.history.unshift({ date: today, text: `Chantier lancé : ${WORKS_LABEL[kind].toLowerCase()}` });
  journalRecord(c, { kind: 'campus-chantier', title: `Chantier lancé : ${WORKS_LABEL[kind].toLowerCase()} (${BUILDING_LABEL[id]})`, detail: `${formatEuros(cents(st.cost))} sur ${st.months} mois, fin prévue le ${b.works.end.split('-').reverse().join('/')}.`, actors: ['Le président', buildingOwner(c, id).name ?? buildingOwner(c, id).label], causes: [], systems: ['stade', 'finances'], effects: [{ system: 'finances', label: 'Engagement', delta: -st.cost }], certainty: 'fait', major: true, by: 'president' });
  return `Chantier lancé. Fin prévue le ${b.works.end.split('-').reverse().join('/')}.`;
}

/** Visite de chantier : un rendez-vous ; le risque de retard du mois tombe à 4 %. */
export function visitWorks(c: Career, id: BuildingId): string {
  const b = buildingOf(c, id);
  if (!b.works) throw new Error('Aucun chantier en cours.');
  if (b.works.lastVisit && c.world.currentDate < simAddDays(b.works.lastVisit, 28)) throw new Error('Vous avez déjà visité ce chantier ce mois-ci.');
  const err = takeSlot(c, `Visite de chantier : ${BUILDING_LABEL[id]}`);
  if (err) throw new Error(err);
  b.works.lastVisit = c.world.currentDate;
  b.history.unshift({ date: c.world.currentDate, text: 'Visite du président sur le chantier' });
  return 'Visite faite : l’entrepreneur sait que vous suivez le chantier.';
}

/* ------------------------------------------------------------------ */
/* Vie mensuelle et quotidienne                                        */
/* ------------------------------------------------------------------ */

function monthly(c: Career): void {
  const st = campusOf(c);
  const today = c.world.currentDate;
  const f = c.world.finance[c.clubId]!;
  for (const b of st.buildings) {
    // Usure : le stade s'use plus vite (matchs).
    if (!b.works) b.state = clamp(b.state - (b.id === 'stade' ? 1.1 : 0.7) * (1 + (b.level - 1) * 0.1));
    const extra = extraRunningCost(b);
    if (extra) {
      const amt = Math.round(u(extra) * 100);
      record(c.world, c.clubId, { date: today, category: 'operations', cash: cents(-amt), pnl: cents(-amt), label: `Fonctionnement des niveaux ajoutés : ${BUILDING_LABEL[b.id]}` });
    }
    const w = b.works;
    if (!w) continue;
    // Paiement mensuel.
    const left = w.cost - w.paid;
    const monthsLeft = Math.max(1, Math.round((Date.parse(w.end) - Date.parse(today)) / (30.4 * 86_400_000)));
    const pay = Math.min(left, Math.ceil(left / monthsLeft));
    if (pay > 0) {
      record(c.world, c.clubId, { date: today, category: 'investment', cash: cents(-pay), pnl: cents(0), label: `Travaux : ${WORKS_LABEL[w.kind].toLowerCase()} (${BUILDING_LABEL[b.id]})` });
      w.paid += pay;
    }
    // Retard possible, plus rare si le président est passé sur le chantier ce mois-ci.
    if (today < w.end) {
      const visited = w.lastVisit && w.lastVisit >= simAddDays(today, -31);
      const r = Rng.fromSeed(deriveSeed(c.world.seed, 'chantier', c.clubId, b.id, today));
      if (r.next() < (visited ? 0.04 : w.risk)) {
        w.end = addMonths(w.end, 1);
        w.delays++;
        const over = Math.round(w.cost * 0.04);
        w.cost += over;
        b.history.unshift({ date: today, text: `Retard d’un mois, surcoût ${formatEuros(cents(over))}` });
        journalRecord(c, { kind: 'campus-retard', title: `Chantier (${BUILDING_LABEL[b.id]}) : un mois de retard`, detail: `Surcoût de ${formatEuros(cents(over))}. Nouvelle fin prévue le ${w.end.split('-').reverse().join('/')}.`, actors: [buildingOwner(c, b.id).name ?? buildingOwner(c, b.id).label], causes: [], systems: ['stade', 'finances'], effects: [{ system: 'finances', label: 'Surcoût', delta: -over }], certainty: 'fait', by: 'monde' });
      }
    }
    if (today >= w.end) {
      if (w.kind === 'extension') b.level = Math.min(5, b.level + 1);
      b.state = 100;
      delete b.works;
      b.history.unshift({ date: today, text: w.kind === 'extension' ? `Fin des travaux : niveau ${b.level}` : 'Fin de la rénovation' });
      journalRecord(c, { kind: 'campus-fin', title: `${BUILDING_LABEL[b.id]} : ${w.kind === 'extension' ? `fin des travaux, niveau ${b.level}` : 'rénovation terminée'}`, detail: w.delays ? `Avec ${w.delays} mois de retard.` : 'Dans les délais.', actors: [buildingOwner(c, b.id).name ?? buildingOwner(c, b.id).label], causes: [], systems: ['stade'], effects: [{ system: 'stade', label: BUILDING_EFFECT[b.id] }], certainty: 'fait', major: true, by: 'monde' });
    }
  }
  applyCampusEffects(c);
  // Centre d'entraînement : progression des jeunes (niveaux ajoutés), moral quand l'état se dégrade.
  const tr = buildingOf(c, 'entrainement');
  const club = c.world.clubs[c.clubId]!;
  const gain = Math.max(0, tr.level - tr.baseLevel) * 0.05;
  for (const pid of club.playerIds) {
    const p = c.world.players[pid];
    if (!p) continue;
    if (tr.state < 40) p.morale = Math.max(0, p.morale - 1);
    if (gain > 0 && ageAt(p.birthDate, today) <= 23) {
      const r = Rng.fromSeed(deriveSeed(c.world.seed, 'entrainement', pid, today));
      if (r.next() < gain) {
        const keys = Object.keys(POSITION_WEIGHTS[p.position]) as AttributeKey[];
        const k = keys[r.int(0, keys.length - 1)]!;
        p.attributes[k] = Math.min(20, p.attributes[k] + 1);
      }
    }
  }
  void f;
}

/** Multiplicateurs lus par la finance et l'académie (recalculés chaque mois et après un chantier). */
export function applyCampusEffects(c: Career): void {
  const f = c.world.finance[c.clubId]!;
  const stade = buildingOf(c, 'stade');
  f.campusAttendance = stade.state < 50 ? 1 - (50 - stade.state) * 0.001 : 1;
  const bq = buildingOf(c, 'boutique');
  f.campusExtras = (1 + (bq.level - bq.baseLevel) * 0.06) * (bq.state < 40 ? 0.95 : 1);
  const ac = buildingOf(c, 'academie');
  const id = c.world.clubs[c.clubId]!.reserveOf ?? c.clubId;
  (c.world.academyCampusBonus ??= {})[id] = (ac.level - ac.baseLevel) * 1 - (ac.state < 40 ? 0.5 : 0);
}

/** Centre médical : chaque jour, guérison plus rapide (niveaux ajoutés) ou plus lente (usure). */
function medicalDaily(c: Career): void {
  const m = buildingOf(c, 'medical');
  const d = (m.level - m.baseLevel) * 0.12 - (m.state < 40 ? 0.1 : 0);
  if (!d) return;
  for (const pid of c.world.clubs[c.clubId]!.playerIds) {
    const p = c.world.players[pid];
    if (!p || p.injuryDays <= 1) continue;
    const r = Rng.fromSeed(deriveSeed(c.world.seed, 'soins', pid, c.world.currentDate));
    if (r.next() < Math.abs(d)) p.injuryDays += d > 0 ? -1 : 1;
  }
}

export function campusDaily(c: Career): void {
  const st = campusOf(c);
  const month = c.world.currentDate.slice(0, 7);
  if (st.lastMonth !== month) { st.lastMonth = month; monthly(c); }
  medicalDaily(c);
}

/** Bureaux agrandis : un rendez-vous de plus par semaine. */
export function campusSlotBonus(c: Career): number {
  const b = simOf(c).campus?.buildings.find((x) => x.id === 'bureaux');
  return b && b.level > b.baseLevel ? 1 : 0;
}

/* ------------------------------------------------------------------ */
/* Dossier : un responsable signale l'usure d'un bâtiment               */
/* ------------------------------------------------------------------ */

export const campusDetector: Detector = {
  kind: 'campus-usure',
  cooldownDays: 120,
  detect(c) {
    if (!simOf(c).campus) return [];
    const b = [...campusOf(c).buildings].filter((x) => !x.works && x.state < 38).sort((a, z) => a.state - z.state)[0];
    if (!b) return [];
    const own = buildingOwner(c, b.id);
    const q = quote(c, b, 'renovation');
    const options: DossierOption[] = [
      { id: 'etude', label: 'Commander une étude de rénovation', summary: 'Un rendez-vous et le coût de l’étude ; vous recevez un devis.', cost: Math.round(u(Math.max(5_000, q.euros * 0.02)) * 100), gains: [own.label], losers: [], risk: 'Le devis peut dépasser l’estimation.', later: ['Ensuite : financer ou non les travaux.'], actions: [{ kind: 'slot' }] },
      { id: 'urgence', label: 'Rénover tout de suite, sans étude', summary: `Le chantier démarre cette semaine, au prix de l’urgence (environ ${formatEuros(cents(Math.round(u(q.euros * URGENT_PREMIUM) * 100)))}, un quart de plus que l’estimation).`, cost: Math.round(u(q.euros * URGENT_PREMIUM) * 100), gains: [own.label, BUILDING_LABEL[b.id]], losers: ['Trésorerie'], risk: 'Sans devis négocié, le risque de retard est plus élevé (20 % par mois).', later: [`Dans ${q.months} mois : fin du chantier, le bâtiment est remis à neuf.`], actions: [] },
      { id: 'reporter', label: 'Reporter', summary: 'Le bâtiment continue de s’user.', cost: 0, gains: ['Trésorerie'], losers: [own.label], risk: BUILDING_EFFECT[b.id], later: ['Dans 30 jours : votre responsable constate que rien n’a bougé.'], actions: [] },
    ];
    const draft: Draft = {
      kind: 'campus-usure', key: `campus:${b.id}`, deadline: simAddDays(c.world.currentDate, 14), owner: own.role,
      title: `${BUILDING_LABEL[b.id]} : l’état se dégrade (${b.state}/100)`,
      situation: `${own.name ?? own.label} signale l’usure du bâtiment. ${BUILDING_EFFECT[b.id]}`,
      stakes: ['stade', 'finances'],
      actors: own.name ? [{ who: own.name, role: own.label, optionId: 'etude', argument: 'Si on attend, ça coûtera plus cher et ça se verra.', confidence: 65 }] : [],
      known: [`État : ${b.state}/100`, `Niveau : ${b.level}`, `Estimation des travaux : ${formatEuros(cents(Math.round(u(q.euros) * 100)))}`],
      uncertain: ['Le devis exact', 'Le risque de retard'],
      options, pressure: 35 + Math.round((38 - b.state)),
      data: { building: b.id },
      causeTitle: `${own.name ?? own.label} signale l’usure : ${BUILDING_LABEL[b.id].toLowerCase()}`, causeActors: [own.name ?? own.label], causeBy: 'initiative',
    };
    return [draft];
  },
  apply(c, d, o, outcome) {
    const id = String(d.data.building) as BuildingId;
    if (o.id === 'etude') {
      const b = buildingOf(c, id);
      if (b.works) return [{ system: 'stade', label: 'Un chantier est déjà en cours' }];
      // Le rendez-vous est déjà pris par le dossier : l'étude est faite sans second créneau.
      const q = quote(c, b, 'renovation');
      const r = Rng.fromSeed(deriveSeed(c.world.seed, 'etude', c.clubId, id, 'renovation', c.world.currentDate));
      const euros = Math.round(q.euros * (0.92 + r.next() * 0.3) / 1000) * 1000;
      const fee = Math.round(u(Math.max(5_000, euros * 0.02)) * 100);
      record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(-fee), pnl: cents(-fee), label: `Étude : rénovation (${BUILDING_LABEL[id]})` });
      b.studies.renovation = { kind: 'renovation', cost: Math.round(u(euros) * 100), months: q.months, risk: 0.1, date: c.world.currentDate, until: simAddDays(c.world.currentDate, 182) };
      b.history.unshift({ date: c.world.currentDate, text: 'Étude de rénovation commandée' });
      return [{ system: 'finances', label: 'Étude', delta: -fee }, { system: 'stade', label: `Devis : ${formatEuros(cents(b.studies.renovation.cost))}` }];
    }
    const own = buildingOwner(c, id);
    if (o.id === 'urgence') {
      const b = buildingOf(c, id);
      if (b.works) return [{ system: 'stade', label: 'Un chantier est déjà en cours' }];
      const q = quote(c, b, 'renovation');
      const cost = Math.round(u(q.euros * URGENT_PREMIUM) * 100);
      const today = c.world.currentDate;
      b.works = { kind: 'renovation', cost, paid: 0, months: q.months, start: today, end: addMonths(today, q.months), delays: 0, risk: 0.2 };
      b.history.unshift({ date: today, text: 'Rénovation d’urgence lancée sans étude' });
      return [{ system: 'finances', label: 'Engagement', delta: -cost }, { system: 'stade', label: `${BUILDING_LABEL[id]} : chantier lancé, fin prévue le ${b.works.end.split('-').reverse().join('/')}` }];
    }
    schedule(c, outcome, 30, { kind: 'staff', role: own.role }, -4, `${own.name ?? own.label} constate que rien n’a bougé : ${BUILDING_LABEL[id].toLowerCase()}`);
    return [{ system: 'stade', label: `${BUILDING_LABEL[id]} : travaux reportés` }];
  },
};

/** Surcoût d'une rénovation lancée sans étude ni mise en concurrence (règle du jeu). */
export const URGENT_PREMIUM = 1.25;
