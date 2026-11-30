/**
 * Phase 5 · Lieu Finances : bureau du directeur financier. Prévision de trésorerie sur six mois (avec le seuil toléré
 * par la banque), note du mois du DAF et leviers à actionner, un par mois. Tout vient de dafDesk.ts (moteur).
 */
import { useState } from 'react';
import { agentViews, cashForecast, cents, dafLevers, dafNote, formatEuros, pullLever, type Career, type ForecastMonth } from '@president-fc/engine';
import { compactEuros } from '../ui.tsx';
import { Avatar } from './Avatar.tsx';

const DAF_LABEL = { pour: 'Le DAF est pour', contre: 'Le DAF est contre', neutre: 'Le DAF n’a pas d’objection' } as const;

function ForecastChart({ start, months, tolerance, assumptions }: { start: number; months: ForecastMonth[]; tolerance: number; assumptions: string[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const pts = [{ label: 'Auj.', end: start, key: 'now' }, ...months];
  const vals = pts.map((p) => p.end);
  const max = Math.max(0, ...vals), min = Math.min(0, -tolerance, ...vals);
  const W = 420, H = 170, top = 14, bottom = 34;
  const y = (v: number) => top + ((max - v) / Math.max(1, max - min)) * (H - top - bottom);
  const bw = W / pts.length;
  const lowIdx = vals.indexOf(Math.min(...vals));
  return (
    <figure className="fd-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Trésorerie prévue en fin de mois : ${pts.map((p) => `${p.label} ${formatEuros(cents(p.end))}`).join(', ')}`}>
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="fd-zero" />
        {tolerance > 0 && <line x1={0} x2={W} y1={y(-tolerance)} y2={y(-tolerance)} className="fd-tol" />}
        {pts.map((p, i) => {
          const x = i * bw + bw * 0.22, w = bw * 0.56;
          const y0 = y(0), y1 = y(p.end);
          const cls = p.end < -tolerance ? 'crit' : p.end < 0 ? 'neg' : i === 0 ? 'now' : '';
          return (
            <g key={p.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)}>
              <rect x={i * bw} y={0} width={bw} height={H} fill="transparent" />
              <rect x={x} y={Math.min(y0, y1)} width={w} height={Math.max(1, Math.abs(y1 - y0))} rx={3} className={`fd-bar ${cls}`} opacity={hover === null || hover === i ? 1 : 0.55} />
              <text x={i * bw + bw / 2} y={H - 5} textAnchor="middle" className="fd-axis">{p.label}</text>
              {(i === lowIdx || hover === i) && <text x={i * bw + bw / 2} y={p.end >= 0 ? y1 - 4 : y1 + 11} textAnchor="middle" className="fd-val">{compactEuros(p.end / 100)}</text>}
            </g>
          );
        })}
      </svg>
      <figcaption>Estimation de la trésorerie en fin de mois, selon le calendrier de la partie.{tolerance > 0 ? <> Pointillés : découvert toléré par la banque ({formatEuros(cents(-tolerance))}).</> : null}</figcaption>
      {(() => {
        const m = months[hover !== null && hover > 0 ? hover - 1 : months.indexOf(months.reduce((a, b) => (b.end < a.end ? b : a)))];
        if (!m) return null;
        return (
          <div className="fd-detail" data-testid="fd-detail">
            <b>{m.label}{months[0] === m ? ' (reste du mois)' : ''} · fin de mois {formatEuros(m.end)}</b>
            <ul>{m.lines.map((l) => <li key={l.label}><span>{l.label}</span><em className={l.amount < 0 ? 'neg' : ''}>{l.amount > 0 ? '+' : ''}{formatEuros(l.amount)}</em></li>)}</ul>
          </div>
        );
      })()}
      <details className="fd-hyp"><summary>Hypothèses du DAF</summary><ul>{assumptions.map((a) => <li key={a}>{a}</li>)}</ul></details>
    </figure>
  );
}

export function FinanceDesk({ career, run }: { career: Career; run: (fn: (c: Career) => string) => void }) {
  const fc = cashForecast(career);
  const note = dafNote(career);
  const levers = dafLevers(career);
  const colors = career.world.clubs[career.clubId]!.colors;
  const daf = agentViews(career).find((v) => v.id === 'DAF');
  return (
    <section className="fd" data-testid="finance-desk">
      <div className="fd-top">
        <div className="fd-kpi"><small>En caisse</small><strong className={fc.start < 0 ? 'neg' : ''}>{compactEuros(fc.start / 100)}</strong><span>{fc.runway >= 24 ? 'plus de 2 ans' : `${Math.floor(fc.runway)} mois`} de salaires</span></div>
        <div className="fd-kpi"><small>Rythme constaté</small><strong className={fc.recurringIn - fc.recurringOut < 0 ? 'neg' : ''}>{fc.recurringIn - fc.recurringOut >= 0 ? '+' : ''}{compactEuros((fc.recurringIn - fc.recurringOut) / 100)}</strong><span>par mois, 3 derniers mois</span></div>
        <div className="fd-kpi"><small>Point bas</small><strong className={fc.low.end < 0 ? 'neg' : ''}>{compactEuros(fc.low.end / 100)}</strong><span>en {fc.low.label}</span></div>
      </div>
      <div className="fd-body">
        <ForecastChart start={fc.start} months={fc.months} tolerance={fc.tolerance} assumptions={fc.assumptions} />
        <div className={`fd-note ${note.tone}`}>
          <Avatar kind="staff" colors={colors} label={note.name} size={44} {...(daf ? { mood: daf.trust } : {})} />
          <div><small>Note du mois · {note.name}, directeur financier</small><p>« {note.text} »</p></div>
        </div>
      </div>
      {levers.length > 0 && (
        <div className="fd-levers">
          <h3>Leviers du mois</h3>
          {levers.map((l) => (
            <article key={l.id} className={`fd-lever ${l.daf} ${l.id === note.advice ? 'advised' : ''}`} data-testid="fd-lever">
              <div>
                <b>{l.label}</b>
                <p>{l.effect}</p>
                <small className="fd-daf">{l.id === note.advice ? 'Recommandé par le DAF' : DAF_LABEL[l.daf]} : {l.reason.charAt(0).toLowerCase()}{l.reason.slice(1)}</small>
              </div>
              <button className={l.id === note.advice ? 'primary' : ''} disabled={l.used} onClick={() => run((c) => pullLever(c, l.id))}>{l.used ? 'Fait ce mois-ci' : 'Décider'}</button>
            </article>
          ))}
        </div>
      )}
      {levers.length === 0 && <p className="fd-none">Aucun levier à actionner ce mois-ci : le DAF ne voit ni tension ni marge à utiliser.</p>}
    </section>
  );
}
