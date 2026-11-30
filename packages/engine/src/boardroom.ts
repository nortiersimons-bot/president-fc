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
 *
 * Stabilisation (lot C) :
 * - « Demander une étude » : pour les sujets chiffrables, un cabinet (ou le service concerné) rend une note à la
 *   réunion suivante. Coût en euros (estimations du jeu, à l'échelle du pays), délai d'un mois, et une incertitude
 *   levée : la note donne le chiffre qui manquait et une recommandation. Trancher dans son sens limite la
 *   vexation des opposants (la décision est étayée).
 * - Sujets venus de l'extérieur : un partenaire en fin de contrat, la commune quand la relation se dégrade, un
 *   investisseur dont l'offre attend l'avis du président.
 * - Suivi : chaque réunion rappelle les décisions de la précédente, avec le chiffre d'alors et celui d'aujourd'hui.
 * - Relations croisées : un responsable sans position propre se range derrière son allié (entente 70 ou plus) ou
 *   prend le contre-pied d'un rival (25 ou moins). Sa position compte ensuite comme les autres.
 * - Départ d'un cadre : trois désaveux en six mois, avec une relation tombée sous 45, et le DS, l'entraîneur ou le
 *   DAF donne sa démission. Préavis du travailleur selon le statut unique belge (loi du 3/7/1978, art. 37/2) :
 *   de 1 semaine (moins de 3 mois d'ancienneté) à 13 semaines (8 ans et plus). Simplification assumée : départ
 *   négocié sans indemnité, même pour un contrat à durée déterminée.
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
import { cashForecast } from './dafDesk.ts';
import { record } from './finance/ledger.ts';
import { marketWage, releaseStaff, staffRating } from './staff/staff.ts';
import { changeActor, territoryOf } from './territory.ts';
import { adviseOffer, clubValuation, pendingOffer } from './shareholding.ts';
import { roundTo, u } from './world/context.ts';
import type { IsoDate } from './world/types.ts';

export interface BoardOption { id: string; label: string; effect: string }
export interface BoardPosition { agent: AgentKind; name: string; optionId: string; reason: string }
export interface BoardItem {
  id: string;
  kind: 'budget' | 'tension' | 'contract' | 'objective' | 'need' | 'supporters' | 'cash' | 'prospect' | 'sponsor' | 'commune' | 'investor';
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
  /** Contrat de partenaire ou offre d'investisseur concerné. */
  refId?: string;
  /** Étude demandée : coût payé, puis note rendue à la réunion suivante. */
  study?: { requested: IsoDate; cost: number; text?: string; recommend?: string };
  /** Chiffre de suivi relevé au moment de la décision. */
  track?: { label: string; before: number; unit: TrackUnit };
}
export type TrackUnit = 'eur' | 'n' | 'pos';
export interface FollowUp { title: string; decision: string; label: string; before: number; now: number; unit: TrackUnit }
export interface StaffNotice { role: 'DS' | 'COACH' | 'DAF'; staffId: string; name: string; announced: IsoDate; leavesOn: IsoDate; weeks: number }
export interface Meeting {
  id: string;
  date: IsoDate;
  deadline: IsoDate;
  status: 'open' | 'held' | 'closed';
  /** Tenue par le DG seul, faute de président. */
  auto?: boolean;
  items: BoardItem[];
  /** Décisions de la réunion précédente, mesurées à l'ouverture de celle-ci. */
  followUps?: FollowUp[];
}
export interface BoardroomState {
  meetings: Meeting[];
  carry: BoardItem[];
  /** Désaveux en réunion des responsables (dates). */
  strikes?: Partial<Record<'DS' | 'COACH' | 'DAF', IsoDate[]>>;
  notices?: StaffNotice[];
}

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

function sponsorItem(c: Career): BoardItem | null {
  const f = c.world.finance[c.clubId]!;
  const today = c.world.currentDate;
  // Les partenaires de paris sont exclus : la prolongation anticipée buterait sur l'interdiction de 2028.
  const p = (f.partners ?? []).filter((x) => !x.gamblingLinked && x.end > today && x.end <= addDays(today, 150)).sort((a, b) => b.annual - a.annual)[0];
  if (!p) return null;
  const who = p.partner ?? `Le partenaire ${p.sector.toLowerCase()}`;
  const end = p.end.split('-').reverse().join('/');
  return {
    id: `sponsor-${p.id}`, kind: 'sponsor', topic: 'prudence', owner: 'DAF', fallback: 'market', postponed: 0, refId: p.id,
    title: `Fin de contrat : ${who}`,
    context: `${who} (${p.sector.toLowerCase()}) verse ${formatEuros(p.annual)} par an jusqu’au ${end}. Il demande s’il faut déjà parler de la suite.`,
    options: [
      { id: 'early', label: 'Prolonger d’un an aux mêmes conditions', effect: `Contrat porté au 30/06/${Number(p.end.slice(0, 4)) + 1}, même montant.` },
      { id: 'market', label: 'Laisser courir et retourner sur le marché', effect: 'Le contrat va à son terme ; le montant suivant dépendra des résultats.' },
    ],
    positions: [
      { agent: 'DAF', name: nameOfStaff(c, 'DAF'), optionId: 'early', reason: 'un revenu garanti vaut mieux qu’un pari' },
      ...(agentsOf(c).agents.shareholder ? [{ agent: 'shareholder' as const, name: 'L’actionnaire de référence', optionId: 'market', reason: 'le club vaut plus que ce contrat' }] : []),
    ],
  };
}

function communeItem(c: Career): BoardItem | null {
  const t = territoryOf(c);
  const rel = Math.round(t.relations.commune);
  if (rel >= 45) return null;
  const mayor = t.contacts?.commune?.name ?? 'Le bourgmestre';
  const gift = roundTo(u(15_000), 1_000);
  return {
    id: 'commune', kind: 'commune', topic: 'invest', owner: 'DAF', fallback: 'wait', postponed: 0,
    title: 'Relation avec la commune',
    context: `Relation avec la commune : ${rel}/100. ${mayor} se plaint de ne pas être consulté sur la vie du club.`,
    options: [
      { id: 'meet', label: 'Recevoir le bourgmestre', effect: 'Un créneau d’agenda ; la relation remonte.' },
      { id: 'gesture', label: 'Financer une action locale', effect: `${formatEuros(cents(gift * 100))} pour une action de la ville ; la relation remonte nettement.` },
      { id: 'wait', label: 'Ne pas répondre', effect: 'La relation se tend encore un peu.' },
    ],
    positions: [
      { agent: 'DAF', name: nameOfStaff(c, 'DAF'), optionId: 'meet', reason: 'un rendez-vous ne coûte rien' },
    ],
  };
}

function investorItem(c: Career): BoardItem | null {
  const o = pendingOffer(c);
  if (!o || o.advice !== 'none') return null;
  const f = c.world.finance[c.clubId]!;
  const bill = playerWageBill(c.world, c.world.clubs[c.clubId]!);
  const fresh = o.kind === 'minoritaire';
  const amount = formatEuros(cents(Math.round(o.euros) * 100));
  return {
    id: `investor-${o.id}`, kind: 'investor', topic: 'invest', owner: 'DAF', fallback: 'none', postponed: 0, refId: o.id,
    title: fresh ? 'Entrée d’un investisseur au capital' : 'Offre de rachat du club',
    context: `${fresh ? `${amount} d’argent frais pour ${o.stake} % du capital` : `${amount} pour ${o.stake} % des actions`}. L’actionnaire décidera le ${o.decisionDate.split('-').reverse().join('/')} et attend votre avis.`,
    options: [
      { id: 'for', label: 'Recommander l’offre', effect: 'Votre avis favorable pèse dans la décision de l’actionnaire.' },
      { id: 'against', label: 'Recommander de refuser', effect: 'Votre avis défavorable pèse dans la décision de l’actionnaire.' },
      { id: 'none', label: 'Ne pas donner d’avis', effect: 'L’actionnaire décide seul.' },
    ],
    positions: [
      { agent: 'DAF', name: nameOfStaff(c, 'DAF'), optionId: fresh && f.cash < bill * 3 ? 'for' : 'none', reason: fresh && f.cash < bill * 3 ? 'la trésorerie a besoin d’argent frais' : 'c’est à l’actionnaire de juger' },
      { agent: 'DS', name: nameOfStaff(c, 'DS'), optionId: fresh ? 'for' : 'none', reason: fresh ? 'de l’argent frais, c’est de quoi renforcer l’effectif' : 'il attend de savoir qui décidera' },
    ],
  };
}

const GENERATORS = [budgetItem, objectiveItem, tensionItem, contractItem, needItem, supportersItem, prospectItem, cashItem, sponsorItem, communeItem, investorItem];

/* ------------------------------------------------------------------ */
/* Relations croisées                                                   */
/* ------------------------------------------------------------------ */

/** Un responsable sans position propre se range derrière un allié, ou prend le contre-pied d'un rival. */
function weighTies(c: Career, it: BoardItem): BoardItem {
  for (const x of ['DS', 'COACH', 'DAF'] as const) {
    if (!staffOf(c, x) || it.positions.some((p) => p.agent === x)) continue;
    const others = it.positions.filter((p) => ['DS', 'COACH', 'DAF'].includes(p.agent));
    if (!others.length) continue;
    const ranked = others.map((p) => ({ p, tie: tieOf(c, x, p.agent) })).sort((a, b) => b.tie - a.tie);
    const ally = ranked[0]!, rival = ranked.at(-1)!;
    if (ally.tie >= 70) it.positions.push({ agent: x, name: nameOfStaff(c, x), optionId: ally.p.optionId, reason: `il se range derrière ${ally.p.name} (entente ${ally.tie}/100)` });
    else if (rival.tie <= 25) {
      const other = it.options.find((o) => o.id !== rival.p.optionId);
      if (other) it.positions.push({ agent: x, name: nameOfStaff(c, x), optionId: other.id, reason: `par défiance envers ${rival.p.name} (entente ${rival.tie}/100)` });
    }
  }
  return it;
}

/* ------------------------------------------------------------------ */
/* Études                                                               */
/* ------------------------------------------------------------------ */

/** Coût d'une étude, en euros du modèle (estimations du jeu : cabinet externe ou service du club). */
const STUDY_COST: Partial<Record<BoardItem['kind'], number>> = { budget: 6_000, cash: 6_000, objective: 3_000, contract: 5_000, sponsor: 4_000, investor: 12_000 };
const STUDY_BY: Partial<Record<BoardItem['kind'], string>> = {
  budget: 'Le cabinet de conseil financier', cash: 'Le cabinet de conseil financier', objective: 'La cellule d’analyse de la performance',
  contract: 'Le chasseur de têtes consulté', sponsor: 'L’étude de marché du service commercial', investor: 'L’évaluation indépendante',
};

/** Coût d'une étude pour ce sujet (euros), ou null si le sujet ne s'y prête pas (ou plus). */
export function studyCost(c: Career, it: BoardItem): number | null {
  const base = STUDY_COST[it.kind];
  if (!base || it.study) return null;
  if (it.kind === 'investor') {
    const o = pendingOffer(c);
    // La note arrive dans un mois : trop tard si l'actionnaire décide avant.
    if (!o || o.decisionDate <= addDays(c.world.currentDate, 31)) return null;
  }
  return roundTo(u(base), 500);
}

function leagueRows(c: Career) {
  const comp = c.season.competitions.find((x) => x.kind === 'league' && x.clubIds.includes(c.clubId));
  return comp ? { comp, rows: standingsFor(c.season, comp.id) } : null;
}

/** Note rendue par l'étude : le chiffre qui manquait et une recommandation, calculés à la date de la note. */
export function studyFindings(c: Career, it: BoardItem): { text: string; recommend: string } {
  const by = STUDY_BY[it.kind] ?? 'L’étude';
  const f = c.world.finance[c.clubId]!;
  const bill = playerWageBill(c.world, c.world.clubs[c.clubId]!);
  switch (it.kind) {
    case 'budget': case 'cash': {
      const fc = cashForecast(c, 6);
      const low = fc.low;
      const text = `${by} prévoit un point bas de trésorerie de ${formatEuros(low.end)} en ${low.label}, selon le calendrier des recettes et des charges.`;
      if (it.kind === 'budget') return { text, recommend: low.end < 0 ? 'tighten' : 'keep' };
      return { text: `${text} Coussin jugé prudent : ${formatEuros(cents(bill * 3))} (trois mois de salaires).`, recommend: low.end > bill * 3 ? 'invest' : 'reserve' };
    }
    case 'objective': {
      const lr = leagueRows(c);
      if (!lr) return { text: `${by} n’a pas assez de matchs pour conclure.`, recommend: it.fallback };
      const n = lr.rows.length;
      const games = (n - 1) * Math.max(1, Math.round(c.season.fixtures.filter((x) => x.competitionId === lr.comp.id).length / ((n * (n - 1)) / 2)));
      const proj = lr.rows.map((r) => ({ id: r.clubId, pts: r.played ? Math.round((r.points / r.played) * games) : 0 })).sort((a, b) => b.pts - a.pts);
      const mine = proj.findIndex((r) => r.id === c.clubId) + 1;
      const myPts = proj[mine - 1]!.pts;
      const obj = boardOf(c).objective.position;
      const text = `${by} projette ${myPts} points en fin de saison au rythme actuel, soit la ${mine}e place ; la ${obj}e place en demanderait environ ${proj[obj - 1]?.pts ?? myPts}.`;
      if (it.options.some((o) => o.id === 'raise')) return { text, recommend: mine <= Math.max(1, obj - 2) ? 'raise' : 'keep' };
      return { text, recommend: mine <= obj + 1 ? 'support' : mine <= obj + 4 ? 'ultimatum' : 'lower' };
    }
    case 'contract': {
      const s = staffOf(c, it.id === 'contract-COACH' ? 'COACH' : 'DS');
      if (!s) return { text: `${by} : le poste est déjà vacant.`, recommend: 'wait' };
      const market = marketWage(s.role, c.world.clubs[c.clubId]!.reputation, staffRating(s));
      const text = `${by} estime qu’un remplaçant du même niveau coûterait environ ${formatEuros(market)} par mois (salaire actuel : ${formatEuros(s.wageMonthly)}).`;
      return { text, recommend: s.wageMonthly <= market * 1.1 && s.relation >= 40 ? 'renew' : 'wait' };
    }
    case 'sponsor': {
      const p = (f.partners ?? []).find((x) => x.id === it.refId);
      const lr = leagueRows(c);
      const pos = lr ? lr.rows.findIndex((r) => r.clubId === c.clubId) + 1 : boardOf(c).objective.position;
      const img = imageOf(c);
      const factor = Math.max(0.85, Math.min(1.15, 1 + (boardOf(c).objective.position - pos) * 0.02 + (img.sponsors - 60) * 0.002));
      const now = p?.annual ?? 0;
      return { text: `${by} : au vu des résultats et de l’image, le marché paierait environ ${formatEuros(cents(Math.round(now * factor)))} par an pour cet emplacement (contrat actuel : ${formatEuros(now)}).`, recommend: factor < 1 ? 'early' : 'market' };
    }
    case 'investor': {
      const o = pendingOffer(c);
      const v = clubValuation(c);
      const eur = (x: number) => formatEuros(cents(Math.round(x) * 100));
      if (!o) return { text: `${by} : l’offre n’est plus sur la table.`, recommend: 'none' };
      return { text: `${by} situe la valeur des actions entre ${eur(v.equity.low)} et ${eur(v.equity.high)} (milieu ${eur(v.equity.mid)}) ; l’offre suppose ${eur(o.impliedEquity)}.`, recommend: o.impliedEquity >= v.equity.mid ? 'for' : 'against' };
    }
    default:
      return { text: `${by} n’apporte rien de neuf.`, recommend: it.fallback };
  }
}

/* ------------------------------------------------------------------ */
/* Suivi                                                                */
/* ------------------------------------------------------------------ */

/** Chiffre que l'on suivra pour juger la décision à la réunion suivante. */
export function trackOf(c: Career, it: BoardItem): { label: string; value: number; unit: TrackUnit } | null {
  const f = c.world.finance[c.clubId]!;
  switch (it.kind) {
    case 'budget': case 'cash': return { label: 'Trésorerie', value: f.cash, unit: 'eur' };
    case 'tension': return { label: 'Entente DS et entraîneur', value: tieOf(c, 'DS', 'COACH'), unit: 'n' };
    case 'objective': { const lr = leagueRows(c); return lr ? { label: 'Classement', value: lr.rows.findIndex((r) => r.clubId === c.clubId) + 1, unit: 'pos' } : null; }
    case 'contract': { const s = staffOf(c, it.id === 'contract-COACH' ? 'COACH' : 'DS'); return s ? { label: `Relation avec ${s.firstName} ${s.lastName}`, value: s.relation, unit: 'n' } : null; }
    case 'supporters': { const g = imageOf(c).groups; return { label: 'Image auprès des supporters', value: Math.round((g.ultras + g.official + g.subscribers) / 3), unit: 'n' }; }
    case 'prospect': { const a = agentsOf(c).agents.prospect; return a ? { label: 'Confiance du jeune dans le projet', value: Math.round(a.trust ?? 50), unit: 'n' } : null; }
    case 'commune': return { label: 'Relation avec la commune', value: Math.round(territoryOf(c).relations.commune), unit: 'n' };
    case 'sponsor': { const p = (f.partners ?? []).find((x) => x.id === it.refId); return p ? { label: 'Contrat du partenaire', value: p.annual, unit: 'eur' } : null; }
    default: return null;
  }
}

function followUpsFor(c: Career, prev: Meeting | undefined): FollowUp[] {
  if (!prev) return [];
  return prev.items.filter((it) => it.decision && it.track).map((it) => {
    const now = trackOf(c, it);
    return { title: it.title, decision: it.decision!, label: it.track!.label, before: it.track!.before, now: now?.value ?? it.track!.before, unit: it.track!.unit };
  });
}

export function agendaFor(c: Career): BoardItem[] {
  const carry = boardroomOf(c).carry.splice(0);
  const built = GENERATORS.map((g) => g(c)).filter((x): x is BoardItem => !!x);
  // Un sujet reporté revient avec ses chiffres du jour ; son historique (reports, étude) est conservé.
  const again = carry.map((k) => {
    const now = built.find((x) => x.id === k.id);
    const it: BoardItem = now ? { ...now, postponed: k.postponed, ...(k.study ? { study: { ...k.study } } : {}) } : k;
    if (it.study && !it.study.text) Object.assign(it.study, studyFindings(c, it));
    return it;
  });
  const fresh = built.filter((x) => !again.some((k) => k.id === x.id));
  return [...again, ...fresh].slice(0, 4).map((it) => weighTies(c, it));
}

/** Préavis du travailleur qui démissionne (statut unique, en semaines) selon l'ancienneté en mois. */
export function resignationNoticeWeeks(months: number): number {
  const table: [number, number][] = [[3, 1], [6, 2], [12, 3], [18, 4], [24, 5], [48, 6], [60, 7], [72, 9], [84, 10], [96, 12]];
  for (const [upTo, w] of table) if (months < upTo) return w;
  return 13;
}

function monthsBetween(a: IsoDate, b: IsoDate): number {
  return Math.max(0, (Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / (30.44 * 86_400_000));
}

/** Désaveu d'un responsable en réunion : au troisième en six mois, s'il ne vous fait plus confiance, il démissionne. */
function strike(c: Career, role: 'DS' | 'COACH' | 'DAF'): void {
  const st = boardroomOf(c);
  const today = c.world.currentDate;
  st.strikes ??= {};
  const list = (st.strikes[role] ?? []).filter((d) => d > addDays(today, -183));
  list.push(today);
  st.strikes[role] = list;
  const s = staffOf(c, role);
  st.notices ??= [];
  if (!s || list.length < 3 || s.relation >= 45 || st.notices.some((n) => n.staffId === s.id)) return;
  const weeks = resignationNoticeWeeks(monthsBetween(s.joinedOn ?? today, today));
  const n: StaffNotice = { role, staffId: s.id, name: `${s.firstName} ${s.lastName}`, announced: today, leavesOn: addDays(today, weeks * 7), weeks };
  st.notices.push(n);
  st.strikes[role] = [];
  audit(c, n.name, 'Démission', `Préavis de ${weeks} semaine${weeks > 1 ? 's' : ''}, départ le ${n.leavesOn.split('-').reverse().join('/')}`);
  postMessage(c, {
    kind: 'staff',
    title: `${n.name} donne sa démission`,
    body: `Désavoué trois fois en réunion de direction en six mois (relation avec vous : ${s.relation}/100), ${n.name} quitte le club. Préavis légal de ${weeks} semaine${weeks > 1 ? 's' : ''} selon son ancienneté : départ le ${n.leavesOn.split('-').reverse().join('/')}. Le directeur général préparera une liste de candidats dès que le poste sera vacant.`,
  });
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

export type BoardAction = { kind: 'option'; optionId: string } | { kind: 'postpone' } | { kind: 'delegate' } | { kind: 'study' };

export function decideItem(c: Career, itemId: string, action: BoardAction): string {
  const m = currentMeeting(c);
  if (!m || m.status !== 'held') throw new Error('La réunion n’est pas ouverte');
  const it = m.items.find((x) => x.id === itemId);
  if (!it || it.decision) throw new Error('Sujet inconnu ou déjà tranché');
  let msg: string;
  if (action.kind === 'study') {
    const cost = studyCost(c, it);
    if (cost === null) throw new Error('Pas d’étude possible sur ce sujet');
    record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(-cost * 100), pnl: cents(-cost * 100), label: `Étude demandée en réunion de direction : ${it.title}` });
    it.decision = `Étude demandée (${formatEuros(cents(cost * 100))})`;
    const { decision: _done, ...again } = it;
    boardroomOf(c).carry.push({ ...again, study: { requested: c.world.currentDate, cost } });
    msg = `${STUDY_BY[it.kind] ?? 'L’étude'} rendra sa note à la prochaine réunion (${formatEuros(cents(cost * 100))}).`;
  } else if (action.kind === 'postpone') {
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
    const t = trackOf(c, it);
    if (t) it.track = { label: t.label, before: t.value, unit: t.unit };
    const out = apply(c, it, optionId);
    // Ceux qui défendaient l'option gagnent en confiance ; les opposants en perdent, moins si la décision suit l'étude.
    const backed = it.study?.recommend === optionId;
    for (const p of it.positions) {
      if (p.optionId === optionId) react(c, p.agent, delegated && p.agent === it.owner ? 3 : 2, `Réunion de direction : « ${opt.label} », comme il le demandait.`);
      else {
        react(c, p.agent, backed ? -1 : -3, `Réunion de direction : « ${opt.label} » plutôt que sa position${backed ? ' (décision appuyée par l’étude)' : ''}.`, it.topic);
        if (!backed && !delegated && (p.agent === 'DS' || p.agent === 'COACH' || p.agent === 'DAF')) strike(c, p.agent);
      }
    }
    it.decision = `${opt.label}${delegated ? ' (délégué)' : ''}${backed ? ' (selon l’étude)' : ''}`;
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
    case 'sponsor:early': {
      const p = (f.partners ?? []).find((x) => x.id === it.refId);
      if (!p) return 'Le contrat n’existe plus.';
      p.end = `${Number(p.end.slice(0, 4)) + 1}${p.end.slice(4)}`;
      return `Contrat prolongé jusqu’au ${p.end.split('-').reverse().join('/')}.`;
    }
    case 'commune:meet': {
      const err = takeSlot(c, 'Rendez-vous avec le bourgmestre');
      changeActor(c, 'commune', err ? 2 : 6, err ? 'Rendez-vous promis, mais reporté faute de temps' : 'Reçu par le président du club');
      return err ? 'Faute de créneau, le DG a appelé le bourgmestre : l’effet est moindre.' : 'Rendez-vous pris cette semaine.';
    }
    case 'commune:gesture': {
      const gift = roundTo(u(15_000), 1_000);
      record(c.world, c.clubId, { date: c.world.currentDate, category: 'operations', cash: cents(-gift * 100), pnl: cents(-gift * 100), label: 'Action locale financée avec la commune' });
      changeActor(c, 'commune', 9, 'Le club finance une action de la ville');
      return `${formatEuros(cents(gift * 100))} versés pour une action de la ville.`;
    }
    case 'commune:wait':
      changeActor(c, 'commune', -2, 'Pas de réponse du club');
      return '';
    case 'investor:for': case 'investor:against': {
      const o = pendingOffer(c);
      return o && o.id === it.refId ? adviseOffer(c, o.id, optionId as 'for' | 'against') : 'L’offre n’est plus sur la table.';
    }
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
      // Le DG suit la note de l'étude quand il y en a une, sinon la position par défaut.
      const pick = it.study?.recommend && it.options.some((o) => o.id === it.study!.recommend) ? it.study.recommend : it.fallback;
      const opt = it.options.find((o) => o.id === pick)!;
      const t = trackOf(c, it);
      if (t) it.track = { label: t.label, before: t.value, unit: t.unit };
      apply(c, it, pick);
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
  // Démissions : le responsable part à la fin de son préavis (s'il est toujours en poste).
  for (const n of st.notices ?? []) {
    if (today < n.leavesOn) continue;
    const s = staffOf(c, n.role);
    if (s?.id === n.staffId) {
      releaseStaff(c.world, c.world.clubs[c.clubId]!, n.role);
      audit(c, n.name, 'Départ', 'Fin du préavis de démission');
      postMessage(c, { kind: 'staff', title: `${n.name} a quitté le club`, body: `Son préavis est terminé. Le poste est vacant ; une liste de candidats arrive.` });
    }
  }
  if (st.notices) st.notices = st.notices.filter((n) => today < n.leavesOn);
  if (weekdayOf(today) !== 1 || Number(today.slice(8)) > 7 || !MONTHS.includes(today.slice(5, 7))) return;
  if (st.meetings[0]?.date === today) return;
  const items = agendaFor(c);
  if (!items.length) return;
  const followUps = followUpsFor(c, st.meetings[0]);
  const meeting: Meeting = { id: `R${today}`, date: today, deadline: addDays(today, 3), status: 'open', items, ...(followUps.length ? { followUps } : {}) };
  st.meetings.unshift(meeting);
  st.meetings.length = Math.min(st.meetings.length, 12);
  postMessage(c, { kind: 'staff', title: 'Réunion de direction convoquée', body: `${nameOfStaff(c, 'DG')} a fixé l’ordre du jour : ${items.map((x) => x.title).join(' ; ')}. Tenez-la avant jeudi (1 créneau), sinon il tranchera seul.` });
}
