/** La Belgique des clubs : on touche une province, elle s'agrandit, on touche un club et on le reprend. */
import { useMemo, useRef, useState } from 'react';
import { LEVEL_LABELS, LEVEL_STRENGTH, PROVINCE_NAMES, type createPyramid, type Province, type PyramidClub, type PyramidSeries } from '@president-fc/engine';
import { POSITIONS_CLUBS } from './relief/lieux2026.ts';
import { Crest, Stars } from './ui.tsx';

type Pyramide = ReturnType<typeof createPyramid>;
interface Point { c: PyramidClub; s: PyramidSeries; x: number; y: number }

const L = 360, H = 300;
const X = (lon: number) => ((lon - 2.5) / 3.95) * (L - 20) + 10;
const Y = (lat: number) => ((51.52 - lat) / 2.04) * (H - 20) + 10;
const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const COURT: Record<Province, string> = { ANT: 'Anvers', LIM: 'Limbourg', OVL: 'Fl. orientale', WVL: 'Fl. occidentale', VBR: 'Brabant fl.', LG: 'Liège', HT: 'Hainaut', NA: 'Namur', LX: 'Luxembourg', BW: 'Brabant w.' };

/** Où écrire le nom de chaque province, sans que deux noms se touchent. */
const NOM: Record<Province, [number, number]> = { ANT: [51.27, 4.75], LIM: [51.03, 5.42], OVL: [51.12, 3.8], WVL: [50.98, 3.02], VBR: [50.9, 4.72], LG: [50.55, 5.75], HT: [50.5, 3.95], NA: [50.28, 4.85], LX: [49.95, 5.5], BW: [50.68, 4.55] };

export default function CarteDepart({ pyramid, level, province, onProvince, onChoisir }: {
  pyramid: Pyramide; level: number; province: Province | null; onProvince: (p: Province | null) => void; onChoisir: (c: PyramidClub, s: PyramidSeries) => void;
}) {
  const [sel, setSel] = useState<string | null>(null), [mot, setMot] = useState(''), svg = useRef<SVGSVGElement>(null);
  const points = useMemo(() => {
    const l: Point[] = [], pris = new Map<string, number>();
    for (const s of Object.values(pyramid.series)) for (const id of s.clubIds) {
      const c = pyramid.clubs[id]!, pos = c.lat != null && c.lon != null ? [c.lat, c.lon] : POSITIONS_CLUBS[id];
      if (!pos || c.reserveOf || c.u23) continue;
      // Deux clubs du même village se posent côte à côte.
      const cle = `${pos[0]!.toFixed(2)},${pos[1]!.toFixed(2)}`, n = pris.get(cle) ?? 0; pris.set(cle, n + 1);
      l.push({ c, s, x: X(pos[1]!) + (n ? Math.cos(n * 2.4) * 1.6 : 0), y: Y(pos[0]!) + (n ? Math.sin(n * 2.4) * 1.6 : 0) });
    }
    return l;
  }, [pyramid]);
  const provinces = useMemo(() => (Object.keys(PROVINCE_NAMES) as Province[]).map((id) => {
    const l = points.filter((q) => q.s.province === id), tri = (f: (q: Point) => number) => l.map(f).sort((a, b) => a - b), xs = tri((q) => q.x), ys = tri((q) => q.y), n = l.length;
    return { id, x0: xs[0] ?? 0, x1: xs[n - 1] ?? L, y0: ys[0] ?? 0, y1: ys[n - 1] ?? H };
  }), [points]);
  const zone = provinces.find((q) => q.id === province);
  let vb = [0, 0, L, H];
  if (zone) {
    const w = Math.max(zone.x1 - zone.x0 + 20, (zone.y1 - zone.y0 + 20) * (L / H)), h = w * (H / L);
    vb = [(zone.x0 + zone.x1 - w) / 2, (zone.y0 + zone.y1 - h) / 2, w, h];
  }
  const e = vb[2]! / L;
  const jouables = points.filter((q) => q.s.level === level && (!province || q.s.province === province || level < 6 && q.c.province === province));
  const choisi = points.find((q) => q.c.id === sel && (!province || jouables.includes(q)));
  const trouves = useMemo(() => {
    const m = sansAccent(mot.trim()); if (m.length < 2) return [];
    const note = (q: Point) => Number(sansAccent(q.c.short).startsWith(m)) * 2 + Number(sansAccent(q.c.name).startsWith(m));
    return Object.values(pyramid.series).flatMap((s) => s.clubIds.map((id) => ({ c: pyramid.clubs[id]!, s, x: 0, y: 0 })))
      .filter((q) => !q.c.reserveOf && !q.c.u23 && sansAccent(`${q.c.name} ${q.c.short}`).includes(m)).sort((a, b) => note(b) - note(a) || a.c.name.localeCompare(b.c.name)).slice(0, 7);
  }, [pyramid, mot]);
  const chemin = (l: Point[]) => l.map((q) => `M${q.x.toFixed(1)} ${q.y.toFixed(1)}h0`).join('');
  const toucher = (ev: React.MouseEvent) => {
    const b = svg.current!.getBoundingClientRect(), x = vb[0]! + ((ev.clientX - b.left) / b.width) * vb[2]!, y = vb[1]! + ((ev.clientY - b.top) / b.height) * vb[3]!;
    const pres = (l: Point[]) => l.reduce<Point | null>((m, q) => (!m || Math.hypot(q.x - x, q.y - y) < Math.hypot(m.x - x, m.y - y) ? q : m), null);
    if (!province) { const q = pres(points.filter((k) => k.s.province)); if (q) { onProvince(q.s.province!); setSel(null); } return; }
    const q = pres(jouables); setSel(q ? q.c.id : null);
  };
  return (
    <div className="depart-carte">
      <div className="enfance">
        <div className="champ">
          <input type="text" value={mot} onChange={(ev) => setMot(ev.target.value)} placeholder="Chercher un club ou un village" aria-label="Chercher un club ou un village" />
          {mot && <button type="button" aria-label="Effacer" onClick={() => setMot('')}>✕</button>}
        </div>
        {trouves.length > 0 && <ul>{trouves.map((q) => <li key={q.c.id}><button type="button" onClick={() => { setMot(''); onChoisir(q.c, q.s); }}><Crest colors={q.c.colors} name={q.c.short} size={28} /><span>{q.c.name}<small>{q.s.name}</small></span></button></li>)}</ul>}
        {mot.trim().length >= 2 && !trouves.length && <p className="v2-muted">Aucun club de ce nom.</p>}
      </div>
      <div className="depart-titre">
        <strong>{province ? PROVINCE_NAMES[province] : 'Touchez une province'}</strong>
        {province && <button type="button" className="v2-ghost" onClick={() => { onProvince(null); setSel(null); }}>Toute la Belgique</button>}
      </div>
      <svg ref={svg} viewBox={vb.map((v) => v.toFixed(1)).join(' ')} role="img" aria-label={province ? `Clubs de ${LEVEL_LABELS[level]}, ${PROVINCE_NAMES[province]}` : 'Carte des clubs de Belgique'} onClick={toucher}>
        {provinces.map((z, k) => <path key={z.id} className={`terre t${k % 5}${province && province !== z.id ? ' loin' : ''}`} strokeWidth={19} d={chemin(points.filter((q) => q.s.province === z.id))} />)}
        <path className="clubs" strokeWidth={2.4 * e} d={chemin(points)} />
        <path className="niveau" strokeWidth={(province ? 8 : 4.4) * e} d={chemin(jouables)} />
        {!province && provinces.map((z) => <text key={z.id} x={X(NOM[z.id][1])} y={Y(NOM[z.id][0])} fontSize={10.5}>{COURT[z.id]}</text>)}
        {province && jouables.length <= 18 && jouables.filter((q) => q !== choisi).map((q) => <text key={q.c.id} x={q.x} y={q.y - 6 * e} fontSize={7.5 * e} className="nom">{q.c.short}</text>)}
        {province && choisi && <><circle cx={choisi.x} cy={choisi.y} r={8 * e} strokeWidth={2.4 * e} className="vise" /><text x={choisi.x} y={choisi.y - 11 * e} fontSize={13 * e} className="nom vise">{choisi.c.short}</text></>}
      </svg>
      {province && !choisi && <p className="v2-muted">{jouables.length ? 'Touchez un point : c’est un club à reprendre.' : 'Aucun club de ce niveau ici.'}</p>}
      {province && choisi && (
        <div className="depart-club">
          <Crest colors={choisi.c.colors} name={choisi.c.short} size={40} />
          <div><strong>{choisi.c.name}</strong><small>{choisi.s.name}</small><Stars value={3 + (choisi.c.strength - (LEVEL_STRENGTH[level] ?? 7)) * 2.2} /></div>
          <button type="button" className="v2-primary" onClick={() => onChoisir(choisi.c, choisi.s)}>Reprendre</button>
        </div>
      )}
    </div>
  );
}
