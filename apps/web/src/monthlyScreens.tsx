import { useEffect, useState } from 'react';
import type { Career, MonthRecap } from '@president-fc/engine';
import { compactEuros } from './ui.tsx';
import { shortDate } from './format.ts';

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Nombre qui défile de `from` à `to` (avec un léger décalage pour l'effet). */
function Roll({ from, to, format, delay = 0 }: { from: number; to: number; format: (n: number) => string; delay?: number }) {
  const [v, setV] = useState(from);
  useEffect(() => {
    if (typeof requestAnimationFrame === 'undefined' || from === to) { setV(to); return; }
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / 900));
      setV(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, delay]);
  return <>{format(v)}</>;
}

function Row({ label, from, to, format, delay, better = 'up', unit = '' }: { label: string; from: number; to: number; format: (n: number) => string; delay: number; better?: 'up' | 'down'; unit?: string }) {
  const d = to - from;
  const good = better === 'up' ? d > 0 : d < 0;
  const cls = d === 0 ? '' : good ? 'pos' : 'neg';
  return (
    <div className="mr-row" style={{ animationDelay: `${delay}ms` }}>
      <span className="mr-l">{label}</span>
      <strong className="mr-v"><Roll from={from} to={to} format={format} delay={delay} />{unit}</strong>
      <span className={`mr-d ${cls}`}>{d === 0 ? '=' : better === 'down' ? `${good ? '▲' : '▼'} ${format(Math.abs(d))}` : `${d > 0 ? '+' : '−'}${format(Math.abs(d))}`}</span>
    </div>
  );
}

export function MonthlyRecapSheet({ career, recap, onClose }: { career: Career; recap: MonthRecap; onClose: () => void }) {
  const [y, m] = recap.month.split('-').map(Number) as [number, number];
  const club = career.world.clubs[career.clubId]!;
  const { from, to } = recap;
  const int = (n: number) => String(Math.round(n));
  const w = recap.results.filter((x) => x === 'V').length;
  const dr = recap.results.filter((x) => x === 'N').length;
  const l = recap.results.filter((x) => x === 'D').length;
  const verdict = recap.results.length === 0 ? 'Mois sans match officiel.' : w > l ? 'Un bon mois.' : w < l ? 'Un mois difficile.' : 'Un mois en demi-teinte.';
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet monthly" role="dialog" aria-label="Bilan du mois" data-testid="monthly" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <span className="today-k">Bilan du mois · {club.name}</span>
        <h2 className="mr-title">{MONTHS[m - 1]} {y}</h2>
        <p className="mr-verdict">{verdict}</p>
        {recap.results.length > 0 && (
          <div className="mr-results">
            {recap.results.map((r, i) => <span key={i} className={`mr-res ${r}`} style={{ animationDelay: `${i * 120}ms` }}>{r}</span>)}
            <span className="small muted-c">{w} V · {dr} N · {l} D · buts {recap.goalsFor}-{recap.goalsAgainst}</span>
          </div>
        )}
        <div className="mr-grid">
          {to.position > 0 && <Row label="Classement" from={from.position || to.position} to={to.position} format={int} unit="e" better="down" delay={150} />}
          {to.position > 0 && <Row label="Points" from={from.points} to={to.points} format={int} delay={250} />}
          <Row label="Trésorerie" from={from.cash} to={to.cash} format={compactEuros} delay={350} />
          <Row label="Confiance de l’actionnaire" from={from.confidence} to={to.confidence} format={int} unit="/100" delay={450} />
          <Row label="Public" from={from.public} to={to.public} format={int} unit="/100" delay={550} />
          <Row label="Sponsors" from={from.sponsors} to={to.sponsors} format={int} unit="/100" delay={650} />
          <Row label="Médias" from={from.media} to={to.media} format={int} unit="/100" delay={750} />
        </div>
        {recap.decisions.length > 0 && (
          <div className="followups">
            <span className="today-k">Vos décisions marquantes</span>
            {recap.decisions.map((d, i) => (
              <div key={i} className="followup">
                <span className="small muted-c">{shortDate(d.date)} · {d.title}</span>
                <span className="small"><strong>{d.choice}</strong>{d.effect ? ` → ${d.effect}` : ''}</span>
              </div>
            ))}
          </div>
        )}
        <button className="primary block" onClick={onClose}>Continuer</button>
      </div>
    </div>
  );
}
