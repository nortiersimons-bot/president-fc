/**
 * Le staff vu du bureau du président : dossiers préparés par les responsables,
 * contrôle des mandats, décisions et historique.
 */
import { frDate, roundTo } from '../world/context.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { cents, formatEuros, type Cents } from '../money.ts';
import { recordFlow } from '../finance/ledger.ts';
import { decideTransfer } from '../transfer/president.ts';
import { decideSponsor } from './commercial.ts';
import { postMessage } from '../inbox.ts';
import { journalRecord } from '../sim/core.ts';
import type { Career } from '../career.ts';
import { addDays, ageAt } from '../world/dates.ts';
import type { Club, IsoDate } from '../world/types.ts';
import { playerAbility } from '../world/positions.ts';
import { checkRenewal, isMandateInForce, mandateSummary, type AuditEntry, type Mandate, type Proposal, type ProposalOption } from './delegation.ts';
import {
  acceptanceProbability,
  askingWage,
  dismissStaff,
  dismissalCost,
  monthsRemaining,
  offerAccepted,
  probabilityLabel,
} from './life.ts';
import {
  ROLE_LABEL,
  STAFF_ROLES,
  assignStaff,
  contractEndFor,
  releaseStaff,
  staffRating,
  type StaffMember,
  type StaffRole,
} from './staff.ts';

const name = (s: StaffMember) => `${s.firstName} ${s.lastName}`;
const perMonth = (c: Cents) => `${formatEuros(c)} par mois`;
/** Date lisible : 2027-06-30 → 30/06/2027. */
export const fr = (d: IsoDate | null) => frDate(d);

/** Profil qui instruit les dossiers quand le poste de DG est vacant. */
const BOARD = { analysis: 8, negotiation: 8, organisation: 8 };

function club(c: Career): Club {
  return c.world.clubs[c.clubId]!;
}

export function staffOf(c: Career, role: StaffRole): StaffMember | null {
  const id = club(c).staffIds[role];
  return id ? c.world.staff[id]! : null;
}

/** Qui instruit un dossier : le DG, sauf s'il est lui-même concerné ou absent. */
export function instructor(c: Career, subjectRole: StaffRole): { member: StaffMember | null; skills: { analysis: number; negotiation: number; organisation: number }; label: string } {
  const dg = subjectRole === 'DG' ? null : staffOf(c, 'DG');
  if (dg) return { member: dg, skills: dg.skills, label: `${name(dg)} (DG)` };
  return { member: null, skills: BOARD, label: 'Le conseil d’administration' };
}

export function audit(c: Career, actor: string, action: string, detail: string, mandate?: Mandate | null): void {
  const entry: AuditEntry = mandate ? { date: c.world.currentDate, actor, action, detail, mandate: mandateSummary(mandate), mandateId: mandate.id, role: mandate.role } : { date: c.world.currentDate, actor, action, detail };
  c.audit.unshift(entry);
  if (c.audit.length > 500) c.audit.length = 500;
}

/**
 * Reprise 0.67 (lot 6) : actes conclus seuls par un responsable dans son mandat, encore désavouables (7 jours,
 * comme les dossiers délégués).
 */
export function reviewableActs(c: Career): AuditEntry[] {
  const from = addDays(c.world.currentDate, -ACT_REVIEW_DAYS);
  return c.audit.filter((a) => a.mandateId && !a.disavowed && a.date >= from);
}
export const ACT_REVIEW_DAYS = 7;

/**
 * Désavouer un acte du mandat : l'acte reste conclu (un contrat signé ne se défait pas), mais le responsable perd
 * 8 points de relation et le mandat repasse en « il propose, vous validez ». Renvoie un message d'erreur ou null.
 */
export function disavowAct(c: Career, act: AuditEntry): string | null {
  if (!act.mandateId || act.disavowed) return 'Rien à désavouer.';
  if (act.date < addDays(c.world.currentDate, -ACT_REVIEW_DAYS)) return 'Le délai de contrôle est passé.';
  act.disavowed = true;
  const s = act.role ? staffOf(c, act.role) : null;
  if (s) s.relation = Math.max(0, s.relation - 8);
  const m = c.mandates.find((x) => x.id === act.mandateId);
  if (m && m.autonomy === 'execute') { m.autonomy = 'propose'; m.updatedOn = c.world.currentDate; }
  audit(c, 'Le président', 'Désaveu', `${act.action} (${act.detail}) : le mandat repasse en validation par le président`);
  journalRecord(c, { kind: 'desaveu', title: `Vous désavouez ${act.actor} : ${act.action.toLowerCase()}`, detail: act.detail, actors: [act.actor], causes: [], systems: ['staff'], effects: [{ system: 'staff', label: 'Relation avec le responsable', delta: -8 }, { system: 'staff', label: 'Mandat : validation par le président' }], certainty: 'fait', major: true, by: 'president' });
  return null;
}

export function newProposal(c: Career, p: Omit<Proposal, 'id' | 'createdOn' | 'status' | 'decidedOn' | 'decision'>): Proposal {
  const full: Proposal = { ...p, id: `prop-${c.nextProposalId++}`, createdOn: c.world.currentDate, status: 'pending', decidedOn: null, decision: null };
  c.proposals.unshift(full);
  if (c.proposals.length > 300) {
    for (let i = c.proposals.length - 1; i >= 0 && c.proposals.length > 300; i--) if (c.proposals[i]!.status !== 'pending') c.proposals.splice(i, 1);
  }
  return full;
}

export function close(c: Career, p: Proposal, status: Proposal['status'], decision: string): void {
  p.status = status;
  p.decidedOn = c.world.currentDate;
  p.decision = decision;
  for (const m of c.inbox) if (m.proposalId === p.id) m.blocking = false;
}

export function pendingProposals(c: Career): Proposal[] {
  return c.proposals.filter((p) => p.status === 'pending');
}

export function mandateFor(c: Career, role: StaffRole, domain: Mandate['domain']): Mandate | undefined {
  return c.mandates.find((m) => m.role === role && m.domain === domain);
}

export function rngFor(c: Career, ...labels: (string | number)[]): Rng {
  return Rng.fromSeed(deriveSeed(c.world.seed, 'president', c.world.currentDate, ...labels));
}

/* ------------------------------------------------------------------ */
/* Prolongations                                                       */
/* ------------------------------------------------------------------ */

export function proposeRenewal(c: Career, s: StaffMember, note = ''): Proposal | null {
  const cl = club(c);
  const ins = instructor(c, s.role);
  const rng = rngFor(c, 'renewal', s.id);
  // Un ambitieux qui se sent à l'étroit peut refuser d'emblée.
  if (s.personality.ambition >= 15 && s.reputation > cl.reputation + 12 && rng.chance(0.4)) {
    postMessage(c, {
      kind: 'staff',
      title: `${name(s)} ne prolongera pas`,
      body: `${ROLE_LABEL[s.role]} : il estime avoir fait le tour au club et partira à la fin de son contrat (${fr(s.contractEnd)}). Le poste sera à pourvoir au 1er juillet.`,
    });
    audit(c, name(s), 'Refus de prolonger', `${ROLE_LABEL[s.role]}, fin de contrat ${fr(s.contractEnd)}`);
    return null;
  }
  const ask = askingWage(s, cl, true);
  const wage = cents(Math.max(s.wageMonthly, roundTo((ask * (1 - (ins.skills.negotiation - 10) * 0.01)), 5000)));
  const rating = staffRating(s);
  const age = ageAt(s.birthDate, c.world.currentDate);
  const years = age >= 60 ? 1 : rating >= 14 ? 3 : 2;
  const terms = { wageMonthly: wage, years };
  const reserved = s.role === 'DG';
  const mandate = reserved ? undefined : mandateFor(c, 'DG', 'staff-renewal');
  const breaches = reserved ? ['Contrat du DG : domaine réservé au président'] : checkRenewal(mandate, c.world.currentDate, s.wageMonthly, terms);
  const within = breaches.length === 0;
  const rise = wage - s.wageMonthly;
  const free = Object.values(c.world.staff).filter((x) => !x.clubId && x.role === s.role);
  const comparable = free.filter((x) => staffRating(x) >= rating - 1).length;
  const p = newProposal(c, {
    kind: 'staff-renewal',
    fromRole: ins.member ? 'DG' : null,
    fromStaffId: ins.member?.id ?? null,
    subjectStaffId: s.id,
    subjectRole: s.role,
    title: `Prolonger ${name(s)} (${ROLE_LABEL[s.role]}) de ${years} saison${years > 1 ? 's' : ''}`,
    reasoning:
      `${note}${name(s)}, ${age} ans, note ${rating.toFixed(1)}/20 dans sa fonction, contrat jusqu’au ${fr(s.contractEnd)}. ` +
      `Il demande ${perMonth(wage)} (actuellement ${perMonth(s.wageMonthly)}). Instruit par ${ins.label}.`,
    alternatives: [
      `Ne pas prolonger : il partira le 30 juin et le poste sera à pourvoir (${comparable} profil${comparable > 1 ? 's' : ''} libre${comparable > 1 ? 's' : ''} de niveau comparable aujourd’hui).`,
      'Demander une renégociation à la baisse : risque de refus ou de froid dans la relation.',
    ],
    costs: `${rise >= 0 ? '+' : ''}${formatEuros(cents(rise))} par mois, engagement total d’environ ${formatEuros(cents(wage * 12 * years))} sur la durée du contrat.`,
    risks: rating < 10 ? 'Profil en dessous de la moyenne : prolonger fige une faiblesse.' : s.personality.ambition >= 14 ? 'Responsable ambitieux : il pourrait être sollicité par un club plus huppé.' : 'Risque limité.',
    options: [],
    terms,
    withinMandate: within,
    breaches,
    reserved,
    data: {},
  });
  if (within && mandate && mandate.autonomy === 'execute') {
    applyRenewal(c, s, terms);
    close(c, p, 'auto-executed', `Conclu par ${ins.label} dans le cadre du mandat`);
    audit(c, ins.label, 'Prolongation conclue (mandat)', `${name(s)}, ${perMonth(wage)}, ${years} saison(s)`, mandate);
    postMessage(c, { kind: 'staff', title: `Prolongation conclue : ${name(s)}`, body: `${ins.label} a prolongé ${name(s)} de ${years} saison(s) à ${perMonth(wage)}, dans les limites de votre mandat.`, proposalId: p.id });
    return p;
  }
  postMessage(c, {
    kind: 'decision',
    title: `À décider : ${p.title}`,
    body: within ? 'Le mandat prévoit votre validation.' : `Hors mandat : ${breaches.join(' ; ')}.`,
    proposalId: p.id,
    blocking: true,
  });
  return p;
}

/** Nouvelle fin de contrat : `years` saisons de plus que l'échéance actuelle (jamais avant la fin de la saison en cours). */
function extendedEnd(c: Career, s: StaffMember, years: number): IsoDate {
  const currentEndYear = s.contractEnd ? Number(s.contractEnd.slice(0, 4)) : c.season.year + 1;
  return `${Math.max(currentEndYear, c.season.year + 1) + years}-06-30`;
}

function applyRenewal(c: Career, s: StaffMember, terms: { wageMonthly: Cents; years: number }): void {
  s.wageMonthly = terms.wageMonthly;
  s.contractEnd = extendedEnd(c, s, terms.years);
  s.morale = Math.min(100, s.morale + 8);
  s.relation = Math.min(100, s.relation + 5);
}

/* ------------------------------------------------------------------ */
/* Sollicitations                                                      */
/* ------------------------------------------------------------------ */

function proposePoach(c: Career, s: StaffMember, suitor: Club): Proposal {
  const ins = instructor(c, s.role);
  const comp = dismissalCost(s, c.world.currentDate);
  const raised = cents(roundTo((s.wageMonthly * 1.15), 5000));
  const options: ProposalOption[] = [
    { id: 'let-go', label: 'Le laisser partir', detail: `Indemnité reçue : ${formatEuros(comp)}. Le poste devient vacant.` },
    { id: 'refuse', label: 'Refuser', detail: 'Il reste sous contrat, mais son moral et sa relation avec vous baisseront.' },
    { id: 'raise', label: 'Proposer une revalorisation', detail: `${perMonth(raised)} et une saison de plus. Pas de garantie qu’il accepte.` },
  ];
  const p = newProposal(c, {
    kind: 'staff-poach',
    fromRole: ins.member ? 'DG' : null,
    fromStaffId: ins.member?.id ?? null,
    subjectStaffId: s.id,
    subjectRole: s.role,
    title: `${suitor.name} veut recruter ${name(s)} (${ROLE_LABEL[s.role]})`,
    reasoning:
      `${suitor.name} (réputation ${suitor.reputation}) a contacté ${ins.label === 'Le conseil d’administration' ? 'le conseil' : 'le DG'} pour ${name(s)}, ` +
      `note ${staffRating(s).toFixed(1)}/20, ${monthsRemaining(s, c.world.currentDate)} mois de contrat restant. ` +
      `Ambition ${s.personality.ambition}/20, loyauté ${s.personality.loyalty}/20.`,
    alternatives: options.map((o) => `${o.label} : ${o.detail}`),
    costs: `Revalorisation : +${formatEuros(cents(raised - s.wageMonthly))} par mois.`,
    risks: s.personality.ambition >= 14 ? 'Très ambitieux : un refus sec risque de le démotiver nettement.' : 'Un refus est généralement bien accepté par un profil loyal.',
    options,
    terms: null,
    withinMandate: false,
    breaches: ['Départ d’un responsable : domaine réservé au président'],
    reserved: true,
    data: { suitorId: suitor.id, compensation: comp, raisedWage: raised },
  });
  postMessage(c, { kind: 'decision', title: `À décider : ${p.title}`, body: 'Un départ d’un membre du staff relève de votre décision.', proposalId: p.id, blocking: true });
  return p;
}

/* ------------------------------------------------------------------ */
/* Postes vacants                                                      */
/* ------------------------------------------------------------------ */

export interface CandidateView {
  staff: StaffMember;
  perceivedRating: number;
  ask: Cents;
  years: number;
  probability: number;
}

/** Évaluation des candidats libres par l'instructeur (avec l'imprécision de son analyse). */
export function evaluateCandidates(c: Career, role: StaffRole): CandidateView[] {
  const cl = club(c);
  const ins = instructor(c, role);
  const rng = rngFor(c, 'shortlist', role);
  const noise = (21 - ins.skills.analysis) / 5;
  return Object.values(c.world.staff)
    .filter((s) => !s.clubId && s.role === role && ageAt(s.birthDate, c.world.currentDate) < 67)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((s) => {
      const ask = cents(roundTo((askingWage(s, cl, false) * (1 - (ins.skills.negotiation - 10) * 0.01)), 5000));
      const years = 2;
      return {
        staff: s,
        perceivedRating: Math.round((staffRating(s) + rng.normal(0, noise)) * 10) / 10,
        ask,
        years,
        probability: acceptanceProbability(s, cl, ask, years, false, ins.skills.negotiation),
      };
    });
}

function proposeShortlist(c: Career, role: StaffRole): Proposal | null {
  const cl = club(c);
  const ins = instructor(c, role);
  const budget = Math.max(cl.reputation * 600_00, (c.lastWages[role] ?? 0) * 1.5);
  const all = evaluateCandidates(c, role).filter((x) => !isCooling(c, x.staff.id) && x.probability >= 0.3);
  const affordable = all.filter((x) => x.ask <= budget);
  const pool = (affordable.length >= 3 ? affordable : all).sort((a, b) => b.perceivedRating - a.perceivedRating).slice(0, 3);
  if (pool.length === 0) return null;
  const options: ProposalOption[] = pool.map((x) => ({
    id: x.staff.id,
    label: `${name(x.staff)} (note estimée ${x.perceivedRating.toFixed(1)})`,
    detail: `${ageAt(x.staff.birthDate, c.world.currentDate)} ans, réputation ${x.staff.reputation}, demande ${perMonth(x.ask)} sur ${x.years} saisons. ${probabilityLabel(x.probability)}.`,
  }));
  options.push({ id: 'market', label: 'Chercher moi-même', detail: 'Vous consultez le marché et faites votre propre offre. Nouvelle liste dans 14 jours si le poste est toujours vacant.' });
  const p = newProposal(c, {
    kind: 'staff-shortlist',
    fromRole: ins.member ? 'DG' : null,
    fromStaffId: ins.member?.id ?? null,
    subjectStaffId: null,
    subjectRole: role,
    title: `Poste vacant : ${ROLE_LABEL[role]}`,
    reasoning:
      `${ins.label} a passé en revue ${all.length} profil(s) libre(s) prêts à discuter et retient les ${pool.length} meilleurs selon son évaluation ` +
      `(précision d’analyse ${ins.skills.analysis}/20 : les notes sont des estimations).` +
      (role === 'COACH' ? ' En attendant, un adjoint assure l’intérim, avec un effet négatif sur les matchs.' : ''),
    alternatives: options.map((o) => `${o.label} : ${o.detail}`),
    costs: `Enveloppe indicative : jusqu’à ${perMonth(cents(Math.round(budget)))}.`,
    risks: 'Un candidat peut encore se rétracter au moment de signer.',
    options,
    terms: null,
    withinMandate: false,
    breaches: ['Recrutement d’un responsable : domaine réservé au président'],
    reserved: true,
    data: Object.fromEntries(pool.map((x) => [x.staff.id, x.ask])),
  });
  postMessage(c, { kind: 'decision', title: `À décider : ${p.title}`, body: `${pool.length} candidat(s) proposé(s) par ${ins.label}.`, proposalId: p.id, blocking: true });
  return p;
}

export function isCooling(c: Career, key: string): boolean {
  const until = c.cooldowns[key];
  return !!until && c.world.currentDate < until;
}

/* ------------------------------------------------------------------ */
/* Décisions du président                                              */
/* ------------------------------------------------------------------ */

export type DecisionInput = { action: 'accept' } | { action: 'refuse' } | { action: 'modify' } | { action: 'option'; optionId: string };

export function decide(c: Career, proposalId: string, input: DecisionInput): string {
  const p = c.proposals.find((x) => x.id === proposalId);
  if (!p || p.status !== 'pending') throw new Error('Dossier introuvable ou déjà traité');
  if (p.kind === 'player-offer' || p.kind === 'player-renewal' || p.kind === 'player-shortlist' || p.kind === 'budget') return decideTransfer(c, p, input);
  if (p.kind === 'sponsor-offer') return decideSponsor(c, p, input);
  const cl = club(c);
  const s = p.subjectStaffId ? c.world.staff[p.subjectStaffId] : undefined;

  if (p.kind === 'staff-renewal') {
    if (!s || s.clubId !== cl.id) {
      close(c, p, 'withdrawn', 'Le responsable n’est plus au club');
      return 'Dossier sans objet.';
    }
    if (input.action === 'accept') {
      applyRenewal(c, s, p.terms!);
      close(c, p, 'accepted', 'Validé par le président');
      audit(c, 'Président', 'Prolongation validée', `${name(s)}, ${perMonth(p.terms!.wageMonthly)}, ${p.terms!.years} saison(s)${p.withinMandate ? '' : ' (hors mandat)'}`);
      return `${name(s)} est prolongé jusqu’au ${fr(s.contractEnd)}.`;
    }
    if (input.action === 'refuse') {
      close(c, p, 'refused', 'Refusé par le président');
      audit(c, 'Président', 'Prolongation refusée', `${name(s)} partira le ${fr(s.contractEnd)}`);
      s.relation = Math.max(0, s.relation - 8);
      return `${name(s)} quittera le club à la fin de son contrat (${fr(s.contractEnd)}).`;
    }
    if (input.action === 'modify') {
      close(c, p, 'modification-requested', 'Renégociation demandée');
      const ins = instructor(c, s.role);
      const lower = cents(Math.max(s.wageMonthly, roundTo((p.terms!.wageMonthly * 0.93), 5000)));
      const prob = acceptanceProbability(s, cl, lower, p.terms!.years, true, ins.skills.negotiation);
      const ok = offerAccepted(c.world, s, prob, `${p.id}-modify`);
      audit(c, 'Président', 'Renégociation demandée', `${name(s)} : ${ok ? 'accepte' : 'refuse'} de revoir ses prétentions`);
      if (ok) {
        const next = proposeRenewalWithTerms(c, s, { wageMonthly: lower, years: p.terms!.years }, `Après renégociation, ${name(s)} accepte ${perMonth(lower)}. `);
        return `Renégociation réussie : nouvelle proposition à ${perMonth(lower)} (${next.id}).`;
      }
      s.relation = Math.max(0, s.relation - 6);
      proposeRenewalWithTerms(c, s, p.terms!, `Dernier mot : ${name(s)} refuse de baisser ses prétentions. `);
      return `${name(s)} maintient sa demande : le dossier revient tel quel.`;
    }
  }

  if (p.kind === 'staff-poach' && input.action === 'option') {
    if (!s || s.clubId !== cl.id) {
      close(c, p, 'withdrawn', 'Le responsable n’est plus au club');
      return 'Dossier sans objet.';
    }
    const suitor = c.world.clubs[String(p.data.suitorId)]!;
    if (input.optionId === 'let-go') {
      const comp = cents(Number(p.data.compensation));
      transferStaff(c, s, suitor);
      if (comp > 0) recordFlow(c.world, cl.id, c.world.currentDate, 'staff-compensation-received', comp, `Indemnité de départ : ${name(s)} vers ${suitor.name}`);
      close(c, p, 'accepted', 'Départ accepté');
      audit(c, 'Président', 'Départ accepté', `${name(s)} rejoint ${suitor.name} ; indemnité reçue ${formatEuros(comp)}`);
      return `${name(s)} rejoint ${suitor.name}. Le poste est vacant.`;
    }
    if (input.optionId === 'refuse') {
      s.morale = Math.max(0, s.morale - (8 + Math.max(0, s.personality.ambition - 8) * 1.5));
      s.relation = Math.max(0, s.relation - 10);
      close(c, p, 'refused', 'Départ refusé');
      audit(c, 'Président', 'Départ refusé', `${name(s)} reste sous contrat (moral ${Math.round(s.morale)})`);
      return `${name(s)} reste, mais il est déçu.`;
    }
    if (input.optionId === 'raise') {
      const wage = cents(Number(p.data.raisedWage));
      const years = 1;
      const prob = acceptanceProbability(s, cl, wage, years, true) - Math.max(0, suitor.reputation - cl.reputation) / 100;
      const ok = offerAccepted(c.world, s, Math.max(0.05, prob), `${p.id}-raise`);
      close(c, p, 'accepted', ok ? 'Revalorisation acceptée' : 'Revalorisation refusée');
      if (ok) {
        s.wageMonthly = wage;
        s.contractEnd = extendedEnd(c, s, years);
        s.morale = Math.min(100, s.morale + 10);
        audit(c, 'Président', 'Revalorisation acceptée', `${name(s)} reste : ${perMonth(wage)} jusqu’au ${fr(s.contractEnd)}`);
        return `${name(s)} accepte de rester à ${perMonth(wage)} jusqu’au ${fr(s.contractEnd)}.`;
      }
      s.morale = Math.max(0, s.morale - 15);
      audit(c, 'Président', 'Revalorisation refusée', `${name(s)} reste sous contrat mais voulait partir`);
      return `${name(s)} refuse l’offre. Il reste sous contrat, mais la tête ailleurs.`;
    }
  }

  if (p.kind === 'staff-shortlist' && input.action === 'option') {
    if (cl.staffIds[p.subjectRole]) {
      close(c, p, 'withdrawn', 'Poste déjà pourvu');
      return 'Le poste est déjà pourvu.';
    }
    if (input.optionId === 'market') {
      c.cooldowns[`shortlist-${p.subjectRole}`] = addDays(c.world.currentDate, 14);
      close(c, p, 'refused', 'Le président cherche lui-même');
      audit(c, 'Président', 'Liste écartée', `${ROLE_LABEL[p.subjectRole]} : recherche personnelle sur le marché`);
      return 'Consultez le marché depuis l’écran Staff.';
    }
    const cand = c.world.staff[input.optionId];
    if (!cand || cand.clubId) {
      close(c, p, 'withdrawn', 'Candidat plus disponible');
      return 'Ce candidat n’est plus disponible ; une nouvelle liste sera préparée.';
    }
    const ask = cents(Number(p.data[cand.id]));
    const res = makeOffer(c, cand.id, ask, 2, `${p.id}-pick`);
    close(c, p, 'accepted', res.accepted ? `Recrutement de ${name(cand)}` : `${name(cand)} s’est rétracté`);
    return res.message;
  }

  throw new Error('Décision non valide pour ce dossier');
}

function proposeRenewalWithTerms(c: Career, s: StaffMember, terms: { wageMonthly: Cents; years: number }, note: string): Proposal {
  const reserved = s.role === 'DG';
  const breaches = reserved ? ['Contrat du DG : domaine réservé au président'] : checkRenewal(mandateFor(c, 'DG', 'staff-renewal'), c.world.currentDate, s.wageMonthly, terms);
  const ins = instructor(c, s.role);
  const p = newProposal(c, {
    kind: 'staff-renewal',
    fromRole: ins.member ? 'DG' : null,
    fromStaffId: ins.member?.id ?? null,
    subjectStaffId: s.id,
    subjectRole: s.role,
    title: `Prolonger ${name(s)} (${ROLE_LABEL[s.role]}) de ${terms.years} saison${terms.years > 1 ? 's' : ''}`,
    reasoning: `${note}Note ${staffRating(s).toFixed(1)}/20, contrat jusqu’au ${fr(s.contractEnd)}, salaire actuel ${perMonth(s.wageMonthly)}.`,
    alternatives: ['Refuser : il partira le 30 juin.'],
    costs: `+${formatEuros(cents(terms.wageMonthly - s.wageMonthly))} par mois.`,
    risks: 'Un nouveau refus de votre part le laissera partir en fin de contrat.',
    options: [],
    terms,
    withinMandate: breaches.length === 0,
    breaches,
    reserved,
    data: {},
  });
  postMessage(c, { kind: 'decision', title: `À décider : ${p.title}`, body: note, proposalId: p.id, blocking: true });
  return p;
}

/** Un responsable quitte le club pour un autre ; le titulaire du poste chez l'autre club est libéré. */
function transferStaff(c: Career, s: StaffMember, to: Club): void {
  const from = c.world.clubs[s.clubId!]!;
  releaseStaff(c.world, from, s.role);
  releaseStaff(c.world, to, s.role);
  const years = 3;
  assignStaff(c.world, to, s, cents(roundTo((s.wageMonthly * 1.25), 5000)), contractEndFor(c.season.year, years));
}

/** Licenciement décidé par le président. */
export function dismiss(c: Career, role: StaffRole): string {
  const cl = club(c);
  const { staff, cost } = dismissStaff(c.world, cl, role);
  c.lastWages[role] = staff.wageMonthly;
  // Un responsable licencié ne revient pas dans les listes du club avant un an.
  c.cooldowns[staff.id] = addDays(c.world.currentDate, 365);
  for (const r of STAFF_ROLES) {
    const other = staffOf(c, r);
    if (other) other.relation = Math.max(0, other.relation - 3);
  }
  audit(c, 'Président', 'Licenciement', `${name(staff)} (${ROLE_LABEL[role]}), indemnité ${formatEuros(cost)}`);
  postMessage(c, {
    kind: 'staff',
    title: `${name(staff)} n’est plus ${ROLE_LABEL[role].toLowerCase()}`,
    body: `Indemnité versée : ${formatEuros(cost)} (salaire restant dû, plafonné à 12 mois). Le reste du staff a pris note.`,
  });
  return `${name(staff)} est licencié. Indemnité : ${formatEuros(cost)}.`;
}

/** Offre du président à un responsable libre (poste vacant) ou à un membre de son staff (prolongation directe). */
export function makeOffer(c: Career, staffId: string, wageMonthly: Cents, years: number, salt = 'direct'): { accepted: boolean; message: string } {
  const cl = club(c);
  const s = c.world.staff[staffId];
  if (!s) throw new Error('Responsable introuvable');
  if (years < 1 || years > 4) throw new Error('Durée de contrat invalide (1 à 4 saisons)');
  if (isCooling(c, s.id)) return { accepted: false, message: `${name(s)} ne souhaite pas rediscuter tout de suite.` };
  const renewal = s.clubId === cl.id;
  if (!renewal) {
    if (s.clubId) throw new Error('Ce responsable est sous contrat ailleurs');
    if (cl.staffIds[s.role]) throw new Error(`Le poste de ${ROLE_LABEL[s.role].toLowerCase()} n’est pas vacant : licenciez d’abord le titulaire`);
  }
  const ins = instructor(c, s.role);
  const prob = acceptanceProbability(s, cl, wageMonthly, years, renewal, ins.skills.negotiation);
  const ok = offerAccepted(c.world, s, prob, salt);
  if (!ok) {
    c.cooldowns[s.id] = addDays(c.world.currentDate, 7);
    audit(c, 'Président', 'Offre refusée', `${name(s)} : ${perMonth(wageMonthly)}, ${years} saison(s)`);
    return { accepted: false, message: `${name(s)} décline l’offre. Il ne rediscutera pas avant une semaine.` };
  }
  if (renewal) {
    applyRenewal(c, s, { wageMonthly, years });
    for (const p of pendingProposals(c)) if (p.kind === 'staff-renewal' && p.subjectStaffId === s.id) close(c, p, 'withdrawn', 'Prolongé directement par le président');
    audit(c, 'Président', 'Prolongation directe', `${name(s)}, ${perMonth(wageMonthly)} jusqu’au ${fr(s.contractEnd)}`);
    return { accepted: true, message: `${name(s)} prolonge jusqu’au ${fr(s.contractEnd)}.` };
  }
  assignStaff(c.world, cl, s, wageMonthly, contractEndFor(c.season.year, years));
  for (const p of pendingProposals(c)) if (p.kind === 'staff-shortlist' && p.subjectRole === s.role) close(c, p, 'withdrawn', 'Poste pourvu');
  audit(c, 'Président', 'Recrutement', `${name(s)} (${ROLE_LABEL[s.role]}), ${perMonth(wageMonthly)}, ${years} saison(s)`);
  postMessage(c, { kind: 'staff', title: `Bienvenue à ${name(s)}`, body: `Nouveau ${ROLE_LABEL[s.role].toLowerCase()} jusqu’au ${fr(s.contractEnd)}, à ${perMonth(wageMonthly)}.` });
  return { accepted: true, message: `${name(s)} signe jusqu’au ${fr(s.contractEnd)}.` };
}

export function offerOutlook(c: Career, staffId: string, wageMonthly: Cents, years: number): { probability: number; label: string; ask: Cents } {
  const cl = club(c);
  const s = c.world.staff[staffId]!;
  const renewal = s.clubId === cl.id;
  const ins = instructor(c, s.role);
  const p = acceptanceProbability(s, cl, wageMonthly, years, renewal, ins.skills.negotiation);
  return { probability: p, label: probabilityLabel(p), ask: askingWage(s, cl, renewal) };
}

export function updateMandate(c: Career, id: string, patch: Partial<Pick<Mandate, 'active' | 'autonomy' | 'expires'>> & { limits?: Partial<Mandate['limits']> }): void {
  const m = c.mandates.find((x) => x.id === id);
  if (!m) throw new Error('Mandat introuvable');
  const before = JSON.stringify({ active: m.active, autonomy: m.autonomy, limits: m.limits, expires: m.expires });
  if (patch.active !== undefined) m.active = patch.active;
  if (patch.autonomy) m.autonomy = patch.autonomy;
  if (patch.expires !== undefined) m.expires = patch.expires;
  if (patch.limits) m.limits = { ...m.limits, ...patch.limits };
  m.updatedOn = c.world.currentDate;
  audit(c, 'Président', 'Mandat modifié', `${ROLE_LABEL[m.role]} : ${before} → ${JSON.stringify({ active: m.active, autonomy: m.autonomy, limits: m.limits, expires: m.expires })}`);
}

/* ------------------------------------------------------------------ */
/* Routine quotidienne                                                 */
/* ------------------------------------------------------------------ */

/** Événements du jour concernant le staff du club du joueur. */
export function staffDailyForPresident(c: Career, league: { position: number; expected: number; played: number; lastFivePoints: number } | undefined): void {
  const cl = club(c);
  const today = c.world.currentDate;
  const day = today.slice(5);
  for (const role of STAFF_ROLES) {
    const s = staffOf(c, role);
    if (s) c.lastWages[role] = s.wageMonthly;
  }

  // Postes vacants : une liste de candidats est préparée.
  for (const role of STAFF_ROLES) {
    if (cl.staffIds[role]) continue;
    if (pendingProposals(c).some((p) => p.kind === 'staff-shortlist' && p.subjectRole === role)) continue;
    if (isCooling(c, `shortlist-${role}`)) continue;
    if (!proposeShortlist(c, role)) c.cooldowns[`shortlist-${role}`] = addDays(today, 7);
  }

  // 1er mars : contrats qui s'achèvent le 30 juin.
  if (day === '03-01') {
    const end = `${c.season.year + 1}-06-30`;
    for (const role of STAFF_ROLES) {
      const s = staffOf(c, role);
      if (s && s.contractEnd === end) proposeRenewal(c, s);
    }
  }

  // 1er du mois, d'août à avril : sollicitations d'autres clubs.
  const month = Number(today.slice(5, 7));
  if (today.slice(8) === '01' && (month >= 8 || month <= 4)) {
    const rng = rngFor(c, 'poach');
    for (const role of STAFF_ROLES) {
      const s = staffOf(c, role);
      if (!s || pendingProposals(c).some((p) => p.subjectStaffId === s.id)) continue;
      const rating = staffRating(s);
      const p = 0.012 + Math.max(0, rating - (7 + cl.reputation * 0.085)) * 0.012 + Math.max(0, s.personality.ambition - 10) * 0.002;
      if (!rng.chance(p)) continue;
      const suitors = Object.values(c.world.clubs)
        .filter((x) => x.id !== cl.id && x.reputation >= cl.reputation + 5 && c.world.divisions.find((d) => d.id === x.divisionId)?.simulated)
        .filter((x) => {
          const cur = x.staffIds[role];
          return !cur || staffRating(c.world.staff[cur]!) < rating;
        })
        .sort((a, b) => a.id.localeCompare(b.id));
      if (suitors.length) proposePoach(c, s, rng.pick(suitors));
    }
  }

  // Rapport du directeur sportif en début de saison et à la trêve.
  if (day === '08-01' || day === '01-02') squadReport(c);

  // Entraîneur en difficulté : alerte mensuelle du DG.
  if (today.slice(8) === '01' && league && league.played >= 10 && league.position >= league.expected + 4) {
    const coach = staffOf(c, 'COACH');
    const ins = instructor(c, 'COACH');
    if (coach) {
      postMessage(c, {
        kind: 'staff',
        title: `Résultats inquiétants : ${league.position}e pour un objectif de ${league.expected}e`,
        body: `${ins.label} signale ${league.lastFivePoints} point(s) sur les 5 derniers matchs. Vous pouvez maintenir votre confiance à ${name(coach)} ou le remplacer depuis l’écran Staff (indemnité : ${formatEuros(dismissalCost(coach, today))}).`,
      });
    }
  }
}

/** Rapport d'effectif du directeur sportif : points faibles par poste, selon sa capacité d'analyse. */
function squadReport(c: Career): void {
  const ds = staffOf(c, 'DS');
  if (!ds) return;
  const cl = club(c);
  const rng = rngFor(c, 'squad-report');
  const noise = (21 - ds.skills.analysis) / 6;
  const groups: Record<string, string[]> = { Gardiens: ['GK'], Défense: ['CB', 'FB'], Milieu: ['DM', 'CM', 'AM'], Attaque: ['W', 'ST'] };
  const level = 6.2 + cl.reputation * 0.092;
  const lines: { label: string; gap: number }[] = [];
  for (const [label, positions] of Object.entries(groups)) {
    const ps = cl.playerIds.map((id) => c.world.players[id]!).filter((p) => positions.includes(p.position));
    if (!ps.length) continue;
    const avg = ps.reduce((sum, p) => sum + playerAbility(p), 0) / ps.length;
    lines.push({ label, gap: avg - level + rng.normal(0, noise) });
  }
  lines.sort((a, b) => a.gap - b.gap);
  const weakest = lines[0]!;
  postMessage(c, {
    kind: 'report',
    title: `Rapport d’effectif de ${name(ds)}`,
    body:
      lines.map((l) => `${l.label} : ${l.gap >= 0.8 ? 'point fort' : l.gap >= -0.5 ? 'au niveau' : 'à renforcer'}`).join(' · ') +
      `. Priorité suggérée : ${weakest.label.toLowerCase()}. ` +
      `Fiabilité de l’analyse : ${ds.skills.analysis}/20.`,
  });
}
