/**
 * Phase 5 · Lieu « Stade et vie du club » : le stade vu un jour de match.
 * Affluences réelles des derniers matchs à domicile (abonnés, billets, places vides, supporters refoulés), recette
 * de chaque match tirée du grand livre, humeur des tribunes (jauges d'image et groupes de supporters), prochain match
 * à domicile. Rien de nouveau n'est simulé : c'est une lecture de l'état de la partie.
 */
import type { Career } from './career.ts';
import { myFixtures } from './career.ts';
import { imageOf } from './imagePresident.ts';
import type { SupporterGroup } from './finance/image.ts';
import { cents, type Cents } from './money.ts';
import type { IsoDate } from './world/types.ts';

export interface HomeGate {
  date: IsoDate;
  opponent: string;
  short: string;
  attendance: number;
  holders: number;
  tickets: number;
  empty: number;
  turnedAway: number;
  fill: number;
  revenue: Cents;
  result: string;
}

export interface StadiumLife {
  name: string;
  capacity: number;
  holders: number;
  waitlist: number;
  prices: { matchday: Cents; seasonTicket: Cents };
  gates: HomeGate[];
  avgFill: number;
  avgAttendance: number;
  groups: { id: SupporterGroup; value: number }[];
  gauges: { public: number; sponsors: number; media: number };
  next: { date: IsoDate; opponent: string; opponentReputation: number } | null;
}

export function stadiumLife(c: Career, n = 8): StadiumLife {
  const club = c.world.clubs[c.clubId]!;
  const f = c.world.finance[c.clubId]!;
  const ledger = c.world.ledger[c.clubId] ?? [];
  const cap = club.stadiumCapacity;
  const mine = myFixtures(c);
  const played = mine.filter((x) => x.result && x.homeId === c.clubId && !x.neutral && x.attendance !== undefined).sort((a, b) => b.date.localeCompare(a.date)).slice(0, n).reverse();
  const holdersIn = Math.round(f.seasonTicketHolders * 0.85);
  const gates: HomeGate[] = played.map((x) => {
    const opp = c.world.clubs[x.awayId];
    const att = x.attendance!;
    const holders = Math.min(att, holdersIn);
    const revenue = ledger.filter((t) => t.date === x.date && (t.category === 'ticketing' || t.category === 'matchday-extras')).reduce((s, t) => s + t.cash, 0);
    const r = x.result!;
    return {
      date: x.date, opponent: opp?.name ?? '', short: opp?.shortName ?? '', attendance: att, holders, tickets: att - holders, empty: Math.max(0, cap - att),
      turnedAway: x.turnedAway ?? 0, fill: cap > 0 ? att / cap : 0, revenue: cents(revenue), result: `${r.homeGoals}-${r.awayGoals}`,
    };
  });
  const img = imageOf(c);
  const nx = mine.filter((x) => !x.result && x.homeId === c.clubId && !x.neutral && x.date >= c.world.currentDate).sort((a, b) => a.date.localeCompare(b.date))[0];
  const opp = nx ? c.world.clubs[nx.awayId] : undefined;
  return {
    name: club.stadiumName ?? `Stade de ${club.city}`,
    capacity: cap, holders: f.seasonTicketHolders, waitlist: f.seasonTicketWaitlist ?? 0, prices: f.prices, gates,
    avgFill: gates.length ? gates.reduce((s, g) => s + g.fill, 0) / gates.length : 0,
    avgAttendance: gates.length ? Math.round(gates.reduce((s, g) => s + g.attendance, 0) / gates.length) : 0,
    groups: (['ultras', 'official', 'subscribers'] as SupporterGroup[]).map((id) => ({ id, value: img.groups[id] })),
    gauges: { public: img.public, sponsors: img.sponsors, media: img.media },
    next: nx && opp ? { date: nx.date, opponent: opp.name, opponentReputation: opp.reputation } : null,
  };
}

/* ------------------------------------------------------------------ */
/* Reprise 0.67 · lot 4 : tribunes par secteur                         */
/* ------------------------------------------------------------------ */

export type SectorId = 'principale' | 'opposee' | 'virage' | 'visiteurs';
export interface Sector {
  id: SectorId;
  label: string;
  capacity: number;
  /** Spectateurs du dernier match à domicile dans ce secteur. */
  present: number;
  fill: number;
  /** Ambiance (0-100) : humeur des groupes qui occupent la tribune. */
  mood: number;
  who: string;
  /** Incidents de la saison attribués à ce secteur (journal). */
  incidents: number;
}

/**
 * Le dernier match à domicile vu tribune par tribune. La répartition suit l'état de la partie : les abonnés et les
 * familles en tribune principale, le groupe ultra dans son virage (rempli d'abord), les visiteurs selon la
 * réputation de l'adversaire ; l'ambiance vient des organisations de supporters et des jauges d'image ; les incidents
 * de la saison sont ceux du journal.
 */
export function stadiumSectors(c: Career, fixtureId?: string): Sector[] {
  const club = c.world.clubs[c.clubId]!;
  const cap = club.stadiumCapacity;
  const caps: Record<SectorId, number> = {
    principale: Math.round(cap * 0.34), opposee: Math.round(cap * 0.3), virage: Math.round(cap * 0.2), visiteurs: 0,
  };
  caps.visiteurs = cap - caps.principale - caps.opposee - caps.virage;
  const played = myFixtures(c).filter((x) => x.result && x.homeId === c.clubId && !x.neutral && x.attendance !== undefined);
  const last = (fixtureId ? played.find((x) => x.id === fixtureId) : undefined) ?? played.sort((a, b) => b.date.localeCompare(a.date))[0];
  const att = last?.attendance ?? 0;
  const opp = last ? c.world.clubs[last.awayId] : undefined;
  const img = imageOf(c);
  const away = Math.min(caps.visiteurs, Math.round(att * 0.03 + (opp?.reputation ?? 0) * 6));
  let home = att - away;
  const ultraFill = Math.min(1, 0.55 + img.groups.ultras / 200);
  const virage = Math.min(caps.virage, Math.round(caps.virage * ultraFill), home); home -= virage;
  // Les deux tribunes latérales se partagent le public, la principale (abonnés, familles, loges) un peu plus remplie :
  // un stade à moitié plein n'a pas une tribune vide en face.
  const sideCap = caps.principale + caps.opposee;
  let principale = Math.min(caps.principale, Math.round(home * Math.min(1, (caps.principale / Math.max(1, sideCap)) * 1.2)));
  const opposee = Math.min(caps.opposee, home - principale);
  principale = Math.min(caps.principale, home - opposee); home -= principale + opposee;
  // Stade presque plein : le reste du public trouve place dans le virage, puis dans le parcage.
  const virageAll = virage + Math.min(caps.virage - virage, home); home -= virageAll - virage;
  const awayAll = away + Math.min(caps.visiteurs - away, Math.max(0, home));
  const assoc = c.sim?.association;
  const trustOf = (k: string, fallback: number) => assoc?.orgs.find((o) => o.kind === k)?.trust ?? fallback;
  const seasonStart = c.season.fixtures.reduce((m, f) => (f.date < m ? f.date : m), c.world.currentDate);
  const incidents = (c.sim?.journal ?? []).filter((e) => e.kind === 'incident' && e.date >= seasonStart).length;
  const mk = (id: SectorId, label: string, present: number, mood: number, who: string, inc = 0): Sector => ({ id, label, capacity: caps[id], present, fill: caps[id] ? present / caps[id] : 0, mood: Math.round(mood), who, incidents: inc });
  return [
    mk('principale', 'Tribune principale', principale, (img.groups.subscribers + trustOf('familles', img.public)) / 2, 'Abonnés, familles, loges'),
    mk('opposee', 'Tribune opposée', opposee, (img.groups.official + trustOf('federation', img.groups.official)) / 2, 'Clubs de supporters, billets'),
    mk('virage', 'Virage', virageAll, (img.groups.ultras + trustOf('ultras', img.groups.ultras)) / 2, 'Groupe ultra', incidents),
    mk('visiteurs', 'Parcage visiteurs', awayAll, 50, opp ? `Supporters de ${opp.shortName ?? opp.name}` : 'Visiteurs'),
  ];
}
