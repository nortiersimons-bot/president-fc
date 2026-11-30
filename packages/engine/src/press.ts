/**
 * Presse et relations : revue de presse générée à partir des faits de la partie, interviews du
 * président (moments imposés et interviews libres) et relations avec les présidents des autres clubs.
 *
 * Ce qui vient du réel : les derbies du football belge (Wikipedia, « Football rivalries in Belgium »).
 * Les médias sont génériques (aucun vrai titre de presse) et les autres présidents restent anonymes :
 * aucune déclaration n'est prêtée à une personne réelle.
 * Ce qui est une règle du jeu : les effets des réponses sur l'image, le moral et les relations, et
 * l'effet des relations sur les négociations de transfert (±10 % au plus sur le prix jugé acceptable).
 */
import { bumpMorale } from './morale.ts';
import { Rng, deriveSeed } from './rng.ts';
import { postMessage } from './inbox.ts';
import { applyImage, type ImageEvent } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { takeSlot } from './agenda.ts';
import { promise } from './commitments.ts';
import { boardOf } from './board.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';

export const DERBIES_SOURCE = 'Wikipedia, « Football rivalries in Belgium » (derbies et rivalités du football belge)';

/** Derbies et rivalités réels du football belge. */
export const DERBIES: [string, string][] = [
  ['anderlecht', 'standard'], ['anderlecht', 'club-brugge'], ['club-brugge', 'gent'], ['standard', 'charleroi'],
  ['antwerp', 'beerschot'], ['club-brugge', 'cercle-brugge'], ['anderlecht', 'union-sg'], ['anderlecht', 'rwdm'],
  ['union-sg', 'rwdm'], ['genk', 'sint-truiden'], ['zulte-waregem', 'kortrijk'], ['mechelen', 'oh-leuven'],
  ['charleroi', 'la-louviere'],
];

export function rivalsOf(clubId: string): string[] {
  return DERBIES.flatMap(([a, b]) => (a === clubId ? [b] : b === clubId ? [a] : []));
}

export function isDerby(a: string, b: string): boolean {
  return DERBIES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** Médias génériques : aucun vrai titre de presse. */
export const OUTLETS = ['Quotidien sportif national', 'Presse régionale', 'Télévision publique', 'Site de supporters', 'Radio locale'] as const;
export type Outlet = (typeof OUTLETS)[number];

export interface PressItem {
  date: IsoDate;
  outlet: Outlet;
  text: string;
}

export type InterviewKind = 'presentation' | 'crise' | 'derby' | 'fin-de-saison';
export type ImageChanges = ImageEvent['changes'];

export interface InterviewAnswer {
  id: string;
  label: string;
  /** Effets affichés au joueur avant de répondre. */
  effect: string;
  image: ImageChanges;
  /** Moral des joueurs (points). */
  morale?: number;
  /** Relation avec le rival (derby). */
  relation?: number;
}

export interface Interview {
  id: string;
  date: IsoDate;
  kind: InterviewKind;
  outlet: Outlet;
  question: string;
  rivalId?: string;
  decideBy: IsoDate;
  status: 'pending' | 'answered' | 'silent';
  answerId?: string;
}

export type FreeTopic = 'ambitions' | 'supporters' | 'partenaires' | 'formation';

export interface PressState {
  review: PressItem[];
  interviews: Interview[];
  lastFreeInterview?: IsoDate;
  /** Relation avec le président de chaque club (0 à 100, 50 au départ, 35 avec un rival). */
  relations: Record<string, number>;
  lastLunch: Record<string, IsoDate>;
  /** Offres reçues déjà relayées par la presse. */
  rumored: string[];
  nextId: number;
}

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

export function pressOf(c: Career): PressState {
  c.press ??= { review: [], interviews: [], relations: {}, lastLunch: {}, rumored: [], nextId: 1 };
  return c.press;
}

export function relationWith(c: Career, clubId: string): number {
  const s = pressOf(c);
  return s.relations[clubId] ?? (isDerby(c.clubId, clubId) ? 35 : 50);
}

export function relationLabel(v: number): string {
  return v < 30 ? 'Glaciale' : v < 45 ? 'Froide' : v < 60 ? 'Correcte' : v < 75 ? 'Bonne' : 'Excellente';
}

export function changeRelation(c: Career, clubId: string, delta: number): void {
  if (!c.world.clubs[clubId] || clubId === c.clubId) return;
  const s = pressOf(c);
  s.relations[clubId] = clamp(relationWith(c, clubId) + delta);
}

/**
 * Effet des relations sur un transfert avec ce club : le vendeur juge l'offre comme si elle valait
 * jusqu'à 10 % de plus (excellente relation) ou de moins (relation glaciale). Règle du jeu.
 */
export function relationFeeFactor(c: Career, sellerClubId: string | null): number {
  if (!sellerClubId || sellerClubId === c.clubId || !c.press) return 1;
  return 1 + (relationWith(c, sellerClubId) - 50) / 500;
}

const RELATION_LUNCH_CAP = 75;
const LUNCH_COOLDOWN_DAYS = 30;

function plusDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

export function lunchAvailable(c: Career, clubId: string): IsoDate | null {
  const last = pressOf(c).lastLunch[clubId];
  if (!last) return null;
  const next = plusDays(last, LUNCH_COOLDOWN_DAYS);
  return next > c.world.currentDate ? next : null;
}

/** Déjeuner avec le président d'un autre club : +6, jusqu'à 75 au plus, une fois par mois et par club. */
export function lunchWith(c: Career, clubId: string): string {
  const club = c.world.clubs[clubId];
  if (!club || clubId === c.clubId) throw new Error('Club introuvable');
  const next = lunchAvailable(c, clubId);
  if (next) return `Vous avez déjà déjeuné avec le président de ${club.name} ce mois-ci (prochain rendez-vous possible le ${next.split('-').reverse().join('/')}).`;
  const full = takeSlot(c, `Déjeuner avec le président de ${club.name}`);
  if (full) return full;
  const s = pressOf(c);
  s.lastLunch[clubId] = c.world.currentDate;
  const before = relationWith(c, clubId);
  if (before < RELATION_LUNCH_CAP) s.relations[clubId] = Math.min(RELATION_LUNCH_CAP, before + 6);
  const after = relationWith(c, clubId);
  return after > before ? `Déjeuner cordial avec le président de ${club.name} : relation ${relationLabel(after).toLowerCase()} (${after}/100).` : `Déjeuner poli avec le président de ${club.name}, sans rapprochement de plus : un déjeuner ne suffit plus, seules les affaires conclues ensemble comptent maintenant.`;
}

/* ---------- Interviews ---------- */

export const INTERVIEW_METHOD = 'Effets des réponses : règles du jeu, affichées avant de répondre. Sans réponse sous 3 jours, le club ne commente pas (les médias apprécient peu).';

export function answersFor(kind: InterviewKind): InterviewAnswer[] {
  const silent: InterviewAnswer = { id: 'sans', label: 'Pas de commentaire', effect: 'Médias −3', image: { media: -3 } };
  switch (kind) {
    case 'presentation':
      return [
        { id: 'ambition', label: 'Viser haut dès cette saison', effect: 'Public +3, ultras +3, médias +2. Engagement jugé en fin de saison', image: { public: 3, ultras: 3, media: 2 } },
        { id: 'prudence', label: 'Construire pas à pas, finances saines', effect: 'Sponsors +3, médias +2', image: { sponsors: 3, media: 2 } },
        silent,
      ];
    case 'crise':
      return [
        { id: 'soutien', label: 'Soutenir l’entraîneur et le groupe', effect: 'Moral des joueurs +3, supporters officiels +2, médias +1', image: { official: 2, media: 1 }, morale: 3 },
        { id: 'pression', label: 'Mettre les joueurs sous pression', effect: 'Ultras +4, médias +2, moral des joueurs −4', image: { ultras: 4, media: 2 }, morale: -4 },
        { id: 'excuses', label: 'S’excuser auprès des supporters', effect: 'Public +3, abonnés +3, ultras +2, médias −1', image: { public: 3, subscribers: 3, ultras: 2, media: -1 } },
        { ...silent, effect: 'Médias −4, ultras −2', image: { media: -4, ultras: -2 } },
      ];
    case 'derby':
      return [
        { id: 'respect', label: 'Saluer un adversaire respecté', effect: 'Relation avec le rival +5, médias +2', image: { media: 2 }, relation: 5 },
        { id: 'provoquer', label: 'Provoquer le rival', effect: 'Ultras +5, supporters officiels +2, médias +1, relation avec le rival −10', image: { ultras: 5, official: 2, media: 1 }, relation: -10 },
        { ...silent, effect: 'Médias −1', image: { media: -1 } },
      ];
    case 'fin-de-saison':
      return [
        { id: 'bilan', label: 'Faire un bilan honnête', effect: 'Médias +3, sponsors +1', image: { media: 3, sponsors: 1 } },
        { id: 'promesses', label: 'Promettre des renforts', effect: 'Public +3, ultras +3, sponsors −1. Engagement : deux recrues avant le 1er septembre', image: { public: 3, ultras: 3, sponsors: -1 } },
        silent,
      ];
  }
}

const QUESTION: Record<InterviewKind, (rival?: string) => string> = {
  presentation: () => 'Conférence de presse de présentation : quelles sont vos ambitions pour le club ?',
  crise: () => 'Trois défaites d’affilée en championnat : que dites-vous aux supporters ?',
  derby: (r) => `Le derby contre ${r} approche : un mot sur votre rival ?`,
  'fin-de-saison': () => 'La saison est terminée : quel bilan tirez-vous ?',
};

function openInterview(c: Career, kind: InterviewKind, rivalId?: string): Interview | null {
  const s = pressOf(c);
  if (s.interviews.some((i) => i.status === 'pending')) return null;
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'interview', c.world.currentDate, kind));
  const rival = rivalId ? c.world.clubs[rivalId]?.name : undefined;
  const iv: Interview = {
    id: `iv${s.nextId++}`, date: c.world.currentDate, kind, outlet: OUTLETS[Math.floor(rng.next() * OUTLETS.length)]!,
    question: QUESTION[kind](rival), ...(rivalId ? { rivalId } : {}), decideBy: plusDays(c.world.currentDate, 3), status: 'pending',
  };
  s.interviews.unshift(iv);
  if (s.interviews.length > 20) s.interviews.length = 20;
  postMessage(c, { kind: 'info', title: `Interview demandée (${iv.outlet})`, body: `${iv.question} Répondez d’ici au ${iv.decideBy.split('-').reverse().join('/')} (Club > Image).` });
  return iv;
}

function applyAnswer(c: Career, iv: Interview, a: InterviewAnswer): void {
  const img = imageOf(c);
  applyImage(img, c.world.currentDate, `Interview : ${a.label.toLowerCase()}`, a.image);
  if (a.morale) for (const id of c.world.clubs[c.clubId]!.playerIds) { const p = c.world.players[id]!; p.morale = bumpMorale(p.morale, a.morale); }
  if (a.relation && iv.rivalId) changeRelation(c, iv.rivalId, a.relation);
  iv.answerId = a.id;
}

export function answerInterview(c: Career, id: string, answerId: string): string {
  const iv = pressOf(c).interviews.find((x) => x.id === id);
  if (!iv || iv.status !== 'pending') throw new Error('Interview introuvable ou déjà donnée');
  const a = answersFor(iv.kind).find((x) => x.id === answerId);
  if (!a) throw new Error('Réponse inconnue');
  iv.status = answerId === 'sans' ? 'silent' : 'answered';
  applyAnswer(c, iv, a);
  if (iv.kind === 'presentation' && answerId === 'ambition') promise.ambition(c, Math.max(1, boardOf(c).objective.position - 1));
  if (iv.kind === 'fin-de-saison' && answerId === 'promesses') promise.signings(c);
  addReview(c, iv.outlet, answerId === 'sans' ? 'Le président ne souhaite pas s’exprimer.' : `Le président : « ${a.label} ».`);
  return `Interview donnée : ${a.label.toLowerCase()} (${a.effect}).`;
}

/* ---------- Interviews libres ---------- */

export const FREE_TOPICS: Record<FreeTopic, { label: string; effect: string; image: ImageChanges }> = {
  ambitions: { label: 'Parler des ambitions du club', effect: 'Médias +2, public +2', image: { media: 2, public: 2 } },
  supporters: { label: 'Remercier les supporters', effect: 'Ultras +3, supporters officiels +3, abonnés +2', image: { ultras: 3, official: 3, subscribers: 2 } },
  partenaires: { label: 'Mettre en avant les partenaires', effect: 'Sponsors +3, médias +1', image: { sponsors: 3, media: 1 } },
  formation: { label: 'Présenter le projet de formation', effect: 'Médias +2, sponsors +1, supporters officiels +1', image: { media: 2, sponsors: 1, official: 1 } },
};
export const FREE_INTERVIEW_DAYS = 21;

export function nextFreeInterview(c: Career): IsoDate | null {
  const last = pressOf(c).lastFreeInterview;
  if (!last) return null;
  const next = plusDays(last, FREE_INTERVIEW_DAYS);
  return next > c.world.currentDate ? next : null;
}

/** Interview demandée par le président : une toutes les trois semaines (règle du jeu). */
export function giveFreeInterview(c: Career, topic: FreeTopic): string {
  const t = FREE_TOPICS[topic];
  if (!t) throw new Error('Sujet inconnu');
  const next = nextFreeInterview(c);
  if (next) return `Les médias viennent de vous entendre : prochaine interview utile le ${next.split('-').reverse().join('/')}.`;
  const full = takeSlot(c, `Interview : ${t.label.toLowerCase()}`);
  if (full) return full;
  const s = pressOf(c);
  s.lastFreeInterview = c.world.currentDate;
  applyImage(imageOf(c), c.world.currentDate, `Interview : ${t.label.toLowerCase()}`, t.image);
  const outlet = OUTLETS[Math.floor(Rng.fromSeed(deriveSeed(c.world.seed, 'free-interview', c.world.currentDate)).next() * OUTLETS.length)]!;
  addReview(c, outlet, `Entretien avec le président : ${t.label.toLowerCase()}.`);
  return `Interview publiée (${outlet}) : ${t.effect}.`;
}

/* ---------- Revue de presse ---------- */

function addReview(c: Career, outlet: Outlet, text: string): void {
  const s = pressOf(c);
  s.review.unshift({ date: c.world.currentDate, outlet, text });
  if (s.review.length > 30) s.review.length = 30;
}

function myLeagueResults(c: Career): { gf: number; ga: number; oppId: string; date: IsoDate }[] {
  const id = c.clubId;
  const cupId = c.season.cup.id;
  return c.season.fixtures
    .filter((f) => f.result && f.competitionId !== cupId && (f.homeId === id || f.awayId === id))
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((f) => ({ gf: f.homeId === id ? f.result!.homeGoals : f.result!.awayGoals, ga: f.homeId === id ? f.result!.awayGoals : f.result!.homeGoals, oppId: f.homeId === id ? f.awayId : f.homeId, date: f.date }));
}

/** Tour quotidien : revue de presse, interviews imposées, réponses par défaut. */
export function pressDaily(c: Career, league: { position: number; expected: number; played: number } | undefined): void {
  if (c.phase !== 'season') return;
  const s = pressOf(c);
  const d = c.world.currentDate;
  const club = c.world.clubs[c.clubId]!;
  const name = (id: string) => c.world.clubs[id]?.name ?? id;
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'press', d));
  const outlet = (): Outlet => OUTLETS[Math.floor(rng.next() * OUTLETS.length)]!;

  // Sans réponse dans les délais : pas de commentaire.
  for (const iv of s.interviews) {
    if (iv.status === 'pending' && d >= iv.decideBy) {
      iv.status = 'silent';
      applyAnswer(c, iv, answersFor(iv.kind).find((a) => a.id === 'sans')!);
      addReview(c, iv.outlet, 'Silence du président, les questions restent sans réponse.');
    }
  }
  // Présentation à la presse au début de la première saison.
  if (c.history.length === 0 && !s.interviews.some((i) => i.kind === 'presentation')) openInterview(c, 'presentation');

  // Résultat du jour et séries.
  const results = myLeagueResults(c);
  const today = results.filter((r) => r.date === d);
  for (const r of today) {
    const derby = isDerby(c.clubId, r.oppId);
    const verdict = r.gf > r.ga ? (derby ? `${club.name} remporte le derby contre ${name(r.oppId)}` : `${club.name} s’impose contre ${name(r.oppId)}`)
      : r.gf < r.ga ? (derby ? `Derby perdu : ${club.name} s’incline face à ${name(r.oppId)}` : `${club.name} chute contre ${name(r.oppId)}`)
        : `${club.name} et ${name(r.oppId)} se neutralisent`;
    addReview(c, outlet(), `${verdict} (${r.gf}-${r.ga}).`);
    // Une série commence : les trois derniers matchs vont dans le même sens, pas le quatrième.
    const n = results.length;
    const sign = (x: { gf: number; ga: number }) => Math.sign(x.gf - x.ga);
    const streak = n >= 3 && sign(results[n - 1]!) !== 0 && sign(results[n - 1]!) === sign(results[n - 2]!) && sign(results[n - 2]!) === sign(results[n - 3]!) && (n === 3 || sign(results[n - 4]!) !== sign(results[n - 1]!));
    if (streak && sign(r) < 0) {
      addReview(c, outlet(), `Trois défaites d’affilée : la crise guette à ${club.name}.`);
      openInterview(c, 'crise');
    } else if (streak && sign(r) > 0) {
      addReview(c, outlet(), `Trois victoires de rang : ${club.name} est lancé.`);
    }
  }
  // Veille d'un derby en championnat.
  const tomorrow = plusDays(d, 1);
  const derbyNext = c.season.fixtures.find((f) => f.date === tomorrow && !f.result && (f.homeId === c.clubId || f.awayId === c.clubId) && isDerby(f.homeId, f.awayId));
  if (derbyNext) openInterview(c, 'derby', derbyNext.homeId === c.clubId ? derbyNext.awayId : derbyNext.homeId);

  // Point du mois sur le classement.
  if (d.slice(8) === '01' && league && league.played >= 5) {
    const diff = league.expected - league.position;
    const pos = `${league.position}${league.position === 1 ? 'er' : 'e'}`;
    addReview(c, outlet(), diff >= 3 ? `${club.name}, ${pos}, au-dessus des attentes.` : diff <= -3 ? `${club.name}, ${pos}, loin de son objectif (${league.expected}e).` : `${club.name}, ${pos}, dans les clous.`);
  }
  // Rumeurs : seulement issues des vraies offres reçues.
  for (const p of c.proposals) {
    if (p.kind !== 'player-offer' || p.status !== 'pending' || s.rumored.includes(p.id)) continue;
    s.rumored.push(p.id);
    if (s.rumored.length > 50) s.rumored.shift();
    const pl = c.world.players[(p.data as { playerId?: string }).playerId ?? ''];
    if (pl) addReview(c, outlet(), `Mercato : ${pl.firstName} ${pl.lastName} suscite l’intérêt, une offre est sur la table de ${club.name}.`);
  }
}

/** Fin de saison : interview de bilan imposée. */
export function pressSeasonEnd(c: Career): void {
  openInterview(c, 'fin-de-saison');
}
