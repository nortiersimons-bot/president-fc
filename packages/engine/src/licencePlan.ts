/**
 * Transformation v2 · lot F : le plan de licence du directeur financier.
 *
 * Deux contrôles distincts, que le joueur confondait (banc 20 × 5 à 0.76 : Lommel perd sa licence) :
 * - la **trésorerie** : un découvert au-delà de ce que la banque tolère, ce sont des dettes échues (salaires,
 *   ONSS, fisc, transferts). Contrôle intermédiaire le 2 mars (3 points), décision le 24 avril (refus), recours
 *   jusqu'au 22 mai ;
 * - les **fonds propres** à la clôture du 30 juin, comparés à la trajectoire exigée : un point de pénalité la
 *   saison suivante s'ils sont insuffisants.
 * Pour chacun : le montant, l'échéance, les options possibles et leurs conséquences des deux côtés (club et
 * propriétaire). La fortune du propriétaire n'est jamais une ressource automatique : chaque option est une décision.
 *
 * Le DAF ne propose d'entamer la réserve personnelle du propriétaire (deux ans de train de vie) que si la licence
 * est menacée de refus.
 *
 * Le DAF défend un scénario et ses hypothèses. Il peut se tromper : sa lecture de la recette d'un match dépend de sa
 * compétence en finance (règle du jeu : jusqu'à ±30 % pour un DAF médiocre, aucun biais à partir de 14/20). Le
 * président peut demander une seconde analyse à un réviseur (un créneau de l'agenda), qui refait la prévision sans
 * ce biais. Les règles de licence viennent de licence.ts (sources réelles).
 */
import type { Career } from './career.ts';
import { react } from './agents.ts';
import { takeSlot } from './agenda.ts';
import { requestFunding } from './board.ts';
import { cashForecast, dafLevers, pullLever, type Forecast } from './dafDesk.ts';
import { balanceSheet, overdraftTolerance, overdueDebts } from './finance/ledger.ts';
import { LICENCE_CALENDAR, INTERIM_DEBT_PENALTY, EQUITY_PENALTY, requiredEquity } from './licence.ts';
import { cents, formatEuros, type Cents } from './money.ts';
import { borrowCapacity, capitalIncrease, personalReserve, guaranteeBankLoan, guaranteeCapacity, isOwnerMode, lendToClub, ownerState, wealth } from './owner.ts';
import { audit, staffOf } from './staff/president.ts';
import type { IsoDate } from './world/types.ts';

export type LicenceRisk = 'aucun' | 'surveillance' | 'points' | 'refus';
export type OptionId = 'capital' | 'pret' | 'garantie' | 'actionnaire' | 'credit' | 'vente' | 'gel';

export interface LicenceStep { date: IsoDate; label: string; checks: 'tresorerie' | 'fonds-propres' | 'dossier'; past: boolean; consequence: string }

export interface PlanOption {
  id: OptionId;
  label: string;
  /** Montant proposé (centimes), 0 si l'option n'a pas de montant. */
  amount: Cents;
  /** Ce que l'option règle. */
  covers: { tresorerie: boolean; fondsPropres: boolean };
  clubSide: string;
  ownerSide: string;
  consequence: string;
  available: boolean;
  why: string | null;
  daf: 'pour' | 'contre' | 'neutre';
  /** L'option entame la réserve personnelle du propriétaire (deux ans de train de vie). */
  reserveHit?: boolean;
  /** Lot G : après l'opération, le propriétaire aurait moins de six mois d'échéances personnelles devant lui. */
  floorBreach?: boolean;
}

export interface LicencePlan {
  applies: boolean;
  date: IsoDate;
  /** Trésorerie : caisse, découvert toléré, dettes échues aujourd'hui, et prévues au prochain contrôle. */
  cash: Cents;
  tolerance: Cents;
  overdue: Cents;
  /** Prochain contrôle de la trésorerie (2 mars, 24 avril ou 22 mai en recours) et dettes échues prévues à cette date. */
  debtCheck: { date: IsoDate; label: string; projectedOverdue: Cents } | null;
  /** Fonds propres : aujourd'hui, exigés à la clôture, estimés à la clôture si rien ne change. */
  equity: Cents;
  required: Cents;
  close: IsoDate;
  projectedEquity: Cents;
  /** Montants à trouver : trésorerie (avant le prochain contrôle), fonds propres (avant la clôture). */
  cashNeed: Cents;
  equityNeed: Cents;
  risk: LicenceRisk;
  verdict: string;
  steps: LicenceStep[];
  options: PlanOption[];
  /** Le scénario du DAF : qui, ce qu'il recommande, ses hypothèses, sa lecture des recettes. */
  daf: { name: string; recommends: OptionId | null; hypotheses: string[]; gateFactor: number };
  /** Seconde analyse demandée ce mois-ci : la même prévision sans le biais du DAF. */
  second: { date: IsoDate; cashNeed: Cents; equityNeed: Cents; projectedOverdue: Cents; agrees: boolean; text: string } | null;
  /** Moyens du propriétaire (mode propriétaire) : liquidités, actifs vendables, emprunts possibles, garantie. */
  owner: { cash: number; liquid: number; borrow: number; guarantee: number; reserve: number } | null;
}

export interface LicenceReview { date: IsoDate }

const DAY = 86_400_000;
const days = (a: IsoDate, b: IsoDate) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY);
const fr = (d: IsoDate) => d.split('-').reverse().join('/');
const eur = (x: number) => formatEuros(cents(Math.round(x)));
/** Arrondi au 50 000 € supérieur (centimes). */
const up = (x: number) => cents(x <= 0 ? 0 : Math.ceil(x / 5_000_000) * 5_000_000);
function h(s: string): number { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

/** Lecture de la recette d'un match par le DAF : sans biais à partir de 14/20 en finance (règle du jeu). */
export function dafGateFactor(c: Career): number {
  const d = staffOf(c, 'DAF');
  if (!d) return 1;
  const gap = Math.max(0, 14 - d.skills.finance);
  if (!gap) return 1;
  // Un DAF voit les recettes trop belles ou trop sombres ; le sens change d'une saison à l'autre.
  const sign = h(`${d.id}:${c.season.year}`) % 3 === 0 ? -1 : 1;
  return Math.round((1 + sign * gap * 0.023) * 100) / 100;
}

function projections(c: Career, gateFactor: number, debtCheck: IsoDate | null, close: IsoDate) {
  const today = c.world.currentDate;
  const n = Math.max(1, Math.min(12, Math.ceil(days(today, close) / 30.4) + 1));
  const fc: Forecast = cashForecast(c, n, gateFactor);
  const endAt = (d: IsoDate) => fc.months.find((m) => d.startsWith(m.key))?.end ?? fc.months.at(-1)!.end;
  const f = c.world.finance[c.clubId]!;
  // Au contrôle, ce sont les dettes du jour qui comptent : le pire mois jusque-là, pas seulement la fin du mois.
  const worst = debtCheck ? Math.min(...fc.months.filter((m) => m.key <= debtCheck.slice(0, 7)).map((m) => m.end), f.cash) : f.cash;
  const projectedOverdue = cents(Math.max(0, debtCheck ? Math.max(-endAt(debtCheck), -worst) - fc.tolerance : 0));
  // Fonds propres à la clôture : le résultat courant (hors transferts et apports) au rythme constaté.
  const months = Math.max(0, days(today, close) / 30.4);
  const projectedEquity = cents(Math.round(balanceSheet(f).equity + (fc.recurringIn - fc.recurringOut) * months));
  return { fc, projectedOverdue, projectedEquity };
}

export function licencePlan(c: Career): LicencePlan {
  const today = c.world.currentDate;
  const f = c.world.finance[c.clubId]!;
  const club = c.world.clubs[c.clubId]!;
  const applies = (c.world.country ?? 'BEL') === 'BEL' && !club.reserveOf;
  const y = c.season.year + 1;
  const at = (md: string) => `${y}-${md}` as IsoDate;
  const close = at(LICENCE_CALENDAR.equityTopUp);
  const decision = c.season.licences?.[c.clubId];
  const steps: LicenceStep[] = [
    { date: at(LICENCE_CALENDAR.dossier), label: 'Dépôt du dossier de licence', checks: 'dossier', past: today >= at(LICENCE_CALENDAR.dossier), consequence: 'Le dossier part avec les comptes et le budget.' },
    { date: at(LICENCE_CALENDAR.interimCheck), label: 'Contrôle des dettes échues', checks: 'tresorerie', past: today >= at(LICENCE_CALENDAR.interimCheck), consequence: `Dettes échues impayées : ${INTERIM_DEBT_PENALTY} points retirés tout de suite.` },
    { date: at(LICENCE_CALENDAR.decision), label: 'Décision de la Commission des licences', checks: 'tresorerie', past: today >= at(LICENCE_CALENDAR.decision), consequence: 'Dettes échues impayées : licence refusée en première instance.' },
    { date: at(LICENCE_CALENDAR.final), label: 'Fin du recours devant la C-SAR', checks: 'tresorerie', past: today >= at(LICENCE_CALENDAR.final), consequence: 'Dettes toujours impayées : le club quitte le football professionnel.' },
    { date: close, label: 'Clôture des comptes', checks: 'fonds-propres', past: today >= close, consequence: `Fonds propres sous le minimum : ${EQUITY_PENALTY} point retiré au début de la saison suivante.` },
  ];
  // Prochain contrôle de la trésorerie : le 2 mars, le 24 avril, ou le 22 mai en recours.
  const inAppeal = decision?.outcome === 'refused' && !!decision.appealUntil;
  const nextDebt = inAppeal ? steps[3]! : steps.slice(1, 3).find((s) => !s.past) ?? null;
  const gateFactor = dafGateFactor(c);
  const p = projections(c, gateFactor, nextDebt?.date ?? null, close);
  const overdue = overdueDebts(f);
  const equity = balanceSheet(f).equity;
  const required = cents(requiredEquity(club, y));
  // Exigé : la trajectoire si elle est négative ; sinon, des fonds propres positifs (à partir de 2028) ou rien.
  const floor = required < 0 ? required : 0;
  const equityShort = p.projectedEquity < floor;
  const cashNeed = up(Math.max(overdue, p.projectedOverdue) * 1.1);
  const equityNeed = equityShort ? up(floor - p.projectedEquity) : cents(0);

  let risk: LicenceRisk = 'aucun';
  if (applies) {
    if (inAppeal || (nextDebt && nextDebt !== steps[1] && (overdue > 0 || p.projectedOverdue > 0))) risk = 'refus';
    else if (nextDebt && (overdue > 0 || p.projectedOverdue > 0)) risk = 'points';
    else if (equityShort) risk = 'points';
    else if (p.fc.low.end < 0 || equity < 0) risk = 'surveillance';
  }

  const owner = isOwnerMode(c) ? (() => { const w = wealth(c); return { cash: w.cash + w.holding, liquid: w.liquid, borrow: borrowCapacity(c, 'lombard') + borrowCapacity(c, 'hypotheque'), guarantee: guaranteeCapacity(c), reserve: personalReserve(c) }; })() : null;
  const options = applies ? buildOptions(c, cashNeed, equityNeed, owner) : [];
  const recommends = pick(options, cashNeed, equityNeed, risk);
  for (const o of options) o.daf = o.id === recommends ? 'pour' : o.daf;

  const daf = staffOf(c, 'DAF');
  const name = daf ? `${daf.firstName} ${daf.lastName}` : 'Service financier';
  const hypotheses = [
    ...p.fc.assumptions,
    gateFactor === 1 ? 'Recette par match : la moyenne constatée cette saison.' : `Recette par match comptée à ${Math.round(gateFactor * 100)} % de la moyenne constatée (lecture du directeur financier).`,
    'Fonds propres à la clôture : le résultat courant des trois derniers mois prolongé jusqu’au 30 juin, sans vente ni apport.',
  ];

  const verdict = !applies ? 'Pas de licence belge pour ce club.'
    : risk === 'refus' ? `Licence en danger : il faut ${eur(cashNeed)} de trésorerie avant le ${fr(nextDebt!.date)}, sinon ${inAppeal ? 'le club quitte le football professionnel' : 'la licence sera refusée'}.`
    : risk === 'points' && cashNeed > 0 && nextDebt ? `Points en jeu : ${eur(cashNeed)} de dettes échues à éviter avant le ${fr(nextDebt.date)} (${nextDebt.consequence.toLowerCase()})`
    : risk === 'points' ? `Fonds propres trop bas : il manque environ ${eur(equityNeed)} avant le ${fr(close)} pour éviter ${EQUITY_PENALTY} point de pénalité. La trésorerie, elle, tient.`
    : risk === 'surveillance' ? (equity < 0 ? `Pas de menace immédiate, mais les fonds propres sont négatifs (${eur(equity)}) : ils doivent tenir la trajectoire à chaque clôture.` : `Pas de menace immédiate ; un creux de trésorerie est attendu en ${p.fc.low.label}.`)
    : 'Aucun risque pour la licence d’ici la clôture.';

  // Seconde analyse : valable le mois où elle a été demandée.
  let second: LicencePlan['second'] = null;
  const rev = c.licenceReview;
  if (rev && rev.date.slice(0, 7) === today.slice(0, 7) && applies) {
    const q = projections(c, 1, nextDebt?.date ?? null, close);
    const sc = up(Math.max(overdue, q.projectedOverdue) * 1.1);
    const se = q.projectedEquity < floor ? up(floor - q.projectedEquity) : cents(0);
    const agrees = Math.abs(sc - cashNeed) <= 100_000_00 && Math.abs(se - equityNeed) <= 100_000_00;
    second = {
      date: rev.date, cashNeed: sc, equityNeed: se, projectedOverdue: q.projectedOverdue, agrees,
      text: agrees ? 'Le réviseur arrive aux mêmes montants que le directeur financier.'
        : `Le réviseur compte chaque match à la recette moyenne constatée : il faut ${eur(sc)} de trésorerie${se ? ` et ${eur(se)} de fonds propres` : ''}, contre ${eur(cashNeed)}${equityNeed ? ` et ${eur(equityNeed)}` : ''} selon le directeur financier.`,
    };
  }
  return {
    applies, date: today, cash: f.cash, tolerance: overdraftTolerance(f), overdue,
    debtCheck: nextDebt ? { date: nextDebt.date, label: nextDebt.label, projectedOverdue: p.projectedOverdue } : null,
    equity, required: cents(floor), close, projectedEquity: p.projectedEquity, cashNeed, equityNeed, risk, verdict, steps, options,
    daf: { name, recommends, hypotheses, gateFactor }, second, owner,
  };
}

function buildOptions(c: Career, cashNeed: Cents, equityNeed: Cents, owner: LicencePlan['owner']): PlanOption[] {
  const out: PlanOption[] = [];
  const need = Math.max(cashNeed, equityNeed);
  if (owner) {
    const amount = up(need);
    const have = owner.cash;
    const spare = Math.max(0, have - owner.reserve);
    const short = (x: number) => `Il vous manque ${eur(x - have)} de liquidités : vendez des actifs (${eur(owner.liquid)} vendables vite) ou empruntez (${eur(owner.borrow)} possibles) dans votre patrimoine, ou choisissez une autre option.`;
    const hit = ` Attention : cela entame votre réserve personnelle (${eur(owner.reserve)}, deux ans de train de vie et d’échéances) ; sans elle, vous risquez l’insolvabilité.`;
    const hitFor = (x: number) => (have >= x && have - x < owner.reserve / 4 ? ` Attention : il ne vous resterait pas six mois de train de vie et d’échéances ; vos créanciers pourraient faire vendre vos biens.` : have >= x && spare < x ? hit : '');
    out.push({
      id: 'capital', label: 'Augmentation de capital', amount, covers: { tresorerie: true, fondsPropres: true },
      clubSide: 'La caisse et les fonds propres montent du même montant.',
      ownerSide: `L’argent sort de vos liquidités (${eur(have)} disponibles) contre de nouvelles actions.`,
      consequence: `L’argent reste dans le club : il ne revient que par des dividendes (s’il y a des bénéfices) ou à la vente.${hitFor(amount)}`,
      available: need > 0 && have >= amount, why: need <= 0 ? 'Rien à couvrir.' : have >= amount ? null : short(amount), reserveHit: spare < amount, floorBreach: have - amount < owner.reserve / 4,
      daf: 'neutre',
    });
    if (cashNeed > 0) {
      out.push({
        id: 'pret', label: 'Prêt d’actionnaire', amount: cashNeed, covers: { tresorerie: true, fondsPropres: false },
        clubSide: 'La caisse monte ; le club vous doit ce montant, avec intérêts, sur cinq ans.',
        ownerSide: `L’argent sort de vos liquidités (${eur(have)} disponibles) ; il vous revient chaque mois.`,
        consequence: `${equityNeed > 0 ? 'Règle les dettes échues, mais pas les fonds propres : un point de pénalité reste possible.' : 'Règle les dettes échues ; les fonds propres ne bougent pas.'}${hitFor(cashNeed)}`,
        available: have >= cashNeed, why: have >= cashNeed ? null : short(cashNeed), reserveHit: spare < cashNeed, floorBreach: have - cashNeed < owner.reserve / 4, daf: 'neutre',
      });
      out.push({
        id: 'garantie', label: 'Prêt bancaire garanti par vous', amount: cashNeed, covers: { tresorerie: true, fondsPropres: false },
        clubSide: 'La banque prête au club, qui rembourse sur cinq ans.',
        ownerSide: 'Aucun argent ne sort de chez vous, mais vos biens répondent du prêt si le club ne paie plus.',
        consequence: 'Règle les dettes échues sans toucher à votre trésorerie ; le risque reste sur votre patrimoine.',
        available: owner.guarantee >= cashNeed, why: owner.guarantee >= cashNeed ? null : `La banque ne prête qu’à hauteur de ${eur(owner.guarantee)} contre votre garantie.`, daf: 'neutre',
      });
    }
  } else if (need > 0) {
    out.push({
      id: 'actionnaire', label: 'Demander un apport à l’actionnaire', amount: up(need), covers: { tresorerie: true, fondsPropres: true },
      clubSide: 'Un apport en capital : la caisse et les fonds propres montent.',
      ownerSide: 'L’actionnaire décide selon sa confiance et l’enveloppe de la saison.',
      consequence: 'Il peut refuser ou apporter moins que demandé.', available: true, why: null, daf: 'neutre',
    });
  }
  if (cashNeed > 0) {
    const levers = dafLevers(c);
    const credit = levers.find((l) => l.id === 'credit');
    out.push({
      id: 'credit', label: credit?.label ?? 'Ligne de crédit bancaire', amount: cents(0), covers: { tresorerie: true, fondsPropres: false },
      clubSide: credit?.effect ?? 'La banque prête sur 24 mois.', ownerSide: 'Rien.',
      consequence: 'Gagne du temps, coûte des intérêts et alourdit les mensualités ; les fonds propres ne bougent pas.',
      available: !!credit && !credit.used, why: !credit ? 'La banque ne voit pas de creux dans la prévision.' : credit.used ? 'Déjà demandée ce mois-ci.' : null, daf: 'neutre',
    });
    const sale = levers.find((l) => l.id === 'list');
    out.push({
      id: 'vente', label: sale?.label ?? 'Mettre un joueur en vente', amount: cents(0), covers: { tresorerie: true, fondsPropres: true },
      clubSide: sale?.effect ?? 'Un joueur part si un acheteur se présente.', ownerSide: 'Rien.',
      consequence: 'Une vente rapporte la caisse et, avec la plus-value, les fonds propres ; mais rien ne garantit un acheteur avant l’échéance.',
      available: !!sale && !sale.used, why: !sale ? 'Pas de joueur que le DAF propose de vendre.' : sale.used ? 'Déjà fait ce mois-ci.' : null, daf: 'neutre',
    });
    const freeze = levers.find((l) => l.id === 'freeze');
    if (freeze) out.push({
      id: 'gel', label: 'Geler le recrutement', amount: cents(0), covers: { tresorerie: true, fondsPropres: false },
      clubSide: freeze.effect, ownerSide: 'Rien.', consequence: 'Évite d’aggraver la situation, ne la règle pas.',
      available: !freeze.used, why: freeze.used ? 'Déjà fait.' : null, daf: 'neutre',
    });
  }
  return out;
}

/** Ce que le DAF recommande : régler ce qui est menacé avec la solution la plus sûre qu'on peut payer. */
function pick(options: PlanOption[], cashNeed: Cents, equityNeed: Cents, risk: LicenceRisk): OptionId | null {
  // Sans toucher à la réserve personnelle d'abord ; la réserve n'est entamée que pour sauver la licence, et jamais au
  // point de laisser le propriétaire à moins de six mois de ses échéances (lot G : banc 20 × 5, Lommel insolvable).
  const safe = (id: OptionId) => options.find((o) => o.id === id && o.available && !o.reserveHit);
  const last = (id: OptionId) => options.find((o) => o.id === id && o.available && o.reserveHit && !o.floorBreach && risk === 'refus');
  if (equityNeed > 0) return (safe('capital') ?? safe('actionnaire') ?? last('capital') ?? safe('vente'))?.id ?? null;
  if (cashNeed > 0) return (safe('capital') ?? safe('actionnaire') ?? safe('pret') ?? safe('garantie') ?? safe('credit') ?? last('pret') ?? last('capital') ?? safe('vente') ?? safe('gel'))?.id ?? null;
  return null;
}

/** Applique une option du plan. Le DAF réagit si le président écarte sa recommandation. */
export function applyLicenceOption(c: Career, id: OptionId, euros?: number): string {
  const plan = licencePlan(c);
  const o = plan.options.find((x) => x.id === id);
  if (!o) throw new Error('Cette option n’est pas ouverte.');
  if (!o.available) throw new Error(o.why ?? 'Option indisponible.');
  const amountEuros = Math.max(0, Math.round(euros ?? o.amount / 100));
  let msg: string;
  switch (id) {
    case 'capital': msg = capitalIncrease(c, amountEuros); break;
    case 'pret': msg = lendToClub(c, amountEuros); break;
    case 'garantie': msg = guaranteeBankLoan(c, amountEuros); break;
    case 'actionnaire': msg = requestFunding(c, plan.equityNeed > 0 && plan.cashNeed <= 0 ? 'fonds-propres' : 'dettes', amountEuros).answer; break;
    case 'credit': msg = pullLever(c, 'credit'); break;
    case 'vente': msg = pullLever(c, 'list'); break;
    case 'gel': msg = pullLever(c, 'freeze'); break;
  }
  if (plan.daf.recommends && plan.daf.recommends !== id) react(c, 'DAF', -1, `Le président préfère « ${o.label.toLowerCase()} » à sa recommandation.`, 'prudence');
  audit(c, 'Président', 'Plan de licence', `${o.label} : ${msg}`);
  return msg;
}

/** Seconde analyse par un réviseur : un rendez-vous de l'agenda ; le DAF n'apprécie pas qu'on doute de lui. */
export function requestSecondOpinion(c: Career): string {
  if (c.licenceReview?.date.slice(0, 7) === c.world.currentDate.slice(0, 7)) return 'Le réviseur a déjà rendu son analyse ce mois-ci.';
  const full = takeSlot(c, 'Seconde analyse du plan de licence (réviseur)');
  if (full) throw new Error(full);
  c.licenceReview = { date: c.world.currentDate };
  react(c, 'DAF', -1, 'Le président fait vérifier sa prévision par un réviseur.', 'prudence');
  const s = licencePlan(c).second;
  return s ? s.text : 'Le réviseur a rendu son analyse.';
}
