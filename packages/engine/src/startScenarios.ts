/**
 * Reprise 0.67 · lot 1 : scénarios de départ.
 *
 * Un scénario, c'est un club réel dans une situation réelle, avec une forme de propriété (propriétaire, associé,
 * actionnaire minoritaire), une façon d'être financé et ce qui rendra la partie exigeante. Choix de Simon (30/11) :
 * la difficulté vient du scénario seul (pas de curseur). Transformation immersive (30/11, 22 h 47) : le joueur est
 * propriétaire-président dans tous les scénarios ; le rôle « président nommé » ne sert plus qu'aux anciennes parties.
 *
 * Les clubs proposés pour chaque archétype sont déduits des données réelles déjà dans le jeu : comptes annuels
 * publiés (BNB), rang attendu, passé glorieux, classement des licences jeunes, actionnariat connu. Un club sans
 * données suffisantes n'est pas proposé pour l'archétype qui les exige. Rien n'est inventé sur la situation du club.
 */
import { academyQuality } from './academy.ts';
import { boardOf, objectiveFor, seasonGap, squadRank, squadRankIn } from './board.ts';
import { newCareer, newOwnerCareer, selectableClubs, type Career, type SelectableClub } from './career.ts';
import type { Involvement } from './involvement.ts';
import { balanceSheet, overdueDebts } from './finance/ledger.ts';
import { envelopeFor } from './finance/ownerFunding.ts';
import { playerWageBill } from './finance/setup.ts';
import { requiredEquity } from './licence.ts';
import { formatEuros, cents } from './money.ts';
import { controlLevel, isOwnerMode, ownerState, wealth, type AcquisitionRoute, type Difficulty, type WealthProfile } from './owner.ts';
import { ownerOf } from './world/owners.ts';
import type { World } from './world/types.ts';

export type StartScenarioId =
  | 'historique-declin' | 'formateur' | 'ambitieux-endette' | 'stable-a-grandir'
  | 'riche-sous-pression' | 'reconstruction' | 'consortium-familial' | 'minoritaire';

export type StartRole = 'nomme' | 'proprietaire' | 'associe' | 'minoritaire';

export interface StartScenario {
  id: StartScenarioId;
  label: string;
  /** Ce que le joueur vient faire, en une phrase. */
  pitch: string;
  role: StartRole;
  /** Comment le club est financé (texte affiché). */
  financing: string;
  /** Pour les rôles de détenteur : fortune, entrée au capital et part financée à crédit (réglage interne, non affiché). */
  owner?: { profile: WealthProfile; route: AcquisitionRoute; terms: Difficulty };
}

export const ROLE_LABEL_START: Record<StartRole, string> = {
  nomme: 'Président nommé par l’actionnaire',
  proprietaire: 'Propriétaire majoritaire',
  associe: 'Associé majoritaire d’un consortium',
  minoritaire: 'Actionnaire minoritaire et président',
};

export const START_SCENARIOS: Record<StartScenarioId, Omit<StartScenario, 'id'>> = {
  'historique-declin': {
    label: 'Club historique en déclin', role: 'proprietaire',
    pitch: 'Vous héritez d’un grand nom loin de son rang : le public attend le retour au premier plan, vos liquidités ne suivent pas.',
    financing: 'Un héritage peu liquide ; d’anciens actionnaires et des supporters gardent une part.',
    owner: { profile: 'heritier', route: 'heritage', terms: 'serre' },
  },
  formateur: {
    label: 'Petit club formateur', role: 'proprietaire',
    pitch: 'Vous rachetez un club qui vit de sa formation et de ses ventes : il faut vendre chaque saison sans s’affaiblir.',
    financing: 'Ventes de joueurs d’abord ; votre entreprise ne peut pas tout couvrir.',
    owner: { profile: 'entrepreneur', route: 'rachat', terms: 'serre' },
  },
  'ambitieux-endette': {
    label: 'Club ambitieux endetté', role: 'proprietaire',
    pitch: 'Vous reprenez des ambitions européennes et une dette lourde : intérêts, licence et échéances dictent le rythme.',
    financing: 'Votre portefeuille et la banque ; la dette reste dans le club.',
    owner: { profile: 'financier', route: 'rachat', terms: 'serre' },
  },
  'stable-a-grandir': {
    label: 'Club stable à faire grandir', role: 'proprietaire',
    pitch: 'Des comptes sains et un club à faire monter : personne ne vous renverra, mais chaque euro investi est le vôtre.',
    financing: 'Votre fortune, surtout votre entreprise : riche mais peu liquide.',
    owner: { profile: 'entrepreneur', route: 'rachat', terms: 'confortable' },
  },
  'riche-sous-pression': {
    label: 'Club riche sous pression', role: 'proprietaire',
    pitch: 'Vous rachetez un favori : une seule attente, gagner. Supporters, partenaires et valeur du club jugeront chaque saison.',
    financing: 'Une grande fortune familiale ; chaque saison manquée coûte en image et en valeur.',
    owner: { profile: 'famille', route: 'rachat', terms: 'confortable' },
  },
  reconstruction: {
    label: 'Club à reconstruire après crise', role: 'proprietaire',
    pitch: 'Vous rachetez un club aux comptes abîmés, en partie à crédit : fonds propres, licence et remboursements d’abord.',
    financing: 'Votre fortune et un crédit d’acquisition personnel à rembourser.',
    owner: { profile: 'entrepreneur', route: 'rachat', terms: 'serre' },
  },
  'consortium-familial': {
    label: 'Consortium familial', role: 'associe',
    pitch: 'Votre famille industrielle prend 51 % avec deux associés : chaque augmentation de capital se négocie.',
    financing: 'Dividendes de l’entreprise familiale ; les associés suivent, ou non.',
    owner: { profile: 'famille', route: 'consortium', terms: 'confortable' },
  },
  minoritaire: {
    label: 'Investisseur minoritaire', role: 'minoritaire',
    pitch: 'Vous entrez à 25 % et présidez le club, mais l’actionnaire majoritaire décide et peut vous retirer la présidence.',
    financing: 'Votre portefeuille, liquide ; le majoritaire tient le capital.',
    owner: { profile: 'financier', route: 'minoritaire', terms: 'confortable' },
  },
};

/** Rangs d'ambition au-dessus de la valeur de l'effectif : l'objectif sportif de référence du scénario. */
const SCENARIO_AMBITION: Partial<Record<StartScenarioId, number>> = { 'historique-declin': 3, 'ambitieux-endette': 1, 'riche-sous-pression': 2 };

export const startScenario = (id: StartScenarioId): StartScenario => ({ id, ...START_SCENARIOS[id] });

/** Indicateurs réels d'un club, tirés de ses comptes publiés (en euros). */
function realFigures(world: World, e: SelectableClub) {
  const a = e.club.accounts;
  if (!a) return null;
  const revenue = a.turnover ?? a.grossMargin ?? 0;
  const transfers = (a.otherOperatingIncome ?? 0) + (a.nonRecurringIncome ?? 0);
  const debt = a.longTermDebt + a.shortTermDebt;
  return {
    revenue, transfers, debt,
    transferShare: transfers / Math.max(1, revenue + transfers),
    debtRatio: debt / Math.max(1, revenue),
    equity: a.equity,
    netResult: a.netResult,
    previous: a.previous?.netResult,
    academy: academyQuality(world, e.club).rank ?? 99,
    envelope: envelopeFor(e.club).euros,
  };
}

/** Adéquation d'un club à un archétype (null : il ne correspond pas). Plus c'est haut, mieux il correspond. */
function fit(world: World, id: StartScenarioId, e: SelectableClub, d1Size: number): number | null {
  const level = e.divisionId === 'D1' ? 1 : 2;
  const f = realFigures(world, e);
  // Deux lectures du rang : ce que vaut l'effectif et ce que pèse le nom (réputation). Un « petit » club doit
  // l'être des deux façons ; un « grand » doit l'être des deux façons aussi.
  const sq = squadRankIn(world, e.club.id);
  const lo = Math.min(sq, e.expectedPosition), hi = Math.max(sq, e.expectedPosition);
  const pos = sq;
  switch (id) {
    case 'historique-declin':
      if (!e.club.heritage && e.scenario.id !== 'historic') return null;
      return (e.club.heritage ? 2 : 0) + (e.scenario.id === 'historic' ? 2 : 0) + (level === 2 ? 1 : 0) + e.club.reputation / 100;
    case 'formateur':
      if (!f || level !== 1 || lo < 7 || f.academy > 16 || f.transferShare < 0.35) return null;
      return f.transferShare * 2 + (17 - f.academy) / 16;
    case 'ambitieux-endette':
      if (!f || (f.debtRatio < 0.9 && e.scenario.id !== 'indebted') || pos > Math.ceil(d1Size * 0.6) || level !== 1) return null;
      return f.debtRatio + (e.scenario.id === 'indebted' ? 1 : 0);
    case 'stable-a-grandir':
      if (!f || level !== 1 || f.netResult < 0 || f.equity <= 0 || lo <= 4 || hi > d1Size - 3 || e.club.accounts!.personnel >= f.revenue) return null;
      return 1 + Math.min(1, f.equity / Math.max(1, f.revenue)) - Math.abs(pos - d1Size / 2) / d1Size - f.transferShare;
    case 'riche-sous-pression':
      if (level !== 1 || hi > 4) return null;
      return 5 - pos + (f ? Math.min(2, f.envelope / 10_000_000) : 0);
    case 'reconstruction':
      if (!f || (f.equity >= 0 && !(f.netResult < 0 && (f.previous ?? 0) < 0))) return null;
      return (f.equity < 0 ? 2 : 0) + Math.min(2, -f.netResult / Math.max(1, f.revenue)) + (level === 2 ? 0.5 : 0);
    case 'consortium-familial':
      if (level !== 1 || pos <= 4 || pos > d1Size - 2) return null;
      return 1 - Math.abs(pos - Math.round(d1Size * 0.6)) / d1Size + (f && f.netResult >= 0 ? 0.3 : 0);
    case 'minoritaire': {
      const o = ownerOf(e.club.id, e.club.reserveOf);
      if (level !== 1 || !o || o.kind === 'association' || pos > Math.ceil(d1Size * 0.7)) return null;
      return 1 + e.club.reputation / 100;
    }
  }
}

/** Clubs qui correspondent à un archétype, du plus au moins représentatif. */
export function scenarioCandidates(world: World, id: StartScenarioId, max = 6): SelectableClub[] {
  const all = selectableClubs(world);
  const d1Size = all.filter((e) => e.divisionId === 'D1').length;
  return all
    .map((e) => ({ e, s: fit(world, id, e, d1Size) }))
    .filter((x): x is { e: SelectableClub; s: number } => x.s !== null)
    .sort((a, b) => b.s - a.s || a.e.club.id.localeCompare(b.e.club.id))
    .slice(0, max)
    .map((x) => x.e);
}

/** Archétypes jouables dans ce monde (au moins un club correspond). */
export function availableScenarios(world: World): StartScenario[] {
  return (Object.keys(START_SCENARIOS) as StartScenarioId[]).filter((id) => scenarioCandidates(world, id, 1).length > 0).map(startScenario);
}

export type Pressure = 'forte' | 'moyenne' | 'faible';
export interface PreviewLine { topic: string; level: Pressure; text: string }

const eur = (euros: number) => formatEuros(cents(Math.round(euros * 100)));

/**
 * Aperçu de difficulté : ce qui rendra la partie exigeante, calculé sur la partie créée (sans dévoiler d'événement).
 * Chaque ligne vient de l'état réel du club au départ.
 */
export function difficultyPreview(c: Career): PreviewLine[] {
  const w = c.world;
  const club = w.clubs[c.clubId]!;
  const f = w.finance[c.clubId]!;
  const out: PreviewLine[] = [];
  const bs = balanceSheet(f);
  const revenue = club.accounts?.turnover ?? club.accounts?.grossMargin ?? 0;
  // Attentes sportives.
  const b = boardOf(c);
  const div = w.divisions.find((d) => d.id === club.divisionId)!;
  const exp = squadRank(c);
  const gapRank = exp - b.objective.position;
  out.push({ topic: 'Attentes', level: gapRank > 1 ? 'forte' : gapRank >= -1 ? 'moyenne' : 'faible',
    text: `Objectif : ${b.objective.label.toLowerCase()} ; l’effectif vaut plutôt la ${exp}e place sur ${div.clubIds.length}.` });
  // Trésorerie de la saison.
  const gap = seasonGap(c) / 100;
  out.push({ topic: 'Trésorerie', level: gap > revenue * 0.15 ? 'forte' : gap > 0 ? 'moyenne' : 'faible',
    text: gap > 0 ? `Au rythme actuel, il manquera environ ${eur(gap)} d’ici au 30 juin, avant ventes et apports.` : 'La trésorerie prévue tient jusqu’au 30 juin.' });
  // Dépendance aux ventes.
  const a = club.accounts;
  if (a) {
    const transfers = (a.otherOperatingIncome ?? 0) + (a.nonRecurringIncome ?? 0);
    const share = transfers / Math.max(1, revenue + transfers);
    out.push({ topic: 'Ventes', level: share > 0.5 ? 'forte' : share > 0.25 ? 'moyenne' : 'faible',
      text: `Dernier exercice publié : ${Math.round(share * 100)} % des produits viennent des ventes de joueurs et autres produits.` });
  }
  // Dette et licence.
  const debt = bs.loans / 100;
  if (debt > 0) out.push({ topic: 'Dette', level: debt > revenue ? 'forte' : debt > revenue * 0.4 ? 'moyenne' : 'faible', text: `Emprunts du club : ${eur(debt)}.` });
  const needEq = requiredEquity(club, c.season.year + 1) - bs.equity;
  out.push({ topic: 'Licence', level: overdueDebts(f) > 0 || needEq > 0 ? 'forte' : bs.equity < revenue * 0.1 * 100 ? 'moyenne' : 'faible',
    text: needEq > 0 ? `Les fonds propres doivent remonter de ${eur(needEq / 100)} pour la trajectoire exigée par la licence.` : `Fonds propres : ${eur(bs.equity / 100)}, dans la trajectoire de la licence.` });
  // Masse salariale.
  const wages = (playerWageBill(w, club) * 12) / 100;
  if (revenue > 0) out.push({ topic: 'Salaires', level: wages > revenue ? 'forte' : wages > revenue * 0.7 ? 'moyenne' : 'faible', text: `Salaires des joueurs : ${Math.round((wages / revenue) * 100)} % du chiffre d’affaires publié.` });
  // Pouvoir et argent selon le rôle.
  if (!isOwnerMode(c)) {
    out.push({ topic: 'Pouvoir', level: 'moyenne', text: `Vous rendez des comptes ${b.ownerLabel.startsWith('le ') ? 'au ' + b.ownerLabel.slice(3) : 'à ' + b.ownerLabel}. Enveloppe d’apports de la saison : ${eur(b.envelopeEuros)}. Pas de renvoi avant la fin de votre deuxième saison complète, sauf relégation ou licence perdue.` });
  } else {
    const o = ownerState(c);
    const wv = wealth(c);
    const liquid = (wv.cash + wv.liquid) / 100;
    out.push({ topic: 'Argent', level: liquid < revenue * 0.2 ? 'forte' : liquid < revenue * 0.6 ? 'moyenne' : 'faible', text: `Mobilisable rapidement : ${eur(liquid)} sur une fortune nette de ${eur(wv.net / 100)}.${o.loans.length ? ' Un crédit d’acquisition personnel est à rembourser chaque mois.' : ''}` });
    const ctl = controlLevel(o);
    out.push({ topic: 'Pouvoir', level: ctl === 'minorite' ? 'forte' : ctl === 'majorite' ? 'moyenne' : 'faible',
      text: ctl === 'minorite' ? 'L’actionnaire majoritaire décide et peut vous retirer la présidence (pas avant la fin de votre deuxième saison complète, sauf relégation ou licence perdue).' : ctl === 'majorite' ? 'Vous contrôlez l’assemblée, mais une augmentation de capital exige l’accord des associés.' : 'Vous décidez seul ; personne ne peut vous renvoyer.' });
  }
  const order: Record<Pressure, number> = { forte: 0, moyenne: 1, faible: 2 };
  return out.sort((x, y) => order[x.level] - order[y.level]);
}

/**
 * Crée la partie d'un scénario : président nommé (newCareer) ou détenteur (newOwnerCareer), selon le rôle du scénario.
 * Le scénario est gardé dans la partie (`startScenario`).
 */
export function newScenarioCareer(params: { world: World; scenario: StartScenarioId; clubId: string; name: string; involvement?: Involvement; holding?: boolean; now?: string }): Career {
  const sc = startScenario(params.scenario);
  const base = { world: params.world, clubId: params.clubId, ...(params.involvement ? { involvement: params.involvement } : {}), ...(params.now ? { now: params.now } : {}) };
  const c = sc.owner
    ? newOwnerCareer({ ...base, name: params.name, profile: sc.owner.profile, route: sc.owner.route, difficulty: sc.owner.terms, ...(params.holding ? { holding: true } : {}) })
    : newCareer({ ...base, presidentName: params.name });
  c.startScenario = sc.id;
  // Ambition de l'actionnaire : un grand nom, un club endetté qui vise l'Europe ou un favori demandent plus que
  // ce que vaut l'effectif. C'est ce qui rend ces scénarios exigeants, pas un multiplicateur.
  const ambition = SCENARIO_AMBITION[sc.id] ?? 0;
  if (ambition) { const b = boardOf(c); b.ambition = ambition; b.objective = objectiveFor(c); }
  return c;
}
