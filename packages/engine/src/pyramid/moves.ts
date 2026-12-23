/**
 * Montées et descentes de fin de saison dans toute la pyramide.
 *
 * Règles (2026-27, simplifiées) : le champion de chaque série monte (les deux premiers en D2 pro et en D3 FFA).
 * Le nombre de descendants d'un groupe de séries s'ajuste pour garder la taille du groupe, comme le font les
 * fédérations (« descendants supplémentaires ») : descendants = montants venus d'en dessous + relégués venus
 * d'au-dessus − montants partis. La P4 ne connaît pas de descente. Une équipe B ou U23 ne peut pas monter au niveau
 * de son club parent (ni en première division pour une U23).
 */
import { Rng } from '../rng.ts';
import { LEVEL_STRENGTH } from './build.ts';
import { appliquerReforme, croissanceReforme, noterAvantReforme, reformeAVenir } from './reforme.ts';
import { seriesTable, type TableRow } from './season.ts';
import type { Province, Pyramid, PyramidClub, PyramidSeries, SeasonMove } from './types.ts';
import { PROVINCE_WING } from './types.ts';

export function upCount(s: PyramidSeries): number {
  if (s.level === 1) return 0;
  if (s.level === 2) return 2;
  // Ligue 3 : deux montées. National 2 : le premier de chaque groupe.
  if (s.id.startsWith('FR-')) return s.level === 3 ? 2 : 1;
  if (s.level === 5 && s.wing === 'FFA') return s.phases ? 1 : 2;
  return 1;
}

function groupKey(s: PyramidSeries): string {
  if (s.level <= 2) return `L${s.level}`;
  if (s.level <= 5) return `L${s.level}:${s.wing}`;
  return `L${s.level}:${s.province}`;
}

/** Groupe vers lequel descend un club d'un groupe donné (null : pas de descente possible). */
function destinationKey(level: number, club: PyramidClub, groupOfLevel: (l: number, scope: string) => boolean): string | null {
  if (level === 1) return 'L2';
  if (level === 2) return `L3:${club.wing}`;
  if (level <= 4) return `L${level + 1}:${club.wing}`;
  const p = club.province ?? (club.wing === 'VV' ? 'VBR' : 'BW');
  const key = `L${level + 1}:${p}`;
  if (groupOfLevel(level + 1, p)) return key;
  return level === 5 ? `reservoir:${p}` : null;
}

interface Group {
  key: string;
  level: number;
  series: PyramidSeries[];
  size: number;
}

/**
 * `protege` : club du joueur. S'il devait descendre dans une province qui n'est pas jouée en détail (réservoir),
 * il est repêché et le suivant au classement descend à sa place.
 */
export function applySeasonMoves(pyr: Pyramid, seed: string, refused: ReadonlySet<string> = new Set(), protege?: string): SeasonMove[] {
  const reforme = reformeAVenir(pyr); if (reforme) noterAvantReforme(pyr); delete pyr.testMatch;
  const rng = Rng.fromSeed(`mouvements:${seed}:${pyr.year}`);
  const tables: Record<string, TableRow[]> = {};
  for (const s of Object.values(pyr.series)) tables[s.id] = seriesTable(pyr, s.id);
  const levelOfClub = new Map<string, number>();
  for (const s of Object.values(pyr.series)) for (const id of s.clubIds) levelOfClub.set(id, s.level);

  const groups = new Map<string, Group>();
  for (const s of Object.values(pyr.series)) {
    const k = groupKey(s);
    const g = groups.get(k) ?? { key: k, level: s.level, series: [], size: 0 };
    g.series.push(s);
    g.size += s.clubIds.length;
    groups.set(k, g);
  }
  const hasGroup = (l: number, scope: string) => groups.has(`L${l}:${scope}`);
  const childrenOf = (g: Group): Group[] => [...groups.values()].filter((c) => c.level === g.level + 1 && parentKeyOf(c) === g.key);
  const parentKeyOf = (g: Group): string | null => {
    if (g.level === 1) return null;
    if (g.level === 2) return 'L1';
    if (g.level === 3) return 'L2';
    if (g.level <= 5) return `L${g.level - 1}:${g.key.split(':')[1]}`;
    const p = g.key.split(':')[1] as Province;
    return g.level === 6 ? `L5:${PROVINCE_WING[p]}` : `L${g.level - 1}:${p}`;
  };

  const eligibleUp = (clubId: string, toLevel: number): boolean => {
    if (refused.has(clubId)) return false;
    const c = pyr.clubs[clubId]!;
    if (c.u23 && toLevel <= 1) return false;
    if (c.reserveOf) {
      const parentLevel = levelOfClub.get(c.reserveOf);
      if (parentLevel !== undefined && toLevel <= parentLevel) return false;
    }
    return true;
  };

  // 1. Montants de chaque série selon le règlement.
  const up = new Map<string, string[]>();
  for (const s of Object.values(pyr.series)) {
    const n = upCount(s);
    const force = pyr.montantsForces?.[s.id]?.filter((id) => eligibleUp(id, s.level - 1));
    up.set(s.id, force ?? tables[s.id]!.map((r) => r.clubId).filter((id) => eligibleUp(id, s.level - 1)).slice(0, n));
  }
  // Trois champions de D3 et quatre places : les trois deuxièmes se départagent sur un test-match.
  { const l = Object.values(pyr.series).filter((s) => s.level === 5 && s.wing === 'FFA' && s.phases), d = l.map((s) => ({ s, id: tables[s.id]!.map((r) => r.clubId).find((id) => eligibleUp(id, 4) && !up.get(s.id)!.includes(id)) })).filter((x): x is { s: PyramidSeries; id: string } => !!x.id); if (l.length === 3 && d.length) { const g = d.map((x) => ({ x, v: pyr.clubs[x.id]!.strength + rng.normal(0, .6) })).sort((a, b) => b.v - a.v)[0]!.x; up.get(g.s.id)!.push(g.id); pyr.testMatch = { clubs: d.map((x) => x.id), gagnant: g.id }; } }
  // Réservoir des provinces non relevées : un club remonte en D3 chaque saison (le plus fort).
  const reservoirUp = new Map<Province, string[]>();
  for (const [p, ids] of Object.entries(pyr.reservoir) as [Province, string[]][]) {
    const best = [...ids].sort((a, b) => pyr.clubs[b]!.strength - pyr.clubs[a]!.strength).filter((id) => eligibleUp(id, 5))[0];
    if (best) reservoirUp.set(p, [best]);
  }

  // 2. Descendants, groupe par groupe du haut vers le bas.
  const incomingDown = new Map<string, string[]>();
  const down = new Map<string, string[]>();
  const ordered = [...groups.values()].sort((a, b) => a.level - b.level || a.key.localeCompare(b.key));
  for (const g of ordered) {
    const kids = childrenOf(g);
    const upOut = g.series.reduce((n, s) => n + up.get(s.id)!.length, 0);
    const fromAbove = incomingDown.get(g.key)?.length ?? 0;
    const reservoirIn = g.level === 5 ? [...reservoirUp.entries()].filter(([p]) => PROVINCE_WING[p] === g.key.split(':')[1]).reduce((n, [, ids]) => n + ids.length, 0) : 0;
    let upIn = kids.reduce((n, k) => n + k.series.reduce((m, s) => m + up.get(s.id)!.length, 0), 0) + reservoirIn;
    let need = upIn + fromAbove - upOut - croissanceReforme(pyr, g.key);
    // Trop de départs : montants supplémentaires venus d'en dessous (deuxièmes, troisièmes…).
    let rank = 1;
    while (need < 0 && kids.length && rank < 30) {
      for (const k of kids) {
        for (const s of k.series) {
          if (need >= 0) break;
          const cand = tables[s.id]![rank]?.clubId;
          if (cand && !up.get(s.id)!.includes(cand) && eligibleUp(cand, g.level)) {
            up.get(s.id)!.push(cand);
            upIn++;
            need++;
          }
        }
      }
      rank++;
    }
    const bottom = !kids.length && g.level >= 6;
    if (bottom) need = 0; // la P4 ne relègue pas
    const exclus = protege && destinationKey(g.level, pyr.clubs[protege]!, hasGroup)?.startsWith('reservoir:') ? protege : undefined;
    const goingDown = need > 0 ? pickRelegated(g, tables, up, need, exclus) : [];
    for (const s of g.series) down.set(s.id, goingDown.filter((id) => s.clubIds.includes(id)));
    for (const id of goingDown) {
      const dest = destinationKey(g.level, pyr.clubs[id]!, hasGroup) ?? kids[0]?.key;
      if (!dest) continue;
      incomingDown.set(dest, [...(incomingDown.get(dest) ?? []), id]);
    }
  }

  // 3. Nouvelle composition des groupes, puis répartition dans les séries.
  const moves: SeasonMove[] = [];
  const arrivals = new Map<string, string[]>();
  const push = (k: string, id: string) => arrivals.set(k, [...(arrivals.get(k) ?? []), id]);
  for (const g of ordered) {
    for (const s of g.series) {
      for (const id of up.get(s.id)!) {
        const pk = parentKeyOf(g)!;
        push(pk, id);
        moves.push({ clubId: id, from: s.id, to: pk, kind: 'montée' });
      }
      for (const id of down.get(s.id) ?? []) moves.push({ clubId: id, from: s.id, to: '', kind: 'descente' });
    }
  }
  for (const [k, ids] of incomingDown) for (const id of ids) push(k, id);
  for (const [p, ids] of reservoirUp) {
    for (const id of ids) {
      push(`L5:${PROVINCE_WING[p]}`, id);
      pyr.reservoir[p] = pyr.reservoir[p]!.filter((x) => x !== id);
      moves.push({ clubId: id, from: `reservoir:${p}`, to: `L5:${PROVINCE_WING[p]}`, kind: 'montée' });
    }
  }
  const leaving = new Set(moves.map((m) => m.clubId));
  const orig = new Map(Object.values(pyr.series).map((s) => [s.id, s.clubIds.length]));
  for (const g of ordered) {
    const incoming = arrivals.get(g.key) ?? [];
    for (const s of g.series) s.clubIds = s.clubIds.filter((id) => !leaving.has(id));
    const bas = childrenOf(g).length === 0 && g.level >= 6;
    // Un étage du bas qui s'éclaircit perd une série plutôt que de jouer à huit : les clubs restants se répartissent.
    if (bas && pyr.pays === 'FR') {
      const total = g.series.reduce((n, s) => n + s.clubIds.length, incoming.length);
      while (g.series.length > 1 && total / g.series.length < 10 && total / (g.series.length - 1) <= 14) {
        const s = g.series.reduce((a, b) => (b.id > a.id ? b : a));
        g.series = g.series.filter((x) => x !== s);
        incoming.push(...s.clubIds);
        delete pyr.series[s.id];
      }
    }
    distribute(pyr, g, incoming, rng, bas, orig);
  }
  for (const [k, ids] of arrivals) {
    if (!k.startsWith('reservoir:')) continue;
    const p = k.split(':')[1] as Province;
    pyr.reservoir[p] = [...(pyr.reservoir[p] ?? []), ...ids];
  }
  if (reforme) appliquerReforme(pyr);
  for (const m of moves) {
    const s = Object.values(pyr.series).find((x) => x.clubIds.includes(m.clubId));
    m.to = s?.id ?? m.to;
  }

  fixReserveConflicts(pyr, moves, protege);
  retourDesRetires(pyr, moves);

  // 4. Évolution de la force : retour progressif vers le rang habituel, élan des montants.
  for (const s of Object.values(pyr.series)) {
    for (const id of s.clubIds) {
      const c = pyr.clubs[id]!;
      c.base = Math.round((c.base === undefined ? c.strength : c.base + (c.strength - c.base) * 0.1) * 100) / 100;
      const base = rangHabituel(c, s.level);
      const mv = moves.find((m) => m.clubId === id);
      // Monter en Pro League change les moyens d'un club : il se renforce nettement.
      const boost = mv?.kind === 'montée' ? (s.level === 1 ? 1 : 0.25) : mv?.kind === 'descente' ? -0.15 : 0;
      c.strength = Math.round((c.strength + (base - c.strength) * 0.18 + boost + rng.normal(0, 0.3)) * 100) / 100;
    }
  }
  pyr.year++;
  pyr.rounds = {};
  delete pyr.penalites;
  delete pyr.licenceRefusee;
  delete pyr.montantsForces;
  delete pyr.coupure;
  return moves;
}

/**
 * Force vers laquelle un club revient : entre le niveau de sa division et son propre rang. Les grands clubs
 * restent devant, les promus peinent un peu, et l'ensemble de la division ne monte ni ne descend avec les années.
 */
export function rangHabituel(c: PyramidClub, level: number): number {
  const div = LEVEL_STRENGTH[level]! - (c.reserveOf ? 0.35 : 0);
  // Un promu recrute pour tenir son nouveau rang : il se rapproche vite de la division, un grand club s'en éloigne peu.
  const ecart = (c.base ?? c.strength) - div;
  return div + Math.max(-1.2, Math.min(1.2, ecart * (ecart < 0 ? 0.2 : 0.5)));
}

export function estFusionne(pyr: Pyramid, clubId: string): boolean {
  return !!pyr.clubs[clubId]?.fusionne;
}

/**
 * Un club disparaît (fusion) avec son équipe B, une fois les montées et descentes faites. Sa place revient au meilleur
 * club de la division en dessous, dont la place revient à son tour à un club d'en dessous, jusqu'au bas de la pyramide.
 * `protege` : club du joueur, qui ne monte jamais de cette façon.
 */
export function retirerClub(pyr: Pyramid, clubId: string, protege: string): void {
  const bis = Object.values(pyr.clubs).filter((c) => c.reserveOf === clubId && !c.fusionne).map((c) => c.id);
  for (const id of [clubId, ...bis]) {
    const c = pyr.clubs[id];
    if (!c) continue;
    c.fusionne = true;
    for (const k of Object.keys(pyr.reservoir) as Province[]) pyr.reservoir[k] = pyr.reservoir[k]!.filter((x) => x !== id);
    let trou = Object.values(pyr.series).find((s) => s.clubIds.includes(id));
    if (trou) trou.clubIds = trou.clubIds.filter((x) => x !== id);
    while (trou) trou = combler(pyr, trou, protege);
  }
}

/** Le meilleur club de la division inférieure prend la place libre ; rend la série qui a perdu ce club. */
function combler(pyr: Pyramid, s: PyramidSeries, protege: string): PyramidSeries | undefined {
  const niveaux = new Map<string, number>();
  for (const x of Object.values(pyr.series)) for (const id of x.clubIds) niveaux.set(id, x.level);
  const peut = (id: string) => {
    const c = pyr.clubs[id]!;
    if (id === protege || (c.u23 && s.level <= 1)) return false;
    return !c.reserveOf || (niveaux.get(c.reserveOf) ?? 0) < s.level;
  };
  const dessous = Object.values(pyr.series).filter((x) => x.level === s.level + 1 && (s.level <= 2 || (s.level >= 6 ? x.province === s.province : x.wing === s.wing)));
  const candidats = dessous.length ? dessous.flatMap((x) => x.clubIds) : s.level === 5 ? (Object.entries(pyr.reservoir) as [Province, string[]][]).filter(([q]) => PROVINCE_WING[q] === s.wing).flatMap(([, ids]) => ids) : [];
  const choisi = candidats.filter(peut).sort((a, b) => pyr.clubs[b]!.strength - pyr.clubs[a]!.strength)[0];
  if (!choisi) return undefined;
  const origine = dessous.find((x) => x.clubIds.includes(choisi));
  if (origine) origine.clubIds = origine.clubIds.filter((x) => x !== choisi);
  else for (const k of Object.keys(pyr.reservoir) as Province[]) pyr.reservoir[k] = pyr.reservoir[k]!.filter((x) => x !== choisi);
  s.clubIds.push(choisi);
  s.clubIds.sort();
  return origine;
}

function pickRelegated(g: Group, tables: Record<string, TableRow[]>, up: Map<string, string[]>, count: number, exclus?: string): string[] {
  const out: string[] = [];
  for (let fromBottom = 0; out.length < count && fromBottom < 40; fromBottom++) {
    const candidates = g.series
      .map((s) => {
        const t = tables[s.id]!;
        const row = t[t.length - 1 - fromBottom];
        return row && row.clubId !== exclus && !up.get(s.id)!.includes(row.clubId) ? { row, ppm: row.points / Math.max(1, row.played) } : null;
      })
      .filter((x): x is { row: TableRow; ppm: number } => !!x && !out.includes(x.row.clubId))
      .sort((a, b) => a.ppm - b.ppm);
    for (const c of candidates) if (out.length < count) out.push(c.row.clubId);
  }
  return out;
}

function distribute(pyr: Pyramid, g: Group, incoming: string[], rng: Rng, bottom: boolean, orig: Map<string, number>): void {
  const total = g.series.reduce((n, s) => n + s.clubIds.length, 0) + incoming.length;
  const k = g.series.length;
  const target = g.series.map((s, i) => (bottom ? Math.floor(total / k) + (i < total % k ? 1 : 0) : 0));
  // Hors P4, chaque série garde sa taille d'origine (la taille du groupe est conservée).
  if (!bottom) g.series.forEach((s, i) => (target[i] = orig.get(s.id)!));
  // Trop de clubs restés dans une série (cas rare) : les derniers arrivés partent vers une autre.
  const queue = [...incoming];
  g.series.forEach((s, i) => {
    while (s.clubIds.length > target[i]!) queue.push(s.clubIds.pop()!);
  });
  const centroid = (s: PyramidSeries): [number, number] | null => {
    const pts = s.clubIds.map((id) => pyr.clubs[id]!).filter((c) => c.lat !== undefined);
    if (!pts.length) return null;
    return [pts.reduce((a, c) => a + c.lat!, 0) / pts.length, pts.reduce((a, c) => a + c.lon!, 0) / pts.length];
  };
  for (const id of rng.shuffle(queue)) {
    const c = pyr.clubs[id]!;
    let best = -1;
    let bestScore = Infinity;
    g.series.forEach((s, i) => {
      if (s.clubIds.length >= target[i]!) return;
      const ctr = centroid(s);
      const score = ctr && c.lat !== undefined ? (ctr[0] - c.lat) ** 2 + ((ctr[1] - c.lon!) * 0.63) ** 2 : -(target[i]! - s.clubIds.length) + rng.next() * 0.1;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best < 0) best = g.series.reduce((m, s, i) => (s.clubIds.length < g.series[m]!.clubIds.length ? i : m), 0);
    g.series[best]!.clubIds.push(id);
  }
  for (const s of g.series) s.clubIds.sort();
}

/**
 * Une équipe B retirée du championnat s'y réinscrit dès que son équipe première rejoue plus haut, dans la dernière
 * division de sa province. Sans ce retour, le bas de la pyramide se viderait un peu chaque été.
 */
function retourDesRetires(pyr: Pyramid, moves: SeasonMove[]): void {
  const niveaux = new Map<string, number>();
  for (const s of Object.values(pyr.series)) for (const id of s.clubIds) niveaux.set(id, s.level);
  const partis = new Set(moves.map((m) => m.clubId));
  for (const q of new Set(Object.values(pyr.series).flatMap((s) => s.province ?? []))) {
    const ids = pyr.reservoir[q] ?? [], siennes = Object.values(pyr.series).filter((s) => s.province === q), bas = Math.max(0, ...siennes.map((s) => s.level)), dernieres = siennes.filter((s) => s.level === bas);
    if (bas < 7) continue;
    for (const id of ids) {
      const c = pyr.clubs[id]!, dessus = c.reserveOf ? niveaux.get(c.reserveOf) : 0;
      if (dessus === undefined || dessus >= bas || partis.has(id) || c.fusionne) continue;
      const s = dernieres.reduce((a, b) => (b.clubIds.length < a.clubIds.length ? b : a));
      if (s.clubIds.length >= 16) break;
      pyr.reservoir[q] = pyr.reservoir[q]!.filter((x) => x !== id);
      s.clubIds = [...s.clubIds, id].sort();
    }
    // Les réserves déplacées laissent des séries inégales : la plus longue prête des clubs à la plus courte.
    if (pyr.pays === 'FR') for (let k = 0; k < 40; k++) {
      const long = dernieres.reduce((a, b) => (b.clubIds.length > a.clubIds.length ? b : a)), court = dernieres.reduce((a, b) => (b.clubIds.length < a.clubIds.length ? b : a));
      if (long.clubIds.length - court.clubIds.length < 3) break;
      const lieu = court.clubIds.map((id) => pyr.clubs[id]!).filter((c) => c.lat !== undefined), lat = lieu.reduce((n, c) => n + c.lat!, 0) / (lieu.length || 1), lon = lieu.reduce((n, c) => n + c.lon!, 0) / (lieu.length || 1);
      const loin = (id: string) => { const c = pyr.clubs[id]!; return c.lat === undefined ? 99 : (c.lat - lat) ** 2 + ((c.lon! - lon) * 0.63) ** 2; };
      const id = long.clubIds.reduce((a, b) => (loin(b) < loin(a) ? b : a));
      long.clubIds = long.clubIds.filter((x) => x !== id); court.clubIds = [...court.clubIds, id].sort();
    }
  }
}

/**
 * Une équipe B (ou U23) ne joue jamais au niveau de son club parent ou plus haut : si le parent est descendu à son
 * niveau, elle descend d'un cran et le meilleur club de la série inférieure prend sa place. En P4, elle est retirée
 * du championnat (réservoir de la province) comme le font les clubs.
 */
export function fixReserveConflicts(pyr: Pyramid, moves: SeasonMove[], protege?: string): void {
  // Conflits tolérés faute de remplaçant (aile sans séries provinciales relevées).
  const toleres = new Set<string>();
  for (let guard = 0; guard < 50; guard++) {
    const levelOf = new Map<string, PyramidSeries>();
    for (const s of Object.values(pyr.series)) for (const id of s.clubIds) levelOf.set(id, s);
    const conflict = [...levelOf.entries()].find(([id, s]) => {
      if (toleres.has(id)) return false;
      const parent = pyr.clubs[id]!.reserveOf;
      const ps = parent ? levelOf.get(parent) : undefined;
      return ps && s.level <= ps.level;
    });
    if (!conflict) return;
    const [id, s] = conflict;
    const c = pyr.clubs[id]!;
    let below = Object.values(pyr.series).filter((x) => x.level === s.level + 1 && (s.level >= 6 ? x.province === s.province : s.level >= 3 ? x.wing === s.wing && (s.level < 5 || x.province === (c.province ?? x.province)) : true));
    if (!below.length && s.level === 5 && pyr.pays !== 'FR') below = Object.values(pyr.series).filter((x) => x.level === 6 && x.wing === s.wing);
    if (!below.length && s.level === 5) {
      const dispo = (Object.entries(pyr.reservoir) as [Province, string[]][]).some(([q, ids]) => PROVINCE_WING[q] === s.wing && ids.some((x) => !pyr.clubs[x]!.reserveOf));
      if (!dispo) {
        toleres.add(id);
        continue;
      }
    }
    s.clubIds = s.clubIds.filter((x) => x !== id);
    if (!below.length) {
      const p = c.province ?? 'BW';
      pyr.reservoir[p] = [...(pyr.reservoir[p] ?? []), id];
      moves.push({ clubId: id, from: s.id, to: `reservoir:${p}`, kind: 'descente' });
      // Sans série inférieure relevée, la place revient au meilleur club du réservoir de la même aile.
      if (s.level === 5) {
        const pool = (Object.entries(pyr.reservoir) as [Province, string[]][]).filter(([q]) => PROVINCE_WING[q] === s.wing).flatMap(([q, ids]) => ids.map((x) => [q, x] as const)).filter(([, x]) => x !== id && !pyr.clubs[x]!.reserveOf);
        const best = pool.sort((a, b) => pyr.clubs[b[1]]!.strength - pyr.clubs[a[1]]!.strength)[0];
        if (best) {
          pyr.reservoir[best[0]] = pyr.reservoir[best[0]]!.filter((x) => x !== best[1]);
          s.clubIds.push(best[1]);
          moves.push({ clubId: best[1], from: `reservoir:${best[0]}`, to: s.id, kind: 'montée' });
        }
      }
      continue;
    }
    const target = below.reduce((a, b) => (a.clubIds.length >= b.clubIds.length ? a : b));
    const montes = new Set([...moves.filter((x) => x.kind === 'montée').map((x) => x.clubId), ...(protege ? [protege] : [])]);
    const promoted = target.clubIds
      .filter((x) => !pyr.clubs[x]!.reserveOf || (levelOf.get(pyr.clubs[x]!.reserveOf!)?.level ?? 0) < s.level)
      // On ne monte pas de deux divisions en un été, et le club du joueur ne monte que sur le terrain.
      .sort((a, b) => Number(montes.has(a)) - Number(montes.has(b)) || pyr.clubs[b]!.strength - pyr.clubs[a]!.strength)[0];
    target.clubIds = target.clubIds.filter((x) => x !== promoted);
    target.clubIds.push(id);
    moves.push({ clubId: id, from: s.id, to: target.id, kind: 'descente' });
    if (promoted) {
      s.clubIds.push(promoted);
      moves.push({ clubId: promoted, from: target.id, to: s.id, kind: 'montée' });
    }
  }
}
