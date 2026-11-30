/**
 * Confronte la première saison simulée aux derniers comptes publiés de chaque club (BNB).
 * Usage : [CLUB=standard] node --experimental-strip-types --no-warnings scripts/comptes-reels.ts [graines]
 * CLUB : club du président (les autres sont gérés par l'ordinateur).
 * Sortie : par club, moyenne sur les graines des recettes, rémunérations, frais, transferts et
 * résultat simulés, à côté des montants publiés (M€).
 */
import { advance, closeSeason, createCareerWorld, newCareer, pendingDecisions, type Career } from '../src/career.ts';
import { decide, pendingProposals } from '../src/staff/president.ts';
import type { TransactionCategory } from '../src/finance/ledger.ts';

const SEEDS = Number(process.argv[2] ?? 3);
const M = (euros: number) => Math.round(euros / 100_000) / 10;

function resolveAll(c: Career): void {
  for (const p of pendingProposals(c)) decide(c, p.id, p.options.length ? { action: 'option', optionId: p.options[0]!.id } : { action: 'accept' });
  for (const m of pendingDecisions(c)) if (m.kind !== 'season-end') m.blocking = false;
}

const REVENUE: TransactionCategory[] = ['tv', 'sponsorship', 'season-tickets', 'ticketing', 'matchday-extras', 'cup-prize', 'uefa-prize'];
const PERSONNEL: TransactionCategory[] = ['player-wages', 'staff-wages', 'other-staff-wages'];
const TRANSFERS: TransactionCategory[] = ['transfer-sale', 'player-compensation', 'agent-fees', 'staff-compensation', 'staff-compensation-received', 'investment'];

type Row = { revenue: number; personnel: number; ops: number; depreciation: number; financial: number; transfers: number; result: number; rescues: number };
const sums = new Map<string, Row[]>();

for (let s = 0; s < SEEDS; s++) {
  const c = newCareer({ world: createCareerWorld(`comptes-${s}`), clubId: process.env.CLUB ?? 'standard', presidentName: 'Auto', now: '2026-11-29T00:00:00Z' });
  for (let g = 0; g < 2000 && c.phase === 'season'; g++) {
    const r = advance(c, { kind: 'date', date: '2099-01-01' }, 30);
    resolveAll(c);
    if (r.stoppedBecause === 'season-end') break;
  }
  closeSeason(c); // l'intersaison se joue jusqu'au 30 juin, puis l'exercice est clôturé
  for (const club of Object.values(c.world.clubs)) {
    if (!club.accounts) continue;
    const acc = c.world.finance[club.id]!.history.at(-1)!;
    const by = new Map<TransactionCategory, number>(Object.entries(acc.pnlByCategory) as [TransactionCategory, number][]);
    const rescues = acc.cashByCategory.capital ?? 0;
    const sum = (cats: TransactionCategory[]) => cats.reduce((x, k) => x + (by.get(k) ?? 0), 0) / 100;
    const result = [...by].filter(([k]) => k !== 'capital').reduce((x, [, v]) => x + v, 0) / 100;
    const row: Row = {
      revenue: sum(REVENUE),
      personnel: -sum(PERSONNEL),
      ops: -sum(['operations']),
      depreciation: -sum(['amortization', 'depreciation']),
      financial: -sum(['interest']),
      transfers: sum(TRANSFERS),
      result,
      rescues: rescues / 100,
    };
    (sums.get(club.id) ?? sums.set(club.id, []).get(club.id)!).push(row);
  }
  process.stderr.write(`graine ${s + 1}/${SEEDS}\n`);
}

const w0 = createCareerWorld('comptes-0');
const out: unknown[] = [];
let absErr = 0, absErrRec = 0, n = 0;
for (const [id, rows] of sums) {
  const a = w0.clubs[id]!.accounts!;
  const avg = (k: keyof Row) => M(rows.reduce((x, r) => x + r[k], 0) / rows.length);
  const realRevenue = a.turnover ?? (a.grossMargin !== undefined ? a.grossMargin + (a.goodsAndServices ?? 0) : NaN);
  const realRecurring = (a.turnover !== undefined ? a.turnover - (a.goodsAndServices ?? 0) : (a.grossMargin ?? 0)) - a.personnel - a.depreciation - a.financialCosts;
  const simRecurring = avg('result') - avg('transfers');
  absErr += Math.abs(avg('result') - M(a.netResult));
  absErrRec += Math.abs(simRecurring - M(realRecurring));
  n++;
  out.push({
    club: id, exercice: a.periodEnd,
    recettes: [avg('revenue'), a.turnover !== undefined ? M(realRevenue) : 'marge brute ' + M(a.grossMargin ?? 0)],
    remunerations: [avg('personnel'), M(a.personnel)],
    fonctionnement: [avg('ops'), a.goodsAndServices !== undefined ? M(a.goodsAndServices) : '—'],
    amortissements: [avg('depreciation'), M(a.depreciation)],
    resultatHorsTransferts: [+simRecurring.toFixed(1), M(realRecurring)],
    transferts: [avg('transfers'), M((a.otherOperatingIncome ?? 0) + (a.nonRecurringIncome ?? 0))],
    resultat: [avg('result'), M(a.netResult)],
    apports: avg('rescues'),
  });
}
console.log(JSON.stringify({ clubs: n, ecartMoyenResultat: +(absErr / n).toFixed(1), ecartMoyenHorsTransferts: +(absErrRec / n).toFixed(1), detail: out }, null, 1));
