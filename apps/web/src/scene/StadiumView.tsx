/**
 * Transformation v2 · lot D : le stade un soir de match, dessiné d'après stadiumScene (moteur).
 *
 * Vue depuis la tribune principale : tribune opposée en face, virage à gauche, parcage visiteurs à droite, premiers
 * rangs de la tribune principale au premier plan. Chaque siège occupé l'est d'après l'affluence réelle du match,
 * tribune par tribune (couleurs du club ; celles de l'adversaire dans le parcage). Les panneaux autour de la pelouse
 * portent les partenaires sous contrat dont le nom est connu. Fumigènes seulement si un incident a été noté ce jour-là.
 */
import { useMemo } from 'react';
import type { Sector, SectorId, StadiumSceneView } from '@president-fc/engine';

type P = [number, number];
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Mélange déterministe : les places occupées ne forment pas un bloc. */
const hash = (i: number, salt: number) => (((i + 1) * 2654435761 + salt * 40503) >>> 0) % 1000 / 1000;

/** Quadrilatère d'une tribune : bord côté pelouse (a→b) et bord arrière (d→c). */
interface Stand { id: SectorId; front: [P, P]; back: [P, P]; rows: number; cols: number }
const STANDS: Stand[] = [
  { id: 'opposee', front: [[78, 92], [322, 92]], back: [[40, 30], [360, 30]], rows: 7, cols: 46 },
  { id: 'virage', front: [[70, 100], [40, 196]], back: [[34, 40], [4, 214]], rows: 6, cols: 22 },
  { id: 'visiteurs', front: [[330, 100], [360, 196]], back: [[366, 40], [396, 214]], rows: 6, cols: 22 },
  { id: 'principale', front: [[30, 214], [370, 214]], back: [[0, 250], [400, 250]], rows: 3, cols: 60 },
];

function seats(st: Stand, sector: Sector | undefined, home: string, away: string, salt: number) {
  const out: { x: number; y: number; w: number; h: number; fill: string }[] = [];
  const fill = sector?.fill ?? 0;
  const color = st.id === 'visiteurs' ? away : home;
  let i = 0;
  for (let r = 0; r < st.rows; r++) {
    const t0 = (r + 0.15) / st.rows, t1 = (r + 0.85) / st.rows;
    const L0 = lerp(st.front[0], st.back[0], t0), R0 = lerp(st.front[1], st.back[1], t0);
    const L1 = lerp(st.front[0], st.back[0], t1);
    for (let k = 0; k < st.cols; k++, i++) {
      const [x, y] = lerp(L0, R0, (k + 0.5) / st.cols);
      const w = Math.max(1.6, (Math.hypot(R0[0] - L0[0], R0[1] - L0[1]) / st.cols) * 0.72);
      const h = Math.max(1.6, Math.hypot(L1[0] - L0[0], L1[1] - L0[1]) * 0.9);
      out.push({ x: x - w / 2, y: y - h / 2, w, h, fill: hash(i, salt) < fill ? color : '' });
    }
  }
  return out;
}

const poly = (st: Stand) => [st.front[0], st.front[1], st.back[1], st.back[0]].map((p) => p.join(',')).join(' ');

export function StadiumView({ view, colors, awayColors, caption = true }: { view: StadiumSceneView; colors: [string, string]; awayColors: [string, string]; caption?: boolean }) {
  const bySector = useMemo(() => Object.fromEntries(view.sectors.map((s) => [s.id, s])) as Record<SectorId, Sector>, [view.sectors]);
  const home = colors[0].toLowerCase() === '#ffffff' ? colors[1] : colors[0];
  const away = awayColors[0].toLowerCase() === '#ffffff' ? awayColors[1] : awayColors[0];
  const pyro = view.incidents.some((x) => /pyrotechn/i.test(x.title));
  const boards = view.boards.length ? view.boards : [];
  const label = (id: SectorId, x: number, y: number) => {
    const s = bySector[id];
    if (!s) return null;
    return <text x={x} y={y} className="sv-lab" textAnchor="middle">{Math.round(s.fill * 100)} %</text>;
  };
  const aria = view.match
    ? `${view.name} : ${view.match.attendance.toLocaleString('fr-BE')} spectateurs sur ${view.capacity.toLocaleString('fr-BE')} places contre ${view.match.opponent}. ${view.sectors.map((s) => `${s.label} ${Math.round(s.fill * 100)} %`).join(', ')}. ${view.ambiance.label}.`
    : `${view.name}, ${view.capacity.toLocaleString('fr-BE')} places. Pas encore de match à domicile.`;
  return (
    <figure className="sv" data-testid="stadium-view" data-fill={view.match ? view.match.fill.toFixed(3) : ''}>
      <svg viewBox="0 0 400 250" role="img" aria-label={aria}>
        <defs>
          <linearGradient id="sv-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d1830" /><stop offset="1" stopColor="#1c2b4a" /></linearGradient>
          <linearGradient id="sv-grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2f7a3a" /><stop offset="1" stopColor="#3c9447" /></linearGradient>
        </defs>
        <rect width="400" height="250" fill="url(#sv-sky)" />
        {/* Tribunes : coque, puis sièges. */}
        {STANDS.map((st, n) => (
          <g key={st.id} data-sector={st.id} data-present={bySector[st.id]?.present ?? 0}>
            <polygon points={poly(st)} className="sv-shell" />
            {seats(st, bySector[st.id], home, away, n + 1).map((s, i) => <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={0.5} fill={s.fill || '#5d6673'} opacity={s.fill ? 1 : 0.55} />)}
          </g>
        ))}
        {/* Toit de la tribune opposée et projecteurs. */}
        <path d="M34 26h332l-6 6H40z" className="sv-roof" />
        {[60, 340].map((x) => <g key={x}><path d={`M${x} 26V6`} className="sv-mast" /><rect x={x - 9} y={2} width={18} height={6} rx={1} className="sv-lamp" /></g>)}
        {/* Pelouse en perspective. */}
        <polygon points="78,96 322,96 356,210 44,210" fill="url(#sv-grass)" />
        {[0, 1, 2, 3, 4, 5].map((i) => <polygon key={i} points={`${78 + i * 40.7},96 ${78 + (i + 0.5) * 40.7},96 ${44 + (i + 0.5) * 52},210 ${44 + i * 52},210`} fill="#ffffff" opacity="0.05" />)}
        <g className="sv-lines">
          <polygon points="84,100 316,100 348,205 52,205" fill="none" />
          <path d="M200 100V205" />
          <ellipse cx="200" cy="150" rx="26" ry="13" fill="none" />
          <polygon points="72,124 100,124 92,180 58,180" fill="none" />
          <polygon points="300,124 328,124 342,180 308,180" fill="none" />
        </g>
        {/* Panneaux des partenaires (noms connus seulement). */}
        <g className="sv-boards">
          <rect x="76" y="92.5" width="248" height="4" />
          <rect x="40" y="208.5" width="320" height="5" />
          {boards.length > 0 && [0, 1, 2, 3].map((i) => <text key={`t${i}`} x={107 + i * 62} y="95.9" textAnchor="middle" className="sv-board-t">{boards[i % boards.length]}</text>)}
          {boards.length > 0 && [0, 1, 2, 3, 4].map((i) => <text key={`b${i}`} x={72 + i * 64} y="212.6" textAnchor="middle" className="sv-board-t big">{boards[(i + 1) % boards.length]}</text>)}
        </g>
        {pyro && (
          <g className="sv-pyro" data-testid="stadium-pyro">
            {[[30, 90], [22, 120], [36, 150]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="5" fill="#ff5a2a" /><circle cx={x! + 6} cy={y! - 10} r="12" fill="#d9d9d9" opacity="0.35" /></g>)}
          </g>
        )}
        {view.works && <g className="sv-works"><rect x="120" y="4" width="160" height="14" rx="3" /><text x="200" y="13.8" textAnchor="middle">Travaux : {view.works.closedSeats ? `${view.works.closedSeats.toLocaleString('fr-BE')} places fermées` : 'chantier en cours'}</text></g>}
        {label('opposee', 200, 46)}
        {label('virage', 28, 118)}
        {label('visiteurs', 372, 118)}
        {label('principale', 200, 236)}
      </svg>
      {caption && (
        <figcaption className="sv-cap">
          <b>{view.naming ?? view.name}</b>
          {view.match
            ? <span> · {view.match.attendance.toLocaleString('fr-BE')} spectateurs sur {view.capacity.toLocaleString('fr-BE')} ({Math.round(view.match.fill * 100)} %) contre {view.match.opponent}{view.match.turnedAway ? ` · ${view.match.turnedAway.toLocaleString('fr-BE')} refoulés` : ''} · {view.ambiance.label.toLowerCase()}</span>
            : <span> · {view.capacity.toLocaleString('fr-BE')} places · pas encore de match à domicile</span>}
        </figcaption>
      )}
    </figure>
  );
}
