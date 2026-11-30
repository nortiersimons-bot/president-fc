/**
 * Bilan de fin de mois : le 1er de chaque mois de saison, un récapitulatif du mois écoulé (résultats,
 * classement, trésorerie, jauges d'image, confiance de l'actionnaire) et des décisions marquantes du
 * président avec leur effet. Uniquement des chiffres de la partie.
 */
import { imageOf } from './imagePresident.ts';
import { boardOf } from './board.ts';
import { standingsFor } from './competition/season.ts';
import { dilemmasOf } from './dilemmas.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';

export interface MonthSnapshot {
  date: IsoDate;
  /** Trésorerie en euros. */
  cash: number;
  position: number;
  points: number;
  confidence: number;
  public: number;
  sponsors: number;
  media: number;
}

export interface MonthRecap {
  /** Mois écoulé, au format AAAA-MM. */
  month: string;
  from: MonthSnapshot;
  to: MonthSnapshot;
  results: ('V' | 'N' | 'D')[];
  goalsFor: number;
  goalsAgainst: number;
  decisions: { date: IsoDate; title: string; choice: string; effect: string }[];
}

export interface MonthlyState {
  snapshot: MonthSnapshot;
  pending: MonthRecap | null;
  history: MonthRecap[];
}

function snapshot(c: Career): MonthSnapshot {
  const club = c.world.clubs[c.clubId]!;
  const comp = c.season.competitions.find((x) => x.kind === 'league' && x.divisionId === club.divisionId);
  const table = comp ? standingsFor(c.season, comp.id) : [];
  const i = table.findIndex((r) => r.clubId === c.clubId);
  const img = imageOf(c);
  return {
    date: c.world.currentDate,
    cash: Math.round(c.world.finance[c.clubId]!.cash / 100),
    position: i + 1,
    points: table[i]?.points ?? 0,
    confidence: boardOf(c).confidence,
    public: Math.round(img.public),
    sponsors: Math.round(img.sponsors),
    media: Math.round(img.media),
  };
}

export function monthlyOf(c: Career): MonthlyState {
  c.monthly ??= { snapshot: snapshot(c), pending: null, history: [] };
  return c.monthly;
}

/** Le 1er du mois : bilan du mois écoulé, puis nouvelle photo de départ. */
export function monthlyDaily(c: Career): void {
  if (c.phase !== 'season') return;
  const m = monthlyOf(c);
  const d = c.world.currentDate;
  if (d.slice(8) !== '01' || m.snapshot.date >= d) return;
  const from = m.snapshot;
  const to = snapshot(c);
  const fixtures = c.season.fixtures.filter((f) => f.result && f.date >= from.date && f.date < d && (f.homeId === c.clubId || f.awayId === c.clubId));
  let gf = 0;
  let ga = 0;
  const results = fixtures.map((f) => {
    const home = f.homeId === c.clubId;
    const a = home ? f.result!.homeGoals : f.result!.awayGoals;
    const b = home ? f.result!.awayGoals : f.result!.homeGoals;
    gf += a; ga += b;
    return a > b ? 'V' : a < b ? 'D' : 'N';
  }) as MonthRecap['results'];
  const decisions: MonthRecap['decisions'] = dilemmasOf(c).log
    .filter((o) => o.date >= from.date && o.date < d)
    .slice(0, 3)
    .map((o) => ({ date: o.date, title: o.title, choice: o.choice, effect: o.later ?? o.immediate }));
  for (const x of c.surprises?.log ?? []) {
    if (decisions.length >= 3) break;
    if (x.date >= from.date && x.date < d) decisions.push({ date: x.date, title: x.title, choice: x.choice, effect: x.effect });
  }
  for (const a of c.audit) {
    if (decisions.length >= 3) break;
    if (a.actor === 'Président' && a.date >= from.date && a.date < d) decisions.push({ date: a.date, title: a.action, choice: a.detail, effect: '' });
  }
  const recap: MonthRecap = { month: from.date.slice(0, 7), from, to, results, goalsFor: gf, goalsAgainst: ga, decisions };
  m.pending = recap;
  m.history.unshift(recap);
  if (m.history.length > 12) m.history.length = 12;
  m.snapshot = to;
}

export function dismissMonthly(c: Career): string {
  monthlyOf(c).pending = null;
  return '';
}
