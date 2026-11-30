/**
 * Reprise 0.67 · lot 4 : les tenues du club, saison par saison.
 *
 * Domicile, extérieur et troisième tenue, aux couleurs du club, avec l'équipementier et le sponsor maillot sous
 * contrat ce jour-là (contrats du module partenariats). Une nouvelle collection chaque saison ; les collections
 * passées restent consultables.
 *
 * Choix du président pour la saison suivante (de janvier à juin) : garder le motif de tradition ou oser un nouveau
 * dessin. Effets à la sortie de la collection : la tradition plaît à la tribune ; l'audace fait vendre un peu plus
 * en boutique (+4 % les jours de match) mais déplaît aux ultras. Sans choix, l'équipementier reconduit la tradition.
 */
import type { Career } from './career.ts';
import { applyImage } from './finance/image.ts';
import { imageOf } from './imagePresident.ts';
import { Rng, deriveSeed } from './rng.ts';
import { journalRecord, simOf } from './sim/core.ts';

export type KitSlot = 'domicile' | 'exterieur' | 'troisieme';
export type KitPattern = 'uni' | 'rayures' | 'cerceaux' | 'bande' | 'demi' | 'epaules';
export type KitStyle = 'tradition' | 'audace';

export const KIT_SLOT_LABEL: Record<KitSlot, string> = { domicile: 'Domicile', exterieur: 'Extérieur', troisieme: 'Troisième tenue' };
export const KIT_PATTERN_LABEL: Record<KitPattern, string> = { uni: 'uni', rayures: 'rayures verticales', cerceaux: 'cerceaux', bande: 'bande diagonale', demi: 'deux moitiés', epaules: 'épaules contrastées' };

export interface Kit { slot: KitSlot; body: string; trim: string; pattern: KitPattern; shorts: string }
export interface KitSeason {
  season: number;
  label: string;
  kits: Kit[];
  supplier: string | null;
  sponsor: string | null;
  style: KitStyle;
}
export interface KitsState { seasons: KitSeason[]; next?: KitStyle }

const THIRD = ['#2b2f36', '#1d3557', '#6c757d', '#0f5257', '#5c2a52', '#c9a227', '#e9eef3', '#8ab6d6'];
const PATTERNS: KitPattern[] = ['uni', 'rayures', 'cerceaux', 'bande', 'demi', 'epaules'];

function isLight(hex: string): boolean {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 186;
}

/** Motif de tradition du club : stable d'une saison à l'autre. */
export function traditionPattern(c: Career): KitPattern {
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'maillot-tradition', c.clubId));
  return r.next() < 0.55 ? 'uni' : r.pick(['rayures', 'epaules', 'demi'] as KitPattern[]);
}

function activePartner(c: Career, kind: 'kit' | 'shirt'): string | null {
  const today = c.world.currentDate;
  const p = (c.world.finance[c.clubId]!.partners ?? []).find((x) => x.kind === kind && x.start <= today && x.end >= today);
  return p?.partner ?? null;
}

function makeSeason(c: Career, season: number, style: KitStyle): KitSeason {
  const [a, b] = c.world.clubs[c.clubId]!.colors ?? ['#3fb950', '#ffffff'];
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'maillots', c.clubId, season));
  const trad = traditionPattern(c);
  const homePattern = style === 'tradition' ? trad : r.pick(PATTERNS.filter((x) => x !== trad));
  const awayBody = isLight(b) ? b : r.next() < 0.5 ? '#ffffff' : b;
  const third = r.pick(THIRD.filter((x) => x.toLowerCase() !== a.toLowerCase() && x.toLowerCase() !== awayBody.toLowerCase()));
  return {
    season, label: `${season}-${String((season + 1) % 100).padStart(2, '0')}`, style,
    supplier: activePartner(c, 'kit'), sponsor: activePartner(c, 'shirt'),
    kits: [
      { slot: 'domicile', body: a, trim: b, pattern: homePattern, shorts: r.next() < 0.6 ? a : b },
      { slot: 'exterieur', body: awayBody, trim: a, pattern: r.pick(['uni', 'uni', 'epaules', 'bande'] as KitPattern[]), shorts: awayBody },
      { slot: 'troisieme', body: third, trim: isLight(third) ? a : b, pattern: r.pick(['uni', 'cerceaux', 'bande', 'demi'] as KitPattern[]), shorts: third },
    ],
  };
}

export function kitsOf(c: Career): KitsState {
  const s = simOf(c);
  s.kits ??= { seasons: [] };
  const year = c.season.year;
  if (!s.kits.seasons.some((k) => k.season === year)) launchCollection(c, year);
  return s.kits;
}

export function currentKits(c: Career): KitSeason {
  const st = kitsOf(c);
  return st.seasons.find((k) => k.season === c.season.year)!;
}

function launchCollection(c: Career, year: number): void {
  const st = simOf(c).kits!;
  const first = st.seasons.length === 0;
  const style: KitStyle = st.next ?? 'tradition';
  delete st.next;
  const k = makeSeason(c, year, style);
  st.seasons.push(k);
  const f = c.world.finance[c.clubId]!;
  f.kitExtras = style === 'audace' ? 1.04 : 1;
  if (first) return;
  const img = imageOf(c);
  if (style === 'audace') applyImage(img, c.world.currentDate, 'Nouveau maillot : un dessin qui rompt avec la tradition', { ultras: -3, public: 1 });
  else applyImage(img, c.world.currentDate, 'Nouveau maillot fidèle à la tradition', { ultras: 2 });
  journalRecord(c, {
    kind: 'maillots', title: `Collection ${k.label} : ${style === 'audace' ? 'un maillot domicile qui ose' : 'un maillot domicile fidèle à la tradition'}`,
    detail: `${k.supplier ?? 'Équipementier non désigné'}${k.sponsor ? `, ${k.sponsor} sur la poitrine` : ''}. Motif : ${KIT_PATTERN_LABEL[k.kits[0]!.pattern]}.`,
    actors: [k.supplier ?? 'Équipementier'], causes: [], systems: ['image', 'supporters'],
    effects: style === 'audace' ? [{ system: 'supporters', label: 'Ultras', delta: -3 }, { system: 'finances', label: 'Boutique +4 %' }] : [{ system: 'supporters', label: 'Ultras', delta: 2 }],
    certainty: 'fait', by: 'monde',
  });
}

/** Le président peut orienter la collection suivante, de janvier à juin. */
export function nextKitWindowOpen(c: Career): boolean {
  const m = Number(c.world.currentDate.slice(5, 7));
  return m >= 1 && m <= 6;
}

export function chooseNextKit(c: Career, style: KitStyle): string {
  if (!nextKitWindowOpen(c)) throw new Error('L’équipementier recueille les choix de janvier à juin.');
  kitsOf(c).next = style;
  journalRecord(c, { kind: 'maillots-choix', title: style === 'audace' ? 'Le président valide un nouveau dessin pour le maillot de la saison prochaine' : 'Le président garde le motif de tradition pour la saison prochaine', actors: ['Le président'], causes: [], systems: ['image'], effects: [], certainty: 'fait', by: 'president' });
  return style === 'audace' ? 'Nouveau dessin validé : il sortira avec la collection de la saison prochaine.' : 'Tradition conservée pour la saison prochaine.';
}

/** Appelé chaque jour : sortie de la collection au début de la saison. */
export function kitsDaily(c: Career): void {
  kitsOf(c);
}
