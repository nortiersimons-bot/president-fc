/**
 * Reprise 0.67 · lot 3 : association et communauté.
 *
 * Les supporters ne sont plus trois jauges : ce sont des organisations aux noms génériques (choix de Simon, 30/11),
 * dont la structure et la taille sont calées sur l'ordre de grandeur des clubs belges (fédération de clubs de
 * supporters, groupe ultra de tribune, association d'abonnés, familles, anciens joueurs, bénévoles).
 *
 * Chaque organisation a un responsable (une personne générée), des membres, une caisse, des revendications et une
 * mémoire des faits du club. Elle vit : cotisations, déplacements, assemblée annuelle avec élection, tensions
 * internes qui peuvent mener à une scission ou à un changement de ligne. Les organisations coopèrent, rivalisent ou
 * se défient selon les faits. Le président peut les rencontrer, les consulter, financer un projet (une écriture
 * comptable transparente), arbitrer entre deux groupes ou refuser une revendication ; chaque geste laisse une trace
 * (gratitude, dépendance, soupçon de récupération).
 *
 * Effets moteur : affluence, bénévoles le jour de match (stewards à payer s'ils manquent), sécurité (risque
 * d'incident), sponsors, élus. Les tailles et seuils sont des règles du jeu.
 */
import type { Career } from '../career.ts';
import { myLeaguePosition } from '../career.ts';
import { objectiveFor } from '../board.ts';
import { referenceMatchPrice } from '../finance/economy.ts';
import { applyImage, type SupporterGroup } from '../finance/image.ts';
import { record } from '../finance/ledger.ts';
import { divisionLevel } from '../finance/setup.ts';
import { imageOf } from '../imagePresident.ts';
import { takeSlot } from '../agenda.ts';
import { cents, formatEuros } from '../money.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { staffOf } from '../staff/president.ts';
import { ROLE_LABEL } from '../staff/staff.ts';
import { changeActor } from '../territory.ts';
import { u } from '../world/context.ts';
import type { IsoDate } from '../world/types.ts';
import { journalRecord, simAddDays, simOf, type DossierOption, type EffectNote } from './core.ts';
import type { Detector, Draft } from './detectors.ts';

export type OrgKind = 'federation' | 'ultras' | 'abonnes' | 'familles' | 'anciens' | 'benevoles' | 'dissidents';
export type Line = 'dure' | 'moderee' | 'conciliante';
export type ClaimTopic = 'prix' | 'ventes' | 'resultats' | 'securite' | 'tribune-familiale' | 'memoire' | 'reconnaissance' | 'deplacements';

export const ORG_NAME: Record<OrgKind, string> = {
  federation: 'Fédération des clubs de supporters',
  ultras: 'Groupe ultra de la tribune',
  abonnes: 'Association des abonnés',
  familles: 'Collectif des familles',
  anciens: 'Amicale des anciens joueurs',
  benevoles: 'Bénévoles du club',
  dissidents: 'Collectif dissident de la tribune',
};
export const LINE_LABEL: Record<Line, string> = { dure: 'ligne dure', moderee: 'ligne modérée', conciliante: 'ligne conciliante' };
export const CLAIM_TEXT: Record<ClaimTopic, string> = {
  prix: 'Baisser le prix des places',
  ventes: 'Arrêter de vendre les meilleurs joueurs',
  resultats: 'Des résultats à la hauteur du club',
  securite: 'Plus de sécurité en tribune',
  'tribune-familiale': 'Un espace réservé aux familles',
  memoire: 'Honorer l’histoire du club',
  reconnaissance: 'Être reconnus et équipés le jour de match',
  deplacements: 'Aider à organiser les déplacements',
};

export interface OrgClaim { topic: ClaimTopic; since: IsoDate }
export interface OrgMemory { date: IsoDate; text: string; delta: number }
export interface OrgLeader { id: string; name: string; age: number; line: Line; since: IsoDate }

export interface Org {
  id: string;
  kind: OrgKind;
  name: string;
  leader: OrgLeader;
  members: number;
  /** Cotisation annuelle par membre (euros). */
  dues: number;
  /** Caisse de l'organisation (centimes). */
  treasury: number;
  claims: OrgClaim[];
  memory: OrgMemory[];
  /** Confiance envers le président (0-100). */
  trust: number;
  /** Tensions internes (0-100) : au-delà, l'assemblée change de responsable ou le groupe se divise. */
  tension: number;
  /** Dépendance à l'argent du club (0-100) et soupçon de récupération qu'elle inspire. */
  dependence: number;
  suspicion: number;
  /** Mois de l'assemblée annuelle (1-12). */
  assemblyMonth: number;
  lastAssembly?: number;
  lastMeet?: IsoDate;
  lastFunded?: IsoDate;
  /** Revendications consultées : le sujet ne revient pas avant cette date. */
  quietUntil?: Partial<Record<ClaimTopic, IsoDate>>;
  splitFrom?: string;
}

export interface AssociationState {
  orgs: Org[];
  /** Relations entre organisations (clé « a|b » triée), 0 (défiance) à 100 (coopération). */
  ties: Record<string, number>;
  lastMonth?: string;
}

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(x)));
const key = (a: string, b: string) => [a, b].sort().join('|');
/** Jauge d'humeur publique (image.ts) que chaque organisation fait bouger. */
const GAUGE: Partial<Record<OrgKind, SupporterGroup | 'public'>> = { federation: 'official', ultras: 'ultras', dissidents: 'ultras', abonnes: 'subscribers', familles: 'public', anciens: 'public', benevoles: 'public' };

const FIRST = ['Michel', 'Patrick', 'Sophie', 'Kevin', 'Nathalie', 'Jonathan', 'Stéphanie', 'Bart', 'Ilse', 'Mehdi', 'Laura', 'Gregory', 'Sarah', 'Jeroen', 'Nadia', 'Thierry', 'Sven', 'Julie', 'Yassine', 'Els'];
const LAST = ['Dupuis', 'Janssens', 'Lambert', 'De Smet', 'Simon', 'Goossens', 'Leroy', 'Hermans', 'Martin', 'Wouters', 'Laurent', 'Claeys', 'Bertrand', 'Aerts', 'Lejeune', 'Michiels', 'Masson', 'Van Damme', 'Renard', 'Bosmans'];

function newLeader(c: Career, orgId: string, n: number, line: Line): OrgLeader {
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'responsable', orgId, n));
  return { id: `${orgId}-resp-${n}`, name: `${FIRST[r.int(0, FIRST.length - 1)]} ${LAST[r.int(0, LAST.length - 1)]}`, age: r.int(26, 66), line, since: c.world.currentDate };
}

/** Taille des organisations : ordre de grandeur des clubs belges, proportionnel au public habituel. */
function sizeOf(kind: OrgKind, crowd: number, r: Rng): number {
  const j = 0.8 + r.next() * 0.4;
  switch (kind) {
    case 'federation': return Math.round(crowd * 0.06 * j);
    case 'ultras': return Math.max(60, Math.round(crowd * 0.025 * j));
    case 'abonnes': return Math.round(crowd * 0.02 * j);
    case 'familles': return Math.round(crowd * 0.01 * j);
    case 'anciens': return Math.round(40 + crowd / 400 * j);
    case 'benevoles': return Math.round(30 + crowd / 120 * j);
    default: return Math.round(crowd * 0.008 * j);
  }
}

const DUES: Record<OrgKind, number> = { federation: 15, ultras: 25, abonnes: 10, familles: 10, anciens: 30, benevoles: 0, dissidents: 20 };

export function associationOf(c: Career): AssociationState {
  const s = simOf(c);
  if (s.association) return s.association;
  const club = c.world.clubs[c.clubId]!;
  const crowd = Math.round(club.stadiumCapacity * 0.7);
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'associations', c.clubId));
  const kinds: OrgKind[] = ['federation', 'ultras', 'abonnes', 'familles', 'anciens', 'benevoles'];
  const img = imageOf(c);
  const orgs: Org[] = kinds.map((kind, i) => {
    const id = `${c.clubId}-${kind}`;
    const line: Line = kind === 'ultras' ? (r.next() < 0.5 ? 'dure' : 'moderee') : r.next() < 0.25 ? 'conciliante' : 'moderee';
    const members = sizeOf(kind, crowd, r);
    const g = GAUGE[kind];
    const mood = g === 'public' ? img.public : g ? img.groups[g] : 50;
    return {
      id, kind, name: ORG_NAME[kind], leader: newLeader(c, id, 1, line), members, dues: DUES[kind],
      treasury: Math.round(members * u(DUES[kind]) * (0.3 + r.next() * 0.5)) * 100,
      claims: [], memory: [], trust: clamp(mood), tension: clamp(15 + r.next() * 25), dependence: 0, suspicion: 0,
      assemblyMonth: [9, 10, 6, 9, 5, 8][i]!,
    };
  });
  const ties: Record<string, number> = {};
  for (let i = 0; i < orgs.length; i++) for (let j = i + 1; j < orgs.length; j++) ties[key(orgs[i]!.id, orgs[j]!.id)] = 55;
  const ul = orgs.find((o) => o.kind === 'ultras')!, fam = orgs.find((o) => o.kind === 'familles')!;
  ties[key(ul.id, fam.id)] = 42;
  s.association = { orgs, ties };
  return s.association;
}

export function orgById(c: Career, id: string): Org | undefined {
  return associationOf(c).orgs.find((o) => o.id === id);
}

export function tieBetween(c: Career, a: string, b: string): number {
  return associationOf(c).ties[key(a, b)] ?? 50;
}

export function tieLabel(v: number): string {
  return v >= 65 ? 'coopération' : v <= 20 ? 'défiance' : v <= 35 ? 'rivalité' : 'neutre';
}

function shiftTie(c: Career, a: string, b: string, d: number): void {
  const st = associationOf(c);
  st.ties[key(a, b)] = clamp((st.ties[key(a, b)] ?? 50) + d);
}

function remember(o: Org, date: IsoDate, text: string, delta: number): void {
  o.memory.unshift({ date, text, delta });
  if (o.memory.length > 12) o.memory.length = 12;
}

function moveTrust(c: Career, o: Org, d: number, text: string): void {
  o.trust = clamp(o.trust + d);
  remember(o, c.world.currentDate, text, d);
  const g = GAUGE[o.kind];
  if (g) applyImage(imageOf(c), c.world.currentDate, `${o.name} : ${text}`, { [g]: Math.round(d / 2) });
}

/* ------------------------------------------------------------------ */
/* Vie mensuelle                                                       */
/* ------------------------------------------------------------------ */

function priceRatio(c: Career): number {
  const club = c.world.clubs[c.clubId]!;
  const f = c.world.finance[c.clubId]!;
  return f.prices.matchday / 100 / referenceMatchPrice(divisionLevel(c.world, club), club.reputation);
}

/** Faits récents vus par les organisations : ventes de joueurs, incidents, classement. */
function recentFacts(c: Career): { sales: number; incidents: number; belowObjective: boolean } {
  const since = simAddDays(c.world.currentDate, -31);
  const j = simOf(c).journal.filter((e) => e.date >= since);
  const ledger = (c.world.ledger[c.clubId] ?? []).filter((t) => t.date >= since && t.category === 'transfer-sale');
  const pos = myLeaguePosition(c);
  return { sales: ledger.length, incidents: j.filter((e) => e.kind === 'incident').length, belowObjective: pos > objectiveFor(c).position + 2 };
}

function wants(o: Org, topic: ClaimTopic, today: IsoDate): void {
  if (o.claims.some((x) => x.topic === topic)) return;
  if (o.quietUntil?.[topic] && today < o.quietUntil[topic]!) return;
  o.claims.push({ topic, since: today });
}

function monthly(c: Career): void {
  const st = associationOf(c);
  const today = c.world.currentDate;
  const month = Number(today.slice(5, 7));
  const img = imageOf(c);
  const facts = recentFacts(c);
  const ratio = priceRatio(c);
  const awayTrips = c.season.fixtures.filter((f) => f.awayId === c.clubId && f.result && f.date >= simAddDays(today, -31)).length;
  for (const o of st.orgs) {
    // Cotisations, puis déplacements organisés par les groupes de tribune.
    o.treasury += Math.round((o.members * u(o.dues) * 100) / 12);
    if ((o.kind === 'ultras' || o.kind === 'federation' || o.kind === 'dissidents') && awayTrips) {
      o.treasury = Math.max(0, o.treasury - awayTrips * u(900) * 100);
      o.tension = clamp(o.tension - awayTrips * 2);
    }
    // Revendications nées des faits.
    if (ratio > 1.15 && (o.kind === 'abonnes' || o.kind === 'familles' || o.kind === 'federation')) wants(o, 'prix', today);
    if (facts.sales >= 2 && (o.kind === 'ultras' || o.kind === 'federation' || o.kind === 'dissidents')) wants(o, 'ventes', today);
    if (facts.belowObjective && (o.kind === 'ultras' || o.kind === 'federation' || o.kind === 'dissidents')) wants(o, 'resultats', today);
    if (facts.incidents && o.kind === 'familles') wants(o, 'securite', today);
    if (o.kind === 'familles' && month === 9) wants(o, 'tribune-familiale', today);
    if (o.kind === 'anciens' && c.world.clubs[c.clubId]!.heritage && month === 11) wants(o, 'memoire', today);
    if (o.kind === 'benevoles' && o.trust < 50) wants(o, 'reconnaissance', today);
    if (o.kind === 'ultras' && awayTrips >= 2 && o.treasury < o.members * u(5) * 100) wants(o, 'deplacements', today);
    // Les revendications sans réponse pèsent sur la confiance et la cohésion interne.
    const stale = o.claims.filter((x) => x.since <= simAddDays(today, -45)).length;
    o.trust = clamp(o.trust - stale * 2 + (o.claims.length === 0 ? 1 : 0));
    o.tension = clamp(o.tension + stale * 3 + (o.trust < 35 ? 3 : 0) - (o.trust > 65 ? 2 : 0) + (o.suspicion > 40 ? 4 : 0));
    o.suspicion = clamp(o.suspicion - 3);
    o.dependence = clamp(o.dependence - 2);
    // Les membres suivent l'humeur et la cohésion.
    const g = GAUGE[o.kind];
    const mood = g === 'public' ? img.public : g ? img.groups[g] : 50;
    o.members = Math.max(10, Math.round(o.members * (1 + (mood - 50) * 0.0015 - (o.tension > 60 ? 0.01 : 0))));
    if (o.kind === 'ultras' && facts.incidents) {
      for (const k of st.orgs.filter((x) => x.kind === 'familles' || x.kind === 'federation')) shiftTie(c, o.id, k.id, k.kind === 'familles' ? -10 : -5);
    }
    if (month === o.assemblyMonth && o.lastAssembly !== c.season.year) assembly(c, o);
  }
  // Une même revendication rapproche ceux qui la portent.
  for (let i = 0; i < st.orgs.length; i++) for (let j = i + 1; j < st.orgs.length; j++) {
    const a = st.orgs[i]!, b = st.orgs[j]!;
    if (a.claims.some((x) => b.claims.some((y) => y.topic === x.topic))) shiftTie(c, a.id, b.id, 3);
  }
  // Effets : affluence, sponsors, élus.
  const weight: Partial<Record<OrgKind, number>> = { federation: 0.012, abonnes: 0.01, familles: 0.006, ultras: 0.006, dissidents: 0.003 };
  let att = 0;
  for (const o of st.orgs) att += ((o.trust - 50) / 50) * (weight[o.kind] ?? 0);
  c.world.finance[c.clubId]!.communityAttendance = 1 + Math.max(-0.04, Math.min(0.04, att));
  const fam = st.orgs.find((o) => o.kind === 'familles'), fed = st.orgs.find((o) => o.kind === 'federation');
  const calm = ((fam?.trust ?? 50) + (fed?.trust ?? 50)) / 2;
  if (calm >= 62) applyImage(img, today, 'Les familles et les supporters soutiennent le club', { sponsors: 1 });
  else if (calm <= 35) applyImage(img, today, 'Les familles et les supporters se détournent', { sponsors: -1 });
  if (calm >= 62 && !facts.incidents) changeActor(c, 'commune', 1, 'Un club apaisé avec ses supporters');
  else if (facts.incidents || calm <= 35) changeActor(c, 'commune', -1, 'Des tribunes agitées');
}

/** Assemblée annuelle : bilan, cotisations, élection du responsable, scission possible. */
function assembly(c: Career, o: Org): void {
  o.lastAssembly = c.season.year;
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'assemblee', o.id, c.season.year));
  const challenged = o.tension >= 55 || o.suspicion >= 45;
  const lost = challenged && r.next() < Math.max(o.tension, o.suspicion) / 100;
  const st = associationOf(c);
  if (lost) {
    const line: Line = o.trust < 40 || o.suspicion >= 45 ? 'dure' : o.trust > 62 ? 'conciliante' : 'moderee';
    const before = o.leader;
    o.leader = newLeader(c, o.id, (Number(before.id.split('-').at(-1)) || 1) + 1, line);
    o.tension = clamp(o.tension - 30);
    o.suspicion = clamp(o.suspicion - 20);
    remember(o, c.world.currentDate, `Assemblée : ${o.leader.name} remplace ${before.name} (${LINE_LABEL[line]})`, 0);
    journalRecord(c, {
      kind: 'association-election', title: `${o.name} : ${o.leader.name} élu, ${before.name} battu`, detail: `Nouvelle ${LINE_LABEL[line]}. ${o.suspicion >= 25 ? 'La base reprochait à l’ancien responsable sa proximité avec la direction.' : 'La base voulait du changement.'}`,
      actors: [o.leader.name, before.name, o.name], causes: [], systems: ['supporters'], effects: [{ system: 'supporters', label: `Nouvelle ${LINE_LABEL[line]}` }], certainty: 'fait', major: true, by: 'initiative',
    });
  } else {
    o.tension = clamp(o.tension - 10);
    remember(o, c.world.currentDate, `Assemblée : ${o.leader.name} reconduit`, 0);
    journalRecord(c, { kind: 'association-assemblee', title: `${o.name} : assemblée annuelle, ${o.leader.name} reconduit (${o.members} membres)`, actors: [o.leader.name, o.name], causes: [], systems: ['supporters'], effects: [], certainty: 'fait', by: 'initiative' });
  }
  // Scission : une tribune très divisée voit partir une partie de ses membres.
  if (o.kind === 'ultras' && o.tension >= 60 && o.members >= 150 && !st.orgs.some((x) => x.kind === 'dissidents')) {
    const share = Math.round(o.members * 0.3);
    o.members -= share;
    const id = `${c.clubId}-dissidents`;
    const d: Org = {
      id, kind: 'dissidents', name: ORG_NAME.dissidents, leader: newLeader(c, id, 1, 'dure'), members: share, dues: DUES.dissidents, treasury: Math.round(o.treasury * 0.2),
      claims: [...o.claims], memory: [], trust: clamp(o.trust - 15), tension: 20, dependence: 0, suspicion: 0, assemblyMonth: 3, splitFrom: o.id,
    };
    o.treasury -= d.treasury;
    for (const x of st.orgs) st.ties[key(id, x.id)] = x.id === o.id ? 15 : 45;
    st.orgs.push(d);
    remember(o, c.world.currentDate, `Scission : ${share} membres partent fonder un collectif dissident`, 0);
    journalRecord(c, { kind: 'association-scission', title: `Scission dans la tribune : ${share} membres quittent le groupe ultra`, detail: `Ils fondent un collectif dissident, ligne dure, mené par ${d.leader.name}.`, actors: [d.leader.name, o.name], causes: [], systems: ['supporters', 'ville'], effects: [{ system: 'supporters', label: 'Un groupe de plus, en défiance' }], certainty: 'fait', major: true, by: 'initiative' });
  }
}

/** Multiplicateur du risque d'incident au stade : ligne du groupe ultra, collectif dissident. */
export function associationIncidentFactor(c: Career): number {
  const st = simOf(c).association;
  if (!st) return 1;
  const ul = st.orgs.find((o) => o.kind === 'ultras');
  const line = ul ? (ul.leader.line === 'dure' ? 1.3 : ul.leader.line === 'conciliante' ? 0.75 : 1) : 1;
  return line * (st.orgs.some((o) => o.kind === 'dissidents') ? 1.35 : 1);
}

/** Lendemain d'un match à domicile : bénévoles présents ; s'ils manquent, le club paie des stewards. */
function matchdayVolunteers(c: Career): void {
  const y = simAddDays(c.world.currentDate, -1);
  const home = c.season.fixtures.find((f) => f.date === y && f.homeId === c.clubId && f.result && !f.neutral);
  if (!home) return;
  const b = associationOf(c).orgs.find((o) => o.kind === 'benevoles');
  if (!b) return;
  const club = c.world.clubs[c.clubId]!;
  const needed = Math.round(club.stadiumCapacity / 300);
  const present = Math.round(b.members * (0.35 + b.trust / 250));
  const missing = Math.max(0, needed - present);
  if (missing === 0) return;
  const cost = Math.round(u(missing * 110) * 100);
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(-cost), pnl: cents(-cost), label: `Stewards payés : ${missing} bénévoles manquaient` });
}

export function associationDaily(c: Career): void {
  const st = associationOf(c);
  const month = c.world.currentDate.slice(0, 7);
  if (st.lastMonth !== month && c.world.currentDate.slice(8) >= '01') { st.lastMonth = month; monthly(c); }
  matchdayVolunteers(c);
}

/* ------------------------------------------------------------------ */
/* Gestes du président                                                 */
/* ------------------------------------------------------------------ */

function trace(c: Career, o: Org, title: string, effects: EffectNote[]): void {
  journalRecord(c, { kind: 'association-geste', title, actors: ['Le président', o.leader.name, o.name], causes: [], systems: ['supporters'], effects, certainty: 'fait', major: true, by: 'president' });
}

/** Rencontrer le responsable : un créneau d'agenda, de la confiance, moins de tensions. Une fois par mois. */
export function meetOrg(c: Career, id: string): string {
  const o = orgById(c, id);
  if (!o) throw new Error('Organisation inconnue');
  if (o.lastMeet && c.world.currentDate < simAddDays(o.lastMeet, 30)) throw new Error(`Vous avez déjà rencontré ${o.leader.name} ce mois-ci.`);
  const err = takeSlot(c, `Rencontre avec ${o.name}`);
  if (err) throw new Error(err);
  o.lastMeet = c.world.currentDate;
  const d = o.leader.line === 'dure' ? 3 : 5;
  moveTrust(c, o, d, 'rencontré par le président');
  o.tension = clamp(o.tension - 4);
  trace(c, o, `Le président rencontre ${o.leader.name} (${o.name})`, [{ system: 'supporters', label: 'Confiance', delta: d }]);
  return `${o.leader.name} apprécie d’être reçu${o.claims.length ? ` et rappelle : ${CLAIM_TEXT[o.claims[0]!.topic].toLowerCase()}` : ''}.`;
}

/** Consulter sur une revendication : le sujet est traité avec eux, il ne revient pas avant trois mois. */
export function consultOrg(c: Career, id: string, topic: ClaimTopic): string {
  const o = orgById(c, id);
  if (!o) throw new Error('Organisation inconnue');
  if (!o.claims.some((x) => x.topic === topic)) throw new Error('Ce sujet n’est pas sur la table.');
  const err = takeSlot(c, `Consultation : ${o.name}`);
  if (err) throw new Error(err);
  o.claims = o.claims.filter((x) => x.topic !== topic);
  (o.quietUntil ??= {})[topic] = simAddDays(c.world.currentDate, 90);
  moveTrust(c, o, 7, `consulté sur « ${CLAIM_TEXT[topic].toLowerCase()} »`);
  o.tension = clamp(o.tension - 6);
  // Les groupes qui portent le même sujet s'y retrouvent ; les autres le notent.
  for (const x of associationOf(c).orgs) if (x.id !== o.id && x.claims.some((k) => k.topic === topic)) { x.claims = x.claims.filter((k) => k.topic !== topic); moveTrust(c, x, 3, `associé à la consultation sur « ${CLAIM_TEXT[topic].toLowerCase()} »`); }
  trace(c, o, `Le président consulte ${o.name} : ${CLAIM_TEXT[topic].toLowerCase()}`, [{ system: 'supporters', label: 'Confiance', delta: 7 }]);
  return `${o.name} a été consulté. Le sujet est traité avec eux ; il ne reviendra pas avant trois mois.`;
}

/** Financer un projet : écriture transparente au grand livre, gratitude, mais dépendance et soupçon de récupération. */
export function fundOrgProject(c: Career, id: string, euros: number): string {
  const o = orgById(c, id);
  if (!o) throw new Error('Organisation inconnue');
  if (!(euros >= 500 && euros <= 50_000)) throw new Error('Montant entre 500 et 50 000 €.');
  const amount = Math.round(u(euros) * 100);
  record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(-amount), pnl: cents(-amount), label: `Projet financé : ${o.name}` });
  o.treasury += amount;
  o.lastFunded = c.world.currentDate;
  const repeat = o.dependence >= 20;
  o.dependence = clamp(o.dependence + 15 + euros / 2_000);
  const grateful = repeat ? 3 : 6;
  moveTrust(c, o, grateful, `projet financé (${formatEuros(cents(amount))})`);
  // Un groupe de tribune financé par la direction : la base soupçonne une récupération.
  const tribune = o.kind === 'ultras' || o.kind === 'dissidents';
  o.suspicion = clamp(o.suspicion + (tribune ? 20 : 8) + (repeat ? 10 : 0));
  if (tribune) o.tension = clamp(o.tension + 8);
  for (const x of associationOf(c).orgs) if (x.id !== o.id) shiftTie(c, x.id, o.id, -4);
  trace(c, o, `Le club finance un projet de ${o.name} (${formatEuros(cents(amount))})`, [{ system: 'finances', label: 'Dépense', delta: -amount }, { system: 'supporters', label: 'Confiance', delta: grateful }]);
  return tribune ? `${o.leader.name} remercie, mais une partie de la tribune parle de récupération.` : `${o.name} remercie le club.`;
}

/** Arbitrer entre deux groupes en conflit : l'un obtient gain de cause, le conflit s'apaise. */
export function arbitrateOrgs(c: Career, winnerId: string, loserId: string): string {
  const w = orgById(c, winnerId), l = orgById(c, loserId);
  if (!w || !l || w.id === l.id) throw new Error('Organisations inconnues');
  if (tieBetween(c, w.id, l.id) > 40) throw new Error('Ces deux groupes ne sont pas en conflit.');
  moveTrust(c, w, 6, `le président lui a donné raison face à ${l.name}`);
  moveTrust(c, l, -8, `le président a donné raison à ${w.name}`);
  shiftTie(c, w.id, l.id, 12);
  trace(c, w, `Le président arbitre entre ${w.name} et ${l.name}`, [{ system: 'supporters', label: w.name, delta: 6 }, { system: 'supporters', label: l.name, delta: -8 }]);
  return `${w.name} obtient gain de cause ; ${l.name} le prend mal, mais le conflit retombe.`;
}

/** Refuser une revendication : le sujet est clos, la confiance baisse et la tension monte. */
export function refuseOrgClaim(c: Career, id: string, topic: ClaimTopic): string {
  const o = orgById(c, id);
  if (!o) throw new Error('Organisation inconnue');
  if (!o.claims.some((x) => x.topic === topic)) throw new Error('Ce sujet n’est pas sur la table.');
  o.claims = o.claims.filter((x) => x.topic !== topic);
  (o.quietUntil ??= {})[topic] = simAddDays(c.world.currentDate, 60);
  moveTrust(c, o, -6, `revendication refusée : « ${CLAIM_TEXT[topic].toLowerCase()} »`);
  o.tension = clamp(o.tension + 5);
  trace(c, o, `Le président refuse : ${CLAIM_TEXT[topic].toLowerCase()} (${o.name})`, [{ system: 'supporters', label: 'Confiance', delta: -6 }]);
  return `${o.name} prend acte du refus.`;
}

/* ------------------------------------------------------------------ */
/* Dossier : une organisation porte sa revendication au président      */
/* ------------------------------------------------------------------ */

export const associationDetector: Detector = {
  kind: 'association',
  cooldownDays: 45,
  detect(c) {
    if (!simOf(c).association) return [];
    const today = c.world.currentDate;
    const o = [...associationOf(c).orgs].filter((x) => x.claims.some((k) => k.since <= simAddDays(today, -21)) && x.trust < 50).sort((a, b) => b.tension - a.tension || a.id.localeCompare(b.id))[0];
    if (!o) return [];
    const claim = o.claims[0]!;
    const com = staffOf(c, 'COM') ? 'COM' : 'DG';
    const resp = staffOf(c, com);
    const options: DossierOption[] = [
      { id: 'consulter', label: 'Les recevoir et ouvrir une consultation', summary: 'Un rendez-vous dans votre agenda. Le sujet sera traité avec eux.', cost: 0, gains: [o.name], losers: [], risk: 'Une consultation crée une attente.', later: ['Le sujet ne reviendra pas avant trois mois.'], actions: [{ kind: 'slot' }, { kind: 'consult' }] },
      { id: 'financer', label: `Financer un projet de ${o.name} (${formatEuros(cents(Math.round(u(5_000) * 100)))})`, summary: 'Une écriture transparente au grand livre du club.', cost: Math.round(u(5_000) * 100), gains: [o.name], losers: ['Les autres groupes (jalousie)'], risk: o.kind === 'ultras' ? 'La base peut y voir une récupération.' : 'Une dépendance s’installe.', later: [], actions: [{ kind: 'fund' }] },
      { id: 'refuser', label: 'Refuser', summary: 'Le club ne cède pas sur ce point.', cost: 0, gains: [], losers: [o.name], risk: 'Les tensions montent ; l’assemblée peut durcir sa ligne.', later: [], actions: [{ kind: 'refuse' }] },
    ];
    const draft: Draft = {
      kind: 'association', key: `association:${o.id}`, deadline: simAddDays(today, 10), owner: com,
      title: `${o.name} : « ${CLAIM_TEXT[claim.topic]} »`,
      situation: `${o.leader.name}, responsable (${LINE_LABEL[o.leader.line]}), porte la revendication de ses ${o.members} membres. Confiance envers vous : ${o.trust}/100.`,
      stakes: ['supporters', 'image'],
      actors: resp ? [{ who: `${resp.firstName} ${resp.lastName}`, role: ROLE_LABEL[com], optionId: o.kind === 'ultras' ? 'consulter' : 'financer', argument: o.kind === 'ultras' ? 'Parlons-leur, mais ne leur donnons pas d’argent : la tribune y verrait un achat.' : 'Un petit projet commun montre que le club les écoute.', confidence: 60 }] : [],
      known: [`Membres : ${o.members}`, `Caisse : ${formatEuros(cents(o.treasury))}`, `Revendication depuis le ${claim.since.split('-').reverse().join('/')}`],
      uncertain: ['La réaction de la base à l’assemblée'],
      options, pressure: 40 + Math.round(o.tension / 3),
      data: { orgId: o.id, topic: claim.topic },
      causeTitle: `${o.name} demande à être reçu`, causeActors: [o.leader.name], causeBy: 'initiative',
    };
    return [draft];
  },
  apply(c, d, o) {
    const id = String(d.data.orgId), topic = String(d.data.topic) as ClaimTopic;
    const org = orgById(c, id);
    if (!org || !org.claims.some((x) => x.topic === topic)) return [{ system: 'supporters', label: 'La revendication n’est plus d’actualité' }];
    if (o.id === 'consulter') {
      org.claims = org.claims.filter((x) => x.topic !== topic);
      (org.quietUntil ??= {})[topic] = simAddDays(c.world.currentDate, 90);
      moveTrust(c, org, 7, 'reçu et consulté');
      return [{ system: 'supporters', label: `${org.name} : confiance`, delta: 7 }];
    }
    if (o.id === 'financer') { fundOrgProject(c, id, 5_000); org.claims = org.claims.filter((x) => x.topic !== topic); return [{ system: 'supporters', label: `${org.name} : projet financé` }]; }
    refuseOrgClaim(c, id, topic);
    return [{ system: 'supporters', label: `${org.name} : refus`, delta: -6 }];
  },
};
