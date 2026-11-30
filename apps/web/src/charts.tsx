import { useMemo } from 'react';
import { CATEGORY_LABEL, standingsFor, type Career, type TransactionCategory } from '@president-fc/engine';
import { ChartRead, compactEuros } from './ui.tsx';

/** Courbe du classement du club journée après journée (1er en haut). */
export function PositionChart({ career, competitionId }: { career: Career; competitionId: string }) {
  const points = useMemo(() => {
    const s = career.season;
    const comp = s.competitions.find((c) => c.id === competitionId);
    if (!comp || !comp.clubIds.includes(career.clubId)) return [];
    const mine = s.fixtures
      .filter((f) => f.competitionId === competitionId && f.result && (f.homeId === career.clubId || f.awayId === career.clubId))
      .map((f) => f.date)
      .sort();
    return mine.map((d) => {
      const rows = standingsFor({ ...s, fixtures: s.fixtures.filter((f) => f.date <= d) }, competitionId);
      return rows.findIndex((r) => r.clubId === career.clubId) + 1;
    });
  }, [career, competitionId, career.world.currentDate]);
  const comp = career.season.competitions.find((c) => c.id === competitionId);
  if (!comp || points.length < 2) return null;
  const n = comp.clubIds.length;
  const W = 320, H = 120, L = 22, R = 8, T = 8, B = 16;
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, points.length - 1);
  const y = (p: number) => T + ((p - 1) * (H - T - B)) / Math.max(1, n - 1);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  const best = Math.min(...points), last = points.at(-1)!;
  return (
    <figure className="chart" data-testid="position-chart">
      <figcaption className="chart-title">Classement journée après journée</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Classement du club journée après journée">
        <rect x={L} y={y(1) - 4} width={W - L - R} height={y(Math.min(n, 4)) - y(1) + 8} className="zone-top" />
        <rect x={L} y={y(Math.max(1, n - 1)) - 4} width={W - L - R} height={y(n) - y(Math.max(1, n - 1)) + 8} className="zone-bottom" />
        {[1, Math.ceil(n / 2), n].map((p) => (
          <g key={p}>
            <line x1={L} x2={W - R} y1={y(p)} y2={y(p)} className="grid" />
            <text x={L - 4} y={y(p) + 3} textAnchor="end" className="axis">{p}</text>
          </g>
        ))}
        <path d={path} className="line" />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p)} r={i === points.length - 1 ? 4 : 2.2} className={i === points.length - 1 ? 'dot last' : 'dot'} />)}
        <text x={L} y={H - 3} className="axis">J1</text>
        <text x={W - R} y={H - 3} textAnchor="end" className="axis">J{points.length}</text>
      </svg>
      <ChartRead period={`journées 1 à ${points.length}`} unit="rang (1er en haut)">{last}e aujourd’hui, meilleur rang {best}e ; bandes : haut et bas du tableau.</ChartRead>
    </figure>
  );
}

const SKIP: TransactionCategory[] = ['capital', 'loan', 'loan-repayment', 'transfer-installment-paid', 'transfer-installment-received'];

/** D'où vient l'argent, où il va : barres horizontales des produits et des charges de la saison. */
export function MoneySplit({ rows }: { rows: [TransactionCategory, { pnl: number }][] }) {
  const items = rows.filter(([k, v]) => !SKIP.includes(k) && v.pnl !== 0);
  const inc = items.filter(([, v]) => v.pnl > 0).sort((a, b) => b[1].pnl - a[1].pnl);
  const out = items.filter(([, v]) => v.pnl < 0).sort((a, b) => a[1].pnl - b[1].pnl);
  const totIn = inc.reduce((s, [, v]) => s + v.pnl, 0);
  const totOut = -out.reduce((s, [, v]) => s + v.pnl, 0);
  if (!totIn && !totOut) return null;
  const max = Math.max(totIn, totOut, 1);
  const top = (list: typeof inc, total: number) => {
    const head = list.slice(0, 4);
    const rest = list.slice(4).reduce((s, [, v]) => s + Math.abs(v.pnl), 0);
    const parts = head.map(([k, v]) => ({ label: CATEGORY_LABEL[k], v: Math.abs(v.pnl) }));
    if (rest) parts.push({ label: 'Autres', v: rest });
    return { parts, total };
  };
  const side = (title: string, cls: string, d: ReturnType<typeof top>) => (
    <div className="split-side">
      <div className="split-head"><span>{title}</span><strong>{compactEuros(d.total / 100)}</strong></div>
      <div className="split-bar" style={{ width: `${(d.total / max) * 100}%` }}>
        {d.parts.map((p, i) => <span key={p.label} className={`${cls} s${i}`} style={{ width: `${(p.v / d.total) * 100}%` }} />)}
      </div>
      <ul className="split-legend">
        {d.parts.map((p, i) => <li key={p.label}><i className={`${cls} s${i}`} />{p.label} <b>{Math.round((p.v / d.total) * 100)} %</b></li>)}
      </ul>
    </div>
  );
  return (
    <div className="money-split" data-testid="money-split">
      {side('Produits', 'in', top(inc, totIn))}
      {side('Charges', 'out', top(out, totOut))}
    </div>
  );
}
