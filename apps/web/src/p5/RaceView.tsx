/**
 * Phase 5 · Lieu Monde : la course au classement. Points cumulés du club et de ses repères (leader, place de
 * l'objectif, voisins, relégation), écarts qui comptent et matchs des rivaux à la prochaine journée.
 * Lecture de race.ts (moteur) ; le classement complet reste juste en dessous.
 */
import { useState } from 'react';
import { raceOf, type Career, type RaceRole } from '@president-fc/engine';
import { shortDate } from '../format.ts';

const ROLE_LABEL: Record<RaceRole, string> = { moi: 'Votre club', leader: 'Leader', objectif: 'Place de l’objectif', devant: 'Juste devant', derriere: 'Juste derrière', relegation: 'Place de relégation' };
const ORDER: RaceRole[] = ['moi', 'leader', 'objectif', 'devant', 'derriere', 'relegation'];
const pts = (n: number) => `${n > 0 ? '+' : ''}${n} pt${Math.abs(n) > 1 ? 's' : ''}`;

export function RaceView({ career }: { career: Career }) {
  const r = raceOf(career);
  const [hover, setHover] = useState<number | null>(null);
  const series = [...r.series].sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role));
  const n = Math.max(1, ...series.map((s) => s.points.length - 1));
  const max = Math.max(3, ...series.map((s) => Math.max(...s.points)));
  const W = 340, H = 230, L = 24, R = 80, T = 10, B = 22;
  const x = (i: number) => L + (i / n) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, Math.round(max / 2), max];
  const hi = hover ?? n;
  // Étiquettes directes en bout de courbe, écartées pour ne pas se chevaucher.
  const ends = series.map((s) => ({ s, y: y(s.points.at(-1)!) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i]!.y - ends[i - 1]!.y < 11) ends[i]!.y = ends[i - 1]!.y + 11;
  const safety = r.safety;
  return (
    <section className="rv" data-testid="race">
      <div className="rv-top">
        <div className="rv-pos"><small>Classement</small><strong>{r.position}<sup>{r.position === 1 ? 'er' : 'e'}</sup></strong><span>{r.points} pts en {r.played} match{r.played > 1 ? 's' : ''}</span></div>
        <div><small>Objectif · {r.objective.label}</small><strong className={r.objective.gap < 0 ? 'neg' : 'pos'}>{r.position <= r.objective.position ? 'Atteint' : pts(r.objective.gap)}</strong><span>{r.position <= r.objective.position ? `${r.objective.position}e place ou mieux` : `sur la ${r.objective.position}e place`}</span></div>
        {safety !== null && <div><small>Relégation</small><strong className={r.position > r.size - r.relegated ? 'neg' : safety <= 3 ? 'warn' : 'pos'}>{r.position > r.size - r.relegated ? 'En zone' : pts(safety)}</strong><span>{r.position > r.size - r.relegated ? `${-safety} pt${-safety > 1 ? 's' : ''} du maintien` : 'd’avance sur la zone'}</span></div>}
        <div><small>Reste à jouer</small><strong>{r.remaining}</strong><span>matchs, {r.maxPoints} pts au maximum</span></div>
      </div>

      <figure className="rv-chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Points cumulés : ${series.map((s) => `${s.name} ${s.points.at(-1)}`).join(', ')}`}
          onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - b.left) / b.width) * W; setHover(Math.max(0, Math.min(n, Math.round(((px - L) / (W - L - R)) * n)))); }}>
          {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="rv-grid" /><text x={L - 4} y={y(t) + 3} textAnchor="end" className="rv-axis">{t}</text></g>)}
          <text x={L} y={H - 6} className="rv-axis">J0</text>
          <text x={W - R} y={H - 6} textAnchor="end" className="rv-axis">J{n}</text>
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="rv-cross" />}
          {series.map((s) => (
            <polyline key={s.clubId} points={s.points.map((v, i) => `${x(i)},${y(v)}`).join(' ')} className={`rv-line ${s.role}`} />
          ))}
          {series.map((s) => s.points[hi] !== undefined && <circle key={s.clubId} cx={x(hi)} cy={y(s.points[hi]!)} r={s.role === 'moi' ? 4 : 3} className={`rv-dot ${s.role}`} />)}
          {ends.map(({ s, y: ly }) => <text key={s.clubId} x={W - R + 6} y={ly + 3} className={`rv-end ${s.role === 'moi' ? 'me' : ''}`}>{s.short} {s.points.at(-1)}</text>)}
        </svg>
        <ul className="rv-legend">
          {series.map((s) => <li key={s.clubId}><i className={`rv-key ${s.role}`} />{s.position}. {s.name}<small>{ROLE_LABEL[s.role]}{hover !== null && s.points[hover] !== undefined ? ` · J${hover} : ${s.points[hover]} pts` : ''}</small></li>)}
        </ul>
      </figure>

      {r.next.length > 0 && (
        <div className="rv-next">
          <h3>Prochaine journée</h3>
          <ul>
            {r.next.map((f) => <li key={`${f.home}-${f.away}`} className={f.mine ? 'mine' : ''}><span>{shortDate(f.date)}</span><b>{f.home}</b><em>–</em><b>{f.away}</b></li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
