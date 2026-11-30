/**
 * Éléments visuels du tableau de bord : icônes dessinées, pastille du club, forme récente, mini-graphiques.
 */
import { formatCompact } from '@president-fc/engine';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Career, Club, Fixture } from '@president-fc/engine';
import { reducedMotion } from './theme.ts';

const PATHS: Record<string, ReactNode> = {
  stadium: <><ellipse cx="12" cy="13" rx="9" ry="5" /><ellipse cx="12" cy="13" rx="4.5" ry="2.2" /><path d="M3 13v3c0 2.8 4 5 9 5s9-2.2 9-5v-3M5 9V4M19 9V4" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" /></>,
  crown: <path d="M3 18h18M4 16 3 7l5 4 4-7 4 7 5-4-1 9H4Z" />,
  briefcase: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5h6v2M3 12h18" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
  grid: <><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></>,
  desk: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  table: <><path d="M4 6h16M4 12h16M4 18h16" /><path d="M8 4v16" /></>,
  shield: <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3z" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  alert: <><path d="M12 3 2 20h20L12 3z" /><path d="M12 10v4M12 17v.5" /></>,
  ball: <><circle cx="12" cy="12" r="9" /><path d="m12 7 4 3-1.5 4.5h-5L8 10l4-3zM12 3v4M21 10l-5 0M3 10h5M7.5 19.5l2-5M16.5 19.5l-2-5" /></>,
  euro: <><path d="M17 6.5A7 7 0 1 0 17 17.5" /><path d="M4 10h9M4 14h9" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  forward: <path d="m5 6 7 6-7 6V6zM13 6l7 6-7 6V6z" />,
  play: <path d="M7 5v14l11-7L7 5z" />,
  step: <><path d="M6 6v12" /><path d="m10 6 8 6-8 6V6z" /></>,
  week: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M7 14h10" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  news: <><rect x="3" y="4" width="15" height="16" rx="2" /><path d="M18 8h3v10a2 2 0 0 1-2 2M7 8h7M7 12h7M7 16h4" /></>,
  injury: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M12 8v8M8 12h8" /></>,
  card: <rect x="7" y="3" width="10" height="18" rx="2" />,
  transfer: <path d="M4 8h14l-4-4M20 16H6l4 4" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
  chevron: <path d="m9 6 6 6-6 6" />,
};

export function Icon({ name, size = 20, className }: { name: keyof typeof PATHS | string; size?: number; className?: string }) {
  return (
    <svg className={`ico ${className ?? ''}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name] ?? PATHS.info}
    </svg>
  );
}

export const INBOX_ICON: Record<string, string> = {
  welcome: 'desk', result: 'ball', 'cup-draw': 'trophy', 'cup-out': 'trophy', injury: 'injury', suspension: 'card',
  'season-end': 'trophy', info: 'info', staff: 'users', decision: 'alert', report: 'chart', news: 'news', transfer: 'transfer', finance: 'euro',
};

/** Initiales d'un club pour sa pastille (pas de logo réel). */
export function initials(name: string): string {
  const skip = new Set(['FC', 'KV', 'KVC', 'KRC', 'RSC', 'SK', 'KAA', 'SV', 'RAAL', 'VV', 'RFC', 'KAS', 'K.', 'R.', 'de', 'la', 'le']);
  const words = name.replace(/[-']/g, ' ').split(/\s+/).filter((w) => w && !skip.has(w));
  const w = words.length ? words : name.split(/\s+/);
  return (w.length === 1 ? w[0]!.slice(0, 3) : w.slice(0, 2).map((x) => x[0]).join('')).toUpperCase();
}

/** Pastille aux couleurs du club (pas de logo réel, choix de Simon). */
export function Badge({ club, size = 28 }: { club: Club; size?: number }) {
  const [a, b] = club.colors;
  return (
    <span className="badge-club" style={{ width: size, height: size, fontSize: size * 0.34, background: `linear-gradient(135deg, ${a} 0 50%, ${b} 50% 100%)` }} title={club.name}>
      <b aria-hidden="true">{initials(club.name)}</b>
    </span>
  );
}

export type Outcome = 'W' | 'D' | 'L';

export function outcomeFor(f: Fixture, clubId: string): Outcome | null {
  if (!f.result) return null;
  const home = f.homeId === clubId;
  let gf = home ? f.result.homeGoals : f.result.awayGoals;
  let ga = home ? f.result.awayGoals : f.result.homeGoals;
  if (gf === ga && f.result.penalties) {
    gf = home ? f.result.penalties.home : f.result.penalties.away;
    ga = home ? f.result.penalties.away : f.result.penalties.home;
  }
  return gf > ga ? 'W' : gf < ga ? 'L' : 'D';
}

/** Derniers résultats d'un club, toutes compétitions nationales confondues, du plus ancien au plus récent. */
export function lastResults(career: Career, clubId: string, n = 5): Outcome[] {
  return career.season.fixtures
    .filter((f) => f.result && (f.homeId === clubId || f.awayId === clubId))
    .sort((x, y) => x.date.localeCompare(y.date))
    .slice(-n)
    .map((f) => outcomeFor(f, clubId)!);
}

const OUT_LABEL: Record<Outcome, string> = { W: 'V', D: 'N', L: 'D' };

export function Form({ results, small }: { results: Outcome[]; small?: boolean }) {
  if (!results.length) return <span className="muted small">pas encore de match</span>;
  return (
    <span className={`form${small ? ' sm' : ''}`} aria-label={`Forme : ${results.map((r) => OUT_LABEL[r]).join(' ')}`}>
      {results.map((r, i) => <i key={i} className={`f-${r}`}>{OUT_LABEL[r]}</i>)}
    </span>
  );
}

/** Mini-courbe SVG (trésorerie, affluence…). */
export function Sparkline({ values, width = 120, height = 34 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * width, height - 3 - ((v - min) / span) * (height - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const up = values[values.length - 1]! >= values[0]!;
  const zeroY = min < 0 && max > 0 ? height - 3 - ((0 - min) / span) * (height - 6) : null;
  return (
    <svg className="spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      {zeroY !== null && <line x1="0" x2={width} y1={zeroY} y2={zeroY} className="spark-zero" />}
      <path d={`${d} L${width},${height} L0,${height} Z`} className={up ? 'spark-area up' : 'spark-area down'} />
      <path d={d} className={up ? 'spark-line up' : 'spark-line down'} />
    </svg>
  );
}

/** Nombre qui défile jusqu'à sa nouvelle valeur (animation légère, choix de Simon). */
export function Count({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value || typeof requestAnimationFrame === 'undefined' || reducedMotion()) { setShown(value); from.current = value; return; }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 600);
      const e = 1 - (1 - k) ** 3;
      setShown(start + (value - start) * e);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value]);
  return <>{format(Math.round(shown))}</>;
}

/** Barre de niveau colorée (rouge → vert). */
export function Meter({ value, max = 100, label }: { value: number; max?: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const hue = Math.round((pct / 100) * 120);
  return (
    <span className="meter" title={label}>
      <span className="meter-track"><span className="meter-fill" style={{ width: `${pct}%`, background: `hsl(${hue} 70% 45%)` }} /></span>
    </span>
  );
}

/** Montant compact : 12,4 M€, 850 k€, 420 €. */
export function compactEuros(euros: number): string {
  // Devise des comptes du monde actif (euro, peso, yen…), phase 3D.
  return formatCompact(euros);
}

/** Trésorerie de fin de journée sur les derniers jours, reconstituée à partir du grand livre (en euros). */
export function cashSeries(career: Career, days = 60): number[] {
  const f = career.world.finance[career.clubId];
  if (!f) return [];
  const ledger = career.world.ledger[career.clubId] ?? [];
  const today = Date.parse(career.world.currentDate);
  const byDay = new Map<number, number>();
  for (let i = ledger.length - 1; i >= 0; i--) {
    const t = ledger[i]!;
    const ago = Math.round((today - Date.parse(t.date)) / 86_400_000);
    if (ago >= days) break;
    byDay.set(ago, (byDay.get(ago) ?? 0) + t.cash);
  }
  const out: number[] = [];
  let bal: number = f.cash;
  for (let ago = 0; ago < days; ago++) {
    out.push(bal / 100);
    bal -= byDay.get(ago) ?? 0;
  }
  return out.reverse();
}

export function Section({ icon, title, right, children, className }: { icon?: string; title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className ?? ''}`}>
      <header className="panel-head">
        <span>{icon && <Icon name={icon} size={15} />}{title}</span>
        {right}
      </header>
      {children}
    </section>
  );
}

/** Légende obligatoire d'un graphique (phase 4) : période, unité et lecture en une ligne. */
export function ChartRead({ period, unit, children }: { period: string; unit: string; children: ReactNode }) {
  return <p className="chart-read"><span className="chart-meta">{period} · {unit}</span> {children}</p>;
}

/** Fil d'actualités : uniquement des faits de la partie (résultats, brèves, transferts). */
/** Fil d'actualités fixe (choix de Simon, 30/11/2026 : sans défilement) : la dernière nouvelle, un appui ouvre la liste. */
export function Ticker({ career }: { career: Career }) {
  const { world } = career;
  const [open, setOpen] = useState(false);
  const items: string[] = [];
  const played = career.season.fixtures.filter((f) => f.result).sort((a, b) => b.date.localeCompare(a.date));
  const lastDay = played[0]?.date;
  for (const n of career.season.news.slice(-6).reverse()) items.push(n.text);
  for (const m of career.inbox.filter((x) => x.kind === 'transfer' || x.kind === 'news').slice(0, 4)) items.push(m.title);
  for (const f of played.filter((x) => x.date === lastDay).slice(0, 9)) {
    items.push(`${world.clubs[f.homeId]!.name} ${f.result!.homeGoals}-${f.result!.awayGoals} ${world.clubs[f.awayId]!.name}`);
  }
  const list = [...new Set(items)];
  if (!list.length) return null;
  return (
    <>
      <button className="ticker" onClick={() => setOpen(true)} aria-label={`Actualités : ${list[0]}. Ouvrir les ${list.length} nouvelles`} data-testid="ticker">
        <span className="ticker-tag">Info</span>
        <span className="ticker-text">{list[0]}</span>
        {list.length > 1 && <span className="ticker-more">+{list.length - 1}</span>}
      </button>
      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-label="Actualités" onClick={(e) => e.stopPropagation()}>
            <button className="sheet-close" onClick={() => setOpen(false)} aria-label="Fermer">✕</button>
            <h2>Actualités</h2>
            <ul className="ticker-list">{list.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </div>
        </div>
      )}
    </>
  );
}

const lum = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0.5;
  const n = parseInt(m[1]!, 16);
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

/** Couleur d'accent lisible sur fond sombre avec texte blanc : la couleur du club la moins claire, sauf si elle est trop sombre. */
export function clubAccent(colors: [string, string]): string {
  const [a, b] = colors;
  const ok = (c: string) => lum(c) > 0.12 && lum(c) < 0.75;
  if (ok(a)) return a;
  if (ok(b)) return b;
  return '#c9a227';
}

/** Radar SVG (valeurs de 0 à max), axes dans l'ordre donné. */
export function Radar({ axes, max = 20, size = 220 }: { axes: { label: string; value: number }[]; max?: number; size?: number }) {
  const c = size / 2;
  const r = c - 34;
  const n = axes.length;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [c + Math.cos(a) * r * v, c + Math.sin(a) * r * v] as const;
  };
  const poly = (k: number) => axes.map((_, i) => pt(i, k).join(',')).join(' ');
  const shape = axes.map((a, i) => pt(i, Math.max(0, Math.min(1, a.value / max))).join(',')).join(' ');
  return (
    <svg className="radar" viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size }} role="img" aria-label={axes.map((a) => `${a.label} ${a.value.toFixed(0)}`).join(', ')}>
      {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={poly(k)} className="radar-grid" />)}
      {axes.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} className="radar-grid" />; })}
      <polygon points={shape} className="radar-shape" />
      {axes.map((a, i) => {
        const [x, y] = pt(i, 1.22);
        return (
          <text key={a.label} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="radar-label">
            <tspan x={x} dy="-0.4em">{a.label}</tspan>
            <tspan x={x} dy="1.1em" className="radar-val">{a.value.toFixed(0)}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

/** Bouton ⓘ qui déplie la méthode et les sources d'un chiffre. */
export function InfoTip(_: { children: ReactNode; label?: string }) {
  // Choix de Simon (30/11) : les sources et méthodes ne s'affichent plus dans le jeu.
  return null;
}
export function InfoTipLegacy({ children, label = 'Méthode et sources' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="infotip">
      <button type="button" className="info-btn" aria-label={label} aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>ⓘ</button>
      {open && <span className="info-pop" role="note">{children}</span>}
    </span>
  );
}

/** Méthode, règles et sources : repliées derrière ⓘ pour garder l'écran lisible. */
export function Fine(_: { children: ReactNode; label?: string }) {
  return null;
}
export function FineLegacy({ children, label = 'Détails et sources' }: { children: ReactNode; label?: string }) {
  return (
    <details className="fine">
      <summary><span className="fine-i">ⓘ</span> {label}</summary>
      <div className="muted small">{children}</div>
    </details>
  );
}
