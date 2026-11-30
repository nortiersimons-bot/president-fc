/**
 * Actionnariat : valeur du club, offres d'investisseurs et assemblée générale annuelle.
 *
 * Ce qui vient du réel :
 * - les transactions de comparaison (prix publiés, dettes reprises) et les comptes déposés à la BNB
 *   des clubs concernés au moment de l'opération ;
 * - les types d'investisseurs, tirés des rachats belges de 2021 à 2026 (fonds américains, groupes
 *   multiclubs, entrepreneurs belges, investisseurs du Golfe), présentés sans nom (choix de Simon) ;
 * - la fréquence des opérations : une dizaine en cinq ans pour environ 34 clubs professionnels ;
 * - l'assemblée générale dans les 6 mois de la clôture et le dépôt à la BNB dans les 7 mois
 *   (Jubel.be, 13/05/2026).
 * Ce qui est une règle du jeu : la date de l'AG (mi-octobre), les probabilités d'accord de
 * l'actionnaire et le seuil de confiance au-dessus duquel un nouveau propriétaire garde le président.
 */
import { roundTo, u } from './world/context.ts';
import { cents, formatCompact, formatEuros } from './money.ts';
import { Rng, deriveSeed } from './rng.ts';
import { postMessage } from './inbox.ts';
import { balanceSheet, record } from './finance/ledger.ts';
import { leagueSituation } from './competition/season.ts';
import { boardOf, firstFullSeason, fundingNeed, softConfidence } from './board.ts';
import { expireOffer, isOwnerMode } from './owner.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';
import type { OwnerKind } from './world/owners.ts';

/* ---------- Valeur du club : transactions belges comparables ---------- */

export interface Comparable {
  club: string;
  date: string;
  deal: string;
  /** Valeur des actions (100 %) déduite du prix publié, en euros. */
  equityEuros: number;
  /** Dettes financières et fournisseurs moins trésorerie, à la date des comptes utilisés. */
  netDebtEuros: number;
  /** Produits d'exploitation (chiffre d'affaires + autres produits, dont ventes de joueurs). */
  revenueEuros: number;
  accounts: string;
  note?: string;
  sources: string[];
}

export const COMPARABLES: Comparable[] = [
  {
    club: 'Club Brugge', date: 'juillet 2021',
    deal: 'Orkila Capital prend 23,26 % pour 50 M€ (20 M€ d’augmentation de capital et 30 M€ d’actions rachetées).',
    // 50 M€ / 23,26 % = 215 M€ après l'augmentation, soit 195 M€ avant les 20 M€ apportés.
    equityEuros: 195_000_000,
    netDebtEuros: 19_548_307 + 44_054_894 - 27_113_388,
    revenueEuros: 101_660_844,
    accounts: 'comptes de Club Brugge clos le 30/06/2021 (BNB, réf. 2021-77300082)',
    sources: ['Sporza, 02/07/2021'],
  },
  {
    club: 'KV Kortrijk', date: '2023',
    deal: 'Vente convenue à 17,5 M€, puis annulée.',
    equityEuros: 17_500_000,
    netDebtEuros: 5_639_000 + 5_154_526 - 254_015,
    revenueEuros: 4_165_703 + 15_680_449,
    accounts: 'comptes de Kortrijk Voetbalt clos le 30/06/2022 (BNB, réf. 2023-00004912)',
    note: 'accord annulé : un prix convenu, pas payé',
    sources: ['Inside World Football, 2023'],
  },
  {
    club: 'Beerschot', date: 'mars 2025',
    deal: '0 € pour les actions, reprise de 22 M€ de dettes.',
    equityEuros: 0,
    netDebtEuros: 22_000_000,
    revenueEuros: 6_146_056 + 1_700_645,
    accounts: 'comptes de Beerschot clos le 30/06/2024 (BNB, réf. 2024-00622702)',
    sources: ['Voetbalkrant, 25/03/2025'],
  },
];

/** Multiple valeur d'entreprise / produits d'exploitation d'une transaction. */
export const evMultiple = (x: Comparable) => (x.equityEuros + x.netDebtEuros) / x.revenueEuros;

export interface Valuation {
  revenueEuros: number;
  revenueBasis: string;
  netDebtEuros: number;
  multiples: { low: number; mid: number; high: number };
  equity: { low: number; mid: number; high: number };
}

const REVENUE_CATS = ['tv', 'sponsorship', 'season-tickets', 'ticketing', 'matchday-extras', 'cup-prize', 'uefa-prize', 'continental-prize', 'transfer-sale'] as const;

/** Produits de la dernière saison close du jeu, ou des derniers comptes publiés au départ. */
function revenueBase(c: Career): { euros: number; basis: string } {
  const f = c.world.finance[c.clubId]!;
  const last = f.history[f.history.length - 1];
  if (last) {
    const s = REVENUE_CATS.reduce((a, k) => a + Math.max(0, last.pnlByCategory[k] ?? 0), 0) / 100;
    if (s > 0) return { euros: s, basis: `produits de la saison ${last.year}-${String((last.year + 1) % 100).padStart(2, '0')} (comptes du jeu)` };
  }
  const a = c.world.clubs[c.clubId]!.accounts;
  if (a) {
    const s = (a.turnover ?? a.grossMargin ?? 0) + (a.otherOperatingIncome ?? 0);
    if (s > 0) return { euros: s, basis: `derniers comptes publiés (exercice clos le ${a.periodEnd.split('-').reverse().join('/')})` };
  }
  return { euros: (f.tvAnnual + f.sponsorAnnual) / 100, basis: 'droits TV et sponsoring de la saison (aucun compte publié)' };
}

/** Valeur estimée des actions : multiples des transactions belges appliqués aux produits, moins la dette nette. */
export function clubValuation(c: Career): Valuation {
  const rev = revenueBase(c);
  const f = c.world.finance[c.clubId]!;
  const pub = c.world.clubs[c.clubId]!.accounts;
  const bs = balanceSheet(f);
  // Même définition que pour les transactions de comparaison : dettes à plus et à moins d'un an,
  // moins la trésorerie, lues dans les comptes publiés tant qu'aucune saison n'a été jouée.
  const netDebt = f.history.length === 0 && pub
    ? (pub.longTermDebt ?? 0) + (pub.shortTermDebt ?? 0) - (pub.cash ?? 0)
    : (bs.loans + bs.payables - bs.cash - bs.receivables) / 100;
  const m = COMPARABLES.map(evMultiple).sort((a, b) => a - b);
  const multiples = { low: m[0]!, mid: m[Math.floor(m.length / 2)]!, high: m[m.length - 1]! };
  const eq = (k: number) => Math.max(0, roundTo(rev.euros * k - netDebt, 100_000));
  return { revenueEuros: rev.euros, revenueBasis: rev.basis, netDebtEuros: netDebt, multiples, equity: { low: eq(multiples.low), mid: eq(multiples.mid), high: eq(multiples.high) } };
}

/* ---------- Investisseurs (profils réels, anonymes) ---------- */

export type InvestorProfile = 'fonds-us' | 'multiclubs' | 'entrepreneurs-belges' | 'golfe';

export const INVESTOR_PROFILES: Record<InvestorProfile, { label: string; kind: OwnerKind; country: string; model: string; buyout: number; envelope: number }> = {
  'fonds-us': { label: 'un fonds d’investissement américain', kind: 'fonds', country: 'États-Unis', model: 'comme Orkila Capital à Bruges (2021) ou 777 Partners au Standard (2022)', buyout: 0.4, envelope: 0.12 },
  multiclubs: { label: 'un groupe multiclubs étranger', kind: 'groupe multiclubs', country: 'étranger', model: 'comme le groupe de John Textor au RWDM (2022)', buyout: 0.7, envelope: 0.1 },
  'entrepreneurs-belges': { label: 'un consortium d’entrepreneurs belges', kind: 'consortium', country: 'Belgique', model: 'comme le consortium de Paul Gheysens à l’Antwerp (2026) ou Catalytik à Charleroi (2023)', buyout: 0.5, envelope: 0.08 },
  golfe: { label: 'un investisseur du Golfe', kind: 'fonds', country: 'Qatar', model: 'comme la lettre d’intention de QSI pour Eupen (2025)', buyout: 0.8, envelope: 0.15 },
};

/** Libellé de l'investisseur selon le pays du jeu (les entrepreneurs sont ceux du pays). */
export function investorLabel(country: string | undefined, profile: InvestorProfile): string {
  if (profile === 'entrepreneurs-belges' && country && country !== 'BEL') return 'un consortium d’entrepreneurs locaux';
  return INVESTOR_PROFILES[profile].label;
}

export type OfferKind = 'minoritaire' | 'rachat';
export type OfferStatus = 'pending' | 'accepted' | 'rejected';

export interface InvestorOffer {
  id: string;
  date: IsoDate;
  /** L'actionnaire décide à cette date, avec ou sans l'avis du président. */
  decisionDate: IsoDate;
  profile: InvestorProfile;
  kind: OfferKind;
  /** Rachat : prix des actions. Minoritaire : argent frais apporté au club. */
  euros: number;
  /** Part du capital visée (en %). */
  stake: number;
  /** Valeur des actions que l'offre suppose (100 %). */
  impliedEquity: number;
  advice: 'none' | 'for' | 'against';
  status: OfferStatus;
  outcome?: string;
}

export interface AgRecord {
  date: IsoDate;
  fiscalYear: string;
  resultEuros: number;
  equityEuros: number;
  accountsApproved: boolean;
  discharge: boolean;
  note: string;
}

export interface ShareholdingState {
  offers: InvestorOffer[];
  nextId: number;
  ags: AgRecord[];
}

/** Environ dix opérations (rachats, entrées au capital, lettres d'intention) de 2021 à 2026 pour ~34 clubs. */
export const OFFERS_PER_CLUB_YEAR = 0.06;

export function shareholdingOf(c: Career): ShareholdingState {
  c.shareholding ??= { offers: [], nextId: 1, ags: [] };
  return c.shareholding;
}

export const pendingOffer = (c: Career) => shareholdingOf(c).offers.find((o) => o.status === 'pending') ?? null;

function plusDays(d: IsoDate, n: number): IsoDate {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

const fmt = (euros: number) => formatEuros(cents(Math.round(euros) * 100));
const mEur = (euros: number) => formatCompact(euros);

/** Crée une offre (tirage du jeu ; exportée pour les tests). */
export function makeInvestorOffer(c: Career, rng: Rng, forceBuyout = false): InvestorOffer {
  const s = shareholdingOf(c);
  const keys = Object.keys(INVESTOR_PROFILES) as InvestorProfile[];
  const profile = keys[Math.floor(rng.next() * keys.length)]!;
  const p = { ...INVESTOR_PROFILES[profile], label: investorLabel(c.world.country, profile) };
  const v = clubValuation(c);
  const negative = balanceSheet(c.world.finance[c.clubId]!).equity < 0;
  const buyout = forceBuyout || rng.next() < (negative ? Math.min(0.9, p.buyout + 0.2) : p.buyout);
  let offer: InvestorOffer;
  if (buyout) {
    const price = Math.max(0, roundTo(v.equity.mid * (0.8 + rng.next() * 0.3), 100_000));
    offer = { id: `inv${s.nextId++}`, date: c.world.currentDate, decisionDate: plusDays(c.world.currentDate, 30), profile, kind: 'rachat', euros: price, stake: 100, impliedEquity: price, advice: 'none', status: 'pending' };
  } else {
    const fresh = Math.max(u(1_000_000), roundTo(v.revenueEuros * (0.1 + rng.next() * 0.2), 500_000));
    const pre = Math.max(v.equity.mid, fresh);
    const stake = Math.round(Math.min(40, Math.max(10, (fresh / (pre + fresh)) * 100)) * 10) / 10;
    offer = { id: `inv${s.nextId++}`, date: c.world.currentDate, decisionDate: plusDays(c.world.currentDate, 30), profile, kind: 'minoritaire', euros: fresh, stake, impliedEquity: Math.round(fresh / (stake / 100)), advice: 'none', status: 'pending' };
  }
  s.offers.unshift(offer);
  if (s.offers.length > 20) s.offers.pop();
  const b = boardOf(c);
  postMessage(c, {
    kind: 'info',
    title: offer.kind === 'rachat' ? `Offre de rachat du club : ${p.label}` : `Entrée au capital proposée : ${p.label}`,
    body: isOwnerMode(c)
      ? (offer.kind === 'rachat'
        ? `${cap(p.label)} propose de racheter 100 % des actions pour ${offer.euros > 0 ? fmt(offer.euros) : `${formatEuros(cents(0))}, avec reprise des dettes`}. Vous recevriez votre part du prix, le club rien. Répondez avant le ${offer.decisionDate.split('-').reverse().join('/')} dans Club > Propriété.`
        : `${cap(p.label)} propose d’apporter ${fmt(offer.euros)} d’argent frais au club contre ${String(offer.stake).replace('.', ',')} % du capital : vous seriez dilué. Répondez avant le ${offer.decisionDate.split('-').reverse().join('/')} dans Club > Propriété.`)
      : offer.kind === 'rachat'
      ? `${cap(p.label)} propose de racheter 100 % des actions pour ${offer.euros > 0 ? fmt(offer.euros) : `${formatEuros(cents(0))}, avec reprise des dettes`} (${p.model}). ${cap(b.ownerLabel)} décidera le ${offer.decisionDate.split('-').reverse().join('/')} : donnez votre avis dans Club > Actionnaire. Un nouveau propriétaire jugera votre bilan.`
      : `${cap(p.label)} propose d’apporter ${fmt(offer.euros)} d’argent frais contre ${String(offer.stake).replace('.', ',')} % du capital (${p.model}). ${cap(b.ownerLabel)} décidera le ${offer.decisionDate.split('-').reverse().join('/')} : donnez votre avis dans Club > Actionnaire.`,
  });
  return offer;
}

/** Le président donne son avis à l'actionnaire, qui décide à la date prévue. */
export function adviseOffer(c: Career, offerId: string, advice: 'for' | 'against'): string {
  const o = shareholdingOf(c).offers.find((x) => x.id === offerId);
  if (!o || o.status !== 'pending') throw new Error('Offre introuvable ou déjà tranchée');
  o.advice = advice;
  return advice === 'for' ? 'Vous recommandez l’offre à l’actionnaire.' : 'Vous recommandez de refuser l’offre.';
}

/** Probabilité que l'actionnaire accepte (règle du jeu, affichée au joueur). */
export function acceptanceChance(c: Career, o: InvestorOffer): number {
  const b = boardOf(c);
  const v = clubValuation(c);
  const negative = balanceSheet(c.world.finance[c.clubId]!).equity < 0;
  const need = fundingNeed(c);
  let p = o.kind === 'minoritaire' ? 0.45 + (need.debts + need.equity > 0 ? 0.25 : 0) : 0.2 + (negative ? 0.3 : 0) + (b.grantedThisSeason >= b.envelopeEuros ? 0.1 : 0);
  if (o.kind === 'rachat' && v.equity.mid > 0) p += Math.max(-0.2, Math.min(0.2, (o.euros / v.equity.mid - 1) * 0.5));
  const weight = 0.25 * (b.confidence / 100) * 2;
  if (o.advice === 'for') p += weight;
  if (o.advice === 'against') p -= weight;
  return Math.max(0.05, Math.min(0.95, p));
}

function resolveOffer(c: Career, o: InvestorOffer): boolean {
  const b = boardOf(c);
  const p = { ...INVESTOR_PROFILES[o.profile], label: investorLabel(c.world.country, o.profile) };
  const chance = acceptanceChance(c, o);
  const roll = Rng.fromSeed(deriveSeed(c.world.seed, 'offer', o.id, o.date)).next();
  const ok = roll < chance;
  o.status = ok ? 'accepted' : 'rejected';
  if (!ok) {
    o.outcome = `${cap(b.ownerLabel)} refuse l’offre.`;
    postMessage(c, { kind: 'info', title: 'Offre d’investissement refusée', body: `${o.outcome}${o.advice === 'for' ? ' Il n’a pas suivi votre avis.' : o.advice === 'against' ? ' Il a suivi votre avis.' : ''}` });
    return false;
  }
  if (o.kind === 'minoritaire') {
    record(c.world, c.clubId, { date: c.world.currentDate, category: 'capital', cash: cents(o.euros * 100), pnl: cents(0), label: `Augmentation de capital souscrite par ${p.label} (${o.stake} %)` });
    if (b.owner) b.owner = { ...b.owner, details: `${b.owner.details ? `${b.owner.details} ` : ''}Entrée au capital de ${p.label} (${String(o.stake).replace('.', ',')} %) en ${c.world.currentDate.slice(0, 4)} (dans le jeu).` };
    if (o.advice === 'for') softConfidence(c, 4);
    o.outcome = `${cap(p.label)} entre au capital : ${fmt(o.euros)} versés au club.`;
    postMessage(c, { kind: 'info', title: 'Augmentation de capital réalisée', body: o.outcome });
    return false;
  }
  // Rachat : nouveau propriétaire, qui juge le bilan du président.
  const before = b.confidence - (o.advice === 'against' ? 15 : 0);
  const sit = leagueSituation(c.world, c.season).get(c.clubId);
  const onTrack = !sit || sit.played < 4 || sit.position <= b.objective.position;
  const score = before + (onTrack ? 10 : -10) + (c.world.finance[c.clubId]!.cash >= 0 ? 5 : -5);
  b.owner = { name: cap(p.label), kind: p.kind, country: p.country, since: c.world.currentDate.slice(0, 4), share: 100, details: `Rachat dans le jeu, ${p.model}.`, sources: ['Opération du jeu : profil tiré des rachats belges réels 2021-2026, sans nom'] };
  b.ownerLabel = `le nouveau propriétaire (${p.label})`;
  b.envelopeEuros = roundTo(clubValuation(c).revenueEuros * p.envelope, 100_000);
  b.envelopeBasis = `nouveau propriétaire : ${Math.round(p.envelope * 100)} % des produits du club par saison (règle du jeu)`;
  b.grantedThisSeason = 0;
  o.outcome = `Le club est vendu à ${p.label}${o.euros > 0 ? ` pour ${fmt(o.euros)}` : ', qui reprend les dettes'}.`;
  if (score < SHAREHOLDING_RULES.keepPresident) {
    c.phase = 'ended';
    c.ended = { date: c.world.currentDate, reason: `${o.outcome} Le nouveau propriétaire juge votre bilan insuffisant et nomme son propre président.` };
    postMessage(c, { kind: 'info', title: 'Fin de mandat : le nouveau propriétaire vous remplace', body: `${c.ended.reason} Vous pouvez reprendre une sauvegarde ou commencer une nouvelle partie.` });
    return true;
  }
  b.confidence = 50;
  b.warned = false;
  // Confirmé par le nouveau propriétaire : la grâce repart de sa première saison complète (reprise 0.67, lot 6).
  b.since = firstFullSeason(c.world.currentDate);
  postMessage(c, { kind: 'info', title: 'Le club change de propriétaire', body: `${o.outcome} Après examen de votre bilan, il vous maintient comme président et ne jugera pas votre bilan avant la fin de la saison ${b.since + 1}-${String((b.since + 2) % 100).padStart(2, '0')}, sauf relégation ou licence perdue. Sa confiance de départ : 50/100. Enveloppe d’apports : ${fmt(b.envelopeEuros)} par saison.` });
  return false;
}

export const SHAREHOLDING_RULES = {
  /** Score (confiance ajustée du bilan) sous lequel un nouveau propriétaire remplace le président. */
  keepPresident: 45,
  /** Date de l'assemblée générale annuelle dans le jeu (dans le délai légal de 6 mois après le 30/06). */
  agDate: '10-15',
  /** Confiance minimale pour que l'AG donne décharge au président et aux administrateurs. */
  discharge: 35,
} as const;

/** Assemblée générale annuelle : approbation des comptes de l'exercice clos le 30/06 et vote de la décharge. */
export function holdAg(c: Career): AgRecord {
  const s = shareholdingOf(c);
  const b = boardOf(c);
  const f = c.world.finance[c.clubId]!;
  const last = f.history[f.history.length - 1];
  const pub = c.world.clubs[c.clubId]!.accounts;
  const closing = `${c.world.currentDate.slice(0, 4)}-06-30`;
  let resultEuros: number, equityEuros: number, fiscalYear: string, origin: string;
  if (last) {
    resultEuros = last.result / 100; equityEuros = (last.closingEquity ?? 0) / 100;
    fiscalYear = `${last.year}-${String((last.year + 1) % 100).padStart(2, '0')}`; origin = 'comptes de la saison jouée';
  } else if (pub && pub.periodEnd === closing) {
    resultEuros = pub.netResult; equityEuros = pub.equity;
    fiscalYear = `${Number(closing.slice(0, 4)) - 1}-${closing.slice(2, 4)}`; origin = 'exercice avant votre arrivée';
  } else {
    resultEuros = 0; equityEuros = balanceSheet(f).equity / 100;
    fiscalYear = `${Number(closing.slice(0, 4)) - 1}-${closing.slice(2, 4)}`; origin = 'comptes non encore publiés : bilan d’ouverture du jeu';
  }
  const accountsApproved = b.confidence >= 15;
  const discharge = b.confidence >= SHAREHOLDING_RULES.discharge;
  if (!discharge) b.confidence = Math.max(0, b.confidence - 5);
  const note = `${origin}. ${accountsApproved ? 'Comptes approuvés' : 'Comptes rejetés'}, ${discharge ? 'décharge accordée au président et aux administrateurs' : 'décharge refusée : l’actionnaire se réserve d’engager la responsabilité des administrateurs'}.`;
  const rec: AgRecord = { date: c.world.currentDate, fiscalYear, resultEuros, equityEuros, accountsApproved, discharge, note };
  s.ags.unshift(rec);
  if (s.ags.length > 15) s.ags.pop();
  postMessage(c, {
    kind: 'info',
    title: `Assemblée générale : ${discharge ? 'décharge accordée' : 'décharge refusée'}`,
    body: `Exercice ${fiscalYear} : résultat ${mEur(resultEuros)}, fonds propres ${mEur(equityEuros)} (${origin}). ${accountsApproved ? 'Les comptes sont approuvés' : 'Les comptes sont rejetés'} et ${discharge ? 'la décharge est accordée' : `la décharge est refusée (confiance de l’actionnaire : ${b.confidence}/100)`}. Les comptes approuvés doivent être déposés à la BNB au plus tard 7 mois après la clôture.`,
  });
  return rec;
}

/** Tour quotidien : AG annuelle, tirage des offres le 1er du mois, décision de l'actionnaire à échéance. Renvoie true si le mandat prend fin. */
export function shareholdingDaily(c: Career): boolean {
  if (c.phase === 'ended') return false;
  const d = c.world.currentDate;
  const s = shareholdingOf(c);
  if (d.slice(5) === SHAREHOLDING_RULES.agDate && !s.ags.some((a) => a.date === d)) holdAg(c);
  const pending = pendingOffer(c);
  if (pending && d >= pending.decisionDate) {
    if (isOwnerMode(c)) { expireOffer(c, pending); return false; }
    return resolveOffer(c, pending);
  }
  // Club mis en vente par son propriétaire : la banque d'affaires trouve un acheteur en quelques mois (estimation : une chance sur trois par quinzaine).
  if (!pending && isOwnerMode(c) && c.owner!.forSale && (d.slice(8) === '01' || d.slice(8) === '15') && d > c.owner!.forSale) {
    const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'investor-sale', d));
    if (rng.next() < 1 / 3) { makeInvestorOffer(c, rng, true); return false; }
  }
  if (!pending && d.slice(8) === '01' && (c.history.length > 0 || d.slice(5, 7) !== '07')) {
    const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'investor', d));
    const negative = balanceSheet(c.world.finance[c.clubId]!).equity < 0;
    const yearly = OFFERS_PER_CLUB_YEAR * (negative ? 1.5 : 1);
    if (rng.next() < 1 - Math.pow(1 - yearly, 1 / 12)) makeInvestorOffer(c, rng);
  }
  return false;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
