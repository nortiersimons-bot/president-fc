/**
 * Bilan de présidence et livre d'histoire du club.
 * Le bilan juge la saison sur plusieurs plans, toujours par rapport au contexte (objectif, effectif, point de départ),
 * pas sur le seul classement. Le livre garde les records et les moments qui ont marqué le mandat.
 */
import { u } from './world/context.ts';
import { CONT_NAME } from './world/continentalData.ts';
import { boardOf } from './board.ts';
import { expectedPosition, myLeagueCompetitionId, type Career } from './career.ts';
import { standingsFor, titleWinners, type SeasonSummary } from './competition/season.ts';
import { commitmentsOf } from './commitments.ts';
import { imageOf } from './imagePresident.ts';
import { cents, formatEuros } from './money.ts';
import { ACTORS, PROJECTS, territoryOf, type ActorId } from './territory.ts';
import { isOwnerMode, wealth } from './owner.ts';
import type { IsoDate } from './world/types.ts';

export interface SeasonSnapshot { year: number; date: IsoDate; cash: number; confidence: number; territory: number; image: number; wealth?: number }
export type CriterionKey = 'sport' | 'finances' | 'formation' | 'territoire' | 'image' | 'gouvernance';
export interface ReviewCriterion { key: CriterionKey; label: string; score: number; text: string }
export interface PresidencyReview {
  year: number;
  division: string;
  position: number | null;
  objective: number;
  criteria: ReviewCriterion[];
  overall: number;
  verdict: string;
  /** Faits marquants de la saison, du point de vue du président. */
  highlights: string[];
  /** Le bilan ne couvre qu'une partie de la saison (arrivée en cours de route). */
  partial?: boolean;
}
export interface ClubRecord { year: number; text: string; value: number }
export type RecordKey = 'bestFinish' | 'biggestWin' | 'attendance' | 'sale' | 'purchase';
export interface BookEntry { year: number; date: IsoDate; text: string }
export interface PresidencyState {
  start?: SeasonSnapshot;
  reviews: PresidencyReview[];
  records: Partial<Record<RecordKey, ClubRecord>>;
  book: BookEntry[];
}

export const CRITERIA_WEIGHTS: Record<CriterionKey, number> = { sport: 30, finances: 25, gouvernance: 15, formation: 10, territoire: 10, image: 10 };
export const RECORD_LABELS: Record<RecordKey, string> = {
  bestFinish: 'Meilleur classement',
  biggestWin: 'Plus large victoire',
  attendance: 'Record d’affluence',
  sale: 'Vente record',
  purchase: 'Achat record',
};

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));
const ord = (n: number) => `${n}${n === 1 ? 'er' : 'e'}`;
const place = (n: number) => `${n}${n === 1 ? 're' : 'e'} place`;
const season = (y: number) => `${y}-${String(y + 1).slice(2)}`;

export function presidencyOf(c: Career): PresidencyState {
  c.presidency ??= { reviews: [], records: {}, book: [] };
  return c.presidency;
}

function territoryAvg(c: Career): number {
  if (!c.territory) return 50;
  const t = territoryOf(c);
  const ids = Object.keys(ACTORS) as ActorId[];
  return ids.reduce((a, k) => a + t.relations[k], 0) / ids.length;
}
function imageAvg(c: Career): number {
  const i = imageOf(c);
  return (i.public + i.sponsors + i.media) / 3;
}

function snapshot(c: Career): SeasonSnapshot {
  return {
    year: c.season.year,
    date: c.world.currentDate,
    cash: c.world.finance[c.clubId]!.cash,
    confidence: boardOf(c).confidence,
    ...(isOwnerMode(c) ? { wealth: wealth(c).net } : {}),
    territory: territoryAvg(c),
    image: imageAvg(c),
  };
}

/** Point de départ de la saison : posé à l'arrivée du président, puis à chaque nouvelle saison. */
export function presidencyDaily(c: Career): void {
  const p = presidencyOf(c);
  if (!p.start || p.start.year !== c.season.year) p.start = snapshot(c);
}

function addBook(c: Career, text: string): void {
  const p = presidencyOf(c);
  p.book.unshift({ year: c.season.year, date: c.world.currentDate, text });
  if (p.book.length > 120) p.book.length = 120;
}

function beat(c: Career, key: RecordKey, value: number, text: string, better: (a: number, b: number) => boolean = (a, b) => a > b): void {
  const r = presidencyOf(c).records;
  const old = r[key];
  if (old && !better(value, old.value)) return;
  r[key] = { year: c.season.year, text, value };
  if (old) addBook(c, `Nouveau record, ${RECORD_LABELS[key].toLowerCase()} : ${text}.`);
}

/** Bilan de la saison qui s'achève : appelé quand le classement final est connu, avant l'intersaison. */
export function presidencySeasonReview(c: Career): PresidencyReview {
  const p = presidencyOf(c);
  const w = c.world;
  const id = c.clubId;
  const start = p.start ?? snapshot(c);
  const from = start.date;
  const club = w.clubs[id]!;
  const div = w.divisions.find((d) => d.id === club.divisionId)!;
  const leagueId = myLeagueCompetitionId(c);
  const rows = standingsFor(c.season, leagueId);
  const position = rows.findIndex((r) => r.clubId === id) + 1 || null;
  const b = boardOf(c);
  const objective = b.objective.position;
  const expected = expectedPosition(w, id);
  const mine = c.season.fixtures.filter((f) => (f.homeId === id || f.awayId === id) && f.result);
  const highlights: string[] = [];

  // Sport : par rapport à l'objectif fixé et à ce que valait l'effectif.
  let sport = 50;
  let sportText = 'Pas de classement final.';
  if (position) {
    sport = clamp(60 + (objective - position) * 6 + (expected - position) * 3);
    const relegation = position > rows.length - 2;
    sportText = `${ord(position)} en ${div.name}, objectif ${ord(objective)}. L’effectif valait plutôt la ${place(expected)}${position < expected ? ' : le groupe a fait mieux que son niveau' : position > expected + 2 ? ' : il a fait moins bien que son niveau' : ''}.`;
    if (relegation) sport = Math.min(sport, 25);
  }
  if (c.season.cup.winnerId === id) { sport = clamp(sport + 15); sportText += ' Coupe remportée.'; highlights.push('Vainqueur de la coupe.'); }
  const run = c.season.europe?.runs.find((r) => r.clubId === id);
  if (run) { sport = clamp(sport + 5); sportText += ` Parcours européen : ${run.history.at(-1)?.toLowerCase() ?? 'engagé'}.`; }
  for (const ctState of [c.season.continental, c.season.continental2]) {
    const cont = ctState?.runs.find((r) => r.clubId === id);
    if (!cont) continue;
    const won = ctState!.winnerId === id;
    sport = clamp(sport + (won ? 15 : 5));
    sportText += ` Parcours en ${CONT_NAME[ctState!.comp]} : ${cont.history.at(-1)?.replace(/^[^:]+: /, '') ?? 'engagé'}.`;
    if (won) highlights.push(`Vainqueur de la ${CONT_NAME[ctState!.comp]}.`);
  }

  // Finances : résultat de la saison et trésorerie.
  const ledger = (w.ledger[id] ?? []).filter((t) => t.date >= from);
  const ops = ledger.filter((t) => !['capital', 'loan', 'loan-repayment'].includes(t.category));
  const result = ops.reduce((a, t) => a + t.pnl, 0) / 100;
  const revenue = Math.max(1, ops.filter((t) => t.pnl > 0).reduce((a, t) => a + t.pnl, 0) / 100);
  const capital = ledger.filter((t) => t.category === 'capital').reduce((a, t) => a + t.cash, 0) / 100;
  const cash = w.finance[id]!.cash;
  let fin = clamp(60 + (result / revenue) * 150 - (cash < 0 ? 15 : 0) - (capital > revenue * 0.2 ? 10 : 0));
  const finText = `Résultat ${result >= 0 ? '+' : ''}${eur(result)}, trésorerie de ${formatEuros(cents(start.cash))} à ${formatEuros(cents(cash))}${capital > 0 ? `, dont ${eur(capital)} apportés par l’actionnaire` : ''}.`;
  if (!Number.isFinite(fin)) fin = 50;

  // Formation : temps de jeu donné aux jeunes, ventes de jeunes formés.
  const minutes = new Map<string, number>();
  for (const f of mine) for (const l of f.result!.players) {
    const side = f.homeId === id ? 'home' : 'away';
    if (l.side === side) minutes.set(l.playerId, (minutes.get(l.playerId) ?? 0) + l.minutes);
  }
  const yearEnd = `${c.season.year + 1}-06-30`;
  const ageAt = (birth: IsoDate) => Number(yearEnd.slice(0, 4)) - Number(birth.slice(0, 4)) - (yearEnd.slice(5) < birth.slice(5) ? 1 : 0);
  const young = [...minutes].filter(([pid, m]) => m >= 90 && w.players[pid] && ageAt(w.players[pid]!.birthDate) <= 21);
  const youngMin = young.reduce((a, [, m]) => a + m, 0);
  const fifa = ledger.filter((t) => t.label.startsWith('Indemnité de formation')).reduce((a, t) => a + t.cash, 0) / 100;
  const form = clamp(35 + young.length * 8 + youngMin / 250 + (fifa > 0 ? 10 : 0));
  const formText = young.length
    ? `${young.length} joueur${young.length > 1 ? 's' : ''} de 21 ans ou moins ${young.length > 1 ? 'ont' : 'a'} joué (${youngMin.toLocaleString('fr-BE')} minutes)${fifa > 0 ? `, ${eur(fifa)} d’indemnités de formation` : ''}.`
    : 'Aucun jeune de 21 ans ou moins n’a eu de vrai temps de jeu.';

  // Territoire : niveau et évolution des relations, chantiers livrés.
  const tNow = territoryAvg(c);
  const delivered = (c.territory?.projects ?? []).filter((r) => r.status === 'done' && r.doneOn >= from && r.doneOn <= w.currentDate);
  const terr = clamp(50 + (tNow - 50) + (tNow - start.territory) * 2 + delivered.length * 5);
  const terrText = `Relations locales en moyenne ${Math.round(tNow)}/100 (${tNow >= start.territory ? '+' : ''}${Math.round(tNow - start.territory)} sur la saison)${delivered.length ? `, ${delivered.length} projet${delivered.length > 1 ? 's' : ''} livré${delivered.length > 1 ? 's' : ''}` : ''}.`;
  for (const r of delivered) highlights.push(`Projet livré : ${PROJECTS.find((x) => x.id === r.id)?.label.toLowerCase()}.`);

  // Image : jauges et promesses publiques.
  const iNow = imageAvg(c);
  const due = commitmentsOf(c).list.filter((k) => k.dueOn >= from && k.status !== 'open');
  const kept = due.filter((k) => k.status === 'kept').length;
  const broken = due.length - kept;
  const img = clamp(iNow + (iNow - start.image) * 2 + kept * 3 - broken * 6);
  const imgText = `Image moyenne ${Math.round(iNow)}/100 (${iNow >= start.image ? '+' : ''}${Math.round(iNow - start.image)})${due.length ? `, promesses tenues ${kept} sur ${due.length}` : ''}.`;
  if (broken) highlights.push(`${broken} promesse${broken > 1 ? 's' : ''} non tenue${broken > 1 ? 's' : ''} : les supporters s’en souviendront.`);

  // Gouvernance : confiance de l'actionnaire.
  let gov = clamp(b.confidence + (b.confidence - start.confidence));
  let govText = `Confiance de l’actionnaire ${b.confidence}/100 (${b.confidence >= start.confidence ? '+' : ''}${b.confidence - start.confidence}).`;
  let govLabel = 'Actionnaire';
  if (isOwnerMode(c)) {
    // Propriétaire : solidité de son patrimoine (évolution de la valeur nette et liquidités disponibles).
    const wv = wealth(c);
    const from0 = start.wealth ?? wv.net;
    const change = from0 > 0 ? (wv.net - from0) / from0 : 0;
    gov = clamp(60 + change * 150 - (wv.runwayMonths < 6 ? 20 : 0) - (c.owner!.distressSince ? 30 : 0));
    govText = `Patrimoine net ${formatEuros(cents(Math.round(wv.net)))} (${change >= 0 ? '+' : ''}${Math.round(change * 100)} % sur la saison), ${Number.isFinite(wv.runwayMonths) ? `${Math.round(wv.runwayMonths)} mois de liquidités` : 'liquidités sans échéance'}.`;
    govLabel = 'Patrimoine';
  }

  const criteria: ReviewCriterion[] = [
    { key: 'sport', label: 'Sport', score: sport, text: sportText },
    { key: 'finances', label: 'Finances', score: fin, text: finText },
    { key: 'gouvernance', label: govLabel, score: gov, text: govText },
    { key: 'formation', label: 'Formation', score: form, text: formText },
    { key: 'territoire', label: 'Territoire', score: terr, text: terrText },
    { key: 'image', label: 'Image', score: img, text: imgText },
  ];
  const overall = Math.round(criteria.reduce((a, k) => a + k.score * CRITERIA_WEIGHTS[k.key], 0) / 100);
  const verdict = overall >= 70 ? 'Saison réussie' : overall >= 55 ? 'Saison correcte' : overall >= 40 ? 'Saison mitigée' : 'Saison ratée';

  // Transferts marquants et records.
  const sales = ledger.filter((t) => t.category === 'transfer-sale' && t.label.startsWith('Vente de ')).map((t) => {
    const m = /\(([\d\s\u202f\u00a0.]+)[^\d)]*\)$/.exec(t.label);
    return { who: t.label.replace(/^Vente de /, '').replace(/\s*\([^)]*\)$/, ''), euros: m ? Number(m[1]!.replace(/\D/g, '')) : t.cash / 100 };
  }).sort((a, b2) => b2.euros - a.euros);
  const buys = Object.values(w.finance[id]!.registrations).filter((r) => r.startDate >= from && w.players[r.playerId]).map((r) => {
    const pl = w.players[r.playerId]!;
    return { who: `${pl.firstName} ${pl.lastName}`, euros: r.cost / 100 };
  }).sort((a, b2) => b2.euros - a.euros);
  const sale = sales[0], buy = buys[0];
  if (sale && sale.euros >= u(100_000)) highlights.push(`Plus grosse vente : ${sale.who} (${eur(sale.euros)}).`);
  if (buy && buy.euros >= u(100_000)) highlights.push(`Plus gros achat : ${buy.who} (${eur(buy.euros)}).`);
  if (sale) beat(c, 'sale', sale.euros, `${sale.who}, ${eur(sale.euros)} (${season(c.season.year)})`);
  if (buy) beat(c, 'purchase', buy.euros, `${buy.who}, ${eur(buy.euros)} (${season(c.season.year)})`);
  if (position) {
    const rank = div.level * 100 + position;
    beat(c, 'bestFinish', rank, `${ord(position)} en ${div.name} (${season(c.season.year)})`, (a, b2) => a < b2);
  }
  for (const f of mine) {
    const home = f.homeId === id;
    const us = home ? f.result!.homeGoals : f.result!.awayGoals;
    const them = home ? f.result!.awayGoals : f.result!.homeGoals;
    const opp = w.clubs[home ? f.awayId : f.homeId]?.name ?? '';
    if (us - them >= 3) beat(c, 'biggestWin', (us - them) * 100 + us, `${us}-${them} ${home ? 'contre' : 'à'} ${opp} (${season(c.season.year)})`);
    if (home && f.attendance) beat(c, 'attendance', f.attendance, `${f.attendance.toLocaleString('fr-BE')} spectateurs contre ${opp} (${season(c.season.year)})`);
  }

  const review: PresidencyReview = { year: c.season.year, division: div.name, position, objective, criteria, overall, verdict, highlights, ...(start.year === c.season.year && start.date > `${c.season.year}-07-15` ? { partial: true } : {}) };
  p.reviews = [review, ...p.reviews.filter((r) => r.year !== review.year)];
  addBook(c, `${season(c.season.year)} : ${verdict.toLowerCase()} (${overall}/100)${position ? `, ${ord(position)} en ${div.name}` : ''}.`);
  return review;
}

/** Moments de l'intersaison : montée, descente, coupe, Europe. */
export function presidencySeasonClosed(c: Career, summary: SeasonSummary): void {
  const id = c.clubId;
  const y = summary.year;
  const up = summary.promoted.find((m) => m.clubId === id);
  const down = summary.relegated.find((m) => m.clubId === id);
  const p = presidencyOf(c);
  const push = (text: string) => p.book.unshift({ year: y, date: c.world.currentDate, text });
  if (summary.cupWinnerId === id) push(`${season(y)} : la coupe est au club.`);
  if (titleWinners(summary).includes(id)) push(`${season(y)} : champion.`);
  if (up) push(`${season(y)} : montée en ${up.to}.`);
  if (down) push(`${season(y)} : descente en ${down.to}.`);
  const eu = summary.europe?.find((r) => r.clubId === id);
  if (eu) push(`${season(y)} : campagne européenne, ${eu.history.at(-1)?.toLowerCase() ?? 'engagé'}.`);
  for (const sc of [summary.continental, summary.continental2]) {
    const ct = sc?.runs.find((r) => r.clubId === id);
    if (ct) push(`${season(y)} : ${sc!.name}, ${ct.history.at(-1)?.replace(/^[^:]+: /, '') ?? 'engagé'}.`);
  }
}
