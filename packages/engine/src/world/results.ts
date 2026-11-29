/**
 * Résultats réels des clubs belges : saisons 2023-24 à 2025-26 (phase classique complète) et
 * saison 2026-27 en cours. Ils corrigent la note de force « Skill » pour fixer le niveau de chaque
 * club dans le jeu (voir clubLevel).
 *
 * Sources :
 * - 2023-24, 2024-25, 2025-26 : RSSSF, « Belgium 2023/24 », « 2024/25 », « 2025/26 »
 *   (rsssf.org/tablesb/belg2024.html, belg2025.html, belg2026.html), classements de la phase classique
 *   de la Pro League (30 matchs) et de la Challenger Pro League.
 * - 2026-27, Pro League : classement de Voetbalkrant (voetbalkrant.com/belgie/jupiler-pro-league/stand)
 *   relevé le 29/11/2026, 13e journée en partie jouée.
 * - 2026-27, Challenger Pro League : Wikipedia, « 2026–27 Challenger Pro League », classement à jour au
 *   31/10/2026 (source citée par la page : proleague.be).
 * Les play-offs ne sont pas comptés : seule la phase classique compare tous les clubs sur le même calendrier.
 * Les clubs absents du jeu (Deinze, Oostende, SL16, RWDM, Olympic Charleroi) restent dans les tableaux
 * pour calculer la moyenne et la dispersion de chaque championnat.
 */
import { BELGIAN_D1, BELGIAN_D2, levelFromSkill, type RealClub } from './belgium.ts';

export type Season = '2023-24' | '2024-25' | '2025-26' | '2026-27';

export interface LeagueTable {
  season: Season;
  division: 'D1' | 'D2';
  /** Date du classement (saison en cours) ou fin de la phase classique. */
  asOf: string;
  source: string;
  /** [club, matchs joués, points], dans l'ordre du classement. */
  rows: [string, number, number][];
}

const RSSSF = (y: string) => `RSSSF, Belgium ${y}`;

export const LEAGUE_TABLES: LeagueTable[] = [
  {
    season: '2023-24', division: 'D1', asOf: '2024-03-17', source: RSSSF('2023/24'),
    rows: [['union-sg', 30, 70], ['anderlecht', 30, 63], ['antwerp', 30, 52], ['club-brugge', 30, 51], ['cercle-brugge', 30, 47], ['genk', 30, 47], ['gent', 30, 47], ['mechelen', 30, 45], ['sint-truiden', 30, 40], ['standard', 30, 34], ['westerlo', 30, 30], ['oh-leuven', 30, 29], ['charleroi', 30, 29], ['eupen', 30, 24], ['kortrijk', 30, 24], ['rwdm', 30, 23]],
  },
  {
    season: '2023-24', division: 'D2', asOf: '2024-04-14', source: RSSSF('2023/24'),
    rows: [['beerschot', 30, 56], ['dender', 30, 54], ['deinze', 30, 53], ['lommel', 30, 52], ['zulte-waregem', 30, 51], ['patro-eisden', 30, 51], ['rfc-liege', 30, 49], ['beveren', 30, 45], ['club-nxt', 30, 37], ['jong-genk', 30, 37], ['lierse', 30, 35], ['rsca-futures', 30, 34], ['oostende', 30, 32], ['francs-borains', 30, 32], ['seraing', 30, 28], ['sl16', 30, 17]],
  },
  {
    season: '2024-25', division: 'D1', asOf: '2025-03-16', source: RSSSF('2024/25'),
    rows: [['genk', 30, 68], ['club-brugge', 30, 59], ['union-sg', 30, 55], ['anderlecht', 30, 51], ['antwerp', 30, 46], ['gent', 30, 45], ['standard', 30, 39], ['mechelen', 30, 38], ['westerlo', 30, 37], ['charleroi', 30, 37], ['oh-leuven', 30, 37], ['dender', 30, 32], ['cercle-brugge', 30, 32], ['sint-truiden', 30, 31], ['kortrijk', 30, 26], ['beerschot', 30, 18]],
  },
  {
    season: '2024-25', division: 'D2', asOf: '2025-04-13', source: RSSSF('2024/25'),
    rows: [['zulte-waregem', 28, 59], ['la-louviere', 28, 59], ['rwdm', 28, 57], ['beveren', 28, 51], ['patro-eisden', 28, 49], ['club-nxt', 28, 47], ['lokeren', 28, 41], ['lierse', 28, 40], ['rfc-liege', 28, 34], ['eupen', 28, 30], ['lommel', 28, 29], ['francs-borains', 28, 28], ['rsca-futures', 28, 23], ['seraing', 28, 19], ['jong-genk', 28, 14]],
  },
  {
    season: '2025-26', division: 'D1', asOf: '2026-03-15', source: RSSSF('2025/26'),
    rows: [['union-sg', 30, 66], ['club-brugge', 30, 63], ['sint-truiden', 30, 57], ['gent', 30, 45], ['mechelen', 30, 45], ['anderlecht', 30, 44], ['genk', 30, 42], ['standard', 30, 40], ['westerlo', 30, 39], ['antwerp', 30, 35], ['charleroi', 30, 34], ['oh-leuven', 30, 34], ['zulte-waregem', 30, 32], ['cercle-brugge', 30, 31], ['la-louviere', 30, 31], ['dender', 30, 19]],
  },
  {
    season: '2025-26', division: 'D2', asOf: '2026-04-19', source: RSSSF('2025/26'),
    rows: [['beveren', 32, 88], ['kortrijk', 32, 67], ['beerschot', 32, 64], ['rfc-liege', 32, 53], ['lommel', 32, 53], ['patro-eisden', 32, 51], ['eupen', 32, 47], ['lokeren', 32, 42], ['jong-gent', 32, 41], ['lierse', 32, 38], ['seraing', 32, 35], ['francs-borains', 32, 34], ['rwdm', 32, 33], ['rsca-futures', 32, 31], ['jong-genk', 32, 31], ['club-nxt', 32, 21], ['olympic-charleroi', 32, 16]],
  },
  {
    season: '2026-27', division: 'D1', asOf: '2026-11-29', source: 'Voetbalkrant, classement de la Jupiler Pro League 2026/2027 (13e journée en partie jouée)',
    rows: [['union-sg', 12, 32], ['club-brugge', 12, 31], ['charleroi', 13, 29], ['gent', 12, 28], ['anderlecht', 12, 23], ['genk', 12, 18], ['standard', 12, 18], ['lommel', 13, 16], ['cercle-brugge', 13, 15], ['zulte-waregem', 13, 15], ['westerlo', 13, 14], ['beveren', 13, 14], ['oh-leuven', 13, 13], ['sint-truiden', 12, 12], ['antwerp', 12, 12], ['mechelen', 13, 12], ['la-louviere', 13, 10], ['kortrijk', 13, 5]],
  },
  {
    season: '2026-27', division: 'D2', asOf: '2026-10-31', source: 'Wikipedia, 2026–27 Challenger Pro League (classement de proleague.be)',
    rows: [['beerschot', 9, 24], ['dender', 7, 18], ['eupen', 7, 15], ['lokeren', 8, 13], ['patro-eisden', 9, 12], ['francs-borains', 7, 12], ['hasselt', 7, 12], ['jong-gent', 8, 11], ['virton', 7, 10], ['club-nxt', 7, 9], ['jong-genk', 8, 8], ['lierse', 7, 8], ['seraing', 9, 8], ['rfc-liege', 9, 5], ['rsca-futures', 7, 1]],
  },
];

/**
 * Poids de chaque élément dans le niveau retenu (la saison en cours pèse selon les matchs joués).
 * Choix du jeu, appuyé sur les tableaux ci-dessus : d'une saison à l'autre, les points par match des
 * clubs de D1 restent corrélés à 0,50-0,65, et encore à 0,55 deux saisons plus tard. Les saisons
 * anciennes gardent donc un poids, qui décroît lentement. Sur 12 matchs, l'écart dû au hasard
 * (environ 0,35 point par match) reste proche de l'écart réel entre clubs (environ 0,4) : la saison
 * en cours ne pèse pas plus que la note « Skill », qui mesure l'effectif actuel.
 */
export const LEVEL_WEIGHTS = { skill: 0.3, '2026-27': 0.3, '2025-26': 0.2, '2024-25': 0.12, '2023-24': 0.08 } as const;
/** Nombre de matchs à partir duquel la saison en cours reçoit tout son poids. */
const FULL_WEIGHT_GAMES = 12;

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const sd = (v: number[]) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)));

/** Échelle de niveau de chaque division d'après la note « Skill » des clubs qui la composent aujourd'hui. */
function divisionScale(list: RealClub[]): { mean: number; sd: number } {
  const lv = list.map((c) => levelFromSkill(c.skill));
  return { mean: mean(lv), sd: sd(lv) };
}

/** Écart moyen observé lors d'un changement de division (renseigné par levelDetails). */
export let divisionShift = { up: 0, down: 0, pairs: 0 };

export interface LevelDetail {
  clubId: string;
  skillLevel: number;
  /**
   * Niveau équivalent à chaque saison : position relative (écart à la moyenne) ramenée à l'échelle de la
   * division, décalée de l'écart de promotion ou de relégation si le club jouait alors dans l'autre division.
   */
  seasons: { season: Season; division: 'D1' | 'D2'; ppg: number; level: number; weight: number }[];
  level: number;
}

/**
 * Niveau retenu d'un club : moyenne pondérée de sa note « Skill » actuelle et de ses résultats.
 * Chaque saison est convertie en écart à la moyenne de son championnat (points par match), puis en
 * niveau sur l'échelle de cette division : un bon classement en D2 vaut donc moins qu'en D1.
 */
export function levelDetails(): Map<string, LevelDetail> {
  const scales = { D1: divisionScale(BELGIAN_D1), D2: divisionScale(BELGIAN_D2) };
  const out = new Map<string, LevelDetail>();
  for (const c of [...BELGIAN_D1, ...BELGIAN_D2]) {
    out.set(c.id, { clubId: c.id, skillLevel: levelFromSkill(c.skill), seasons: [], level: 0 });
  }
  for (const t of LEAGUE_TABLES) {
    const ppg = t.rows.map(([, p, pts]) => pts / p);
    const m = mean(ppg), s = sd(ppg);
    const scale = scales[t.division];
    t.rows.forEach(([id, played, pts]) => {
      const d = out.get(id);
      if (!d) return;
      const z = ((pts / played) - m) / s;
      let weight: number = LEVEL_WEIGHTS[t.season];
      if (t.season === '2026-27') weight *= Math.min(1, played / FULL_WEIGHT_GAMES);
      d.seasons.push({ season: t.season, division: t.division, ppg: Math.round((pts / played) * 100) / 100, level: Math.round((scale.mean + z * scale.sd) * 100) / 100, weight });
    });
  }
  // Changement de division : d'après les tableaux, un promu fait mieux en D1 que son niveau en D2 ne
  // l'annonçait (il renforce son effectif), un relégué fait moins bien en D2. Les saisons jouées dans
  // l'autre division sont décalées de l'écart moyen observé chez les clubs qui ont changé de division.
  const order: Season[] = ['2023-24', '2024-25', '2025-26', '2026-27'];
  const shifts = { up: [] as number[], down: [] as number[] };
  for (const d of out.values()) {
    for (const s of d.seasons) {
      const next = d.seasons.find((x) => x.season === order[order.indexOf(s.season) + 1]);
      if (next && next.division !== s.division) shifts[next.division === 'D1' ? 'up' : 'down'].push(next.level - s.level);
    }
  }
  const shift = { up: shifts.up.length ? mean(shifts.up) : 0, down: shifts.down.length ? mean(shifts.down) : 0 };
  divisionShift = { up: Math.round(shift.up * 100) / 100, down: Math.round(shift.down * 100) / 100, pairs: shifts.up.length + shifts.down.length };
  const current = new Map([...BELGIAN_D1.map((c) => [c.id, 'D1'] as const), ...BELGIAN_D2.map((c) => [c.id, 'D2'] as const)]);
  for (const d of out.values()) {
    const now = current.get(d.clubId)!;
    for (const s of d.seasons) {
      if (s.division !== now) s.level = Math.round((s.level + (now === 'D1' ? shift.up : shift.down)) * 100) / 100;
    }
  }
  for (const d of out.values()) {
    let total = LEVEL_WEIGHTS.skill, sum = LEVEL_WEIGHTS.skill * d.skillLevel;
    for (const s of d.seasons) { total += s.weight; sum += s.weight * s.level; }
    d.level = sum / total;
  }
  // Une moyenne resserre les écarts : chaque division retrouve la moyenne et la dispersion de la note
  // « Skill », pour garder l'écart réel entre le haut et le bas du classement. Seul l'ordre change.
  for (const [list, scale] of [[BELGIAN_D1, scales.D1], [BELGIAN_D2, scales.D2]] as const) {
    const ds = list.map((c) => out.get(c.id)!);
    const m = mean(ds.map((d) => d.level)), s = sd(ds.map((d) => d.level));
    for (const d of ds) d.level = Math.round((scale.mean + ((d.level - m) / s) * scale.sd) * 100) / 100;
  }
  return out;
}
