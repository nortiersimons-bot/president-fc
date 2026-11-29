/**
 * Le stade vu du bureau du président : lancer ou abandonner un projet, et recevoir les étapes
 * (permis, recours, travaux, ouverture) dans la messagerie.
 */
import { cents, formatEuros } from './money.ts';
import { postMessage } from './inbox.ts';
import type { Career } from './career.ts';
import { abandonProject, launchProject, occupancyOf, stadiumOf, type Occupancy, type ProjectRequest } from './finance/stadium.ts';
import { audit } from './staff/president.ts';
import { REAL_ATTENDANCE } from './world/attendance.ts';

export function launchStadium(c: Career, req: ProjectRequest): string {
  const club = c.world.clubs[c.clubId]!;
  const f = c.world.finance[c.clubId]!;
  const p = launchProject(c.world, club, f, req);
  const clubCost = p.costEuros - p.communeEuros;
  const ownFunds = clubCost - p.loanEuros;
  const monthly = Math.ceil(clubCost / p.worksMonths);
  audit(c, 'Président', 'Projet de stade lancé', `${p.label} : ${formatEuros(cents(p.costEuros * 100))}`);
  postMessage(c, {
    kind: 'info',
    title: `Stade : ${p.label}`,
    body:
      `${p.log[0]!.text} Financement : ${formatEuros(cents(ownFunds * 100))} de fonds propres` +
      (p.loanEuros ? `, ${formatEuros(cents(p.loanEuros * 100))} d’emprunt bancaire` : '') +
      (p.communeEuros ? `, ${formatEuros(cents(p.communeEuros * 100))} de la commune` : '') +
      `. Pendant ${p.worksMonths} mois de travaux, environ ${formatEuros(cents(monthly * 100))} sortiront de la caisse chaque mois.`,
  });
  return `Projet lancé : ${p.label}. Décision de permis attendue dans environ un an.`;
}

export function abandonStadium(c: Career, id: string): string {
  abandonProject(c.world, c.world.finance[c.clubId]!, id);
  audit(c, 'Président', 'Projet de stade abandonné', id);
  return 'Projet abandonné.';
}

/** Les étapes du jour des projets du club du président arrivent dans la messagerie. */
export function stadiumDailyForPresident(c: Career): void {
  const f = c.world.finance[c.clubId];
  if (!f?.stadium) return;
  const today = c.world.currentDate;
  for (const p of stadiumOf(f).projects) {
    for (const e of p.log) if (e.date === today && !e.text.startsWith('Projet lancé')) postMessage(c, { kind: 'info', title: `Stade : ${p.label}`, body: e.text });
  }
}


/** Remplissage du stade du président pour la saison en cours. */
export function currentOccupancy(c: Career): Occupancy {
  const club = c.world.clubs[c.clubId]!;
  const f = c.world.finance[c.clubId]!;
  return occupancyOf(c.season.fixtures, c.clubId, club.stadiumCapacity, f.seasonTicketHolders, f.prices.matchday, `${c.season.year}-${String((c.season.year + 1) % 100).padStart(2, '0')}`);
}

/** Garde le remplissage de la saison qui se termine (appelé avant le changement de saison). */
export function archiveOccupancy(c: Career): void {
  const occ = currentOccupancy(c);
  if (!occ.matches) return;
  const st = stadiumOf(c.world.finance[c.clubId]!);
  (st.occupancyHistory ??= []).unshift(occ);
  if (st.occupancyHistory.length > 10) st.occupancyHistory.length = 10;
}

export interface AttendanceRow {
  clubId: string;
  matches: number;
  average: number;
  capacity: number;
  fillPct: number;
  /** Repère réel publié pour la saison 2026-27 (moyenne après 7 journées), s'il existe. */
  real?: number;
}

/** Classement des affluences de la division du club : matchs de championnat à domicile de la saison. */
export function attendanceRanking(c: Career): AttendanceRow[] {
  const club = c.world.clubs[c.clubId]!;
  const div = c.world.divisions.find((d) => d.id === club.divisionId)!;
  const league = c.season.competitions.find((x) => x.kind === 'league' && x.divisionId === div.id)?.id;
  const rows = div.clubIds.map((id) => {
    const fx = c.season.fixtures.filter((f) => f.homeId === id && f.competitionId === league && f.attendance !== undefined);
    const average = fx.length ? Math.round(fx.reduce((s, f) => s + f.attendance!, 0) / fx.length) : 0;
    const capacity = c.world.clubs[id]!.stadiumCapacity;
    return { clubId: id, matches: fx.length, average, capacity, fillPct: capacity ? Math.round((average / capacity) * 1000) / 10 : 0, ...(REAL_ATTENDANCE[id] ? { real: REAL_ATTENDANCE[id] } : {}) };
  });
  return rows.sort((a, b) => b.average - a.average || (b.real ?? 0) - (a.real ?? 0));
}
