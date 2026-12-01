/**
 * Transformation v2 · lot G : le monde du football, vu du bureau du président.
 *
 * - Les rivaux de la division : propriétaire (décrit par son type, jamais nommé), entraîneur et depuis quand, modèle
 *   économique et ce qui l'a changé, moyens (rang de la masse salariale et de la force de l'effectif dans la division,
 *   pas de montant), trajectoire saison par saison, décisions récentes inscrites au journal.
 * - Les anciens joueurs du club : on les suit après leur départ tant qu'ils jouent dans un championnat simulé (club,
 *   minutes, niveau en fin de saison). Un départ à l'étranger ou une fin de carrière est dit comme tel : ces joueurs
 *   ne sont plus simulés et la vue ne prétend pas le contraire.
 * - L'histoire de la division depuis le début de la partie (champions, coupe, montées, descentes, place du club).
 * - La portée du monde : ce qui est simulé match par match, ce qui l'est de façon agrégée, ce qui n'est qu'un
 *   répertoire.
 *
 * Aucune règle nouvelle ici, sauf le suivi des anciens joueurs (`trackDepartures`, appelé chaque jour, et une ligne de
 * parcours par saison pour ceux qui jouent encore dans le pays).
 */
import type { Career } from './career.ts';
import { CLUB_MODEL_LABEL, clubModelOf } from './clubModels.ts';
import { standingsFor } from './competition/season.ts';
import { isSimulatedClub, playerWageBill } from './finance/setup.ts';
import { isDerby } from './press.ts';
import { simOf, type CareerLine } from './sim/core.ts';
import { minutesSince } from './sim/careers.ts';
import { activeTakeover } from './sim/worldLife.ts';
import { ownerOf, type OwnerKind } from './world/owners.ts';
import { COUNTRIES } from './world/geo.ts';
import { PACKS, isPackCountry } from './world/packs.ts';
import { ageAt, daysBetween } from './world/dates.ts';
import { playerAbility } from './world/positions.ts';
import type { Club, IsoDate, Player, Position } from './world/types.ts';

const POS: Record<Position, string> = { GK: 'Gardien', CB: 'Défenseur central', FB: 'Latéral', DM: 'Milieu défensif', CM: 'Milieu', AM: 'Meneur', W: 'Ailier', ST: 'Attaquant' };
const short = (cl: Club | undefined) => cl?.shortName ?? cl?.name ?? '—';

/* ------------------------------------------------------------------ */
/* Rivaux                                                              */
/* ------------------------------------------------------------------ */

const OWNER_KIND: Record<OwnerKind, string> = {
  personne: 'Un particulier',
  'société': 'Une société',
  fonds: 'Un fonds d’investissement',
  'groupe multiclubs': 'Un groupe multiclub',
  association: 'Les membres du club (association)',
  consortium: 'Un consortium',
};

export interface RivalMove { date: IsoDate; text: string; mine: boolean }

export interface RivalCard {
  clubId: string;
  name: string;
  short: string;
  colors: [string, string];
  city: string;
  me: boolean;
  derby: boolean;
  /** Classement actuel dans la division (championnat en cours). */
  position: number | null;
  points: number;
  played: number;
  model: string;
  modelKey: string;
  /** Prudence ou prise de risque, en mots. */
  risk: string;
  modelSince: { date: IsoDate; reason: string } | null;
  owner: string;
  ownerSince: string | null;
  /** Rachat récent : repreneur (type) et ce qu'il change. */
  takeover: { date: IsoDate; buyer: string; until: IsoDate } | null;
  coach: { name: string; since: IsoDate | null; recent: boolean } | null;
  /** Rang de la masse salariale des joueurs dans la division (1 = la plus élevée). */
  wageRank: number;
  /** Rang de la force du onze habituel dans la division (1 = le plus fort). */
  squadRank: number;
  clubs: number;
  /** Meilleurs joueurs du moment (deux). */
  stars: string[];
  /** Saisons terminées depuis le début de la partie, puis la saison en cours. */
  trajectory: { year: number; division: string; level: number; position: number; current?: boolean }[];
  /** Ce qui a bougé (journal du monde), le plus récent d'abord. */
  moves: RivalMove[];
}

const riskLabel = (r: number) => (r >= 0.7 ? 'vit au-dessus de ses moyens' : r >= 0.45 ? 'prend des risques' : 'prudent');

function leagueRows(c: Career, divisionId: string): ReturnType<typeof standingsFor> {
  const comp = c.season.competitions.find((x) => x.kind === 'league' && x.divisionId === divisionId);
  return comp ? standingsFor(c.season, comp.id) : [];
}

function topEleven(c: Career, club: Club): number {
  const xs = club.playerIds.map((id) => c.world.players[id]).filter((p): p is Player => !!p && !p.left).map((p) => playerAbility(p)).sort((a, b) => b - a).slice(0, 11);
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0;
}

/** Les clubs de la division du club (ou d'une autre division simulée), du premier au dernier. */
export function rivalBoard(c: Career, divisionId?: string): RivalCard[] {
  const w = c.world;
  const div = divisionId ?? w.clubs[c.clubId]!.divisionId;
  const rows = leagueRows(c, div);
  const ids = rows.length ? rows.map((r) => r.clubId) : (w.divisions.find((d) => d.id === div)?.clubIds ?? []);
  const clubs = ids.map((id) => w.clubs[id]!).filter(Boolean);
  const byWage = [...clubs].sort((a, b) => playerWageBill(w, b) - playerWageBill(w, a) || a.id.localeCompare(b.id)).map((x) => x.id);
  const bySquad = [...clubs].sort((a, b) => topEleven(c, b) - topEleven(c, a) || a.id.localeCompare(b.id)).map((x) => x.id);
  const journal = simOf(c).journal;
  return clubs.map((club) => {
    const row = rows.find((r) => r.clubId === club.id);
    const m = clubModelOf(w, club.id);
    const owner = ownerOf(club.id, club.reserveOf);
    const tk = activeTakeover(w, club.id) ?? [...(w.takeovers ?? [])].reverse().find((t) => t.clubId === club.id);
    const coachId = club.staffIds.COACH;
    const coach = coachId ? w.staff[coachId] : undefined;
    const names = new Set([club.name, club.shortName].filter(Boolean));
    const moves = journal
      .filter((e) => e.by === 'monde' && e.actors.some((a) => names.has(a)))
      .slice(-6).reverse()
      .map((e) => ({ date: e.date, text: e.title, mine: e.actors.includes(w.clubs[c.clubId]!.name) && club.id !== c.clubId }));
    const stars = club.playerIds.map((id) => w.players[id]).filter((p): p is Player => !!p && !p.left)
      .sort((a, b) => playerAbility(b) - playerAbility(a)).slice(0, 2).map((p) => `${p.firstName} ${p.lastName}`);
    return {
      clubId: club.id, name: club.name, short: short(club), colors: club.colors, city: club.city,
      me: club.id === c.clubId, derby: club.id !== c.clubId && isDerby(club.id, c.clubId),
      position: row ? rows.indexOf(row) + 1 : null, points: row?.points ?? 0, played: row?.played ?? 0,
      model: CLUB_MODEL_LABEL[m.model], modelKey: m.model, risk: riskLabel(m.risk),
      modelSince: m.history[0] ? { date: m.history[0].date, reason: m.history[0].reason } : null,
      owner: tk ? `Repris par ${tk.buyer}` : owner ? `${OWNER_KIND[owner.kind]}${owner.country && COUNTRIES[owner.country] && owner.country !== (club.country ?? 'BEL') ? ` (${COUNTRIES[owner.country]!.name})` : ''}` : club.reserveOf ? `Équipe réserve de ${short(w.clubs[club.reserveOf])}` : 'Actionnariat non publié',
      ownerSince: tk ? tk.date : owner?.since ?? null,
      takeover: tk ? { date: tk.date, buyer: tk.buyer, until: tk.until } : null,
      coach: coach ? { name: `${coach.firstName} ${coach.lastName}`, since: coach.joinedOn, recent: !!coach.joinedOn && daysBetween(coach.joinedOn, w.currentDate) < 183 } : null,
      wageRank: byWage.indexOf(club.id) + 1, squadRank: bySquad.indexOf(club.id) + 1, clubs: clubs.length,
      stars,
      trajectory: trajectoryOf(c, club.id),
      moves,
    };
  });
}

/** Trajectoire d'un club : division et place à la fin de chaque saison jouée, puis la saison en cours. */
export function trajectoryOf(c: Career, clubId: string): RivalCard['trajectory'] {
  const divName = (id: string) => c.world.divisions.find((d) => d.id === id)?.name ?? id;
  const lvl = (id: string) => c.world.divisions.find((d) => d.id === id)?.level ?? 9;
  const out: RivalCard['trajectory'] = [];
  for (const h of c.history) {
    for (const [divId, rows] of Object.entries(h.tables)) {
      const r = rows.find((x) => x.clubId === clubId);
      if (r) { out.push({ year: h.year, division: divName(divId), level: lvl(divId), position: r.position }); break; }
    }
  }
  const club = c.world.clubs[clubId];
  if (club) {
    const rows = leagueRows(c, club.divisionId);
    const i = rows.findIndex((r) => r.clubId === clubId);
    if (i >= 0 && rows.some((r) => r.played > 0)) out.push({ year: c.season.year, division: divName(club.divisionId), level: lvl(club.divisionId), position: i + 1, current: true });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Anciens joueurs                                                     */
/* ------------------------------------------------------------------ */

export interface Alumnus {
  id: string;
  name: string;
  position: Position;
  birthDate: IsoDate;
  /** Arrivé au club (ou présent au début de la partie). */
  since: IsoDate;
  left: IsoDate;
  /** Où il est parti, au moment du départ. */
  to: string;
  how: 'transfert' | 'etranger' | 'libre' | 'fin' | 'autre';
}

/** Suivi des départs : appelé chaque jour. Un joueur qui n'est plus au club (ni prêté par lui) devient un ancien. */
export function trackDepartures(c: Career): void {
  const s = simOf(c);
  const w = c.world;
  const club = w.clubs[c.clubId];
  if (!club) return;
  const here = new Map<string, Player>();
  for (const id of club.playerIds) { const p = w.players[id]; if (p && !p.left) here.set(id, p); }
  for (const p of Object.values(w.players)) if (p.loan?.fromClubId === c.clubId && !p.left) here.set(p.id, p);
  const seen = s.squadSeen;
  const today = w.currentDate;
  if (!seen) { // première fois (partie existante) : on note l'effectif, sans inventer de départs passés
    s.squadSeen = Object.fromEntries([...here.values()].map((p) => [p.id, { n: `${p.firstName} ${p.lastName}`, pos: p.position, b: p.birthDate, since: today }]));
    return;
  }
  let changed = false;
  for (const [id, snap] of Object.entries(seen)) {
    if (here.has(id)) continue;
    const p = w.players[id];
    let to = 'sans club', how: Alumnus['how'] = 'libre';
    if (p?.clubId && w.clubs[p.clubId]) { to = w.clubs[p.clubId]!.name; how = 'transfert'; }
    else if (p?.left === 'fin de carrière' || (!p && ageAt(snap.b, today) >= 32)) { to = 'fin de carrière'; how = 'fin'; }
    else if (p?.left) { to = p.left; how = 'etranger'; }
    else if (p?.abroadClub) { to = p.abroadClub; how = 'etranger'; }
    else if (!p) { to = 'hors des championnats suivis'; how = 'autre'; }
    (s.alumni ??= {})[id] = { id, name: snap.n, position: snap.pos as Position, birthDate: snap.b, since: snap.since, left: today, to, how };
    delete seen[id];
    changed = true;
  }
  for (const p of here.values()) {
    if (seen[p.id]) continue;
    seen[p.id] = { n: `${p.firstName} ${p.lastName}`, pos: p.position, b: p.birthDate, since: today };
    if (s.alumni?.[p.id]) delete s.alumni[p.id]; // revenu au club
    changed = true;
  }
  void changed;
}

/** Fin de saison : une ligne de parcours pour chaque ancien qui joue encore dans un championnat simulé. */
export function alumniSeasonClose(c: Career): void {
  const s = simOf(c);
  const year = c.season.year;
  for (const a of Object.values(s.alumni ?? {})) {
    const p = c.world.players[a.id];
    if (!p || p.left || !p.clubId || !c.world.clubs[p.clubId] || !isSimulatedClub(c.world, c.world.clubs[p.clubId]!)) continue;
    const m = minutesSince(c, p, '0000-01-01');
    const list = ((s.careers ??= {})[p.id] ??= []);
    if (!list.some((x) => x.season === year)) list.push({ season: year, clubId: p.clubId, ability: Math.round(playerAbility(p) * 10) / 10, minutes: m.minutes, starts: m.starts, apps: m.apps });
  }
}

export interface AlumnusView extends Alumnus {
  positionLabel: string;
  age: number;
  /** Situation aujourd'hui, en une phrase. */
  now: string;
  /** Encore simulé (joue dans un championnat suivi). */
  followed: boolean;
  /** Minutes et matchs de la saison en cours, s'il est suivi. */
  season: { apps: number; minutes: number; possible: number } | null;
  /** Saisons arrêtées (au club puis ailleurs), la plus récente d'abord. */
  past: (CareerLine & { clubName: string })[];
}

export function alumniView(c: Career): AlumnusView[] {
  const s = simOf(c);
  const w = c.world;
  return Object.values(s.alumni ?? {}).sort((a, b) => b.left.localeCompare(a.left) || a.name.localeCompare(b.name)).map((a) => {
    const p = w.players[a.id];
    const club = p?.clubId ? w.clubs[p.clubId] : undefined;
    const followed = !!(p && !p.left && club && isSimulatedClub(w, club));
    const m = followed ? minutesSince(c, p!, '0000-01-01') : null;
    const div = club ? w.divisions.find((d) => d.id === club.divisionId)?.name : undefined;
    const now = followed ? `${club!.name} (${div})${p!.loan ? ', en prêt' : ''}`
      : p && !p.left && !p.clubId ? 'Sans club, cherche un contrat'
      : a.how === 'fin' || p?.left === 'fin de carrière' ? 'A mis fin à sa carrière'
      : a.how === 'etranger' || p?.left ? `À l’étranger (${p?.left ?? a.to}) : plus suivi en détail`
      : 'Hors des championnats suivis';
    const past = [...(s.careers?.[a.id] ?? [])].sort((x, y) => y.season - x.season).map((l) => ({ ...l, clubName: short(w.clubs[l.clubId]) }));
    return { ...a, positionLabel: POS[a.position] ?? a.position, age: ageAt(a.birthDate, w.currentDate), now, followed, season: m ? { apps: m.apps, minutes: m.minutes, possible: m.possible } : null, past };
  });
}

/* ------------------------------------------------------------------ */
/* Histoire de la division                                             */
/* ------------------------------------------------------------------ */

export interface SeasonRecord {
  year: number;
  label: string;
  champion: string;
  cup: string | null;
  promoted: string[];
  /** Descendus, avec la raison quand ce n'est pas le classement (licence refusée, équipe réserve). */
  relegated: string[];
  /** Le club : division et place. */
  mine: { division: string; position: number } | null;
  europe: string[];
}

export function divisionHistory(c: Career): SeasonRecord[] {
  const w = c.world;
  const divName = (id: string) => w.divisions.find((d) => d.id === id)?.name ?? id;
  const top = [...w.divisions].sort((a, b) => a.level - b.level)[0]?.id ?? 'D1';
  return [...c.history].reverse().map((h) => {
    let mine: SeasonRecord['mine'] = null;
    for (const [divId, rows] of Object.entries(h.tables)) {
      const r = rows.find((x) => x.clubId === c.clubId);
      if (r) mine = { division: divName(divId), position: r.position };
    }
    return {
      year: h.year,
      label: `${h.year}-${String(h.year + 1).slice(2)}`,
      champion: short(w.clubs[h.champions[top] ?? '']),
      cup: h.cupWinnerId ? short(w.clubs[h.cupWinnerId]) : null,
      promoted: h.promoted.map((x) => short(w.clubs[x.clubId])),
      relegated: h.relegated.map((x) => `${short(w.clubs[x.clubId])}${h.licenceRefused?.includes(x.clubId) ? ' (licence refusée)' : w.clubs[x.clubId]?.reserveOf && h.relegated.some((y) => y.clubId === w.clubs[x.clubId]!.reserveOf) ? ' (suit son club)' : ''}`),
      mine,
      europe: (h.europe ?? []).filter((e) => e.clubId === c.clubId).map((e) => e.history.at(-1) ?? e.stage),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Portée du monde                                                     */
/* ------------------------------------------------------------------ */

export interface WorldScope {
  country: string;
  /** Divisions simulées match par match, avec leur nombre de clubs. */
  simulated: { name: string; clubs: number }[];
  /** Divisions présentes mais non jouées (réservoir de montées). */
  reservoir: { name: string; clubs: number }[];
  /** Ce qui est simulé de façon agrégée. */
  aggregated: string[];
  /** Simplifications de format assumées pour ce pays. */
  simplified: string[];
  /** Autres pays jouables (dans une autre partie). */
  otherPlayable: string[];
  /** Associations seulement présentes au répertoire (ni clubs, ni championnat). */
  directoryOnly: number;
}

export function worldScope(c: Career): WorldScope {
  const w = c.world;
  const code = w.country ?? 'BEL';
  const divs = [...w.divisions].sort((a, b) => a.level - b.level);
  const playable = Object.values(COUNTRIES).filter((x) => x.status === 'jouable');
  return {
    country: COUNTRIES[code]?.name ?? code,
    simulated: divs.filter((d) => d.simulated).map((d) => ({ name: d.name, clubs: d.clubIds.length })),
    reservoir: divs.filter((d) => !d.simulated).map((d) => ({ name: d.name, clubs: d.clubIds.length })),
    aggregated: [
      'Les championnats étrangers ne sont pas joués : leurs clubs achètent et vendent des joueurs selon leurs moyens, sans calendrier ni classement.',
      'Les adversaires étrangers en coupe d’Europe sont tirés au sort et joués d’après leur niveau, sans saison simulée chez eux.',
      'Un joueur parti à l’étranger ou en fin de carrière n’est plus simulé.',
    ],
    simplified: isPackCountry(code) ? PACKS[code].simplified : [],
    otherPlayable: playable.filter((x) => x.code !== code).map((x) => x.name),
    directoryOnly: Object.values(COUNTRIES).filter((x) => x.status === 'repertoire').length,
  };
}
