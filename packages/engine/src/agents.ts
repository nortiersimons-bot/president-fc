/**
 * Phase 5 · Personnages vivants (docs/phase5-game-design.md, M1).
 *
 * Un noyau de 6 à 8 personnages entoure le président : directeur sportif, entraîneur, directeur financier,
 * actionnaire de référence (mode président), meilleur joueur, cadre expérimenté et jeune à fort potentiel.
 * Chacun a des POSITIONS sur cinq sujets (dérivées de sa personnalité et de sa fonction), une CONFIANCE envers le
 * président, une MÉMOIRE des faits qui le concernent, et des LIENS avec les autres personnages.
 *
 * Pas de doublon : pour le staff, la confiance EST la relation existante (staff.relation, déjà utilisée par les
 * prolongations et les départs) ; pour l'actionnaire, c'est la confiance du conseil (board.confidence), modifiée
 * seulement par les gestes plafonnés (softConfidence). Seuls les joueurs ont une confiance propre, « confiance dans
 * le projet », qui pèse sur leur moral.
 *
 * Les positions sont des règles du jeu, pas des faits : aucune donnée réelle n'est inventée.
 */
import type { Career } from './career.ts';
import { boardOf, softConfidence } from './board.ts';
import { isOwnerMode } from './owner.ts';
import { postMessage } from './inbox.ts';
import { bumpMorale } from './morale.ts';
import { staffOf } from './staff/president.ts';
import type { StaffMember } from './staff/staff.ts';
import { playerAbility } from './world/positions.ts';
import { ageAt } from './world/dates.ts';
import type { IsoDate, Player } from './world/types.ts';

export type Topic = 'spend' | 'youth' | 'sell' | 'invest' | 'prudence';
export const TOPICS: readonly Topic[] = ['spend', 'youth', 'sell', 'invest', 'prudence'];
export const TOPIC_LABEL: Record<Topic, string> = {
  spend: 'Dépenser pour l’effectif',
  youth: 'Faire jouer les jeunes',
  sell: 'Vendre des joueurs',
  invest: 'Investissements lourds',
  prudence: 'Prudence financière',
};

export type AgentKind = 'DS' | 'COACH' | 'DAF' | 'shareholder' | 'star' | 'veteran' | 'prospect';
export const AGENT_LABEL: Record<AgentKind, string> = {
  DS: 'Directeur sportif',
  COACH: 'Entraîneur',
  DAF: 'Directeur financier',
  shareholder: 'Actionnaire de référence',
  star: 'Meilleur joueur',
  veteran: 'Cadre du vestiaire',
  prospect: 'Jeune talent',
};

export interface AgentMemoryItem { date: IsoDate; text: string; delta: number; topic?: Topic }
export interface AgentRecord {
  id: AgentKind;
  /** Membre du staff ou joueur incarné ; null pour l'actionnaire. */
  refId: string | null;
  memory: AgentMemoryItem[];
  /** Joueurs : confiance dans le projet (0-100). */
  trust?: number;
}
export interface AgentsState {
  agents: Partial<Record<AgentKind, AgentRecord>>;
  /** Liens entre personnages (clé « a|b » triée), de 0 (hostiles) à 100 (alliés). */
  ties: Record<string, number>;
  /** Désaveux récents : base des fronts communs. */
  disavowals: { date: IsoDate; agent: AgentKind; topic: Topic }[];
  fronts: { date: IsoDate; topic: Topic; agents: AgentKind[] }[];
  castOn?: IsoDate;
}

export interface AgentView {
  id: AgentKind;
  refId: string | null;
  name: string;
  role: string;
  kind: 'staff' | 'owner' | 'player';
  trust: number;
  stance: Record<Topic, number>;
  memory: AgentMemoryItem[];
}

const MEMORY = 10;
const FRONT_WINDOW_DAYS = 60;
const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const days = (a: IsoDate, b: IsoDate) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
export const tieKey = (a: AgentKind, b: AgentKind) => [a, b].sort().join('|');

export function agentsOf(c: Career): AgentsState {
  c.agents ??= { agents: {}, ties: {}, disavowals: [], fronts: [] };
  refreshCast(c);
  return c.agents;
}

function squadOf(c: Career): Player[] {
  return c.world.clubs[c.clubId]!.playerIds.map((id) => c.world.players[id]!).filter(Boolean);
}

/** Qui incarne chaque rôle aujourd'hui. Un changement de titulaire remet la mémoire à zéro (nouvelle personne). */
function refreshCast(c: Career): void {
  const st = c.agents!;
  const today = c.world.currentDate;
  if (st.castOn === today) return;
  st.castOn = today;
  const want: Partial<Record<AgentKind, string | null>> = {};
  for (const r of ['DS', 'COACH', 'DAF'] as const) { const m = staffOf(c, r); if (m) want[r] = m.id; }
  if (!isOwnerMode(c)) want.shareholder = null;
  const squad = squadOf(c).filter((p) => !p.left);
  const byLevel = [...squad].sort((a, b) => playerAbility(b) - playerAbility(a) || a.id.localeCompare(b.id));
  const star = byLevel[0];
  if (star) want.star = star.id;
  const veteran = byLevel.find((p) => p.id !== star?.id && ageAt(p.birthDate, today) >= 29);
  if (veteran) want.veteran = veteran.id;
  const prospect = [...squad].filter((p) => ageAt(p.birthDate, today) <= 21).sort((a, b) => b.potential - a.potential || a.id.localeCompare(b.id))[0];
  if (prospect && prospect.id !== star?.id) want.prospect = prospect.id;
  for (const k of Object.keys(st.agents) as AgentKind[]) if (!(k in want) || want[k] === undefined) delete st.agents[k];
  for (const [k, ref] of Object.entries(want) as [AgentKind, string | null | undefined][]) {
    if (ref === undefined) continue;
    const cur = st.agents[k];
    if (cur && cur.refId === ref) continue;
    const p = ref ? c.world.players[ref] : undefined;
    st.agents[k] = { id: k, refId: ref, memory: [], ...(p ? { trust: clamp(Math.round(40 + p.morale * 0.3)) } : {}) };
  }
}

function staffMember(c: Career, a: AgentRecord): StaffMember | undefined {
  return a.refId ? c.world.staff[a.refId] : undefined;
}

/** Positions de -2 (contre) à +2 (pour), arrondies au demi-point. Règles du jeu, déterministes. */
export function stanceOf(c: Career, a: AgentRecord): Record<Topic, number> {
  const r = (x: number) => Math.round(clamp(x, -2, 2) * 2) / 2;
  const t = (v: number) => (v - 10.5) / 4; // trait de 1 à 20 → environ -2 à +2
  const s = staffMember(c, a);
  if (s) {
    const p = s.personality;
    if (a.id === 'DAF') return { spend: r(-0.8 + t(p.riskTolerance) * 0.5), youth: r(0.3 + t(p.patience) * 0.4), sell: r(0.8 + t(p.ambition) * 0.2), invest: r(-0.2 + t(p.audacity) * 0.6), prudence: r(1.2 + t(p.prudence) * 0.6) };
    if (a.id === 'COACH') return { spend: r(0.9 + t(p.ambition) * 0.5), youth: r(t(p.patience) * 0.8 - 0.2), sell: r(-1 + t(p.loyalty) * -0.2), invest: r(t(p.audacity) * 0.4), prudence: r(-0.4 + t(p.prudence) * 0.5) };
    return { spend: r(0.3 + t(p.audacity) * 0.6), youth: r(t(p.patience) * 0.7), sell: r(0.3 + t(p.riskTolerance) * 0.4), invest: r(t(p.ambition) * 0.5), prudence: r(t(p.prudence) * 0.7) };
  }
  if (a.id === 'shareholder') {
    const prudent = boardOf(c).owner?.kind === 'association';
    return { spend: prudent ? -1 : 0, youth: 0.5, sell: 0.5, invest: prudent ? -0.5 : 0.5, prudence: prudent ? 1.5 : 1 };
  }
  const p = a.refId ? c.world.players[a.refId] : undefined;
  const young = p ? ageAt(p.birthDate, c.world.currentDate) <= 21 : false;
  return { spend: 1, youth: young ? 2 : a.id === 'veteran' ? -1 : 0, sell: -1.5, invest: 0.5, prudence: -0.5 };
}

export function trustOf(c: Career, a: AgentRecord): number {
  const s = staffMember(c, a);
  if (s) return Math.round(s.relation);
  if (a.id === 'shareholder') return boardOf(c).confidence;
  return Math.round(a.trust ?? 50);
}

function nameOf(c: Career, a: AgentRecord): string {
  const s = staffMember(c, a);
  if (s) return `${s.firstName} ${s.lastName}`;
  if (a.id === 'shareholder') return 'L’actionnaire de référence';
  const p = a.refId ? c.world.players[a.refId] : undefined;
  return p ? `${p.firstName} ${p.lastName}` : AGENT_LABEL[a.id];
}

export function agentViews(c: Career): AgentView[] {
  const st = agentsOf(c);
  const order: AgentKind[] = ['DS', 'COACH', 'DAF', 'shareholder', 'star', 'veteran', 'prospect'];
  return order.filter((k) => st.agents[k]).map((k) => {
    const a = st.agents[k]!;
    return {
      id: k, refId: a.refId, name: nameOf(c, a), role: AGENT_LABEL[k],
      kind: k === 'shareholder' ? 'owner' : ['DS', 'COACH', 'DAF'].includes(k) ? 'staff' : 'player',
      trust: trustOf(c, a), stance: stanceOf(c, a), memory: a.memory,
    };
  });
}

export function tieOf(c: Career, a: AgentKind, b: AgentKind): number {
  return agentsOf(c).ties[tieKey(a, b)] ?? 50;
}

export function shiftTie(c: Career, a: AgentKind, b: AgentKind, delta: number): void {
  const st = agentsOf(c);
  st.ties[tieKey(a, b)] = clamp(Math.round((st.ties[tieKey(a, b)] ?? 50) + delta));
}

/**
 * Réaction d'un personnage à une décision du président : confiance, mémoire, et éventuel front commun.
 * Renvoie l'effet réellement appliqué sur la confiance.
 */
export function react(c: Career, id: AgentKind, delta: number, text: string, topic?: Topic): number {
  const st = agentsOf(c);
  const a = st.agents[id];
  if (!a) return 0;
  const today = c.world.currentDate;
  let applied = delta;
  const s = staffMember(c, a);
  if (s) {
    const before = s.relation;
    s.relation = clamp(Math.round(s.relation + delta));
    applied = s.relation - before;
    // Un responsable désavoué perd aussi un peu de moral (ambitieux : davantage).
    if (delta < 0) s.morale = clamp(s.morale + delta * (0.5 + Math.max(0, s.personality.ambition - 10) * 0.05));
  } else if (id === 'shareholder') {
    applied = softConfidence(c, Math.sign(delta) * Math.min(2, Math.abs(delta)));
  } else {
    const before = a.trust ?? 50;
    a.trust = clamp(Math.round(before + delta));
    applied = a.trust - before;
    const p = a.refId ? c.world.players[a.refId] : undefined;
    if (p) p.morale = bumpMorale(p.morale, delta * 0.4);
  }
  a.memory.unshift({ date: today, text, delta: applied, ...(topic ? { topic } : {}) });
  a.memory.length = Math.min(a.memory.length, MEMORY);
  if (delta < 0 && topic) {
    st.disavowals = st.disavowals.filter((d) => days(d.date, today) <= FRONT_WINDOW_DAYS);
    const others = [...new Set(st.disavowals.filter((d) => d.topic === topic && d.agent !== id).map((d) => d.agent))];
    st.disavowals.push({ date: today, agent: id, topic });
    if (others.length && !st.fronts.some((f) => f.topic === topic && days(f.date, today) <= FRONT_WINDOW_DAYS)) {
      const agents = [id, ...others];
      st.fronts.unshift({ date: today, topic, agents });
      st.fronts.length = Math.min(st.fronts.length, 6);
      for (let i = 0; i < agents.length; i++) for (let j = i + 1; j < agents.length; j++) shiftTie(c, agents[i]!, agents[j]!, 12);
      const names = agents.map((k) => nameOf(c, st.agents[k]!)).join(' et ');
      postMessage(c, {
        kind: 'staff',
        title: `Front commun : ${TOPIC_LABEL[topic].toLowerCase()}`,
        body: `${names} ont tous été désavoués sur ce sujet ces dernières semaines. Ils se sont parlé et défendront désormais la même position. Le sujet reviendra à la prochaine réunion de direction.`,
      });
    }
  }
  return applied;
}

export function activeFront(c: Career, topic?: Topic): AgentsState['fronts'][number] | undefined {
  const today = c.world.currentDate;
  return agentsOf(c).fronts.find((f) => (!topic || f.topic === topic) && days(f.date, today) <= FRONT_WINDOW_DAYS);
}

/** Avis motivé d'un personnage sur un sujet, à partir de sa position et des chiffres du moment. */
export function opinion(c: Career, id: AgentKind, topic: Topic): { verdict: -1 | 0 | 1; text: string } | null {
  const a = agentsOf(c).agents[id];
  if (!a) return null;
  const s = stanceOf(c, a)[topic];
  const f = c.world.finance[c.clubId]!;
  let lean = s;
  // Les chiffres comptent : un club dans le rouge rend tout le monde plus prudent sur les dépenses.
  if ((topic === 'spend' || topic === 'invest') && f.cash < 0) lean -= 1;
  if (topic === 'prudence' && f.cash < 0) lean += 1;
  const verdict: -1 | 0 | 1 = lean >= 0.75 ? 1 : lean <= -0.75 ? -1 : 0;
  const why: Record<AgentKind, string> = {
    DS: 'pense d’abord au niveau de l’effectif',
    COACH: 'veut des joueurs prêts pour le week-end',
    DAF: f.cash < 0 ? 'rappelle que la trésorerie est dans le rouge' : 'regarde la trésorerie et les échéances',
    shareholder: 'veut protéger la valeur de son investissement',
    star: 'pense à sa carrière',
    veteran: 'défend l’équilibre du vestiaire',
    prospect: 'veut sa chance',
  };
  const word = verdict === 1 ? 'Pour' : verdict === -1 ? 'Contre' : 'Réservé';
  return { verdict, text: `${word} : ${why[id]}.` };
}

/** Chaque lundi : liens qui reviennent lentement vers la neutralité, joueurs qui doutent du projet. */
export function agentsDaily(c: Career): void {
  if (c.phase !== 'season') return;
  const d = new Date(`${c.world.currentDate}T12:00:00Z`);
  if (d.getUTCDay() !== 1) return;
  const st = agentsOf(c);
  for (const [k, v] of Object.entries(st.ties)) st.ties[k] = Math.round(v + (50 - v) * 0.05);
  for (const id of ['star', 'veteran', 'prospect'] as const) {
    const a = st.agents[id];
    const p = a?.refId ? c.world.players[a.refId] : undefined;
    if (!a || !p) continue;
    // La confiance dans le projet suit lentement le moral ; un joueur qui n'y croit plus pèse sur son moral.
    a.trust = clamp(Math.round((a.trust ?? 50) * 0.9 + p.morale * 0.1));
    if ((a.trust ?? 50) < 30) p.morale = bumpMorale(p.morale, -1);
  }
}

export const AGENTS_METHOD = 'Positions, confiance et liens sont des règles du jeu, déduites de la personnalité et de la fonction de chaque personnage.';
