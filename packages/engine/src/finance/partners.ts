/**
 * Partenariats commerciaux : sponsor maillot, équipementier, nom du stade, partenaires locaux.
 *
 * Le total des recettes commerciales d'un club reste celui calé sur ses comptes publiés (sponsoring
 * et autres ventes, voir calibrate.ts) ; ce module le répartit en contrats. Les contrats réels
 * (partenaire, durée, montant publié) viennent de world/partnersData.ts. Quand le montant n'est pas
 * public, il est estimé par une part type du total commercial, et affiché comme estimation.
 *
 * Règles :
 * - un contrat a un montant fixe pendant sa durée, sauf clause de descente (baisse si le club descend) ;
 * - primes de résultat : titre de champion et phase de ligue européenne (clauses estimées) ;
 * - à l'échéance, les clubs de l'IA renouvellent au prix du marché ; le président, lui, reçoit les
 *   offres de son directeur commercial (voir staff/commercial.ts) ;
 * - les contrats liés aux jeux de hasard s'arrêtent au 01/01/2028 (interdiction légale belge).
 */
import { roundTo, u } from '../world/context.ts';
import { cents, type Cents } from '../money.ts';
import { addDays } from '../world/dates.ts';
import { GAMBLING_BAN_PRO_CLUBS, REAL_PARTNERS_2026, type RealDeal } from '../world/partnersData.ts';
import type { Club, IsoDate, World } from '../world/types.ts';
import { staffRating } from '../staff/staff.ts';
import type { ClubFinance } from './ledger.ts';
import { recordFlow } from './ledger.ts';
import { sponsorFactor } from './image.ts';

export type PartnerKind = 'shirt' | 'kit' | 'naming' | 'local';

export const PARTNER_KIND_LABEL: Record<PartnerKind, string> = {
  shirt: 'Sponsor maillot',
  kit: 'Équipementier',
  naming: 'Nom du stade',
  local: 'Partenaires locaux, business seats et autres ventes',
};

export interface PartnerContract {
  id: string;
  kind: PartnerKind;
  /** Nom réel du partenaire ; null : partenaire non identifié par les sources (montant estimé). */
  partner: string | null;
  sector: string;
  /** Montant annuel de base, en centimes. */
  annual: Cents;
  start: IsoDate;
  /** Fin du contrat (30 juin, ou 31/12/2027 pour un partenaire de paris). */
  end: IsoDate;
  /** Montant estimé (et non publié). */
  estimated: boolean;
  /** Durée estimée (et non publiée). */
  endEstimated: boolean;
  source: string | null;
  /** Clause de descente : baisse du montant si le club joue plus bas qu'à la signature (pourcentage). */
  relegationCutPct: number;
  /** Niveau de division à la signature. */
  signedLevel: number;
  /** Primes de résultat versées en fin de saison. */
  titleBonus: Cents;
  europeBonus: Cents;
  gamblingLinked: boolean;
  stadiumName?: string;
}

/** Contrat terminé (échéance, rupture légale), gardé pour l'historique et les messages. */
export interface EndedContract {
  kind: PartnerKind;
  partner: string | null;
  date: IsoDate;
  reason: string;
}

/**
 * Parts types du total commercial quand le montant n'est pas public (estimation du jeu, ordres de
 * grandeur cohérents avec les montants publiés : Club Brugge 4 M€ pour le maillot, Gand 1 M€ et
 * Anderlecht 1,35 M€ pour le nom du stade, La Louvière 475 000 € pour le nom du stade).
 */
export const KIND_SHARE: Record<Exclude<PartnerKind, 'local'>, number> = { shirt: 0.18, kit: 0.07, naming: 0.06 };
/**
 * Plafonds des estimations : les plus gros contrats publiés en Belgique (maillot : Club Brugge, 4 M€,
 * HLN/Sporza 27/06/2025 ; nom du stade : Anderlecht, 1,35 M€, DH 13/07/2019). Équipementier : 60 % du
 * plafond maillot (estimation, aucun montant publié).
 */
export const KIND_CAP_EUROS: Record<Exclude<PartnerKind, 'local'>, number> = { shirt: 4_000_000, kit: 2_400_000, naming: 1_350_000 };
export const SHARE_METHOD = 'estimation : part type des recettes commerciales du club (maillot 18 %, équipementier 7 %, nom du stade 6 %), plafonnée aux plus gros contrats publiés en Belgique';
/** Clause de descente estimée : −30 % (pratique courante, montant non publié). */
export const RELEGATION_CUT_PCT = 30;
/** Primes estimées : 10 % du contrat pour un titre, 10 % pour une phase de ligue européenne. */
export const BONUS_PCT = 10;
/** Part minimale gardée pour les partenaires locaux et les autres ventes. */
const LOCAL_FLOOR = 0.4;

const roundK = (euros: number) => cents(roundTo(euros, 1_000) * 100);
const seasonEnd = (year: number): IsoDate => `${year + 1}-06-30`;
const GAMBLING_LAST_DAY = addDays(GAMBLING_BAN_PRO_CLUBS, -1);

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function levelOf(world: World, club: Club): number {
  return world.divisions.find((d) => d.id === club.divisionId)?.level ?? 3;
}

/** Effet du directeur commercial sur les montants négociés : ±2 % par point autour de 10/20. */
export function commercialSkillFactor(world: World, club: Club): number {
  const id = club.staffIds?.COM;
  if (!id) return 0.9;
  const s = world.staff[id];
  if (!s) return 0.9;
  return 1 + (staffRating(s, 'COM') - 10) * 0.02;
}

function makeContract(world: World, club: Club, kind: Exclude<PartnerKind, 'local'>, total: number, deal: RealDeal | undefined, n: number): PartnerContract {
  const year = world.seasonYear;
  const today = world.currentDate;
  const known = deal?.amountEuros;
  const annual = known !== undefined ? cents(known * 100) : roundK(Math.min(u(KIND_CAP_EUROS[kind]), (total / 100) * KIND_SHARE[kind]));
  // Durée inconnue : échéance répartie de façon déterministe sur 1 à 3 saisons.
  const untilSeason = deal?.untilSeason ?? year + (hash(`${club.id}-${kind}`) % 3);
  let end = seasonEnd(Math.max(year, untilSeason));
  const gambling = !!deal?.gamblingLinked;
  if (gambling && end > GAMBLING_LAST_DAY) end = GAMBLING_LAST_DAY;
  return {
    id: `pc-${club.id}-${kind}-${n}`,
    kind,
    partner: deal?.partner ?? null,
    sector: deal?.sector ?? (kind === 'kit' ? 'Équipementier' : 'Non identifié'),
    annual,
    start: today,
    end,
    estimated: known === undefined,
    endEstimated: deal?.untilSeason === undefined,
    source: deal ? [deal.source, deal.amountSource].filter(Boolean).join(' ; ') : null,
    relegationCutPct: RELEGATION_CUT_PCT,
    signedLevel: levelOf(world, club),
    titleBonus: cents(Math.round((annual * BONUS_PCT) / 100)),
    europeBonus: cents(Math.round((annual * BONUS_PCT) / 100)),
    gamblingLinked: gambling,
    ...(kind === 'naming' && REAL_PARTNERS_2026[club.id]?.naming ? { stadiumName: REAL_PARTNERS_2026[club.id]!.naming!.stadiumName } : {}),
  };
}

/** Montant effectif d'un contrat cette saison (clause de descente). */
export function effectiveAnnual(world: World, club: Club, c: PartnerContract): Cents {
  if (c.kind === 'local') return c.annual;
  const drop = levelOf(world, club) > c.signedLevel ? c.relegationCutPct : 0;
  return cents(Math.round((c.annual * (100 - drop)) / 100));
}

/**
 * Premier portefeuille d'un club, à partir du total commercial de la saison (en centimes).
 * Les contrats réels sont repris ; les montants inconnus sont estimés ; le reste va aux partenaires locaux.
 */
export function initPartners(world: World, club: Club, f: ClubFinance, total: Cents): void {
  const real = REAL_PARTNERS_2026[club.id];
  const list: PartnerContract[] = [];
  list.push(makeContract(world, club, 'shirt', total, real?.shirt, 1));
  list.push(makeContract(world, club, 'kit', total, real?.kit, 1));
  if (real?.naming) list.push(makeContract(world, club, 'naming', total, real.naming, 1));
  // Le total publié ne peut pas être dépassé : on réduit les estimations si les contrats connus pèsent trop.
  const fixed = list.reduce((s, c) => s + c.annual, 0);
  const cap = total * (1 - LOCAL_FLOOR);
  if (fixed > cap && fixed > 0) {
    const knownSum = list.filter((c) => !c.estimated).reduce((s, c) => s + c.annual, 0);
    const room = Math.max(0, cap - knownSum);
    const estSum = fixed - knownSum;
    for (const c of list) if (c.estimated && estSum > 0) c.annual = roundK((c.annual * room) / estSum / 100);
  }
  const used = list.reduce((s, c) => s + c.annual, 0);
  const localAnnual = cents(Math.max(0, total - used));
  f.localShare = total > 0 ? localAnnual / total : LOCAL_FLOOR;
  list.push({
    id: `pc-${club.id}-local`,
    kind: 'local',
    partner: null,
    sector: 'Entreprises de la région',
    annual: localAnnual,
    start: world.currentDate,
    end: seasonEnd(world.seasonYear),
    estimated: true,
    endEstimated: false,
    source: 'Total calé sur les comptes publiés du club (BNB), moins les contrats ci-dessus',
    relegationCutPct: 0,
    signedLevel: levelOf(world, club),
    titleBonus: cents(0),
    europeBonus: cents(0),
    gamblingLinked: false,
  });
  f.partners = list;
  f.partnersEnded ??= [];
}

/** Valeur de marché d'un contrat (euros… en centimes) pour un total commercial donné. */
export function marketAnnual(world: World, club: Club, kind: Exclude<PartnerKind, 'local'>, modelTotal: Cents): Cents {
  return roundK(Math.min(u(KIND_CAP_EUROS[kind]) * 1.1, (modelTotal / 100) * KIND_SHARE[kind]) * commercialSkillFactor(world, club) * sponsorFactor(world.finance[club.id]?.image));
}

/**
 * Ouverture de saison : contrats échus remplacés (IA) ou laissés vacants (club du président, dont le
 * directeur commercial a déjà présenté des offres), partenaires locaux réévalués, total de la saison.
 * Renvoie le sponsoring annuel de la saison.
 */
export function seasonPartners(world: World, club: Club, f: ClubFinance, modelTotal: Cents, isHuman: boolean): Cents {
  if (!f.partners) {
    initPartners(world, club, f, modelTotal);
    return totalPartners(world, club, f);
  }
  const today = world.currentDate;
  f.partnersEnded ??= [];
  const kept: PartnerContract[] = [];
  const lastOf = new Map<PartnerKind, PartnerContract>();
  for (const c of f.partners) {
    if (c.kind === 'local') continue;
    lastOf.set(c.kind, c);
    if (c.end >= today) kept.push(c);
    else f.partnersEnded.push({ kind: c.kind, partner: c.partner, date: c.end, reason: 'Fin de contrat' });
  }
  if (!isHuman) {
    // IA : chaque emplacement vacant est repris au prix du marché, par le même partenaire s'il n'est pas lié aux paris.
    const hadNaming = !!REAL_PARTNERS_2026[club.id]?.naming || f.partnersEnded.some((e) => e.kind === 'naming');
    const kinds: Exclude<PartnerKind, 'local'>[] = hadNaming ? ['shirt', 'kit', 'naming'] : ['shirt', 'kit'];
    for (const kind of kinds) {
      if (kept.some((c) => c.kind === kind && c.start <= today)) continue;
      const prev = lastOf.get(kind);
      const keep = !!prev?.partner && !prev.gamblingLinked;
      kept.push({
        id: `pc-${club.id}-${kind}-r${world.seasonYear}`,
        kind,
        partner: keep ? prev!.partner : null,
        sector: keep ? prev!.sector : kind === 'kit' ? 'Équipementier' : 'Non identifié',
        annual: marketAnnual(world, club, kind, modelTotal),
        start: today,
        end: seasonEnd(world.seasonYear + 2),
        estimated: true,
        endEstimated: true,
        source: keep ? `${prev!.partner} renouvelé (montant estimé)` : 'Nouveau partenaire non identifié (montant estimé)',
        relegationCutPct: RELEGATION_CUT_PCT,
        signedLevel: levelOf(world, club),
        titleBonus: cents(0),
        europeBonus: cents(0),
        gamblingLinked: false,
        ...(prev?.stadiumName && keep ? { stadiumName: prev.stadiumName } : {}),
      });
      const last = kept[kept.length - 1]!;
      last.titleBonus = cents(Math.round((last.annual * BONUS_PCT) / 100));
      last.europeBonus = last.titleBonus;
    }
  }
  const local: PartnerContract = {
    id: `pc-${club.id}-local-${world.seasonYear}`,
    kind: 'local',
    partner: null,
    sector: 'Entreprises de la région',
    annual: cents(Math.round(modelTotal * (f.localShare ?? LOCAL_FLOOR))),
    start: today,
    end: seasonEnd(world.seasonYear),
    estimated: true,
    endEstimated: false,
    source: 'Part des recettes commerciales calées sur les comptes publiés (BNB)',
    relegationCutPct: 0,
    signedLevel: levelOf(world, club),
    titleBonus: cents(0),
    europeBonus: cents(0),
    gamblingLinked: false,
  };
  f.partners = [...kept, local];
  if (f.partnersEnded.length > 60) f.partnersEnded.splice(0, f.partnersEnded.length - 60);
  return totalPartners(world, club, f);
}

export function totalPartners(world: World, club: Club, f: ClubFinance): Cents {
  const today = world.currentDate;
  return cents((f.partners ?? []).filter((c) => c.start <= today && c.end >= today).reduce((s, c) => s + effectiveAnnual(world, club, c), 0));
}

/**
 * Ruptures en cours de saison (interdiction légale des sponsors de paris au 01/01/2028) : le contrat
 * s'arrête et les trimestres restants ne sont plus versés. Renvoie les contrats rompus.
 */
export function partnersDaily(world: World, club: Club, f: ClubFinance, today: IsoDate): PartnerContract[] {
  if (!f.partners) return [];
  const ended = f.partners.filter((c) => c.kind !== 'local' && c.end < today && c.end.slice(5) !== '06-30');
  if (!ended.length) return [];
  for (const c of ended) {
    // Les trimestres de janvier et d'avril (la moitié du contrat) ne sont plus dus.
    f.sponsorAnnual = cents(Math.max(0, f.sponsorAnnual - effectiveAnnual(world, club, c)));
    f.partnersEnded ??= [];
    f.partnersEnded.push({ kind: c.kind, partner: c.partner, date: today, reason: c.gamblingLinked ? 'Interdiction légale des sponsors de jeux de hasard' : 'Rupture' });
  }
  f.partners = f.partners.filter((c) => !ended.includes(c));
  return ended;
}

/** Primes de résultat de fin de saison (titre, phase de ligue européenne). */
export function payPartnerBonuses(world: World, club: Club, f: ClubFinance, champion: boolean, europeLeague: boolean, date: IsoDate): Cents {
  if (!f.partners) return cents(0);
  let total = 0;
  for (const c of f.partners) {
    if (champion) total += c.titleBonus;
    if (europeLeague) total += c.europeBonus;
  }
  if (total > 0) recordFlow(world, club.id, date, 'sponsorship', cents(total), `Primes de résultat des partenaires (${[champion ? 'titre' : '', europeLeague ? 'Europe' : ''].filter(Boolean).join(' et ')})`);
  return cents(total);
}

/** Contrat signé par le président (renouvellement ou nouveau partenaire). */
export function signPartner(world: World, club: Club, f: ClubFinance, c: Omit<PartnerContract, 'id' | 'signedLevel' | 'titleBonus' | 'europeBonus'>): PartnerContract {
  f.partners ??= [];
  const full: PartnerContract = {
    ...c,
    // Un contrat signé en cours de saison prend effet au 1er juillet suivant.
    start: c.start > world.currentDate ? c.start : world.currentDate,
    id: `pc-${club.id}-${c.kind}-${world.currentDate}-${f.partners.length}`,
    signedLevel: levelOf(world, club),
    titleBonus: cents(Math.round((c.annual * BONUS_PCT) / 100)),
    europeBonus: cents(Math.round((c.annual * BONUS_PCT) / 100)),
  };
  f.partners.push(full);
  return full;
}
