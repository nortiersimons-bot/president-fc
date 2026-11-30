/**
 * Âge du propriétaire, famille et passage de relais à un enfant (choix de Simon, 30/11) : le propriétaire
 * vieillit, ne meurt pas, et peut donner le club (et une part de sa fortune) à un enfant majeur ; la partie
 * continue avec l'enfant. La donation suit les règles réelles du pays (ownerTax.ts : barèmes, régimes de
 * transmission d'entreprise et durée de conservation, sinon l'avantage est repris).
 * Estimations du jeu : âges de départ par profil, nombre et âges des enfants, train de vie de l'enfant.
 */
import { formatEuros, cents } from './money.ts';
import { roundTo, u } from './world/context.ts';
import { Rng, deriveSeed } from './rng.ts';
import { postMessage } from './inbox.ts';
import { namePoolsFor } from './world/countryNames.ts';
import { bracketTax, taxRules, type Brackets } from './ownerTax.ts';
import {
  ASSET_CLASSES, clubEquityValue, clubToOwner, me, ownerHoldingMove, ownerLog, ownerMove, ownerState, ownerLoansToClub, stakePct, taxOf,
  type OwnerState, type PersonalAsset, type WealthProfile,
} from './owner.ts';
import type { Career } from './career.ts';
import type { IsoDate } from './world/types.ts';

export interface Child { id: string; name: string; birthYear: number }
export interface Predecessor { name: string; from: IsoDate; to: IsoDate; ageAtHandover: number }
/** Engagement de conservation pris lors d'une transmission : vendre avant la date fait reprendre l'avantage fiscal. */
export interface KeepCommitment { until: IsoDate; tax: number; label: string }

export interface FamilyState {
  birthYear: number;
  children: Child[];
  predecessors: Predecessor[];
  keep?: KeepCommitment;
  /** Dernier âge pour lequel un message a été envoyé. */
  lastAgeNote?: number;
}

/** Âge de départ par profil (estimations du jeu). */
const START_AGE: Record<WealthProfile, number> = { entrepreneur: 52, heritier: 41, financier: 47, famille: 58 };
const eur = (minor: number) => formatEuros(cents(Math.round(minor)));
const year = (d: IsoDate) => Number(d.slice(0, 4));
function plusYears(d: IsoDate, n: number): IsoDate { return `${year(d) + n}${d.slice(4)}`; }

/** État familial (créé à la première lecture, y compris pour les sauvegardes antérieures, de façon reproductible). */
export function familyOf(c: Career): FamilyState {
  const o = ownerState(c);
  if (o.family) return o.family;
  const rng = Rng.fromSeed(deriveSeed(c.world.seed, 'famille', o.name));
  const birthYear = year(o.acquiredOn) - START_AGE[o.profile] - rng.int(-4, 4);
  const n = rng.int(1, 3);
  const pools = namePoolsFor(c.world.country);
  const pool = pools[0]!.pool;
  const last = o.name.trim().split(' ').length > 1 ? o.name.trim().split(' ').slice(-1)[0]! : '';
  const children: Child[] = [];
  let by = birthYear + rng.int(26, 33);
  for (let i = 0; i < n; i++) {
    const first = pool.first[rng.int(0, pool.first.length - 1)]!;
    children.push({ id: `enfant-${i + 1}`, name: last ? `${first} ${last}` : first, birthYear: by });
    by += rng.int(2, 5);
  }
  o.family = { birthYear, children, predecessors: [] };
  return o.family;
}

export const ageOn = (birthYear: number, d: IsoDate) => year(d) - birthYear;
export const ownerAge = (c: Career) => ageOn(familyOf(c).birthYear, c.world.currentDate);

export interface TransmissionPlan {
  child: Child;
  childAge: number;
  share: number;
  /** Valeur des actions du club (ou de la holding) transmises. */
  clubPart: number;
  /** Prêts au club transmis avec les actions. */
  loans: number;
  /** Part de la fortune personnelle donnée (nette des dettes transmises). */
  fortune: number;
  total: number;
  relief: number;
  reliefLabel: string | null;
  duty: number;
  /** Droits payés par le parent, puis par l'enfant. */
  paidByParent: number;
  paidByChild: number;
  keepYears: number;
  /** Impôt évité par le régime d'entreprise, repris si l'enfant vend trop tôt. */
  saved: number;
  ok: boolean;
  reason: string;
}

function giftRules(c: Career) {
  const o = ownerState(c);
  const t = taxRules(o.residence);
  const allowance = t.gift?.allowance ?? t.inheritance.allowance;
  const brackets: Brackets = t.gift?.brackets ?? t.inheritance.brackets;
  let business = t.gift?.business ?? (t.inheritance.business ? { ...t.inheritance.business, keepYears: t.businessKeepYears ?? 0 } : undefined);
  // Japon : le régime spécial couvre les transmissions jusqu'au 31/12/2027 ; ensuite le régime général
  // diffère l'impôt sur deux tiers des actions (estimation).
  if (o.residence === 'JPN' && c.world.currentDate > '2027-12-31' && business) business = { ...business, label: 'Régime général de transmission d’entreprise (sursis sur deux tiers des actions)', exempt: 2 / 3 };
  return { allowance, brackets, business, youngDonor: t.gift?.youngDonor };
}

/** Ce que coûte la transmission du club (et d'une part `share` de la fortune personnelle) à l'enfant. */
export function transmissionPlan(c: Career, childId: string, share: number): TransmissionPlan {
  const o = ownerState(c);
  const f = familyOf(c);
  const child = f.children.find((x) => x.id === childId);
  if (!child) throw new Error('Enfant introuvable');
  const d = c.world.currentDate;
  const childAge = ageOn(child.birthYear, d);
  const s = Math.max(0, Math.min(1, share));
  const stake = clubToOwner(c, clubEquityValue(c) * stakePct(o));
  const h = o.holding;
  const holdingExtra = h ? h.cash : 0;
  const clubPart = stake + holdingExtra;
  const loans = clubToOwner(c, ownerLoansToClub(c));
  const assets = o.assets.reduce((a, x) => a + x.value, 0);
  const debts = o.loans.reduce((a, l) => a + l.outstanding, 0);
  const fortune = Math.round((Math.max(0, o.cash) + assets - debts) * s);
  const total = clubPart + loans + fortune;
  const r = giftRules(c);
  // Régime d'entreprise : sur les actions du club seulement (la trésorerie de la holding n'en bénéficie pas).
  const eligible = r.business && stakePct(o) >= 0.5 && (o.residence !== 'FRA' || ageOn(year(o.acquiredOn), d) >= 2);
  const base = (x: number) => Math.max(0, x - Math.round(u(r.allowance) * 100));
  let duty: number;
  let relief = 0;
  const youngDonor = r.youngDonor && ownerAge(c) < r.youngDonor.age ? r.youngDonor.reduction : 0;
  const plain = Math.round(bracketTax(r.brackets, base(total)) * (1 - youngDonor));
  if (eligible && r.business) {
    if (r.business.flatRate !== undefined) {
      duty = Math.round(stake * r.business.flatRate) + Math.round(bracketTax(r.brackets, base(total - stake)) * (1 - youngDonor));
    } else {
      const exempt = Math.round(stake * (r.business.exempt ?? 0));
      duty = Math.round(bracketTax(r.brackets, base(total - exempt)) * (1 - youngDonor));
    }
    relief = Math.max(0, plain - duty);
  } else duty = plain;
  // Le parent paie les droits sur ce qu'il garde (liquidités et placements vendables), l'enfant le reste.
  const parentLiquid = Math.max(0, Math.round((o.cash + o.assets.filter((a) => ASSET_CLASSES[a.kind].saleDays <= 3).reduce((x, a) => x + a.value, 0)) * (1 - s)));
  const paidByParent = Math.min(duty, parentLiquid);
  const paidByChild = duty - paidByParent;
  // L'enfant doit pouvoir vivre un an sur les liquidités reçues (train de vie et échéances transmises).
  const liquidGiven = Math.round((Math.max(0, o.cash) + o.assets.filter((a) => ASSET_CLASSES[a.kind].saleDays <= 3).reduce((x, a) => x + a.value, 0)) * s);
  const childLiving = Math.max(roundTo(u(8_000_00), 100_00), Math.round(((Math.max(0, o.cash) + assets) * s * 0.004) / 12));
  const yearNeed = 12 * (childLiving + Math.round(o.loans.reduce((x, l) => x + l.monthlyPayment, 0) * s));
  let ok = true;
  let reason = '';
  if (childAge < 18) { ok = false; reason = `${child.name.split(' ')[0]} n’a que ${childAge} ans : il faut être majeur pour reprendre le club.`; }
  else if (paidByChild > Math.round(Math.max(0, o.cash) * s)) { ok = false; reason = 'Les droits dépassent ce que vous gardez et les liquidités données : donnez une plus grande part de votre fortune, ou vendez des biens avant.'; }
  else if (liquidGiven - paidByChild < yearNeed) { ok = false; reason = `${child.name.split(' ')[0]} n’aurait pas de quoi vivre une année (${eur(yearNeed)}) : donnez une plus grande part de votre fortune.`; }
  return {
    child, childAge, share: s, clubPart, loans, fortune, total, relief, reliefLabel: eligible && r.business ? r.business.label : null, duty,
    paidByParent, paidByChild, keepYears: eligible && r.business ? r.business.keepYears : 0, saved: relief, ok, reason,
  };
}

/** Passage de relais : l'enfant reçoit le club et la part donnée ; la partie continue avec lui. */
export function transmitToChild(c: Career, childId: string, share: number): string {
  const o = ownerState(c);
  const f = familyOf(c);
  if (c.phase === 'ended') throw new Error('Vous ne détenez plus de club');
  const p = transmissionPlan(c, childId, share);
  if (!p.ok) throw new Error(p.reason);
  const d = c.world.currentDate;
  const parent = o.name;
  const parentAge = ownerAge(c);
  // Ce que garde le parent sort du jeu ; il règle d'abord sa part des droits.
  const s = p.share;
  const given: PersonalAsset[] = [];
  for (const a of o.assets) {
    const v = Math.round(a.value * s);
    if (v > 0) given.push({ ...a, value: v, costBasis: v, acquired: d });
  }
  const loans = o.loans.map((l) => ({ ...l, outstanding: Math.round(l.outstanding * s), monthlyPayment: Math.round(l.monthlyPayment * s) })).filter((l) => l.outstanding > 0);
  const cashGiven = Math.round(Math.max(0, o.cash) * s);
  const kept = Math.round(o.cash + o.assets.reduce((a, x) => a + x.value, 0) - o.loans.reduce((a, l) => a + l.outstanding, 0) - (cashGiven + given.reduce((a, x) => a + x.value, 0) - loans.reduce((a, l) => a + l.outstanding, 0)));
  ownerLog(o, d, 0, `Donation à ${p.child.name} : le club${o.holding ? ` (par ${o.holding.name})` : ''}${s > 0 ? ` et ${Math.round(s * 100)} % de votre fortune` : ''}. ${parent} garde ${eur(Math.max(0, kept - p.paidByParent))}.`, 'vie privée');
  o.cash = cashGiven;
  o.assets = given;
  o.loans = loans;
  if (p.paidByChild > 0) ownerMove(c, -p.paidByChild, `Droits de donation${p.reliefLabel ? ` (${p.reliefLabel.toLowerCase()})` : ''}`, 'fisc');
  if (p.paidByParent > 0) ownerLog(o, d, 0, `Droits de donation de ${eur(p.paidByParent)} réglés par ${parent}`, 'fisc');
  // L'enfant devient le propriétaire : nouvelle valeur d'origine, plus-values remises à zéro.
  o.name = p.child.name;
  me(o).label = p.child.name;
  me(o).costBasis = clubToOwner(c, clubEquityValue(c) * stakePct(o));
  o.substantialGains = [];
  o.acquiredOn = d;
  o.salaryMonthly = Math.round(o.salaryMonthly * s);
  o.livingMonthly = Math.max(roundTo(u(8_000_00), 100_00), Math.round(((o.cash + given.reduce((a, x) => a + x.value, 0)) * 0.004) / 12));
  delete o.distressSince;
  f.predecessors.push({ name: parent, from: f.predecessors.at(-1)?.to ?? o.acquiredOn, to: d, ageAtHandover: parentAge });
  f.birthYear = p.child.birthYear;
  f.children = [];
  delete f.lastAgeNote;
  if (p.keepYears > 0 && p.saved > 0) f.keep = { until: plusYears(d, p.keepYears), tax: p.saved, label: p.reliefLabel! };
  else delete f.keep;
  c.presidentName = p.child.name;
  const msg = `${p.child.name} reprend le club à ${p.childAge} ans. Droits de donation : ${eur(p.duty)}${p.relief > 0 ? ` (${p.reliefLabel} : ${eur(p.relief)} évités${p.keepYears ? `, à condition de garder les actions ${p.keepYears} ans` : ''})` : ''}.`;
  postMessage(c, { kind: 'info', title: 'Passage de relais', body: `${msg} ${parent} se retire. Vous jouez désormais ${p.child.name}.` });
  return msg;
}

/** Vente avant la fin de l'engagement de conservation : l'avantage fiscal de la transmission est repris. */
export function keepClawback(c: Career): number {
  const o = ownerState(c);
  const k = o.family?.keep;
  if (!k || c.world.currentDate >= k.until) return 0;
  delete o.family!.keep;
  ownerMove(c, -k.tax, `Reprise de l’avantage fiscal (${k.label}) : actions vendues avant le ${k.until.split('-').reverse().join('/')}`, 'fisc');
  return k.tax;
}

/** Le 1er janvier : anniversaires clés du propriétaire et conseil de son notaire selon le pays. */
export function familyYearly(c: Career): void {
  const o = ownerState(c);
  const f = familyOf(c);
  const age = ownerAge(c);
  if (f.keep && c.world.currentDate >= f.keep.until) delete f.keep;
  const milestones = [60, 65, 70, 75, 80, 85, 90];
  if (!milestones.includes(age) || f.lastAgeNote === age) return;
  f.lastAgeNote = age;
  const adults = f.children.filter((x) => ageOn(x.birthYear, c.world.currentDate) >= 18);
  const r = giftRules(c);
  const hints: string[] = [];
  if (r.youngDonor && age === r.youngDonor.age - 5) hints.push(`les droits de donation sont réduits de moitié jusqu’à vos ${r.youngDonor.age} ans`);
  if (r.youngDonor && age === r.youngDonor.age) hints.push('la réduction des droits de donation liée à l’âge ne s’applique plus');
  if (r.business) hints.push(`${r.business.label.toLowerCase()} : ${r.business.condition}`);
  postMessage(c, {
    kind: 'info',
    title: `Vous avez ${age} ans`,
    body: `${adults.length ? `${adults.map((x) => x.name.split(' ')[0]).join(', ')} ${adults.length > 1 ? 'pourraient' : 'pourrait'} reprendre le club.` : 'Vos enfants sont encore mineurs.'}${hints.length ? ` Votre notaire rappelle que ${hints.join(' ; ')}.` : ''} La transmission se prépare dans Club > Mon patrimoine.`,
  });
  void taxOf; void ownerHoldingMove;
}
