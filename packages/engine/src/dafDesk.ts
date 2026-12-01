/**
 * Phase 5 · Bureau du directeur financier (lieu Finances).
 *
 * - Prévision de trésorerie sur six mois : le rythme des 90 derniers jours (recettes et charges courantes), plus les
 *   échéances connues (transferts à payer ou à recevoir, remboursements d'emprunts). Le seuil toléré par la banque
 *   est tracé ;
 * - la note du mois du DAF : ce qu'il voit et le levier qu'il recommande ;
 * - des leviers concrets, chacun une fois par mois : ligne de crédit, mise en vente d'un joueur, gel du recrutement,
 *   rallonge du budget transferts, remboursement anticipé, prix des places. Le DAF dit s'il est pour ou contre, et
 *   le staff concerné réagit (agents.react).
 *
 * Aucun chiffre réel n'est affiché : tout part de l'état de la partie.
 */
import type { Career } from './career.ts';
import { myFixtures } from './career.ts';
import { react } from './agents.ts';
import { cents, formatEuros, type Cents } from './money.ts';
import { annuity, overdraftTolerance, record, totalBy } from './finance/ledger.ts';
import { playerWageBill } from './finance/setup.ts';
import { loanRate } from './finance/stadium.ts';
import { audit, staffOf } from './staff/president.ts';
import { staffWageBill } from './staff/staff.ts';
import { perceivedAbility } from './transfer/president.ts';
import { depthRank, valueOf } from './transfer/market.ts';
import type { IsoDate } from './world/types.ts';

const NON_RECURRING = new Set(['capital', 'uefa-prize', 'continental-prize', 'cup-prize', 'loan', 'loan-repayment', 'interest', 'transfer-purchase', 'transfer-sale', 'transfer-installment-paid', 'transfer-installment-received', 'investment', 'depreciation', 'amortization', 'season-tickets', 'staff-compensation', 'staff-compensation-received', 'player-compensation', 'agent-fees', 'dividend']);
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export interface ForecastLine { label: string; amount: Cents }
export interface ForecastMonth { key: string; label: string; inflow: Cents; outflow: Cents; scheduled: Cents; end: Cents; homeMatches: number; lines: ForecastLine[] }
export interface Forecast {
  start: Cents;
  tolerance: Cents;
  /** Rythme constaté sur les 90 derniers jours (fait de la partie, hors transferts et apports). */
  recurringIn: Cents;
  recurringOut: Cents;
  months: ForecastMonth[];
  low: ForecastMonth;
  /** Mois de salaires des joueurs couverts par la trésorerie actuelle. */
  runway: number;
  bill: Cents;
  /** Recette moyenne d'un match à domicile (billetterie et buvettes), et sa source. */
  gate: { amount: Cents; from: 'saison' | 'estimation' };
  /** Hypothèses affichées avec la prévision. */
  assumptions: string[];
}

const shift = (d: IsoDate, days: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + days); return x.toISOString().slice(0, 10); };
const monthKey = (d: IsoDate, plus: number) => { const x = new Date(`${d.slice(0, 7)}-01T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + plus); return x.toISOString().slice(0, 7); };
const lastDay = (key: string) => { const x = new Date(`${key}-01T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return x.toISOString().slice(0, 10); };

/**
 * Prévision du DAF sur le calendrier de la partie : elle reprend les règles du moteur (droits TV le 15 d'août à
 * mai, sponsoring par trimestre, campagne d'abonnements en juillet, salaires et frais en fin de mois, mensualités
 * le 1er, échéances de transferts à leur date) et les matchs à domicile déjà programmés, valorisés à la recette
 * moyenne des matchs à domicile de la saison. Le premier mois ne compte que ce qui reste après aujourd'hui.
 * Ce qui n'est pas connu n'est pas inventé : primes de coupe ou d'Europe, transferts non signés, nouveaux contrats.
 */
/**
 * Prévision de trésorerie. `gateFactor` : lecture de la recette d'un match par celui qui prévoit (1 = la moyenne
 * constatée ; le DAF peut la voir trop belle ou trop sombre, voir licencePlan.ts).
 */
export function cashForecast(c: Career, n = 6, gateFactor = 1): Forecast {
  const w = c.world;
  const f = w.finance[c.clubId]!;
  const club = w.clubs[c.clubId]!;
  const today = w.currentDate;
  const ledger = w.ledger[c.clubId] ?? [];
  const from = shift(today, -90);
  const recent = (t: { date: IsoDate; category: string }) => t.date > from && !NON_RECURRING.has(t.category);
  const inc = totalBy(w, c.clubId, (t) => recent(t) && t.cash > 0);
  const out = totalBy(w, c.clubId, (t) => recent(t) && t.cash < 0);
  const recurringIn = cents(Math.round(inc / 3)), recurringOut = cents(Math.round(-out / 3));

  // Recette moyenne d'un match à domicile cette saison (grand livre), sinon estimation prudente.
  const mine = myFixtures(c);
  const playedHome = mine.filter((x) => x.result && x.homeId === c.clubId && !x.neutral);
  const gates = playedHome.map((x) => ledger.filter((t) => t.date === x.date && (t.category === 'ticketing' || t.category === 'matchday-extras')).reduce((s, t) => s + t.cash, 0)).filter((v) => v > 0).slice(-6);
  const gate = gates.length
    ? { amount: cents(Math.round((gates.reduce((a, b) => a + b, 0) / gates.length) * gateFactor)), from: 'saison' as const }
    : { amount: cents(Math.round(Math.max(0, club.stadiumCapacity * 0.5 - f.seasonTicketHolders * 0.85) * f.prices.matchday * gateFactor)), from: 'estimation' as const };
  const lastOf = (cat: string) => { for (let i = ledger.length - 1; i >= 0; i--) if (ledger[i]!.category === cat && ledger[i]!.cash < 0) return -ledger[i]!.cash; return 0; };
  const ops = lastOf('operations'), others = lastOf('other-staff-wages');
  const staff = staffWageBill(w, club);
  const players = club.playerIds.map((id) => w.players[id]!).filter((p) => p?.contract);
  const loans = (f.loans ?? []).map((l) => ({ out: l.outstanding as number, pay: l.monthlyPayment as number, rate: l.rate }));

  const months: ForecastMonth[] = [];
  let cash: number = f.cash;
  for (let i = 0; i < n; i++) {
    const key = monthKey(today, i);
    const m = Number(key.slice(5));
    const end = lastDay(key);
    const after = (d: IsoDate) => d > today && d.startsWith(key);
    const lines: ForecastLine[] = [];
    const add = (label: string, amount: number) => { if (Math.round(amount) !== 0) lines.push({ label, amount: cents(Math.round(amount)) }); };
    if ((m >= 8 || m <= 5) && after(`${key}-15`)) add('Droits TV', f.tvAnnual / 10);
    if ([7, 10, 1, 4].includes(m) && after(`${key}-15`)) add('Sponsoring (trimestre)', f.sponsorAnnual / 4);
    if (m === 7 && (i > 0 || after(`${key}-01`))) add('Campagne d’abonnements', f.seasonTicketHolders * f.prices.seasonTicket);
    const home = mine.filter((x) => !x.result && x.homeId === c.clubId && !x.neutral && after(x.date)).length;
    add(`Recettes de ${home} match${home > 1 ? 's' : ''} à domicile`, home * gate.amount);
    add('Échéances de transferts à recevoir', f.receivables.filter((x) => after(x.date)).reduce((s, x) => s + x.amount, 0));
    add('Échéances de transferts à payer', -f.payables.filter((x) => after(x.date)).reduce((s, x) => s + x.amount, 0));
    if (i > 0 || after(`${key}-01`)) {
      let pay = 0;
      for (const l of loans) { if (l.out <= 0) continue; const interest = (l.out * l.rate) / 12; const p = Math.min(l.out + interest, l.pay); l.out -= Math.max(0, p - interest); pay += p; }
      add('Mensualités d’emprunts', -pay);
    }
    if (end > today) {
      add('Salaires des joueurs', -players.filter((p) => p.contract!.end >= end).reduce((s, p) => s + p.contract!.wageMonthly, 0));
      add('Salaires du staff', -staff);
      if (others) add('Autres salariés', -others);
      add('Frais de fonctionnement', -ops);
    }
    let net = lines.reduce((s, l) => s + l.amount, 0);
    if (cash + net < 0 && end > today) { const it = ((-(cash + net)) * 0.06) / 12; add('Intérêts du découvert', -it); net -= it; }
    const inflow = lines.filter((l) => l.amount > 0).reduce((s, l) => s + l.amount, 0);
    const outflow = -lines.filter((l) => l.amount < 0).reduce((s, l) => s + l.amount, 0);
    const scheduled = lines.filter((l) => l.label.startsWith('Échéances') || l.label.startsWith('Mensualités')).reduce((s, l) => s + l.amount, 0);
    cash += net;
    months.push({ key, label: `${MONTHS[m - 1]}`, inflow: cents(Math.round(inflow)), outflow: cents(Math.round(outflow)), scheduled: cents(Math.round(scheduled)), end: cents(Math.round(cash)), homeMatches: home, lines });
  }
  const bill = playerWageBill(w, club);
  const assumptions = [
    gate.from === 'saison' ? `Chaque match à domicile programmé rapporte la recette moyenne de la saison (${formatEuros(gate.amount)}).` : `Pas encore de match à domicile cette saison : recette estimée à ${formatEuros(gate.amount)} par match.`,
    'Les contrats qui finissent le 30 juin ne sont plus payés ensuite ; aucune recrue ni vente non signée n’est comptée.',
    'Primes de coupe et d’Europe, ventes de joueurs et apports ne sont pas prévus tant qu’ils ne sont pas acquis.',
  ];
  if (months.some((x) => x.key.endsWith('-07'))) assumptions.push('Campagne d’abonnements de juillet au nombre d’abonnés et au prix actuels.');
  return {
    start: f.cash, tolerance: overdraftTolerance(f), recurringIn, recurringOut, months,
    low: months.reduce((a, b) => (b.end < a.end ? b : a), months[0]!),
    runway: bill > 0 ? Math.max(0, f.cash) / bill : 99, bill, gate, assumptions,
  };
}

/* ------------------------------------------------------------------ */
/* Leviers                                                             */
/* ------------------------------------------------------------------ */

export type LeverId = 'credit' | 'list' | 'freeze' | 'boost' | 'repay' | 'prices-up' | 'prices-down';
export interface Lever {
  id: LeverId;
  label: string;
  effect: string;
  daf: 'pour' | 'contre' | 'neutre';
  reason: string;
  /** Déjà utilisé ce mois-ci. */
  used: boolean;
}

export interface DafState { used: Partial<Record<LeverId, string>> }
export function dafOf(c: Career): DafState {
  c.daf ??= { used: {} };
  return c.daf;
}

const pname = (c: Career, id: string) => { const p = c.world.players[id]!; return `${p.firstName} ${p.lastName}`; };

function fillRate(c: Career): { rate: number; turnedAway: number } | null {
  const cap = c.world.clubs[c.clubId]!.stadiumCapacity;
  const home = myFixtures(c).filter((f) => f.result && f.homeId === c.clubId && f.attendance !== undefined && !f.neutral).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  if (!home.length || cap <= 0) return null;
  return { rate: home.reduce((s, f) => s + f.attendance!, 0) / home.length / cap, turnedAway: home.reduce((s, f) => s + (f.turnedAway ?? 0), 0) };
}

/** Joueur que le DAF propose de mettre en vente : gros salaire, peu utile au groupe. */
function saleCandidate(c: Career): string | null {
  const ids = c.world.clubs[c.clubId]!.playerIds.filter((id) => { const p = c.world.players[id]; return p && !p.transferListed && p.contract && depthRank(c.world, p) > 1; });
  ids.sort((a, b) => (c.world.players[b]!.contract!.wageMonthly - c.world.players[a]!.contract!.wageMonthly) || perceivedAbility(c, c.world.players[a]!) - perceivedAbility(c, c.world.players[b]!));
  return ids[0] ?? null;
}

function creditAmount(fc: Forecast): Cents {
  const need = Math.max(fc.bill, -fc.low.end + fc.bill);
  return cents(Math.ceil(need / 10_000_000) * 10_000_000);
}

export function dafLevers(c: Career): Lever[] {
  const f = c.world.finance[c.clubId]!;
  const fc = cashForecast(c);
  const used = dafOf(c).used;
  const month = c.world.currentDate.slice(0, 7);
  const isUsed = (id: LeverId) => used[id] === month;
  const tight = fc.low.end < 0;
  const critical = fc.low.end < -fc.tolerance;
  const comfy = fc.low.end > fc.bill * 4;
  const out: Lever[] = [];
  if (tight) {
    const amount = creditAmount(fc);
    const rate = loanRate(f);
    out.push({ id: 'credit', label: `Ligne de crédit de ${formatEuros(amount)}`, used: isUsed('credit'),
      effect: `Sur 24 mois à ${(rate * 100).toFixed(1)} % : ${formatEuros(cents(Math.round(annuity(amount, rate, 24))))} par mois.`,
      daf: critical ? 'pour' : 'neutre', reason: critical ? 'Sans elle, le découvert dépassera ce que la banque tolère.' : 'Utile pour passer le creux, mais elle coûte des intérêts.' });
    out.push({ id: 'freeze', label: 'Geler le recrutement', used: isUsed('freeze') || f.budget.transfers <= f.transferSpent,
      effect: `Le budget transferts restant (${formatEuros(cents(Math.max(0, f.budget.transfers - f.transferSpent)))}) est annulé.`,
      daf: 'pour', reason: 'On ne dépense plus tant que la caisse n’est pas remontée.' });
  }
  const cand = saleCandidate(c);
  if (cand && (tight || f.budget.wagesMonthly < playerWageBill(c.world, c.world.clubs[c.clubId]!))) {
    const p = c.world.players[cand]!;
    out.push({ id: 'list', label: `Mettre ${pname(c, cand)} sur la liste des transferts`, used: isUsed('list'),
      effect: `${formatEuros(p.contract!.wageMonthly)} de salaire par mois, valeur estimée ${formatEuros(valueOf(c.world, p))}. Les acheteurs sauront qu’il est à vendre.`,
      daf: 'pour', reason: 'Un gros salaire pour un joueur qui ne joue pas.' });
  }
  if (comfy) {
    const add = cents(Math.round(((fc.low.end - fc.bill * 4) * 0.5) / 10_000_000) * 10_000_000);
    if (add > 0) out.push({ id: 'boost', label: `Rallonger le budget transferts de ${formatEuros(add)}`, used: isUsed('boost'),
      effect: 'Le DS peut recruter davantage ; la trésorerie garde quatre mois de salaires d’avance.',
      daf: 'neutre', reason: 'Possible, à condition de ne pas toucher à la réserve.' });
  }
  const bank = (f.loans ?? []).filter((l) => l.lender !== 'owner' && !l.guaranteedBy).sort((a, b) => a.outstanding - b.outstanding)[0];
  if (bank && f.cash > bank.outstanding + fc.bill * 3) {
    out.push({ id: 'repay', label: `Rembourser « ${bank.label} » par anticipation`, used: isUsed('repay'),
      effect: `${formatEuros(bank.outstanding)} sortent de la caisse ; ${formatEuros(bank.monthlyPayment)} de mensualité en moins.`,
      daf: 'pour', reason: 'La caisse le permet et les intérêts s’arrêtent.' });
  }
  const fill = fillRate(c);
  if (fill && (fill.rate > 0.95 || fill.turnedAway > 0)) {
    out.push({ id: 'prices-up', label: 'Augmenter le prix des places de 10 %', used: isUsed('prices-up'),
      effect: `Stade rempli à ${Math.round(fill.rate * 100)} %${fill.turnedAway ? `, ${fill.turnedAway} supporters refoulés sur les derniers matchs` : ''}. Match : ${formatEuros(f.prices.matchday)} → ${formatEuros(cents(Math.round(f.prices.matchday * 1.1)))}.`,
      daf: 'pour', reason: 'La demande dépasse les places : la recette peut monter.' });
  } else if (fill && fill.rate < 0.6) {
    out.push({ id: 'prices-down', label: 'Baisser le prix des places de 10 %', used: isUsed('prices-down'),
      effect: `Stade rempli à ${Math.round(fill.rate * 100)} %. Match : ${formatEuros(f.prices.matchday)} → ${formatEuros(cents(Math.round(f.prices.matchday * 0.9)))}.`,
      daf: tight ? 'contre' : 'neutre', reason: tight ? 'Moins de recette par billet alors que la caisse est tendue.' : 'Plus de monde, recette incertaine.' });
  }
  return out;
}

/** Note du mois : constat et recommandation du DAF. */
export function dafNote(c: Career): { name: string; text: string; tone: 'ok' | 'watch' | 'urgent'; advice: LeverId | null } {
  const fc = cashForecast(c);
  const daf = staffOf(c, 'DAF');
  const name = daf ? `${daf.firstName} ${daf.lastName}` : 'Service financier';
  const levers = dafLevers(c).filter((l) => !l.used);
  const advice = levers.find((l) => l.daf === 'pour') ?? null;
  const net = fc.recurringIn - fc.recurringOut;
  const pace = `Au rythme des trois derniers mois, le club ${net >= 0 ? `gagne ${formatEuros(cents(net))}` : `perd ${formatEuros(cents(-net))}`} par mois hors transferts.`;
  if (fc.low.end < -fc.tolerance) return { name, tone: 'urgent', advice: advice?.id ?? null, text: `${pace} En ${fc.low.label}, la caisse descendrait à ${formatEuros(fc.low.end)}, au-delà de ce que tolère la banque. Il faut agir ce mois-ci.` };
  if (fc.low.end < 0) return { name, tone: 'watch', advice: advice?.id ?? null, text: `${pace} Un creux est attendu en ${fc.low.label} (${formatEuros(fc.low.end)}), encore dans la tolérance de la banque.` };
  return { name, tone: 'ok', advice: advice?.id ?? null, text: `${pace} La trésorerie couvre ${fc.runway >= 24 ? 'plus de deux ans' : `${Math.floor(fc.runway)} mois`} de salaires des joueurs. Pas de tension sur six mois.` };
}

export function pullLever(c: Career, id: LeverId): string {
  const lever = dafLevers(c).find((l) => l.id === id);
  if (!lever) return 'Ce levier n’est plus d’actualité.';
  if (lever.used) return 'Déjà fait ce mois-ci.';
  const f = c.world.finance[c.clubId]!;
  const today = c.world.currentDate;
  const fc = cashForecast(c);
  let msg = '';
  switch (id) {
    case 'credit': {
      const amount = creditAmount(fc);
      const rate = loanRate(f);
      (f.loans ??= []).push({ id: `daf-${today}`, label: 'Ligne de crédit de trésorerie', outstanding: amount, rate, monthlyPayment: cents(Math.round(annuity(amount, rate, 24))), startDate: today });
      record(c.world, c.clubId, { date: today, category: 'loan', cash: amount, pnl: cents(0), label: 'Ligne de crédit de trésorerie' });
      msg = `La banque verse ${formatEuros(amount)}, remboursables sur 24 mois.`;
      break;
    }
    case 'freeze': {
      f.budget = { ...f.budget, transfers: f.transferSpent };
      react(c, 'DS', -2, 'Recrutement gelé par le président.', 'spend');
      msg = 'Recrutement gelé : le DS ne peut plus engager de dépense.';
      break;
    }
    case 'list': {
      const pid = saleCandidate(c);
      if (!pid) return 'Plus de candidat à la vente.';
      const p = c.world.players[pid]!;
      p.transferListed = true;
      p.morale = Math.max(0, p.morale - 6);
      react(c, 'COACH', -1, `${pname(c, pid)} mis sur la liste des transferts.`, 'sell');
      msg = `${pname(c, pid)} est sur la liste des transferts. Il ne l’a pas bien pris.`;
      break;
    }
    case 'boost': {
      const add = cents(Math.round(((fc.low.end - fc.bill * 4) * 0.5) / 10_000_000) * 10_000_000);
      f.budget = { ...f.budget, transfers: cents(f.budget.transfers + add) };
      react(c, 'DS', 2, 'Budget transferts rallongé.', 'spend');
      msg = `Budget transferts relevé de ${formatEuros(add)}.`;
      break;
    }
    case 'repay': {
      const bank = (f.loans ?? []).filter((l) => l.lender !== 'owner' && !l.guaranteedBy).sort((a, b) => a.outstanding - b.outstanding)[0];
      if (!bank) return 'Plus d’emprunt à rembourser.';
      record(c.world, c.clubId, { date: today, category: 'loan-repayment', cash: cents(-bank.outstanding), pnl: cents(0), label: `Remboursement anticipé : ${bank.label}` });
      f.loans = f.loans!.filter((l) => l !== bank);
      msg = `${bank.label} soldé : ${formatEuros(bank.outstanding)}.`;
      break;
    }
    case 'prices-up':
    case 'prices-down': {
      const k = id === 'prices-up' ? 1.1 : 0.9;
      const before = f.prices.matchday;
      f.prices = { matchday: cents(Math.round(f.prices.matchday * k / 100) * 100), seasonTicket: cents(Math.round(f.prices.seasonTicket * k / 100) * 100) };
      msg = `Prix du billet : ${formatEuros(before)} → ${formatEuros(f.prices.matchday)}.`;
      break;
    }
  }
  dafOf(c).used[id] = today.slice(0, 7);
  if (lever.daf !== 'neutre') react(c, 'DAF', lever.daf === 'pour' ? 2 : -2, `${lever.label}.`, 'prudence');
  audit(c, 'Président', 'Levier financier', `${lever.label} : ${msg}`);
  return msg;
}
