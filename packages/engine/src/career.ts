import { agentsDaily, type AgentsState } from './agents.ts';
import { recruitDaily, type RecruitState } from './recruitment.ts';
import { boardroomDaily, type BoardroomState } from './boardroom.ts';
import type { SaleState } from './saleDossier.ts';
import type { DafState } from './dafDesk.ts';
/**
 * Partie du joueur : le club présidé, le temps qui avance, la boîte de réception.
 * Tout l'état est sérialisable en JSON (sauvegarde sur l'appareil, export fichier).
 */
import { formatCompact } from './money.ts';
import { ENGINE_VERSION_INTERNAL } from './version.ts';
import { postMessage, type InboxMessage } from './inbox.ts';
import { defaultMandates, type AuditEntry, type Mandate, type Proposal } from './staff/delegation.ts';
import { pendingProposals, staffDailyForPresident } from './staff/president.ts';
import { transferDailyForPresident } from './transfer/president.ts';
import { playerMandates } from './staff/delegation.ts';
import { initFinances } from './finance/setup.ts';
import { clubScenario, type Scenario } from './scenario.ts';
import { refreshAbroadPool } from './transfer/market.ts';
import { inferNextPlayerNumber } from './world/ids.ts';
import { generateCommercialDirectors, generateWorldStaff, type StaffRole } from './staff/staff.ts';
import { commercialDaily } from './staff/commercial.ts';
import { archiveOccupancy, stadiumDailyForPresident } from './stadiumPresident.ts';
import { imageDaily, imageSeasonEnd } from './imagePresident.ts';
import { newImage } from './finance/image.ts';
import { initPartners } from './finance/partners.ts';
import { initRealStadiumProjects } from './finance/stadium.ts';
import { roundTies, tieWinner } from './competition/cup.ts';
import {
  advanceOneDay,
  createSeason,
  endSeasonAndStartNext,
  isSeasonFinished,
  leagueSituation,
  standingsFor,
  type SeasonState,
  type SeasonSummary,
  playoffState,
} from './competition/season.ts';
import type { Fixture } from './competition/types.ts';
import { daysBetween } from './world/dates.ts';
import { BELGIAN_SPEC_DIVISIONS, generateWorld } from './world/generate.ts';
import { isPackCountry, packWorldSpec } from './world/packs.ts';
import { bindWorld, frDate, seasonName, u } from './world/context.ts';
import type { Club, IsoDate, World } from './world/types.ts';
import { COMP_NAME, STAGE_NAME } from './competition/europe.ts';
import { CONT_NAME, contStageName } from './competition/continental.ts';
import { IC_NAME, IC_STAGE_NAME } from './competition/intercontinental.ts';
import { delegateDaily, setInvolvement, type Involvement } from './involvement.ts';
import { boardMonthly, boardOf, boardSeasonReview, financeDirectorRequests, presidentAccountable, type BoardState } from './board.ts';
import { shareholdingDaily, type ShareholdingState } from './shareholding.ts';
import { academyDaily, type AcademyState } from './academy.ts';
import { pressDaily, pressSeasonEnd, type PressState } from './press.ts';
import { agendaDaily, type AgendaState, type DayPart } from './agenda.ts';
import { holdDueMeetings, promisesDaily } from './daily.ts';
import { adminDaily, type AdminState } from './admin.ts';
import { solarDaily, type SolarState } from './solar.ts';
import { dilemmasDaily, matchDilemmaToday, type DilemmaState } from './dilemmas.ts';
import { monthlyDaily, type MonthlyState } from './monthly.ts';
import { surprisesDaily, surpriseToday, type SurpriseState } from './surprises.ts';
import { postMatchDaily, type PostMatchState } from './postMatch.ts';
import { territoryDaily, type TerritoryState } from './territory.ts';
import { commitmentsDaily, type CommitmentState } from './commitments.ts';
import { fxMonthly, initFx } from './currency.ts';
import { acquireClub, becomeOwner, isOwnerMode, ownerDaily, type OwnerStart, type OwnerState, type Payer } from './owner.ts';
import { presidencyDaily, presidencySeasonClosed, presidencySeasonReview, type PresidencyState } from './presidency.ts';
import type { Negotiation } from './transfer/negotiation.ts';
import { careersSeasonClose } from './sim/careers.ts';
import { alumniSeasonClose, trackDepartures } from './worldView.ts';
import { simDaily } from './sim/engine.ts';
import { presidentDossiers, type SimState } from './sim/core.ts';

export const CAREER_SCHEMA_VERSION = 5;

export interface Career {
  schemaVersion: number;
  /** Rôle du joueur : propriétaire (fortune personnelle) ou président mandaté (absent : président mandaté). */
  mode?: 'owner' | 'president';
  /** Reprise 0.67 (lot 1) : scénario de départ choisi (absent : partie libre ou ancienne sauvegarde). */
  startScenario?: string;
  /** Patrimoine privé et actions du club du propriétaire (mode propriétaire seulement). */
  owner?: OwnerState;
  engineVersion: string;
  id: string;
  createdAt: string;
  presidentName: string;
  clubId: string;
  world: World;
  season: SeasonState;
  history: SeasonSummary[];
  inbox: InboxMessage[];
  nextMessageId: number;
  phase: 'season' | 'season-end' | 'ended';
  /** Fin de la partie (licence refusée : le club quitte le football professionnel). */
  ended?: { date: IsoDate; reason: string };
  /** Délégation : mandats en vigueur, dossiers et historique des décisions. */
  mandates: Mandate[];
  proposals: Proposal[];
  nextProposalId: number;
  audit: AuditEntry[];
  /** Délais avant de pouvoir relancer une discussion (clé → date). */
  cooldowns: Record<string, IsoDate>;
  /** Dernier salaire connu par poste, pour calibrer les recrutements. */
  lastWages: Partial<Record<StaffRole, number>>;
  /** Saison dont le budget a déjà été présenté par le directeur financier. */
  budgetYear: number | null;
  /** Scénario de départ choisi (absent dans les sauvegardes antérieures). */
  scenario?: Scenario;
  /** Actionnaire de référence : confiance, objectif, apports (créé à la première utilisation). */
  board?: BoardState;
  /** Actionnariat : offres d'investisseurs et assemblées générales (créé à la première utilisation). */
  shareholding?: ShareholdingState;
  /** Formation : budget supplémentaire et approches étrangères des jeunes. */
  academy?: AcademyState;
  /** Presse, interviews et relations avec les autres présidents. */
  press?: PressState;
  /** Créneaux libres de la semaine et rendez-vous pris. */
  agenda?: AgendaState;
  /** Transformation v2 · lot B : moment de la journée du président (matin par défaut). */
  daypart?: DayPart;
  /** Personnel administratif par service. */
  admin?: AdminState;
  /** Panneaux solaires du stade. */
  solar?: SolarState;
  /** Dilemmes de la semaine et leurs suites. */
  dilemmas?: DilemmaState;
  /** Bilan de fin de mois. */
  monthly?: MonthlyState;
  /** Imprévus à trancher sur le moment. */
  surprises?: SurpriseState;
  postMatch?: PostMatchState;
  territory?: TerritoryState;
  commitments?: CommitmentState;
  /** Bilans de saison du président, records et livre d'histoire du club. */
  presidency?: PresidencyState;
  /** Un titulaire vient d'être vendu : le DS refait le point sur le recrutement dès le lendemain. */
  pendingDsReview?: boolean;
  /** Dernière alerte « aucun profil abordable » (fenêtre et poste), pour ne pas la répéter. */
  dsNoTarget?: string;
  /** Négociation de transfert en cours (une à la fois). */
  negotiation?: Negotiation | null;
  /** Le directeur financier demande lui-même les apports nécessaires (vrai par défaut). */
  autoFunding?: boolean;
  /** Niveau d'implication du président (absent : « avec seuils »). */
  involvement?: Involvement;
  /** Dernier jour où le club a joué un match européen (arrêt « prochain match »). */
  lastEuroMatchDay?: string;
  /** Phase 5 : personnages vivants (agents.ts). */
  agents?: AgentsState;
  /** Phase 5 : rapports approfondis et suivi des recrues arbitrées. */
  recruit?: RecruitState;
  /** Phase 5 : réunions de direction mensuelles. */
  boardroom?: BoardroomState;
  /** Phase 5 : entretiens avec les joueurs convoités (dossiers de vente). */
  sale?: SaleState;
  /** Phase 5 : leviers du DAF utilisés (un par mois). */
  daf?: DafState;
  /** Lot F : seconde analyse du plan de licence demandée (réviseur). */
  licenceReview?: { date: IsoDate };
  /** Transformation v2 · lot H : premiers pas d'une partie neuve (firstSteps.ts). */
  firstSteps?: { start: IsoDate; dismissed?: boolean };
  /** Reconstruction : journal causal, effets différés, dossiers (sim/core.ts). */
  sim?: SimState;
}

export interface SelectableClub {
  club: Club;
  divisionId: string;
  divisionName: string;
  /** Scénario naturel du club (cahier, § 3.2). */
  scenario: Scenario;
  /** Rang du club par réputation dans sa division (1 = favori). */
  expectedPosition: number;
}

/** Monde d'une nouvelle partie : Belgique par défaut, ou l'un des packs de ligue réels (3C). */
export function createCareerWorld(seed: string, seasonYear = 2026, country = 'BEL'): World {
  if (isPackCountry(country)) return generateWorld(packWorldSpec(country, seed, seasonYear));
  return generateWorld({ seed, seasonYear, divisions: BELGIAN_SPEC_DIVISIONS });
}

/** Rang attendu d'un club dans sa division d'après la réputation. */
export function expectedPosition(world: World, clubId: string): number {
  const club = world.clubs[clubId]!;
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const sorted = [...div.clubIds].sort((a, b) => world.clubs[b]!.reputation - world.clubs[a]!.reputation || a.localeCompare(b));
  return sorted.indexOf(clubId) + 1;
}

/** Clubs que le joueur peut présider : ceux des divisions simulées. */
export function selectableClubs(world: World): SelectableClub[] {
  return world.divisions
    .filter((d) => d.simulated)
    .flatMap((d) =>
      d.clubIds.filter((id) => !world.clubs[id]!.reserveOf).map((id) => {
        const pos = expectedPosition(world, id);
        return { club: world.clubs[id]!, divisionId: d.id, divisionName: d.name, expectedPosition: pos, scenario: clubScenario(world, d.level, pos, world.clubs[id]!) };
      }),
    )
    .sort((a, b) => a.divisionId.localeCompare(b.divisionId) || a.expectedPosition - b.expectedPosition);
}

export function expectationLabel(position: number, divisionSize: number, level: number): string {
  if (position <= 2) return level === 1 ? 'Jouer le titre' : 'Monter en D1';
  if (position <= 5) return level === 1 ? 'Finir dans le haut du classement' : 'Viser la montée';
  if (position <= Math.ceil(divisionSize / 2)) return 'Finir dans la première moitié';
  if (position <= divisionSize - 4) return 'Maintien tranquille';
  return 'Se maintenir';
}

function ownerIntro(b: BoardState): string {
  const o = b.owner;
  if (!o) return 'Le conseil d’administration (actionnariat non publié)';
  if (o.kind === 'association') return 'Le conseil d’administration de l’ASBL';
  return 'L’actionnaire principal';
}

export function newCareer(params: { world: World; clubId: string; presidentName: string; now?: string; involvement?: Involvement }): Career {
  const { world, clubId } = params;
  const club = world.clubs[clubId];
  if (!club) throw new RangeError(`Club inconnu : ${clubId}`);
  bindWorld(world);
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const pos0 = div.simulated ? expectedPosition(world, clubId) : 0;
  if (!div.simulated) throw new RangeError('Ce club ne joue pas dans une division simulée');
  if (club.reserveOf) throw new RangeError('Une équipe U23 ne peut pas être présidée séparément de son club');
  const career: Career = {
    schemaVersion: CAREER_SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION_INTERNAL,
    id: `${world.seed}-${clubId}`,
    createdAt: params.now ?? new Date().toISOString(),
    presidentName: params.presidentName.trim() || 'Président',
    clubId,
    world,
    season: createSeason(world),
    history: [],
    inbox: [],
    nextMessageId: 1,
    phase: 'season',
    mandates: defaultMandates(world.currentDate),
    proposals: [],
    nextProposalId: 1,
    audit: [],
    cooldowns: {},
    lastWages: {},
    budgetYear: null,
    scenario: clubScenario(world, div.level, pos0, club),
    firstSteps: { start: world.currentDate },
  };
  career.world.finance[clubId]!.image ??= newImage();
  const sc = career.scenario!;
  const debtNote = sc.id === 'indebted' ? ` Situation financière : ${sc.challenge}` : '';
  const pos = pos0;
  postMessage(career, {
    kind: 'welcome',
    title: `Bienvenue à la présidence : ${club.name}`,
    body:
      `${ownerIntro(boardOf(career))} vous nomme président pour la saison ${seasonName(world.seasonYear)} en ${div.name}. ` +
      `Son objectif : ${boardOf(career).objective.label.toLowerCase()}. Il décide des apports d’argent et peut mettre fin à votre mandat. ` +
      `Attente des supporters : ${expectationLabel(pos, div.clubIds.length, div.level).toLowerCase()}. ` +
      `L'entraîneur s'occupe des compositions et des matchs ; le staff en place (six responsables) attend vos orientations. Consultez-le dans Club, puis Staff.` + debtNote,
  });
  if (params.involvement && params.involvement !== 'seuils') setInvolvement(career, params.involvement);
  return career;
}

/** Ce qui attend le président : dossiers en cours et bilan de fin de saison. */
export function pendingDecisions(career: Career): InboxMessage[] {
  return career.inbox.filter((m) => m.blocking);
}

export { pendingProposals };

export function myFixtures(career: Career): Fixture[] {
  return career.season.fixtures.filter((f) => f.homeId === career.clubId || f.awayId === career.clubId);
}

export function myNextFixture(career: Career): Fixture | undefined {
  return myFixtures(career).find((f) => !f.result);
}

export function myLeagueCompetitionId(career: Career): string {
  const divId = career.world.clubs[career.clubId]!.divisionId;
  return career.season.competitions.find((c) => c.kind === 'league' && c.divisionId === divId)!.id;
}

export function myLeaguePosition(career: Career): number {
  return standingsFor(career.season, myLeagueCompetitionId(career)).findIndex((r) => r.clubId === career.clubId) + 1;
}

export function competitionName(career: Career, competitionId: string): string {
  return career.season.competitions.find((c) => c.id === competitionId)?.name ?? competitionId;
}

export function fixtureLabel(career: Career, f: Fixture): string {
  const comp = career.season.competitions.find((c) => c.id === f.competitionId)!;
  if (comp.kind === 'playoff') {
    const po = playoffState(career.season, comp.id)!;
    return `${comp.name} · ${po.rounds[f.round - 1]!.name}${f.id.endsWith('-L1') ? ' (aller)' : f.id.endsWith('-L2') ? ' (retour)' : ''}`;
  }
  if (comp.kind === 'cup') return `${comp.name} · ${career.season.cup.rounds[f.round - 1]!.name}${f.id.endsWith('-L1') ? ' (aller)' : f.id.endsWith('-L2') ? ' (retour)' : ''}`;
  return `${comp.name} · journée ${f.round}`;
}

/** `stopOnDilemma` : l'avance rapide s'arrête quand un dilemme touche un match à venir (interface). */
export type AdvanceMode = ({ kind: 'day' } | { kind: 'next-match' } | { kind: 'date'; date: IsoDate }) & { stopOnDilemma?: boolean };

export interface AdvanceReport {
  days: number;
  myResults: Fixture[];
  stoppedBecause: 'done' | 'match' | 'season-end' | 'decision' | 'dilemma' | 'surprise' | 'dossier';
}

function scoreLine(career: Career, f: Fixture): string {
  const r = f.result!;
  const h = career.world.clubs[f.homeId]!.name;
  const a = career.world.clubs[f.awayId]!.name;
  let s = `${h} ${r.homeGoals}-${r.awayGoals} ${a}`;
  if (r.penalties) s += ` (${r.penalties.home}-${r.penalties.away} aux tirs au but)`;
  else if (r.extraTime) s += ' (après prolongation)';
  return s;
}

/** Messages du jour pour le club du joueur. */
function reportDay(career: Career, played: Fixture[], newCupFixtures: Fixture[], before: Map<string, { injury: number; susp: number; cupSusp: number }>): Fixture[] {
  const { world, clubId } = career;
  const mine = played.filter((f) => f.homeId === clubId || f.awayId === clubId);
  for (const f of mine) {
    const r = f.result!;
    const isHome = f.homeId === clubId;
    const gf = isHome ? r.homeGoals : r.awayGoals;
    const ga = isHome ? r.awayGoals : r.homeGoals;
    const outcome = gf > ga ? 'Victoire' : gf < ga ? 'Défaite' : 'Match nul';
    postMessage(career, { kind: 'result', title: `${outcome} : ${scoreLine(career, f)}`, body: fixtureLabel(career, f), fixtureId: f.id });
    const comp = career.season.competitions.find((c) => c.id === f.competitionId)!;
    if (comp.kind === 'cup') {
      const legs = roundTies(career.season.fixtures, career.season.cup, f.round - 1).find((t) => t.some((x) => x.id === f.id))!;
      const w = tieWinner(legs);
      if (w && w !== clubId) {
        postMessage(career, { kind: 'cup-out', title: `Éliminés de la ${comp.name}`, body: `${career.season.cup.rounds[f.round - 1]!.name} : fin du parcours en coupe cette saison.` });
      } else if (w === clubId && f.round === career.season.cup.rounds.length) {
        postMessage(career, { kind: 'info', title: `${world.clubs[clubId]!.name} remporte la ${comp.name} !`, body: 'Un trophée pour le palmarès du club.' });
      }
    }
  }
  const drawnMine = newCupFixtures.filter((f) => f.homeId === clubId || f.awayId === clubId);
  if (drawnMine.length) {
    const f = drawnMine[0]!;
    const opp = world.clubs[f.homeId === clubId ? f.awayId : f.homeId]!;
    const round = career.season.cup.rounds[f.round - 1]!;
    const venue = round.neutral ? 'sur terrain neutre' : f.homeId === clubId ? 'à domicile' : 'à l’extérieur';
    postMessage(career, {
      kind: 'cup-draw',
      title: `Tirage de la coupe : ${round.name} contre ${opp.name}`,
      body: `Premier match ${venue}, le ${f.date}.${drawnMine.length > 1 ? ' Confrontation en aller-retour.' : ''}`,
    });
  }
  for (const id of world.clubs[clubId]!.playerIds) {
    const p = world.players[id]!;
    const b = before.get(id);
    if (!b) continue;
    const name = `${p.firstName} ${p.lastName}`;
    if (p.injuryDays >= 7 && p.injuryDays > b.injury) {
      postMessage(career, { kind: 'injury', title: `Blessure : ${name}`, body: `Indisponible environ ${Math.round(p.injuryDays / 7)} semaine(s) selon le staff médical.` });
    }
    if (p.suspensionMatches > b.susp) {
      postMessage(career, { kind: 'suspension', title: `Suspension : ${name}`, body: `${p.suspensionMatches} match(s) de championnat de suspension.` });
    }
    if (p.cupSuspensionMatches > b.cupSusp) {
      postMessage(career, { kind: 'suspension', title: `Suspension en coupe : ${name}`, body: `${p.cupSuspensionMatches} match(s) de coupe de suspension.` });
    }
  }
  return mine;
}

/** Messages européens du jour : nouveaux matchs tirés, résultats, étapes du parcours. */
function europeReport(career: Career, known: Set<string>, historyBefore: number): boolean {
  const eu = career.season.europe;
  if (!eu) return false;
  const { clubId, world } = career;
  const run = eu.runs.find((r) => r.clubId === clubId);
  if (!run) return false;
  const name = (id: string) => eu.teams[id]?.name ?? world.clubs[id]?.name ?? id;
  const mine = eu.matches.filter((m) => m.homeId === clubId || m.awayId === clubId);
  let played = false;
  for (const m of mine.filter((x) => x.date === world.currentDate && x.result)) {
    played = true;
    const r = m.result!;
    const gf = m.homeId === clubId ? r.home : r.away, ga = m.homeId === clubId ? r.away : r.home;
    const outcome = gf > ga ? 'Victoire' : gf < ga ? 'Défaite' : 'Match nul';
    const extra = r.penalties ? ` (t.a.b. ${r.penalties.home}-${r.penalties.away})` : r.extraTime ? ' (a.p.)' : '';
    postMessage(career, { kind: 'result', title: `${outcome} : ${name(m.homeId)} ${r.home}-${r.away} ${name(m.awayId)}${extra}`, body: `${COMP_NAME[m.comp]}, ${STAGE_NAME[m.stage]}${m.attendance ? ` · ${m.attendance} spectateurs` : ''}.` });
  }
  const fresh = mine.filter((m) => !known.has(m.id));
  if (fresh.length) {
    const first = fresh.sort((a, b) => a.date.localeCompare(b.date))[0]!;
    const stage = first.stage;
    const opps = [...new Set(fresh.map((m) => (m.homeId === clubId ? m.awayId : m.homeId)))];
    postMessage(career, {
      kind: 'cup-draw',
      title: stage === 'league' ? `${COMP_NAME[first.comp]} : vos ${fresh.length} adversaires de la phase de ligue` : `${COMP_NAME[first.comp]}, ${STAGE_NAME[stage]} : ${opps.map(name).join(', ')}`,
      body: stage === 'league' ? opps.map(name).join(', ') + '.' : `Premier match le ${first.date.split('-').reverse().join('/')}${first.neutral ? ', sur terrain neutre' : first.homeId === clubId ? ', à domicile' : ', à l’extérieur'}.`,
    });
  }
  for (const h of run.history.slice(historyBefore)) postMessage(career, { kind: 'info', title: h, body: `Primes UEFA touchées cette saison : ${formatCompact(run.prizeEuros)}.` });
  if (played) career.lastEuroMatchDay = world.currentDate;
  return played;
}

/** Messages continentaux du jour (packs hors Europe) : tirages, résultats, étapes du parcours. */
function continentalReport(career: Career, known: Set<string>, historyBefore: number, which: 'continental' | 'continental2' = 'continental'): boolean {
  const ct = career.season[which];
  if (!ct) return false;
  const { clubId, world } = career;
  const run = ct.runs.find((r) => r.clubId === clubId);
  if (!run) return false;
  const comp = CONT_NAME[ct.comp];
  const name = (id: string) => ct.teams[id]?.name ?? world.clubs[id]?.name ?? id;
  const mine = ct.matches.filter((m) => m.homeId === clubId || m.awayId === clubId);
  let played = false;
  for (const m of mine.filter((x) => x.date === world.currentDate && x.result)) {
    played = true;
    const r = m.result!;
    const gf = m.homeId === clubId ? r.home : r.away, ga = m.homeId === clubId ? r.away : r.home;
    const outcome = gf > ga ? 'Victoire' : gf < ga ? 'Défaite' : 'Match nul';
    const extra = r.penalties ? ` (t.a.b. ${r.penalties.home}-${r.penalties.away})` : r.extraTime ? ' (a.p.)' : '';
    postMessage(career, { kind: 'result', title: `${outcome} : ${name(m.homeId)} ${r.home}-${r.away} ${name(m.awayId)}${extra}`, body: `${comp}, ${contStageName(ct, m.stage)}${m.attendance ? ` · ${m.attendance} spectateurs` : ''}.` });
  }
  const fresh = mine.filter((m) => !known.has(m.id)).sort((a, b) => a.date.localeCompare(b.date));
  if (fresh.length) {
    const first = fresh[0]!;
    const opps = [...new Set(fresh.map((m) => (m.homeId === clubId ? m.awayId : m.homeId)))];
    const label = (id: string) => `${name(id)} (${ct.teams[id]?.country ?? ''})`;
    postMessage(career, {
      kind: 'cup-draw',
      title: `${comp}, ${contStageName(ct, first.stage)} : ${opps.map(name).join(', ')}`,
      body: `${opps.map(label).join(', ')}. Premier match le ${frDate(first.date)}${first.neutral ? ', sur terrain neutre' : first.homeId === clubId ? ', à domicile' : ', à l’extérieur'}.`,
    });
  }
  for (const h of run.history.slice(historyBefore)) postMessage(career, { kind: 'info', title: h, body: `Primes continentales touchées cette saison : ${formatCompact(Math.round(u(run.prizeEuros)))}.` });
  if (played) career.lastEuroMatchDay = world.currentDate;
  return played;
}

/** Messages de la Coupe intercontinentale (club du pack qualifié). */
function intercontinentalReport(career: Career, known: Set<string>, historyBefore: number, wasThere: boolean): boolean {
  const ic = career.world.intercontinental;
  if (!ic || ic.packClubId !== career.clubId) return false;
  const { clubId, world } = career;
  const name = (id: string) => ic.teams[id]?.name ?? id;
  let played = false;
  for (const m of ic.matches.filter((x) => x.date === world.currentDate && x.result && (x.homeId === clubId || x.awayId === clubId))) {
    played = true;
    const r = m.result!;
    const gf = m.homeId === clubId ? r.home : r.away, ga = m.homeId === clubId ? r.away : r.home;
    const outcome = gf > ga || (r.penalties && (m.homeId === clubId ? r.penalties.home > r.penalties.away : r.penalties.away > r.penalties.home)) ? 'Victoire' : 'Défaite';
    const extra = r.penalties ? ` (t.a.b. ${r.penalties.home}-${r.penalties.away})` : r.extraTime ? ' (a.p.)' : '';
    postMessage(career, { kind: 'result', title: `${outcome} : ${name(m.homeId)} ${r.home}-${r.away} ${name(m.awayId)}${extra}`, body: `${IC_NAME}, ${IC_STAGE_NAME[m.stage]}${m.attendance ? ` · ${m.attendance} spectateurs` : ''}.` });
  }
  for (const m of ic.matches.filter((x) => !known.has(x.id) && (x.homeId === clubId || x.awayId === clubId))) {
    const opp = m.homeId === clubId ? m.awayId : m.homeId;
    postMessage(career, { kind: 'cup-draw', title: `${IC_NAME}, ${IC_STAGE_NAME[m.stage]} : ${name(opp)}`, body: `${name(opp)} (${ic.teams[opp]?.country ?? ''}). Match le ${frDate(m.date)}${m.neutral ? ', sur terrain neutre' : m.homeId === clubId ? ', à domicile' : ', à l’extérieur'}.` });
  }
  for (const h of ic.history.slice(wasThere ? historyBefore : 0)) postMessage(career, { kind: 'info', title: h, body: `Primes de la FIFA touchées : ${formatCompact(Math.round(u(ic.prizeEuros)))}.` });
  if (played) career.lastEuroMatchDay = world.currentDate;
  return played;
}

/** Avance d'un seul jour en produisant les messages du président. */
function stepDay(career: Career): Fixture[] {
  const { world, season, clubId } = career;
  const before = new Map(
    world.clubs[clubId]!.playerIds.map((id) => {
      const p = world.players[id]!;
      return [id, { injury: p.injuryDays, susp: p.suspensionMatches, cupSusp: p.cupSuspensionMatches }] as const;
    }),
  );
  const known = new Set(season.fixtures.filter((f) => f.competitionId === season.cup.id).map((f) => f.id));
  const newsBefore = season.news.length;
  const euroKnown = new Set((season.europe?.matches ?? []).map((m) => m.id));
  const runBefore = season.europe?.runs.find((r) => r.clubId === clubId);
  const historyBefore = runBefore?.history.length ?? 0;
  const contKnown = new Set((season.continental?.matches ?? []).map((m) => m.id));
  const contHistoryBefore = season.continental?.runs.find((r) => r.clubId === clubId)?.history.length ?? 0;
  const cont2Known = new Set((season.continental2?.matches ?? []).map((m) => m.id));
  const cont2HistoryBefore = season.continental2?.runs.find((r) => r.clubId === clubId)?.history.length ?? 0;
  const icBefore = world.intercontinental;
  const icKnown = new Set((icBefore?.matches ?? []).map((m) => m.id));
  const icHistoryBefore = icBefore?.history.length ?? 0;
  const played = advanceOneDay(world, season, clubId);
  europeReport(career, euroKnown, historyBefore);
  continentalReport(career, contKnown, contHistoryBefore);
  continentalReport(career, cont2Known, cont2HistoryBefore, 'continental2');
  intercontinentalReport(career, icKnown, icHistoryBefore, icBefore === world.intercontinental);
  const newCup = season.fixtures.filter((f) => f.competitionId === season.cup.id && !known.has(f.id));
  const mine = reportDay(career, played, newCup, before);
  // Brèves des autres clubs de la division (changements d'entraîneur).
  const myDiv = world.clubs[clubId]!.divisionId;
  for (const n of season.news.slice(newsBefore)) {
    const concerned = world.divisions.find((d) => d.id === myDiv)!.clubIds.some((id) => n.text.startsWith(world.clubs[id]!.name));
    if (concerned) postMessage(career, { kind: 'news', title: n.text, body: 'Brève du championnat.' });
  }
  // Étapes de la licence (contrôle intermédiaire, décision, recours).
  for (const e of season.licenceEvents?.splice(0) ?? []) postMessage(career, { kind: 'info', title: e.title, body: e.body });
  // Point mensuel de l'actionnaire.
  if (world.currentDate.slice(8) === '01' && career.phase === 'season' && presidentAccountable(career)) boardMonthly(career);
  financeDirectorRequests(career);
  if (career.phase === 'season') shareholdingDaily(career);
  academyDaily(career);
  const situation = leagueSituation(world, season).get(clubId);
  staffDailyForPresident(career, situation);
  imageDaily(career, situation);
  pressDaily(career, situation);
  agendaDaily(career);
  // Lot B : un nouveau jour commence le matin ; les rendez-vous manqués ou du matin ont lieu.
  career.daypart = 'am';
  holdDueMeetings(career);
  promisesDaily(career);
  adminDaily(career);
  solarDaily(career);
  dilemmasDaily(career);
  surprisesDaily(career);
  postMatchDaily(career);
  territoryDaily(career);
  commitmentsDaily(career);
  presidencyDaily(career);
  fxMonthly(world);
  ownerDaily(career);
  monthlyDaily(career);
  transferDailyForPresident(career);
  commercialDaily(career);
  stadiumDailyForPresident(career);
  delegateDaily(career);
  agentsDaily(career);
  recruitDaily(career);
  boardroomDaily(career);
  simDaily(career);
  return mine;
}

/**
 * Fait avancer le temps. S'arrête toujours en fin de saison ou si une décision attend le président :
 * aucune décision obligatoire n'est jamais sautée.
 */
export function advance(career: Career, mode: AdvanceMode, maxDays = 400): AdvanceReport {
  const report: AdvanceReport = { days: 0, myResults: [], stoppedBecause: 'done' };
  if (career.phase === 'season-end') return { ...report, stoppedBecause: 'season-end' };
  if (career.phase === 'ended') return report;
  if (pendingDecisions(career).length) return { ...report, stoppedBecause: 'decision' };
  if (mode.kind === 'date' && mode.date <= career.world.currentDate) return report;
  bindWorld(career.world);
  while (report.days < maxDays) {
    const mine = stepDay(career);
    report.days++;
    report.myResults.push(...mine);
    if ((career.phase as Career["phase"]) === "ended") break;
    if (isSeasonFinished(career.season)) {
      enterSeasonEnd(career);
      report.stoppedBecause = 'season-end';
      break;
    }
    if (pendingDecisions(career).length) {
      report.stoppedBecause = 'decision';
      break;
    }
    if (mode.kind === 'day') break;
    // Un nouveau dossier pour le président arrête l'avance rapide de l'interface le jour où il s'ouvre (non bloquant).
    if (mode.stopOnDilemma && presidentDossiers(career).some((d) => d.opened === career.world.currentDate)) {
      report.stoppedBecause = 'dossier';
      break;
    }
    if (mode.stopOnDilemma && surpriseToday(career)) {
      report.stoppedBecause = 'surprise';
      break;
    }
    if (mode.stopOnDilemma && matchDilemmaToday(career)) {
      report.stoppedBecause = 'dilemma';
      break;
    }
    if (mode.kind === 'next-match' && (mine.length || career.lastEuroMatchDay === career.world.currentDate)) {
      report.stoppedBecause = 'match';
      break;
    }
    if (mode.kind === 'date' && career.world.currentDate >= mode.date) break;
  }
  return report;
}

function enterSeasonEnd(career: Career): void {
  career.phase = 'season-end';
  pressSeasonEnd(career);
  const pos = myLeaguePosition(career);
  const club = career.world.clubs[career.clubId]!;
  const review = presidencySeasonReview(career);
  postMessage(career, {
    kind: 'season-end',
    title: `Fin de saison : ${club.name} termine ${pos}${pos === 1 ? 'er' : 'e'}`,
    body: `Votre bilan de président : ${review.verdict.toLowerCase()} (${review.overall}/100). Il est détaillé dans l’onglet Bilan. Validez-le pour lancer l’intersaison et la saison suivante.`,
    blocking: true,
  });
}

/** Valide le bilan : montées, descentes, évolution des joueurs, puis nouvelle saison. */
export function closeSeason(career: Career): SeasonSummary {
  if (career.phase !== 'season-end') throw new Error('La saison n’est pas terminée');
  const prev = career.season;
  // Lot C : parcours arrêtés et retours de prêt avant les contrats échus et la progression.
  careersSeasonClose(career);
  trackDepartures(career);
  alumniSeasonClose(career);
  archiveOccupancy(career);
  const { summary, next } = endSeasonAndStartNext(career.world, career.season, career.clubId);
  for (const e of prev.licenceEvents?.splice(0) ?? []) postMessage(career, { kind: 'info', title: e.title, body: e.body });
  career.history.push(summary);
  presidencySeasonClosed(career, summary);
  imageSeasonEnd(career, summary);
  career.season = next;
  career.phase = 'season';
  for (const m of career.inbox) if (m.kind === 'season-end') m.blocking = false;
  const club = career.world.clubs[career.clubId]!;
  const div = career.world.divisions.find((d) => d.id === club.divisionId)!;
  const prevDiv = career.history.length ? Object.entries(summary.tables).find(([, rows]) => rows.some((r) => r.clubId === career.clubId)) : undefined;
  const finalPosition = prevDiv?.[1].find((r) => r.clubId === career.clubId)?.position ?? null;
  if (div.simulated && boardSeasonReview(career, finalPosition, false)) return summary;
  if (!div.simulated) {
    // Licence refusée ou relégation sportive hors du football professionnel : la partie s'arrête.
    const lostLicence = prev.licences?.[career.clubId]?.outcome === 'refused';
    career.phase = 'ended';
    const belgian = (career.world.country ?? 'BEL') === 'BEL';
    career.ended = {
      date: career.world.currentDate,
      reason: belgian
        ? `${lostLicence ? 'Licence refusée' : 'Relégation'} : ${club.name} quitte le football professionnel et rejoint la ${div.name}.`
        : `Relégation : ${club.name} descend en ${div.name}, division qui n’est pas encore jouable dans le jeu.`,
    };
    postMessage(career, { kind: 'info', title: lostLicence ? 'Fin de mandat : le club perd sa licence' : belgian ? 'Fin de mandat : le club quitte le football professionnel' : `Fin de mandat : relégation en ${div.name}`, body: `${career.ended.reason} Votre mandat de président s’achève. Vous pouvez reprendre une sauvegarde ou commencer une nouvelle partie.` });
    return summary;
  }
  const moved = [...summary.promoted, ...summary.relegated].find((m) => m.clubId === career.clubId);
  const pos = expectedPosition(career.world, career.clubId);
  postMessage(career, {
    kind: 'info',
    title: `Saison ${seasonName(career.world.seasonYear)} : en route`,
    body:
      (moved ? (summary.promoted.includes(moved) ? `Le club est promu en ${div.name} ! ` : `Le club est relégué en ${div.name}. `) : '') +
      `Attente des supporters : ${expectationLabel(pos, div.clubIds.length, div.level).toLowerCase()}. ` +
      `${summary.retiredCount} joueurs ont pris leur retraite dans le pays, ${summary.youthCount} jeunes ont rejoint les effectifs.`,
  });
  return summary;
}

/** Nouvelle partie en mode propriétaire : le joueur possède le club et dispose d'une fortune personnelle. */
export function newOwnerCareer(params: { world: World; clubId: string; now?: string; involvement?: Involvement } & OwnerStart): Career {
  const c = newCareer({ world: params.world, clubId: params.clubId, presidentName: params.name, ...(params.now ? { now: params.now } : {}), ...(params.involvement ? { involvement: params.involvement } : {}) });
  const o = becomeOwner(c, params);
  const club = c.world.clubs[c.clubId]!;
  // Le message d'accueil du président mandaté est remplacé par celui du propriétaire.
  c.inbox = c.inbox.filter((m) => m.kind !== 'welcome');
  const pct = Math.round((o.holders.find((h) => h.kind === 'proprietaire')!.shares / o.holders.reduce((a, h) => a + h.shares, 0)) * 100);
  postMessage(c, {
    kind: 'welcome',
    title: `Bienvenue : vous êtes propriétaire de ${club.name}`,
    body: `Vous détenez ${pct} % des actions et présidez le club. Votre fortune personnelle est séparée des comptes du club : rien ne passe de l’un à l’autre sans votre décision (augmentation de capital, prêt d’actionnaire, garantie, dividende). Votre patrimoine est dans Club > Mon patrimoine, la propriété du club dans Club > Propriété. L’entraîneur s’occupe des matchs ; le staff attend vos orientations.`,
  });
  return c;
}

/** Clubs que le propriétaire peut racheter après une vente : ceux des divisions simulées du pays, sauf celui qu'il vient de vendre. */
export function purchasableClubs(career: Career): SelectableClub[] {
  const sold = career.owner?.sold?.clubId;
  return selectableClubs(career.world).filter((s) => s.club.id !== sold);
}

/**
 * Rachat d'un autre club du pays après une vente (choix de Simon, 30/11) : la fortune et la holding sont
 * conservées, le monde continue ; tout ce qui est propre au club précédent (staff, conseil, presse,
 * territoire, agenda, engagements…) repart de zéro avec le nouveau club.
 */
export function buyAnotherClub(career: Career, clubId: string, via: Payer = 'perso', withLoan = true): string {
  const o = career.owner;
  if (!o?.sold) throw new Error('Vendez d’abord votre club');
  const club = career.world.clubs[clubId];
  if (!purchasableClubs(career).some((s) => s.club.id === clubId) || !club) throw new Error('Ce club n’est pas à vendre');
  const phase = o.sold.phase;
  const msg = acquireClub(career, clubId, via, withLoan);
  const div = career.world.divisions.find((d) => d.id === club.divisionId)!;
  career.clubId = clubId;
  career.phase = phase;
  delete career.ended;
  career.mandates = defaultMandates(career.world.currentDate);
  career.proposals = [];
  career.cooldowns = {};
  career.lastWages = {};
  career.budgetYear = null;
  career.scenario = clubScenario(career.world, div.level, expectedPosition(career.world, clubId), club);
  for (const k of ['board', 'shareholding', 'academy', 'press', 'agenda', 'admin', 'solar', 'dilemmas', 'monthly', 'surprises', 'postMatch', 'territory', 'commitments', 'presidency', 'pendingDsReview', 'dsNoTarget', 'negotiation', 'lastEuroMatchDay'] as const) delete career[k];
  career.inbox = career.inbox.filter((m) => !m.blocking);
  career.world.finance[clubId]!.image ??= newImage();
  postMessage(career, {
    kind: 'welcome',
    title: `Bienvenue : vous êtes propriétaire de ${club.name}`,
    body: `${msg} Vous présidez désormais le club, en ${div.name}. Votre fortune reste séparée des comptes du club. L’entraîneur et le staff en place attendent vos orientations.`,
  });
  return msg;
}

export function daysUntil(career: Career, date: IsoDate): number {
  return daysBetween(career.world.currentDate, date);
}

/** Vérifie qu'un objet chargé (sauvegarde, fichier importé) ressemble bien à une partie. */
export function validateCareer(data: unknown): Career {
  const c = data as Partial<Career> | null;
  if (!c || typeof c !== 'object') throw new Error('Fichier illisible');
  if (c.schemaVersion === 1) migrateV1toV2(c as Career);
  if (c.schemaVersion === 2) migrateV2toV3(c as Career);
  // 3 → 4 : modes de carrière. Une ancienne partie reste en président mandaté, sans patrimoine inventé.
  if (c.schemaVersion === 3) { (c as Career).mode ??= 'president'; c.schemaVersion = 4; }
  // 4 → 5 : monde et devises. Tous les montants existants sont des euros : on l'écrit explicitement,
  // sans réinterpréter aucun nombre. Les taux partent des taux réels de départ, à la date de la partie.
  if (c.schemaVersion === 4 && c.world) {
    for (const cl of Object.values(c.world.clubs ?? {})) { cl.country ??= 'BEL'; cl.currency ??= 'EUR'; }
    c.world.fx ??= initFx(c.world.currentDate);
    c.schemaVersion = 5;
  }
  if (c.schemaVersion !== CAREER_SCHEMA_VERSION) throw new Error(`Version de sauvegarde non prise en charge (${String(c.schemaVersion)})`);
  if (!c.world || !c.season || !c.clubId || !c.world.clubs?.[c.clubId]) throw new Error('Sauvegarde incomplète ou corrompue');
  bindWorld(c.world);
  // Sauvegardes antérieures au module partenariats : directeurs commerciaux et contrats.
  if (Object.values(c.world.clubs).some((cl) => cl.staffIds && cl.staffIds.COM === undefined)) generateCommercialDirectors(c.world, true);
  for (const cl of Object.values(c.world.clubs)) {
    const f = c.world.finance?.[cl.id];
    if (f && !f.partners && f.sponsorAnnual > 0) initPartners(c.world, cl, f, f.sponsorAnnual);
  }
  if (c.world.finance && !Object.values(c.world.finance).some((f) => f.stadium)) initRealStadiumProjects(c.world);
  if (c.world.finance?.[c.clubId]) c.world.finance[c.clubId]!.image ??= newImage();
  // Reprise 0.67 (lot 6) : une partie d'avant la saison de grâce reçoit sa première saison de mandat.
  if (c.board && c.board.since === undefined && Array.isArray(c.history)) c.board.since = c.season.year - c.history.length;
  if (!Array.isArray(c.inbox) || !Array.isArray(c.history)) throw new Error('Sauvegarde incomplète ou corrompue');
  return c as Career;
}

/** Sauvegardes du jalon 2 : on ajoute le staff, le grand livre et la délégation sans toucher au reste. */
function migrateV1toV2(c: Career): void {
  if (!c.world || !c.world.clubs) return;
  if (!c.world.staff) {
    c.world.ledger = {};
    generateWorldStaff(c.world);
    c.world.schemaVersion = 2;
  }
  c.season.news ??= [];
  c.mandates ??= defaultMandates(c.world.currentDate);
  c.proposals ??= [];
  c.nextProposalId ??= 1;
  c.audit ??= [];
  c.cooldowns ??= {};
  c.lastWages ??= {};
  c.schemaVersion = 2;
}

/**
 * Sauvegardes du jalon 3 : contrats des joueurs, comptabilité complète et marché des transferts.
 * Le monde (fictif) de ces parties est conservé tel quel ; les nouvelles parties utilisent les vrais clubs.
 */
function migrateV2toV3(c: Career): void {
  const w = c.world;
  if (!w || !w.clubs) return;
  w.nextPlayerNumber ??= inferNextPlayerNumber(w);
  for (const p of Object.values(w.players)) p.contract ??= null;
  if (!w.finance || Object.keys(w.finance).length === 0) {
    w.finance = {};
    w.ledger = {};
    initFinances(w);
    refreshAbroadPool(w);
  }
  w.schemaVersion = 3;
  c.season.offers ??= [];
  c.season.playoff ??= null;
  if (!c.mandates.some((m) => m.domain !== 'staff-renewal')) c.mandates.push(...playerMandates(w.currentDate));
  c.budgetYear ??= null;
  c.schemaVersion = 3;
}
