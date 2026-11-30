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
