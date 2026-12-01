/**
 * Reconstruction · Cycle de vie du noyau : effets différés, ouverture des dossiers (avec le budget d'attention),
 * résolution par le président ou par le responsable délégué, contrôle a posteriori.
 */
import type { Career } from '../career.ts';
import { postMessage } from '../inbox.ts';
import { involvementOf } from '../involvement.ts';
import { react, shiftTie } from '../agents.ts';
import { softConfidence } from '../board.ts';
import { bumpMorale } from '../morale.ts';
import { applyImage } from '../finance/image.ts';
import { imageOf } from '../imagePresident.ts';
import { staffOf } from '../staff/president.ts';
import { ROLE_LABEL } from '../staff/staff.ts';
import { takeSlot } from '../agenda.ts';
import {
  attentionLeft, spendAttention, COOLDOWN_FACTOR, CRITICAL_PRESSURE, DOSSIER_HISTORY_LIMIT, priorFacts, simAddDays, journalRecord, simOf,
  type Dossier, type DossierOption, type EffectNote, type ScheduledEffect, type SystemTag,
} from './core.ts';
import { DETECTORS, type Draft } from './detectors.ts';
import { careersDaily, DAILY_KINDS } from './careers.ts';
import { trackDepartures } from '../worldView.ts';
import { worldLifeDaily } from './worldLife.ts';
import { communityDaily } from './community.ts';
import { associationDaily } from './association.ts';
import { campusDaily } from '../campus.ts';
import { kitsDaily } from '../kits.ts';
import { gazetteDaily } from '../gazette.ts';
import { rivalsDaily } from './rivals.ts';
import { ambitionBlocks, ambitionOnOpen, ambitionOnResolve, ambitionsDaily } from './ambitions.ts';

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

/** Délai pendant lequel un dossier tranché par un responsable peut être désavoué. */
export const REVIEW_DAYS = 7;

function ownerName(c: Career, d: Dossier): string {
  const s = staffOf(c, d.owner);
  return s ? `${s.firstName} ${s.lastName} (${ROLE_LABEL[d.owner]})` : ROLE_LABEL[d.owner];
}

/** Applique un effet différé arrivé à échéance. */
export function applyEffect(c: Career, fx: ScheduledEffect): void {
  const t = fx.target;
  const w = c.world;
  switch (t.kind) {
    case 'staff': {
      const s = staffOf(c, t.role);
      if (s) s.relation = clamp(Math.round(s.relation + fx.delta));
      break;
    }
    case 'agent':
      react(c, t.id, fx.delta, fx.label);
      break;
    case 'player-morale': {
      const p = w.players[t.playerId];
      if (p && p.clubId === c.clubId) p.morale = bumpMorale(p.morale, fx.delta);
      break;
    }
    case 'squad-morale':
      for (const id of w.clubs[c.clubId]!.playerIds) { const p = w.players[id]!; p.morale = bumpMorale(p.morale, fx.delta); }
      break;
    case 'board':
      softConfidence(c, fx.delta);
      break;
    case 'image':
      applyImage(imageOf(c), w.currentDate, fx.label, { [t.key]: fx.delta });
      break;
    case 'end-favour': {
      const club = w.clubs[t.clubId];
      if (club?.favours) delete club.favours[t.playerId];
      break;
    }
    case 'check': {
      const det = DETECTORS.find((d) => d.kind === t.check);
      det?.check?.(c, fx);
      break;
    }
  }
  fx.done = true;
  if (t.kind !== 'check' && t.kind !== 'end-favour') {
    journalRecord(c, { kind: 'suite', title: fx.label, actors: [], causes: [fx.cause], systems: [systemOf(fx)], effects: [{ system: systemOf(fx), label: fx.label, delta: fx.delta }], certainty: 'fait', by: 'monde' });
  }
}

function systemOf(fx: ScheduledEffect): SystemTag {
  switch (fx.target.kind) {
    case 'staff': case 'agent': return 'staff';
    case 'player-morale': case 'squad-morale': case 'end-favour': return 'effectif';
    case 'board': return 'conseil';
    case 'image': return ['ultras', 'official', 'subscribers'].includes(fx.target.key) ? 'supporters' : 'image';
    default: return 'sport';
  }
}

/** Ouvre un dossier à partir d'un brouillon de détecteur ; respecte le budget d'attention du mois. */
export function openSimDossier(c: Career, draft: Draft): Dossier {
  const s = simOf(c);
  const today = c.world.currentDate;
  const cause = draft.causeId ?? journalRecord(c, { kind: 'signal', title: draft.causeTitle, detail: draft.causeDetail, actors: draft.causeActors ?? [], causes: priorFacts(c, draft.causeActors ?? []), systems: draft.stakes, effects: [], certainty: 'fait', by: draft.causeBy ?? 'monde' });
  const routed = attentionLeft(c) <= 0 && draft.pressure < CRITICAL_PRESSURE;
  const { causeTitle: _t, causeDetail: _d, causeActors: _a, causeBy: _b, causeId: _i, ...rest } = draft;
  const d: Dossier = { ...rest, id: s.nextDossierId++, opened: today, cause, status: 'ouvert', ...(routed ? { routedToStaff: true } : {}) };
  s.dossiers.push(d);
  s.lastOpened[d.key] = today;
  ambitionOnOpen(c, d);
  if (routed) {
    s.pacing.routed++;
    resolve(c, d, staffPick(c, d), 'delegue');
  } else {
    spendAttention(c);
    postMessage(c, { kind: 'decision', title: `Dossier : ${d.title}`, body: `${d.situation} Échéance : ${d.deadline.split('-').reverse().join('/')}. Sans décision, ${ownerName(c, d)} tranchera.` });
  }
  return d;
}

/** Option que le responsable choisirait : sa propre position dans le dossier. */
export function staffPick(_c: Career, d: Dossier): string {
  const own = d.actors.find((a) => a.role === ROLE_LABEL[d.owner]);
  return own?.optionId ?? d.options.at(-1)!.id;
}

/**
 * Titre lisible d'une décision (reprise 0.67, lot 6) : qui a tranché et ce qui a été retenu, sans accoler le titre
 * du dossier (gardé dans le détail). « Vous retenez : geler le recrutement. »
 */
export function decisionTitle(who: string, label: string): string {
  const verb = who === 'Vous' ? 'Vous retenez' : `${who} retient`;
  const l = /^[A-ZÀÂÉÈÊÎÔÛ][a-zàâçéèêëîïôûùüÿœ’' ]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label;
  return `${verb} : ${l}`;
}

function resolve(c: Career, d: Dossier, optionId: string, by: 'president' | 'delegue' | 'expire'): number {
  const o = d.options.find((x) => x.id === optionId);
  if (!o) throw new Error('Option inconnue');
  if (d.status !== 'ouvert') throw new Error('Dossier déjà traité');
  const det = DETECTORS.find((x) => x.kind === d.kind);
  if (!det) throw new Error(`Détecteur inconnu : ${d.kind}`);
  const today = c.world.currentDate;
  const who = by === 'president' ? 'Le président' : ownerName(c, d);
  const outcome = journalRecord(c, {
    kind: 'decision', title: decisionTitle(by === 'president' ? 'Vous' : who, o.label),
    detail: `${d.title}.${by === 'president' ? '' : by === 'expire' ? ` Sans décision du président à l'échéance, ${who} a tranché.` : ` Budget d'attention du mois atteint : ${who} a tranché dans son domaine.`}`,
    actors: [who, ...d.actors.map((a) => a.who)], causes: [d.cause], systems: d.stakes, effects: [], certainty: 'fait', major: true, dossierId: d.id,
    by: by === 'president' ? 'president' : 'delegue',
  });
  const notes: EffectNote[] = det.apply(c, d, o, outcome);
  ambitionOnResolve(c, d, o, outcome);
  // Les personnes dont l'option a été écartée s'en souviennent ; celles qui l'ont défendue aussi.
  for (const a of d.actors) {
    if (!a.agent) continue;
    const won = a.optionId === o.id;
    const delta = won ? 3 : by === 'president' ? -Math.round(2 + a.confidence / 25) : -1;
    react(c, a.agent, delta, `${d.title} : ${won ? 'sa position a été retenue' : `« ${o.label} » plutôt que sa position`}`);
  }
  // Lot B : arbitrer entre deux personnes rapproche ceux qui ont gagné ensemble et éloigne les camps opposés.
  const agents = d.actors.filter((a) => a.agent);
  for (let i = 0; i < agents.length; i++) for (let j = i + 1; j < agents.length; j++) {
    const a = agents[i]!, b = agents[j]!;
    if (a.agent === b.agent) continue;
    if (a.optionId === b.optionId) shiftTie(c, a.agent!, b.agent!, a.optionId === o.id ? 3 : 1);
    else if (a.optionId === o.id || b.optionId === o.id) shiftTie(c, a.agent!, b.agent!, -4);
  }
  const entry = simOf(c).journal.find((x) => x.id === outcome)!;
  entry.effects.push(...notes);
  d.status = by === 'president' ? 'tranche' : by === 'expire' ? 'expire' : 'delegue';
  d.choice = o.id;
  d.decidedBy = who;
  d.decidedOn = today;
  d.outcome = outcome;
  if (by !== 'president') {
    d.reviewUntil = simAddDays(today, REVIEW_DAYS);
    postMessage(c, { kind: 'staff', title: `${who} a tranché : ${d.title}`, body: `Choix retenu : ${o.label}. ${o.summary} Vous pouvez le désavouer pendant ${REVIEW_DAYS} jours (contrôle a posteriori).` });
  }
  trimHistory(c);
  return outcome;
}

function trimHistory(c: Career): void {
  const s = simOf(c);
  const closed = s.dossiers.filter((d) => d.status !== 'ouvert');
  if (closed.length > DOSSIER_HISTORY_LIMIT) {
    const drop = new Set(closed.slice(0, closed.length - DOSSIER_HISTORY_LIMIT).map((d) => d.id));
    s.dossiers = s.dossiers.filter((d) => !drop.has(d.id));
  }
  s.effects = s.effects.filter((e) => !e.done || e.due >= simAddDays(c.world.currentDate, -30));
}

/** Le président tranche un dossier ouvert. Renvoie une erreur lisible, ou null. */
export function decideDossier(c: Career, id: number, optionId: string): string | null {
  const d = simOf(c).dossiers.find((x) => x.id === id);
  if (!d) return 'Dossier introuvable';
  if (d.status !== 'ouvert') return 'Ce dossier est déjà traité.';
  const o = d.options.find((x) => x.id === optionId);
  if (!o) return 'Option inconnue';
  if (o.actions.some((a) => a.kind === 'slot')) {
    const err = takeSlot(c, d.title);
    if (err) return err;
  }
  resolve(c, d, optionId, 'president');
  return null;
}

/** Le président confie explicitement le dossier au responsable : il tranche selon sa position. */
export function delegateDossier(c: Career, id: number): string | null {
  const d = simOf(c).dossiers.find((x) => x.id === id);
  if (!d || d.status !== 'ouvert') return 'Dossier introuvable ou déjà traité';
  resolve(c, d, staffPick(c, d), 'delegue');
  // Confier rassure le responsable (il se sent en confiance), sans être un chèque en blanc.
  const s = staffOf(c, d.owner);
  if (s) s.relation = clamp(s.relation + 2);
  return null;
}

/**
 * Contrôle a posteriori : le président désavoue un choix du responsable. Ce qui est fait est fait (pas de retour
 * en arrière sur les écritures), mais le responsable le vit comme un désaveu et l'entourage le sait.
 */
export function disavowDossier(c: Career, id: number): string | null {
  const d = simOf(c).dossiers.find((x) => x.id === id);
  if (!d || !(d.status === 'delegue' || d.status === 'expire')) return 'Dossier introuvable';
  if (d.disavowed) return 'Déjà désavoué.';
  if (!d.reviewUntil || c.world.currentDate > d.reviewUntil) return 'Le délai de contrôle est passé.';
  d.disavowed = true;
  const s = staffOf(c, d.owner);
  const agent = d.actors.find((a) => a.role === ROLE_LABEL[d.owner])?.agent;
  if (agent) react(c, agent, -8, `Désavoué publiquement sur « ${d.title} »`, 'spend');
  else if (s) s.relation = clamp(s.relation - 8);
  journalRecord(c, { kind: 'desaveu', title: `Le président désavoue ${ownerName(c, d)} : ${d.title}`, actors: [ownerName(c, d)], causes: d.outcome ? [d.outcome] : [], systems: ['staff'], effects: [{ system: 'staff', label: 'Relation avec le responsable', delta: -8 }], certainty: 'fait', major: true, dossierId: d.id, by: 'president' });
  return null;
}

/** Brouillons de dossiers que les détecteurs produiraient aujourd'hui (sans les ouvrir). Utile aux tests. */
export function detectAll(c: Career, only?: (kind: string) => boolean): Draft[] {
  const s = simOf(c);
  const today = c.world.currentDate;
  const out: Draft[] = [];
  for (const det of DETECTORS) {
    if (only && !only(det.kind)) continue;
    for (const draft of det.detect(c)) {
      if (s.dossiers.some((d) => d.status === 'ouvert' && d.key === draft.key)) continue;
      // Lot 2 : la personne poursuit déjà cet objectif ; elle insiste plutôt que de redemander à l'identique.
      if (ambitionBlocks(c, draft)) continue;
      const last = s.lastOpened[draft.key];
      if (last && today < simAddDays(last, Math.round(det.cooldownDays * COOLDOWN_FACTOR[involvementOf(c)]))) continue;
      out.push(draft);
    }
  }
  return out.sort((a, b) => b.pressure - a.pressure || a.key.localeCompare(b.key));
}

/** Jour du noyau : effets dus, échéances, nouvelles situations (lundi). Renvoie le nombre de dossiers ouverts pour le président. */
export function simDaily(c: Career): number {
  if (c.phase !== 'season') return 0;
  const s = simOf(c);
  const today = c.world.currentDate;
  careersDaily(c);
  trackDepartures(c);
  worldLifeDaily(c);
  communityDaily(c);
  ambitionsDaily(c);
  associationDaily(c);
  campusDaily(c);
  kitsDaily(c);
  gazetteDaily(c);
  rivalsDaily(c);
  for (const fx of s.effects.filter((e) => !e.done && e.due <= today).sort((a, b) => a.id - b.id)) applyEffect(c, fx);
  for (const d of s.dossiers.filter((x) => x.status === 'ouvert' && x.deadline < today)) resolve(c, d, staffPick(c, d), 'expire');
  let shown = 0;
  const monday = new Date(`${today}T12:00:00Z`).getUTCDay() === 1;
  if (monday) {
    // Lot B : les personnes agissent d'abord, dans leur domaine ; leurs actes peuvent ouvrir des dossiers.
    for (const det of DETECTORS) det.initiative?.(c);
    // Au plus trois nouveaux sujets par semaine : la pression la plus forte d'abord.
    for (const draft of detectAll(c).slice(0, 3)) {
      const d = openSimDossier(c, draft);
      if (!d.routedToStaff) shown++;
    }
  } else {
    // Lot C : certaines situations n'attendent pas le lundi (une offre concurrente se joue en quelques jours).
    for (const draft of detectAll(c, (k) => DAILY_KINDS.has(k)).slice(0, 1)) {
      const d = openSimDossier(c, draft);
      if (!d.routedToStaff) shown++;
    }
  }
  return shown;
}

/** Texte d'un dossier pour un résumé (briefing, tests). */
export function optionLine(o: DossierOption): string {
  return `${o.label} — ${o.summary}`;
}
