/**
 * L'actionnaire de référence du club du joueur. Le joueur est le président nommé par cet actionnaire :
 * l'actionnaire fixe l'objectif, décide des apports demandés et peut mettre fin au mandat.
 *
 * Ce qui vient du réel : le nom et le type de l'actionnaire (world/owners.ts, sources datées), les
 * apports publiés, le résultat publié du club, et le fait que les propriétaires belges comblent les
 * pertes (200 M€ d'apports en 2025 pour une perte nette de 70,6 M€, Sporza 11/02/2026).
 * Ce qui est une règle du jeu, faute de donnée publique : l'enveloppe annuelle, la confiance de
 * l'actionnaire (0 à 100) et ses seuils de décision.
 */
import { roundTo, step } from './world/context.ts';
import { cents, formatEuros, type Cents } from './money.ts';
import { postMessage } from './inbox.ts';
import { record, balanceSheet, overdueDebts, overdraftTolerance, totalBy } from './finance/ledger.ts';
import { leagueSituation } from './competition/season.ts';
import { leagueRulesFor } from './competition/rules.ts';
import { ownerOf, type Owner } from './world/owners.ts';
import { aiCashForecast, aiEnvelopeLeft, envelopeFor } from './finance/ownerFunding.ts';
import { playerAbility } from './world/positions.ts';
import { requiredEquity } from './licence.ts';
import { controlLevel, isOwnerMode, ownerFinanceAlert } from './owner.ts';
import type { Career } from './career.ts';
import { journalRecord, simOf } from './sim/core.ts';
import type { IsoDate, World } from './world/types.ts';

export type FundingPurpose = 'dettes' | 'fonds-propres' | 'recrutement' | 'saison';

export interface FundingRequest {
  date: IsoDate;
  purpose: FundingPurpose;
  euros: number;
  granted: number;
  answer: string;
}

export interface BoardState {
  owner: Owner | null;
  /** Nom à afficher : l'actionnaire connu, ou « les actionnaires » si l'actionnariat n'est pas publié. */
  ownerLabel: string;
  confidence: number;
  /** Enveloppe d'apports que l'actionnaire est prêt à consentir sur la saison (estimation). */
  envelopeEuros: number;
  /** Méthode de l'estimation de l'enveloppe, affichée au joueur. */
  envelopeBasis: string;
  grantedThisSeason: number;
  year: number;
  /**
   * Reprise 0.67 (lot 1) : ambition de l'actionnaire, en rangs. L'objectif vise ce nombre de rangs au-dessus de la
   * valeur de l'effectif (club historique, ambitieux, riche sous pression). Absent : 0.
   */
  ambition?: number;
  /**
   * Première saison COMPLÈTE du mandat : celle qui commence au premier 1er juillet passé en fonction (reprise 0.67,
   * lot 6). Un président arrivé en cours de saison n'est pas jugé sur cette saison entamée. Remise à zéro quand un
   * nouveau propriétaire confirme le président. Les sauvegardes d'avant 0.67 la reçoivent au chargement (première
   * saison de la carrière).
   */
  since?: number;
  objective: { position: number; label: string };
  warned: boolean;
  requests: FundingRequest[];
  /** Effet cumulé des gestes de bureau (rendez-vous, dilemmes, avis) sur la confiance ce mois-ci. */
  soft?: { month: string; sum: number };
}

/** Les gestes de bureau ne pèsent pas plus que ±2 points de confiance par mois : les résultats et les finances décident. */
export const SOFT_CONFIDENCE_CAP = 2;
export const SOFT_CONFIDENCE_CEILING = 70;

/** Applique l'effet d'un geste (rendez-vous, dilemme, avis) sur la confiance, dans la limite mensuelle. Renvoie l'effet réel. */
export function softConfidence(c: Career, delta: number): number {
  const b = boardOf(c);
  const month = c.world.currentDate.slice(0, 7);
  if (!b.soft || b.soft.month !== month) b.soft = { month, sum: 0 };
  const next = Math.max(-SOFT_CONFIDENCE_CAP, Math.min(SOFT_CONFIDENCE_CAP, b.soft.sum + delta));
  let applied = Math.round(next - b.soft.sum);
  // Les gestes entretiennent la relation ; seule la réussite du club porte la confiance au-delà de 70.
  if (applied > 0) applied = Math.min(applied, Math.max(0, SOFT_CONFIDENCE_CEILING - b.confidence));
  b.soft.sum += applied;
  b.confidence = clamp(b.confidence + applied);
  return applied;
}

/** Seuils de confiance (règles du jeu). */
export const BOARD_RULES = {
  start: 60,
  dismissal: 15,
  warning: 30,
  /** Confiance minimale pour un apport destiné à des dettes échues ou aux fonds propres. */
  rescue: 25,
  /** Confiance minimale pour un apport destiné au recrutement. */
  investment: 55,
} as const;

const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)));

/** Enveloppe annuelle de l'actionnaire du club du joueur (même règle que pour les clubs de l'ordinateur). */
export function fundingEnvelope(c: Career): { euros: number; basis: string } {
  return envelopeFor(c.world.clubs[c.clubId]!);
}

/** Libellé affiché de l'actionnaire : jamais le nom réel (le réel calibre l'enveloppe, il ne s'affiche pas). */
export function genericOwnerLabel(owner: { kind: string } | null | undefined): string {
  if (!owner) return 'le conseil d’administration';
  return owner.kind === 'association' ? 'le conseil d’administration' : 'l’actionnaire principal';
}

export function boardOf(c: Career): BoardState {
  if (c.board) { c.board.ownerLabel = genericOwnerLabel(c.board.owner); return c.board; }
  const club = c.world.clubs[c.clubId]!;
  const owner = ownerOf(c.clubId, club.reserveOf);
  const env = fundingEnvelope(c);
  c.board = {
    owner,
    ownerLabel: genericOwnerLabel(owner),
    confidence: BOARD_RULES.start,
    envelopeEuros: env.euros,
    envelopeBasis: env.basis,
    grantedThisSeason: 0,
    year: c.season.year,
    since: firstFullSeason(c.world.currentDate),
    objective: objectiveFor(c),
    warned: false,
    requests: [],
  };
  return c.board;
}

/**
 * Rang que vaut l'effectif dans sa division : moyenne des 14 meilleurs joueurs à leur poste. C'est ce
 * que regarde un actionnaire qui fixe un objectif, plutôt que le palmarès du club.
 */
export function squadRank(c: Career): number {
  return squadRankIn(c.world, c.clubId);
}

export function squadRankIn(world: World, clubId: string): number {
  const club = world.clubs[clubId]!;
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const strength = (id: string) => {
    const lv = world.clubs[id]!.playerIds.map((p) => playerAbility(world.players[p]!)).sort((a, b) => b - a).slice(0, 14);
    return lv.reduce((a, b) => a + b, 0) / Math.max(1, lv.length);
  };
  const sorted = [...div.clubIds].map((id) => [id, strength(id)] as const).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return sorted.findIndex(([id]) => id === clubId) + 1;
}

/** Objectif de l'actionnaire : la tranche de classement que vaut l'effectif, avec le rang minimal à atteindre. */
export function objectiveFor(c: Career): { position: number; label: string } {
  const club = c.world.clubs[c.clubId]!;
  const div = c.world.divisions.find((d) => d.id === club.divisionId)!;
  const size = div.clubIds.length;
  const pushed = squadRank(c) - (c.board?.ambition ?? 0);
  // Favori dont l'actionnaire exige plus que sa valeur : le titre, ou au pire la deuxième place.
  if (pushed <= 0) return { position: Math.max(1, 3 + pushed), label: div.level === 1 ? 'Gagner le titre' : 'Monter en D1' };
  const rank = pushed;
  const half = Math.ceil(size / 2);
  if (rank <= 2) return { position: 3, label: div.level === 1 ? 'Jouer le titre' : 'Monter en D1' };
  if (rank <= 5) return { position: 6, label: div.level === 1 ? 'Finir dans le haut du classement' : 'Viser la montée' };
  if (rank <= half) return { position: half, label: 'Finir dans la première moitié' };
  const safe = size - leagueRulesFor(c.world).relegatedCount;
  if (rank <= size - 4) return { position: safe - 2, label: 'Maintien tranquille' };
  // Se maintenir = finir hors des places de relégation.
  return { position: safe, label: 'Se maintenir' };
}

export function fundingLeft(c: Career): number {
  const b = boardOf(c);
  return Math.max(0, b.envelopeEuros - b.grantedThisSeason);
}

/**
 * Trou de trésorerie prévu au 30 juin, en centimes, avant ventes de joueurs et avant l'apport de l'actionnaire :
 * trésorerie actuelle, mois restants au rythme des 90 derniers jours (recettes et charges courantes), échéances de
 * transferts déjà connues, découvert toléré par la banque. Positif : il manquera cette somme. C'est le chiffre que
 * le directeur financier met sur la table avant le mercato (lot H : les clubs belges bouclent leur saison par les
 * ventes et par l'actionnaire, pas en attendant les dettes échues).
 */
export function seasonGap(c: Career): Cents {
  const w = c.world;
  const f = w.finance[c.clubId]!;
  const june = `${Number(w.currentDate.slice(5) >= '07-01' ? w.currentDate.slice(0, 4) : Number(w.currentDate.slice(0, 4)) - 1) + 1}-06-30`;
  const due = (xs: { date: IsoDate; amount: Cents }[]) => xs.filter((i) => i.date <= june).reduce((a, i) => a + i.amount, 0);
  let forecast = aiCashForecast(w, c.clubId) - aiEnvelopeLeft(w, c.clubId) * 100 + due(f.receivables) - due(f.payables);
  // Début de partie : ni 90 jours d'écritures ni saison close. Le DAF part du dernier exercice publié (recettes
  // courantes moins charges et personnel, hors ventes de joueurs), au prorata des mois qui restent.
  const ledger = w.ledger[c.clubId] ?? [];
  const from90 = new Date(new Date(`${w.currentDate}T00:00:00Z`).getTime() - 90 * 86_400_000).toISOString().slice(0, 10);
  const a = w.clubs[c.clubId]!.accounts;
  if (a && !f.history.length && !(ledger.length && ledger[0]!.date <= from90)) {
    const months = Math.max(0, (new Date(`${june}T00:00:00Z`).getTime() - new Date(`${w.currentDate}T00:00:00Z`).getTime()) / (30.4 * 86_400_000));
    const yearly = (a.turnover ?? a.grossMargin ?? 0) - (a.turnover !== undefined ? a.goodsAndServices ?? 0 : 0) - a.personnel;
    forecast += Math.round((yearly / 12) * months * 100);
  }
  return cents(Math.max(0, Math.round(-(forecast + overdraftTolerance(f)))));
}

/** Besoin réel qui justifie un apport : dettes échues (trésorerie négative) ou fonds propres exigés. */
export function fundingNeed(c: Career): { debts: number; equity: number } {
  const f = c.world.finance[c.clubId]!;
  const club = c.world.clubs[c.clubId]!;
  const debts = Math.ceil(Math.max(overdueDebts(f), projectedShortfall(c)) / 100);
  const eq = balanceSheet(f).equity;
  const needed = requiredEquity(club, c.season.year + 1);
  const equity = eq < 0 && eq < needed ? Math.ceil((needed - eq) / 100) : 0;
  return { debts, equity };
}

const NON_RECURRING = new Set(['capital', 'uefa-prize', 'continental-prize', 'loan', 'loan-repayment', 'transfer-purchase', 'transfer-sale', 'investment', 'depreciation', 'amortization']);

/**
 * Prévision de trésorerie du directeur financier : si le mois qui vient ressemble aux 30 derniers jours
 * (salaires, recettes, charges, hors transferts et apports), de combien le découvert dépassera-t-il ce
 * que la banque tolère ? C'est ce qu'il demande à l'actionnaire avant l'échéance.
 */
export function projectedShortfall(c: Career): Cents {
  const f = c.world.finance[c.clubId]!;
  const from = addMonthsAgo(c.world.currentDate);
  const net = totalBy(c.world, c.clubId, (t) => t.date > from && !NON_RECURRING.has(t.category));
  return cents(Math.max(0, -(f.cash + Math.min(0, net)) - overdraftTolerance(f)));
}

/**
 * Le président demande un apport à l'actionnaire. La réponse dépend de l'objet de la demande, de la
 * confiance de l'actionnaire et de ce qu'il a déjà apporté cette saison.
 */
export function requestFunding(c: Career, purpose: FundingPurpose, euros: number): FundingRequest {
  if (c.phase === 'ended') throw new Error('Le mandat est terminé');
  if (isOwnerMode(c)) throw new Error('Vous êtes le propriétaire : financez le club vous-même, dans Club > Propriété.');
  if (!(euros > 0)) throw new Error('Montant invalide');
  const b = boardOf(c);
  const left = fundingLeft(c);
  const need = fundingNeed(c);
  let granted = 0;
  let answer: string;
  if (purpose === 'recrutement') {
    if (b.confidence < BOARD_RULES.investment) answer = `${cap(b.ownerLabel)} refuse : sa confiance (${b.confidence}/100) ne suffit pas pour financer des recrues.`;
    else {
      granted = Math.min(euros, roundTo(left * 0.5, 10_000));
      answer = granted > 0 ? `${cap(b.ownerLabel)} accepte d’apporter ${formatEuros(cents(granted * 100))} pour le recrutement.` : `${cap(b.ownerLabel)} a déjà épuisé l’enveloppe de la saison.`;
    }
  } else {
    const justified = purpose === 'dettes' ? need.debts : purpose === 'saison' ? Math.ceil(seasonGap(c) / 100) : need.equity;
    if (justified <= 0) answer = purpose === 'dettes' ? 'L’actionnaire ne voit pas de dettes échues à couvrir : le découvert reste dans ce que la banque tolère.' : purpose === 'saison' ? 'L’actionnaire ne voit pas de trou d’ici au 30 juin : la trésorerie prévue tient.' : 'Les fonds propres respectent déjà la trajectoire exigée par la licence.';
    else if (b.confidence < BOARD_RULES.rescue) answer = `${cap(b.ownerLabel)} refuse de remettre de l’argent : sa confiance est trop basse (${b.confidence}/100).`;
    else {
      // Pour sauver la licence, l'actionnaire peut dépasser l'enveloppe si sa confiance le permet.
      // Le déficit prévu de la saison, lui, reste dans l'enveloppe votée.
      const ceiling = b.confidence >= 60 && purpose !== 'saison' ? left + b.envelopeEuros * 0.5 : left;
      granted = Math.min(euros, justified, Math.max(0, Math.floor(ceiling / step(10_000)) * step(10_000)));
      answer = granted > 0
        ? `${cap(b.ownerLabel)} apporte ${formatEuros(cents(granted * 100))} pour ${purpose === 'dettes' ? 'régler les dettes échues' : purpose === 'saison' ? 'couvrir le déficit prévu de la saison' : 'renforcer les fonds propres'}.${granted < Math.min(euros, justified) ? ' C’est moins que demandé : l’enveloppe de la saison est atteinte.' : ''}`
        : `${cap(b.ownerLabel)} a atteint l’enveloppe de la saison et refuse d’aller plus loin.`;
    }
  }
  if (granted > 0) {
    record(c.world, c.clubId, { date: c.world.currentDate, category: 'capital', cash: cents(granted * 100), pnl: cents(0), label: `Apport en capital (${purpose === 'recrutement' ? 'recrutement' : purpose === 'dettes' ? 'dettes échues' : purpose === 'saison' ? 'déficit prévu de la saison' : 'fonds propres'})` });
    // Chaque apport entame la patience de l'actionnaire, d'autant plus qu'il est gros. L'enveloppe votée en début de
    // saison était prévue (4 points pour l'enveloppe entière) ; ce qui la dépasse coûte bien plus (10 points par enveloppe).
    const within = Math.max(0, Math.min(granted, b.envelopeEuros - b.grantedThisSeason));
    b.grantedThisSeason += granted;
    b.confidence = clamp(b.confidence - (within / b.envelopeEuros) * 4 - ((granted - within) / b.envelopeEuros) * 10);
  }
  const req: FundingRequest = { date: c.world.currentDate, purpose, euros, granted, answer };
  b.requests.push(req);
  if (b.requests.length > 30) b.requests.shift();
  postMessage(c, { kind: 'info', title: granted > 0 ? `Apport accordé : ${formatEuros(cents(granted * 100))}` : 'Apport refusé', body: answer });
  return req;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Point mensuel de l'actionnaire (le 1er du mois, en saison) : classement comparé à l'objectif,
 * trésorerie, sanctions de la licence. Renvoie true si le mandat prend fin.
 */
/**
 * Le directeur financier, s'il est en poste et si le président le laisse faire (réglage par défaut),
 * demande lui-même à l'actionnaire de couvrir les dettes échues le 25 du mois, et à la mi-juin de
 * renforcer les fonds propres exigés par la licence.
 */
export function financeDirectorRequests(c: Career): void {
  if (c.autoFunding === false || c.phase === 'ended') return;
  const club = c.world.clubs[c.clubId]!;
  if (!club.staffIds.DAF) return;
  const day = c.world.currentDate.slice(5);
  const need = fundingNeed(c);
  // En mode propriétaire, le DAF alerte ; il ne prend jamais l'argent du propriétaire de lui-même.
  if (isOwnerMode(c)) { if (day.endsWith('-25') || day === '06-15') ownerFinanceAlert(c, need.debts, need.equity); return; }
  if (day.endsWith('-25') && need.debts > 0) {
    const r = requestFunding(c, 'dettes', Math.ceil(need.debts * 1.1 / step(10_000)) * step(10_000));
    // Reconstruction (lot D) : l'appel de fonds du DAF est une initiative, inscrite au journal et rattachée à la crise.
    const id = journalRecord(c, {
      kind: 'initiative', title: r.granted > 0 ? `Le directeur financier obtient ${formatEuros(cents(r.granted * 100))} de l’actionnaire pour les dettes échues` : 'Le directeur financier demande un apport : l’actionnaire refuse',
      detail: r.answer, actors: ['Directeur financier', cap(boardOf(c).ownerLabel)], causes: [], systems: ['finances', 'conseil'],
      effects: r.granted > 0 ? [{ system: 'finances', label: 'Apport en capital', delta: r.granted * 100 }] : [], certainty: 'fait', major: true, by: 'initiative',
    });
    const s = simOf(c);
    if (s.crisis && !s.crisis.causes.includes(id)) s.crisis.causes.push(id);
  }
  if (day === '06-15' && need.equity > 0) requestFunding(c, 'fonds-propres', Math.ceil(need.equity * 1.05 / step(10_000)) * step(10_000));
}

export function boardMonthly(c: Career): boolean {
  // Un propriétaire qui contrôle l'assemblée n'a pas de conseil au-dessus de lui.
  if (!presidentAccountable(c)) return false;
  const b = boardOf(c);
  const sit = leagueSituation(c.world, c.season).get(c.clubId);
  let delta = 0;
  if (sit && sit.played >= 4) {
    delta += Math.max(-2, Math.min(2, (b.objective.position - sit.position) * 0.4));
    if (inRelegationZone(c, sit.position)) delta -= 1;
  }
  // Seules les dettes échues inquiètent l'actionnaire : un découvert dans ce que la banque tolère est courant en
  // Pro League (trésorerie saisonnière, lot H).
  if (overdueDebts(c.world.finance[c.clubId]!) > 0) delta -= 3;
  const penalties = (c.season.penalties ?? []).filter((p) => p.clubId === c.clubId && p.date > addMonthsAgo(c.world.currentDate));
  // Chaque point retiré par la Commission des licences pèse sur la confiance (5 par point).
  delta -= penalties.reduce((s, p) => s + p.points, 0) * 5;
  b.confidence = clamp(b.confidence + delta);
  return checkConfidence(c, b, inGrace(c, b, false));
}

/** Saison qui commence au premier 1er juillet à partir de cette date (le jour même compte). */
export function firstFullSeason(date: IsoDate): number {
  const y = Number(date.slice(0, 4));
  return date.slice(5) <= '07-01' ? y : y + 1;
}

/** Dernière saison protégée : le président est jugé à la fin de sa deuxième saison complète. */
export function graceUntil(c: Career): number {
  const b = boardOf(c);
  b.since ??= c.season.year - c.history.length;
  return b.since + 1;
}

/**
 * Saison de grâce (choix de Simon, lot H) : un président qui arrive n'est pas démis avant la fin de sa deuxième
 * saison, sauf relégation sportive ou licence perdue. La confiance ne descend pas sous le seuil de renvoi pendant
 * ce temps ; l'avertissement reste envoyé.
 */
export function inGrace(c: Career, b: BoardState, seasonEnd: boolean): boolean {
  b.since ??= c.season.year - c.history.length;
  return seasonEnd ? c.season.year < b.since + 1 : c.season.year < b.since + 2;
}

function addMonthsAgo(d: IsoDate): IsoDate {
  const dt = new Date(`${d}T00:00:00Z`);
  dt.setUTCMonth(dt.getUTCMonth() - 1);
  return dt.toISOString().slice(0, 10);
}

/** Places de relégation de la division du club (les deux derniers, règle du championnat). */
function inRelegationZone(c: Career, position: number, previousDivision = false): boolean {
  const club = c.world.clubs[c.clubId]!;
  const prev = previousDivision ? c.history.at(-1) : undefined;
  const rows = prev ? Object.values(prev.tables).find((t) => t.some((r) => r.clubId === c.clubId)) : undefined;
  const size = rows?.length ?? c.world.divisions.find((d) => d.id === club.divisionId)!.clubIds.length;
  return position > size - leagueRulesFor(c.world).relegatedCount;
}

/**
 * Le président doit-il rendre des comptes à un actionnaire qui peut le renvoyer ? Oui s'il est nommé, ou s'il est
 * actionnaire minoritaire (reprise 0.67, lot 1) : le majoritaire contrôle l'assemblée et peut lui retirer la présidence.
 */
export function presidentAccountable(c: Career): boolean {
  return !isOwnerMode(c) || controlLevel(c.owner!) === 'minorite';
}

/** Bilan de fin de saison de l'actionnaire, puis objectif de la saison suivante. */
export function boardSeasonReview(c: Career, finalPosition: number | null, lostLicence: boolean): boolean {
  const b = boardOf(c);
  if (!presidentAccountable(c)) {
    // Propriétaire : personne ne le révoque ; l'objectif sportif reste un repère pour la saison.
    b.year = c.season.year;
    b.objective = objectiveFor(c);
    postMessage(c, { kind: 'info', title: `Objectif sportif de la saison : ${b.objective.label.toLowerCase()}`, body: `C’est ce que vaut l’effectif selon votre staff (finir ${b.objective.position}e ou mieux). Personne ne vous révoquera, mais vos supporters, vos partenaires et la valeur du club en dépendent.` });
    return false;
  }
  if (finalPosition !== null) {
    b.confidence = clamp(b.confidence + Math.max(-12, Math.min(12, (b.objective.position - finalPosition) * 2)));
    // Finir dans les places de relégation reste un échec, même évité grâce à une licence refusée ailleurs.
    if (inRelegationZone(c, finalPosition, true)) b.confidence = clamp(b.confidence - 10);
  }
  if (lostLicence) b.confidence = clamp(b.confidence - 40);
  const relegated = finalPosition !== null && inRelegationZone(c, finalPosition, true);
  const ended = checkConfidence(c, b, inGrace(c, b, true) && !relegated && !lostLicence);
  if (ended) return true;
  b.year = c.season.year;
  b.grantedThisSeason = 0;
  b.objective = objectiveFor(c);
  b.warned = false;
  postMessage(c, { kind: 'info', title: `Objectif fixé par ${b.ownerLabel} : ${b.objective.label.toLowerCase()}`, body: `Confiance de l’actionnaire : ${b.confidence}/100. Enveloppe d’apports pour la saison : ${formatEuros(cents(b.envelopeEuros * 100))}.` });
  return false;
}

function checkConfidence(c: Career, b: BoardState, grace = false): boolean {
  if (grace && b.confidence < BOARD_RULES.dismissal) b.confidence = BOARD_RULES.dismissal;
  if (b.confidence < BOARD_RULES.dismissal) {
    c.phase = 'ended';
    c.ended = { date: c.world.currentDate, reason: `${cap(b.ownerLabel)} met fin à votre mandat de président (confiance : ${b.confidence}/100).` };
    postMessage(c, { kind: 'info', title: 'Fin de mandat : l’actionnaire vous démet', body: `${c.ended.reason} Vous pouvez reprendre une sauvegarde ou commencer une nouvelle partie.` });
    return true;
  }
  if (b.confidence < BOARD_RULES.warning && !b.warned) {
    b.warned = true;
    postMessage(c, { kind: 'info', title: 'Avertissement de l’actionnaire', body: `${cap(b.ownerLabel)} s’inquiète (confiance : ${b.confidence}/100). ${grace ? 'Il vous laisse encore le temps de faire vos preuves, mais il jugera votre bilan.' : `Sous ${BOARD_RULES.dismissal}, il mettra fin à votre mandat.`}` });
  }
  return false;
}

export type { Cents };
