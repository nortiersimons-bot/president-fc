/** Petits graphiques d'une seule série (ligne ou barres), avec survol et tableau lisible au clavier. */
import { useLayoutEffect, useRef, useState } from 'react';
import { assurerCourbes, type Partie } from '@president-fc/engine';

export interface Point { label: string; v: number; detail?: string }

export function Courbe({ titre, points, forme = 'ligne', inverse = false, format = (v: number) => String(v), min, max }: {
  titre: string; points: Point[]; forme?: 'ligne' | 'barres'; inverse?: boolean; format?: (v: number) => string; min?: number; max?: number;
}) {
  const [i, setI] = useState<number | null>(null);
  // Le dessin suit la largeur réelle : le texte garde la même taille sur téléphone et sur ordinateur.
  const cadre = useRef<HTMLElement>(null);
  const [W, setW] = useState(340);
  const vide = points.length < 2;
  useLayoutEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesurer = () => { if (el.clientWidth > 0) setW(Math.max(240, Math.round(el.clientWidth))); };
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(el);
    return () => o.disconnect();
  }, [vide]);
  if (vide) return <p className="v2-muted">{titre} : pas encore assez de données.</p>;
  const H = W > 520 ? 190 : 140, d = 10, h = 8, b = 20;
  const vs = points.map((x) => x.v);
  const lo = min ?? Math.min(0, ...vs), hi = max ?? Math.max(...vs, lo + 1);
  const g = 10 + 6.5 * Math.max(...[lo, (lo + hi) / 2, hi].map((v) => format(Math.round(v)).length));
  const y = (v: number) => { const t = (v - lo) / (hi - lo || 1); return inverse ? h + t * (H - h - b) : H - b - t * (H - h - b); };
  const pas = (W - g - d) / (forme === 'barres' ? points.length : points.length - 1);
  const x = (k: number) => g + (forme === 'barres' ? pas * (k + 0.5) : pas * k);
  const graduations = [lo, (lo + hi) / 2, hi];
  const sel = i ?? points.length - 1;
  const cur = points[sel]!;
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const k = Math.round(forme === 'barres' ? (px - g) / pas - 0.5 : (px - g) / pas);
    setI(Math.max(0, Math.min(points.length - 1, k)));
  };
  return (
    <figure className="v2-courbe" ref={cadre}>
      <figcaption><strong>{titre}</strong><span>{cur.label} : <b>{format(cur.v)}</b>{cur.detail ? ` · ${cur.detail}` : ''}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titre}, ${points.length} valeurs, de ${format(points[0]!.v)} à ${format(points.at(-1)!.v)}`}
        onPointerMove={move} onPointerLeave={() => setI(null)}>
        {graduations.map((v, k) => (
          <g key={k}>
            <path d={`M${g} ${y(v)} H${W - d}`} stroke="var(--line)" strokeWidth="1" />
            <text x={g - 4} y={y(v) + 3} textAnchor="end" fontSize="11" fill="var(--text-3)">{format(Math.round(v))}</text>
          </g>
        ))}
        {forme === 'ligne' ? (
          <>
            <path d={points.map((p, k) => `${k ? 'L' : 'M'}${x(k)} ${y(p.v)}`).join(' ')} fill="none" stroke="var(--info)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            <path d={`M${x(sel)} ${h} V${H - b}`} stroke="var(--text-3)" strokeWidth="1" strokeDasharray="2 2" />
            <circle cx={x(sel)} cy={y(cur.v)} r="4" fill="var(--info)" stroke="var(--surface)" strokeWidth="2" />
          </>
        ) : points.map((p, k) => {
          const top = y(Math.max(p.v, lo)), base = y(lo);
          const w = Math.max(2, pas - 2);
          return <rect key={k} x={x(k) - w / 2} y={Math.min(top, base)} width={w} height={Math.max(1, Math.abs(base - top))} rx={Math.min(4, w / 2)} fill="var(--info)" opacity={k === sel ? 1 : 0.55} />;
        })}
        <text x={g} y={H - 4} fontSize="11" fill="var(--text-3)">{points[0]!.label}</text>
        <text x={W - d} y={H - 4} fontSize="11" fill="var(--text-3)" textAnchor="end">{points.at(-1)!.label}</text>
      </svg>
      <details className="v2-courbe-table"><summary>Voir les valeurs</summary>
        <table><tbody>{points.map((p, k) => <tr key={k}><td>{p.label}</td><td>{format(p.v)}</td>{p.detail !== undefined && <td>{p.detail}</td>}</tr>)}</tbody></table>
      </details>
    </figure>
  );
}

const jm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;
const eur = (v: number) => `${Math.round(v).toLocaleString('fr-BE')} €`;

export function CourbeCaisse({ p }: { p: Partie }) {
  const c = assurerCourbes(p);
  return <Courbe titre="La caisse, chaque lundi" points={c.caisse.map((x) => ({ label: jm(x.date), v: x.v }))} format={eur} />;
}

export function CourbePlace({ p }: { p: Partie }) {
  const c = assurerCourbes(p);
  const sur = c.place.at(-1)?.sur ?? 14;
  return <Courbe titre="Notre place, journée après journée" points={c.place.map((x, k) => ({ label: `J${k + 1}`, v: x.v }))} inverse min={1} max={sur} format={(v) => (v === 1 ? '1re' : `${v}e`)} />;
}

export function CourbeMatchs({ p, quoi }: { p: Partie; quoi: 'affluence' | 'buvette' }) {
  const c = assurerCourbes(p);
  return (
    <Courbe titre={quoi === 'affluence' ? 'Affluence des matchs à domicile' : 'Recette de la buvette, jour de match'} forme="barres"
      points={c.match.map((x) => ({ label: jm(x.date), v: x[quoi], detail: p.pyramid.clubs[x.adversaire]?.short ?? '' }))}
      format={quoi === 'affluence' ? (v) => `${v} pers.` : eur} />
  );
}
