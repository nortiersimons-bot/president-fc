/**
 * Phase 5 · Réunion de direction (docs/phase5-game-design.md, M4).
 *
 * Le premier lundi de chaque mois de compétition (août à mai), le directeur général convoque la réunion de direction.
 * L'ordre du jour (1 à 4 sujets) est tiré de l'état réel du club : budget et masse salariale, tension entre le DS
 * et l'entraîneur, contrat d'un cadre, objectif sportif, renfort à un poste, climat avec les supporters.
 * Chaque responsable concerné donne sa position et son motif chiffré.
 *
 * Tenir la réunion coûte 1 créneau d'agenda. Par sujet, le président tranche pour une option (ceux qui la
 * défendaient gagnent en confiance, les opposants en perdent), reporte (le sujet revient le mois suivant, son
 * porteur s'agace) ou délègue au responsable du sujet (sa position s'applique). Si la réunion n'est pas tenue avant
 * le jeudi, le DG la tient seul : les points sont tranchés par défaut ; deux absences de suite entament la relation
 * avec le DG (sauf au réglage « stratège », où la délégation est un choix). La confiance de l'actionnaire, elle,
 * reste portée par les résultats et les décisions prises (objectif relevé ou abaissé).
 * Chaque décision est inscrite au journal des décisions ; celles qui sont vérifiables entrent au registre des engagements.
 */
import type { Career } from './career.ts';
import { react, tieOf, shiftTie, type AgentKind, type Topic, agentsOf } from './agents.ts';
import { takeSlot, doActivity, activityAvailable } from './agenda.ts';
import { boardOf, softConfidence } from './board.ts';
import { addCommitment } from './commitments.ts';
import { standingsFor } from './competition/season.ts';
import { playerWageBill } from './finance/setup.ts';
import { imageOf } from './imagePresident.ts';
import { postMessage } from './inbox.ts';
import { cents, formatEuros } from './money.ts';
import { audit, pendingProposals, proposeRenewal, staffOf } from './staff/president.ts';
import { POSITION_LABEL, setTicketPrices, ticketBounds } from './transfer/president.ts';
import { isWindowOpen, weakestNeed } from './transfer/market.ts';
import { addDays } from './world/dates.ts';
import type { IsoDate } from './world/types.ts';

export interface BoardOption { id: string; label: string; effect: string }
export interface BoardPosition { agent: AgentKind; name: string; optionId: string; reason: string }
export interface BoardItem {
  id: string;
  kind: 'budget' | 'tension' | 'contract' | 'objective' | 'need' | 'supporters' | 'cash' | 'prospect';
  topic: Topic;
  title: string;
  context: string;
  options: BoardOption[];
  positions: BoardPosition[];
  /** Responsable du sujet (délégation), et option que le DG retient s'il tranche seul. */
  owner: AgentKind;
  fallback: string;
  postponed: number;
  decision?: string;
}
export interface Meeting {
  id: string;
  date: IsoDate;
  deadline: IsoDate;
  status: 'open' | 'held' | 'closed';
  /** Tenue par le DG seul, faute de président. */
  auto?: boolean;
  items: BoardItem[];
}
export interface BoardroomState { meetings: Meeting[]; carry: BoardItem[] }

export function boardroomOf(c: Career): BoardroomState {
  c.boardroom ??= { meetings: [], carry: [] };
  return c.boardroom;
}

const MONTHS = ['08', '09', '10', '11', '12', '01', '02', '03', '04', '05'];
const nameOfStaff = (c: Career, role: 'DS' | 'COACH' | 'DAF' | 'DG') => {
  const s = staffOf(c, role);
  return s ? `${s.firstName} ${s.lastName}` : { DS: 'Le directeur sportif', COACH: 'L’entraîneur', DAF: 'Le directeur financier', DG: 'Le directeur général' }[role];
};
const pct = (x: number) => `${Math.round(x * 100)} %`;
const weekdayOf = (d: IsoDate) => new Date(`${d}T12:00:00Z`).getUTCDay();

export function currentMeeting(c: Career): Meeting | null {
  const m = c.boardroom?.meetings[0];
  return m && m.status !== 'closed' ? m : null;
}

/* ------------------------------------------------------------------ */
/* Ordre du jour                                                        */
/* ------------------------------------------------------------------ */

function budgetItem(c: Career): BoardItem | null {
  const f = c.world.finance[c.clubId]!;
  const cl = c.world.clubs[c.clubId]!;
  const bill = playerWageBill(c.world, cl);
  const wageUse = f.budget.wagesMonthly > 0 ? bill / f.budget.wagesMonthly : 1;
  const transferUse = f.budget.transfers > 0 ? f.transferSpent / f.budget.transfers : 0;
  if (wageUse < 0.95 && transferUse < 0.9 && f.cash >= 0) return null;
  const tight = f.cash < 0 || wageUse > 1.02;
  return {
    id: 'budget', kind: 'budget', topic: 'prudence', owner: 'DAF', fallback: tight ? 'tighten' : 'keep', postponed: 0,
    title: 'Budget et masse salariale',
    context: `Masse salariale des joueurs : ${formatEuros(bill)} par mois pour ${formatEuros(f.budget.wagesMonthly)} votés (${pct(wageUse)}). Transferts : ${formatEuros(f.transferSpent)} dépensés sur ${formatEuros(f.budget.transfers)}. Trésorerie : ${formatEuros(f.cash)}.`,
    options: [
      { id: 'tighten', label: 'Geler les transferts', effect: 'Le budget transferts est ramené à ce qui est déjà dépensé.' },
      { id: 'keep', label: 'Maintenir le budget voté', effect: 'Rien ne change.' },
      { id: 'extend', label: 'Rallonger la masse salariale de 10 %', effect: `Plafond porté à ${formatEuros(cents(Math.round(f.budget.wagesMonthly * 1.1)))} par mois.` },
    ],
    positions: [
      { agent: 'DAF', name: nameOfStaff(c, 'DAF'), optionId: tight ? 'tighten' : 'keep', reason: tight ? `la trésorerie (${formatEuros(f.cash)}) ne permet pas plus` : 'le budget voté tient encore' },
      { agent: 'COACH', name: nameOfStaff(c, 'COACH'), optionId: 'extend', reason: 'il veut garder de quoi compléter l’effectif' },
      { agent: 'DS', name: nameOfStaff(c, 'DS'), optionId: wageUse > 1 ? 'extend' : 'keep', reason: wageUse > 1 ? 'les contrats signés dépassent déjà le plafond' : 'il peut travailler dans ce cadre' },
    ],
  };
}

function tensionItem(c: Career): BoardItem | null {
  if (!staffOf(c, 'DS') || !staffOf(c, 'COACH')) return null;
  const tie = tieOf(c, 'DS', 'COACH');
  if (tie >= 40) return null;
  return {
    id: 'tension', kind: 'tension', topic: 'spend', owner: 'DS', fallback: 'mediate', postponed: 0,
    title: 'Désaccord entre le DS et l’entraîneur',
    context: `Leur entente est tombée à ${tie}/100. Le vestiaire commence à le sentir.`,
    options: [
      { id: 'ds', label: 'Donner raison au DS', effect: 'Le DS garde la main sur l’effectif ; l’entraîneur le prend mal.' },
      { id: 'coach', label: 'Donner raison à l’entraîneur', effect: 'L’entraîneur obtient ce qu’il demande ; le DS se sent désavoué.' },
      { id: 'mediate', label: 'Les réunir et trancher ensemble', effect: 'Un créneau d’agenda de plus ; leur entente remonte nettement.' },
    ],
    positions: [
      { agent: 'DS', name: nameOfStaff(c, 'DS'), optionId: 'ds', reason: 'la politique de recrutement est son domaine' },
      { agent: 'COACH', name: nameOfStaff(c, 'COACH'), optionId: 'coach', reason: 'c’est lui qui aligne l’équipe le week-end' },
    ],
  };
}

function contractItem(c: Career): BoardItem | null {
  const today = c.world.currentDate;
  for (const role of ['COACH', 'DS'] as const) {
    const s = staffOf(c, role);
    if (!s?.contractEnd || s.contractEnd < today || s.contractEnd > addDays(today, 240)) continue;
    if (pendingProposals(c).some((p) => p.kind === 'staff-renewal' && p.subjectStaffId === s.id)) continue;
    const name = `${s.firstName} ${s.lastName}`;
    return {
      id: `contract-${role}`, kind: 'contract', topic: 'invest', owner: 'DAF', fallback: 'wait', postponed: 0,
      title: `Contrat de ${name}`,
      context: `${role === 'COACH' ? 'L’entraîneur' : 'Le directeur sportif'} est en fin de contrat le ${s.contractEnd.split('-').reverse().join('/')}. Relation avec vous : ${s.relation}/100.`,
      options: [
        { id: 'renew', label: 'Ouvrir la prolongation', effect: 'Le DG prépare une proposition de prolongation.' },
        { id: 'wait', label: 'Attendre les résultats', effect: 'Décision reportée à plus tard ; il le remarque.' },
        { id: 'replace', label: 'Préparer sa succession', effect: 'Le marché est sondé discrètement ; s’il l’apprend, la relation s’effondre.' },
      ],
      positions: [
        { agent: role, name, optionId: 'renew', reason: 'il veut de la visibilité' },
        { agent: 'DAF', name: nameOfStaff(c, 'DAF'), optionId: 'wait', reason: 'pas d’engagement salarial avant d’y voir clair' },
      ],
    };
  }
  return null;
}

function objectiveItem(c: Career): BoardItem | null {
  const comp = c.season.competitions.find((x) => x.kind === 'league' && x.clubIds.includes(c.clubId));
  if (!comp) return null;
  const rows = standingsFor(c.season, comp.id);
  const me = rows.find((r) => r.clubId === c.clubId);
  if (!me || me.played < 5) return null;
  const pos = rows.indexOf(me) + 1;
  const obj = boardOf(c).objective.position;
  if (pos <= obj - 3) {
    return {
      id: 'objective', kind: 'objective', topic: 'invest', owner: 'COACH', fallback: 'keep', postponed: 0,
      title: 'Revoir l’objectif à la hausse ?',
      context: `L’équipe est ${pos}e après ${me.played} journées, l’objectif fixé est la ${obj}e place.`,
      options: [
        { id: 'raise', label: `Viser la ${Math.max(1, obj - 2)}e place`, effect: 'Objectif relevé et annoncé : engagement vérifié en fin de saison.' },
        { id: 'keep', label: 'Garder l’objectif', effect: 'Pas de pression supplémentaire sur le groupe.' },
      ],
      positions: [
        { agent: 'COACH', name: nameOfStaff(c, 'COACH'), optionId: 'keep', reason: `${me.played} journées, c’est encore tôt` },
        { agent: 'DS', name: nameOfStaff(c, 'DS'), optionId: 'raise', reason: 'l’effectif peut viser plus haut' },
      ],
    };
  }
  if (pos <= obj + 2) return null;
  return {
    id: 'objective', kind: 'objective', topic: 'prudence', owner: 'COACH', fallback: 'support', postponed: 0,
    title: 'Objectif en danger',
    context: `L’équipe est ${pos}e après ${me.played} journées, pour un objectif de ${obj}e place (${me.points} points).`,
    options: [
      { id: 'support', label: 'Soutenir l’entraîneur', effect: 'Soutien affiché : il gagne en confiance.' },
      { id: 'ultimatum', label: 'Fixer un ultimatum', effect: 'Deux victoires sur les quatre prochains matchs, sinon la question de son poste se posera.' },
      { id: 'lower', label: 'Revoir l’objectif à la baisse', effect: `Objectif ramené à la ${obj + 2}e place ; l’actionnaire n’apprécie pas.` },
    ],
    positions: [
      { agent: 'COACH', name: nameOfStaff(c, 'COACH'), optionId: 'support', reason: 'le groupe a besoin de stabilité' },
      { agent: 'DS', name: nameOfStaff(c, 'DS'), optionId: 'ultimatum', reason: `${pos - obj} places de retard, il faut une réaction` },
      { agent: 'DAF', name: nameOfStaff(c, 'DAF'), optionId: 'support', reason: 'un changement d’entraîneur coûte cher' },
    ],
  };
}

function needItem(c: Career): BoardItem | null {
  if (!isWindowOpen(c.world.currentDate)) return null;
  if (pendingProposals(c).some((p) => p.kind === 'player-shortlist')) return null;
  const need = weakestNeed(c.world, c.world.clubs[c.clubId]!);
  if (!need) return null;
  const label = POSITION_LABEL[need.position];
  return {
    id: 'need', kind: 'need', topic: 'youth', owner: 'DS', fallback: 'mandate', postponed: 0,
    title: `Renfort au poste de ${label}`,
    context: `C’est le poste le plus faible de l’effectif ; le mercato est ouvert.`,
    options: [
      { id: 'mandate', label: 'Demander un dossier au DS', effect: 'Le DS prépare une liste de candidats dans les prochains jours.' },
      { id: 'internal', label: 'Faire confiance aux jeunes du club', effect: 'Pas de recrue ; le jeune du noyau y voit un signal.' },
    ],
    positions: [
      { agent: 'DS', name: nameOfStaff(c, 'DS'), optionId: 'mandate', reason: `le niveau au poste de ${label} est insuffisant` },
      { agent: 'COACH', name: nameOfStaff(c, 'COACH'), optionId: 'mandate', reason: 'il lui faut une solution maintenant' },
      ...(agentsOf(c).agents.prospect ? [{ agent: 'prospect' as const, name: 'Le jeune du noyau', optionId: 'internal', reason: 'il attend sa chance' }] : []),
    ],
  };
}

function supportersItem(c: Career): BoardItem | null {
  const img = imageOf(c);
  const fans = Math.round((img.groups.ultras + img.groups.official + img.groups.subscribers) / 3);
  if (fans >= 45) return null;
  return {
    id: 'supporters', kind: 'supporters', topic: 'prudence', owner: 'DAF', fallback: 'ignore', postponed: 0,
    title: 'Climat avec les supporters',
    context: `Image auprès des supporters : ${fans}/100 (ultras ${Math.round(img.groups.ultras)}).`,
    options: [
      { id: 'prices', label: 'Baisser le prix des places de 10 %', effect: 'Geste visible ; moins de recette par match.' },
      { id: 'meet', label: 'Rencontrer les groupes de supporters', effect: 'Un créneau d’agenda : le rendez-vous a lieu cette semaine.' },
      { id: 'ignore', label: 'Laisser passer', effect: 'Les résultats feront le reste.' },
    ],
    positions: [
      { agent: 'DAF', name: nameOfStaff(c, 'DAF'), optionId: 'meet', reason: 'la billetterie doit rester intacte' },
    ],
  };
}

function cashItem(c: Career): BoardItem | null {
  const f = c.world.finance[c.clubId]!;
  const bill = playerWageBill(c.world, c.world.clubs[c.clubId]!);
  if (f.cash < bill * 3) return null;
  const share = cents(Math.round(f.cash * 0.1));
  return {
    id: 'cash', kind: 'cash', topic: 'invest', owner: 'DAF', fallback: 'reserve', postponed: 0,
    title: 'Affectation de la trésorerie',
    context: `Trésorerie : ${formatEuros(f.cash)}, soit ${Math.floor(f.cash / Math.max(1, bill))} mois de salaires des joueurs. Budget transferts restant : ${formatEuros(cents(Math.max(0, f.budget.transfers - f.transferSpent)))}.`,
    options: [
      { id: 'invest', label: `Verser ${formatEuros(share)} au budget transferts`, effect: 'Le DS dispose de plus de moyens au prochain mercato.' },
      { id: 'reserve', label: 'Garder la réserve', effect: 'Coussin de sécurité pour les imprévus.' },
    ],
    positions: [
      { agent: 'DAF', name: nameOfStaff(c, 'DAF'), optionId: 'reserve', reason: 'une saison sans bonne surprise peut vite coûter cher' },
      { agent: 'DS', name: nameOfStaff(c, 'DS'), optionId: 'invest', reason: 'l’argent qui dort ne marque pas de buts' },
    ],
  };
}

function prospectItem(c: Career): BoardItem | null {
  const ref = agentsOf(c).agents.prospect?.refId;
  const p = ref ? c.world.players[ref] : undefined;
  if (!p || p.clubId !== c.clubId) return null;
  const last = c.season.fixtures.filter((f) => f.result && (f.homeId === c.clubId || f.awayId === c.clubId)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  if (last.length < 4) return null;
  const minutes = last.reduce((s, f) => s + (f.result!.players.find((l) => l.playerId === p.id)?.minutes ?? 0), 0);
  if (minutes > 120) return null;
  const name = `${p.firstName} ${p.lastName}`;
  return {
    id: 'prospect', kind: 'prospect', topic: 'youth', owner: 'COACH', fallback: 'patience', postponed: 0,
    title: `Temps de jeu de ${name}`,
    context: `${name} a joué ${minutes} minutes sur les ${last.length} derniers matchs. Son entourage s’impatiente.`,
    options: [
      { id: 'push', label: 'Demander qu’il joue davantage', effect: 'Le jeune reprend confiance ; l’entraîneur n’aime pas qu’on touche à son équipe.' },
      { id: 'patience', label: 'Laisser l’entraîneur décider', effect: 'Le jeune devra attendre son heure.' },
    ],
    positions: [
      { agent: 'COACH', name: nameOfStaff(c, 'COACH'), optionId: 'patience', reason: 'c’est la compétition qui décide' },
      { agent: 'prospect', name, optionId: 'push', reason: 'il veut sa chance' },
      { agent: 'DS', name: nameOfStaff(c, 'DS'), optionId: 'push', reason: 'sa valeur grimpera s’il joue' },
    ],
  };
}

export function agendaFor(c: Career): BoardItem[] {
  const carry = boardroomOf(c).carry.splice(0);
  const fresh = [budgetItem, objectiveItem, tensionItem, contractItem, needItem, supportersItem, prospectItem, cashItem]
    .map((g) => g(c)).filter((x): x is BoardItem => !!x && !carry.some((k) => k.id === x.id));
  return [...carry, ...fresh].slice(0, 4);
}

/* ------------------------------------------------------------------ */
/* Déroulé                                                             */
/* ------------------------------------------------------------------ */

/** Tenir la réunion : un créneau d'agenda. */
export function holdMeeting(c: Career): string {
  const m = currentMeeting(c);
  if (!m) return 'Aucune réunion de direction en cours.';
  if (m.status === 'held') return 'La réunion est déjà ouverte.';
  const err = takeSlot(c, 'Réunion de direction');
  if (err) return err;
  m.status = 'held';
  return `Réunion de direction ouverte : ${m.items.length} sujet${m.items.length > 1 ? 's' : ''} à l’ordre du jour.`;
}

export type BoardAction = { kind: 'option'; optionId: string } | { kind: 'postpone' } | { kind: 'delegate' };

export function decideItem(c: Career, itemId: string, action: BoardAction): string {
  const m = currentMeeting(c);
  if (!m || m.status !== 'held') throw new Error('La réunion n’est pas ouverte');
  const it = m.items.find((x) => x.id === itemId);
  if (!it || it.decision) throw new Error('Sujet inconnu ou déjà tranché');
  let msg: string;
  if (action.kind === 'postpone') {
    it.decision = 'Reporté au mois prochain';
    it.postponed++;
    const { decision: _done, ...again } = it;
    boardroomOf(c).carry.push(again);
    react(c, it.owner, -2, `Le sujet « ${it.title} » a été reporté.`, it.topic);
    msg = `« ${it.title} » reviendra à la prochaine réunion.`;
  } else {
    const delegated = action.kind === 'delegate';
    const ownerPos = it.positions.find((p) => p.agent === it.owner)?.optionId ?? it.fallback;
    const optionId = delegated ? ownerPos : action.optionId;
    const opt = it.options.find((o) => o.id === optionId);
    if (!opt) throw new Error('Option inconnue');
    const out = apply(c, it, optionId);
    // Ceux qui défendaient l'option gagnent en confiance ; les opposants en perdent.
    for (const p of it.positions) {
      if (p.optionId === optionId) react(c, p.agent, delegated && p.agent === it.owner ? 3 : 2, `Réunion de direction : « ${opt.label} », comme il le demandait.`);
      else react(c, p.agent, -3, `Réunion de direction : « ${opt.label} » plutôt que sa position.`, it.topic);
    }
    it.decision = `${opt.label}${delegated ? ' (délégué)' : ''}`;
    msg = `${it.title} : ${opt.label}. ${out}`.trim();
  }
  audit(c, 'Réunion de direction', it.title, it.decision);
  if (m.items.every((x) => x.decision)) m.status = 'closed';
  return msg;
}

function apply(c: Career, it: BoardItem, optionId: string): string {
  const f = c.world.finance[c.clubId]!;
  switch (`${it.kind}:${optionId}`) {
    case 'budget:tighten': f.budget = { ...f.budget, transfers: f.transferSpent }; return 'Plus aucun achat avec indemnité cette saison sans nouveau vote.';
    case 'budget:extend': f.budget = { ...f.budget, wagesMonthly: cents(Math.round(f.budget.wagesMonthly * 1.1)) }; return '';
    case 'tension:ds': shiftTie(c, 'DS', 'COACH', -4); return '';
    case 'tension:coach': shiftTie(c, 'DS', 'COACH', -4); return '';
    case 'tension:mediate': {
      const err = takeSlot(c, 'Médiation DS et entraîneur');
      shiftTie(c, 'DS', 'COACH', err ? 5 : 15);
      return err ? 'Faute de créneau, le DG a fait le lien : l’effet est moindre.' : 'Rendez-vous pris à trois cette semaine.';
    }
    case 'contract-COACH:renew': case 'contract-DS:renew': case 'contract:renew': {
      const s = staffOf(c, it.id === 'contract-COACH' ? 'COACH' : 'DS');
      if (s) proposeRenewal(c, s, 'Décidé en réunion de direction.');
      return 'Une proposition de prolongation arrive sur votre bureau.';
    }
    case 'contract:replace': {
      const s = staffOf(c, it.id === 'contract-COACH' ? 'COACH' : 'DS');
      if (s) s.relation = Math.max(0, s.relation - 6);
      return '';
    }
    case 'objective:raise': {
      const b = boardOf(c);
      const target = Math.max(1, b.objective.position - 2);
      b.objective = { position: target, label: `Finir ${target}e ou mieux` };
      const comp = c.season.competitions.find((x) => x.kind === 'league' && x.clubIds.includes(c.clubId))!;
      const last = c.season.fixtures.filter((x) => x.competitionId === comp.id).map((x) => x.date).sort().at(-1) ?? addDays(c.world.currentDate, 200);
      addCommitment(c, { dueOn: addDays(last, 1), to: 'La direction', text: `Finir ${target}e ou mieux (objectif relevé en réunion)`, check: { kind: 'rank', competitionId: comp.id, position: target }, kept: { media: 2, public: 2 }, broken: { media: -2, public: -2 } });
      softConfidence(c, 1);
      return 'Objectif relevé et inscrit au registre des engagements.';
    }
    case 'objective:ultimatum':
      addCommitment(c, { dueOn: addDays(c.world.currentDate, 35), to: 'L’entraîneur', text: 'Deux victoires sur les quatre prochains matchs (ultimatum de la direction)', check: { kind: 'wins', count: 2, matches: 4 }, brokenMorale: -3, broken: { media: -1 } });
      return 'Ultimatum inscrit au registre des engagements.';
    case 'objective:lower': {
      const b = boardOf(c);
      b.objective = { position: b.objective.position + 2, label: `Finir ${b.objective.position + 2}e ou mieux` };
      react(c, 'shareholder', -2, 'L’objectif a été revu à la baisse en réunion de direction.', 'invest');
      return '';
    }
    case 'cash:invest': {
      const add = cents(Math.round(f.cash * 0.1));
      f.budget = { ...f.budget, transfers: cents(f.budget.transfers + add) };
      return `Budget transferts relevé de ${formatEuros(add)}.`;
    }
    case 'need:mandate': c.pendingDsReview = true; return 'Le DS préparera un dossier de candidats.';
    case 'supporters:prices': {
      const bnd = ticketBounds();
      const md = cents(Math.max(bnd.matchday[0], Math.round(f.prices.matchday * 0.9)));
      setTicketPrices(c, md, f.prices.seasonTicket);
      return `Place au match : ${formatEuros(md)}.`;
    }
    case 'supporters:meet':
      return activityAvailable(c, 'supporters') ?? doActivity(c, 'supporters');
    default:
      return '';
  }
}

/** Routine quotidienne : convocation le premier lundi du mois, réunion tenue par le DG si personne ne vient. */
export function boardroomDaily(c: Career): void {
  const today = c.world.currentDate;
  const st = boardroomOf(c);
  const m = st.meetings[0];
  // Échéance dépassée : le DG tranche seul ce qui reste.
  if (m && m.status !== 'closed' && today > m.deadline) {
    const absent = m.status === 'open';
    m.status = 'held';
    for (const it of m.items.filter((x) => !x.decision)) {
      const opt = it.options.find((o) => o.id === it.fallback)!;
      apply(c, it, it.fallback);
      it.decision = `${opt.label} (tranché par le DG)`;
      audit(c, 'Directeur général', it.title, it.decision);
    }
    m.status = 'closed';
    m.auto = absent;
    if (absent) {
      // Au réglage « stratège », la réunion est déléguée par choix. Ailleurs, deux absences de suite se remarquent.
      const repeat = c.involvement !== 'stratege' && !!st.meetings[1]?.auto;
      const dg = staffOf(c, 'DG');
      if (repeat && dg) dg.relation = Math.max(0, dg.relation - 3);
      postMessage(c, { kind: 'staff', title: 'Réunion de direction tenue sans vous', body: `${nameOfStaff(c, 'DG')} a tranché seul : ${m.items.map((x) => `${x.title} (${x.decision})`).join(' ; ')}.${repeat ? ` Deuxième absence de suite : ${nameOfStaff(c, 'DG')} se sent seul à la barre.` : ''}` });
    }
  }
  if (weekdayOf(today) !== 1 || Number(today.slice(8)) > 7 || !MONTHS.includes(today.slice(5, 7))) return;
  if (st.meetings[0]?.date === today) return;
  const items = agendaFor(c);
  if (!items.length) return;
  const meeting: Meeting = { id: `R${today}`, date: today, deadline: addDays(today, 3), status: 'open', items };
  st.meetings.unshift(meeting);
  st.meetings.length = Math.min(st.meetings.length, 12);
  postMessage(c, { kind: 'staff', title: 'Réunion de direction convoquée', body: `${nameOfStaff(c, 'DG')} a fixé l’ordre du jour : ${items.map((x) => x.title).join(' ; ')}. Tenez-la avant jeudi (1 créneau), sinon il tranchera seul.` });
}
