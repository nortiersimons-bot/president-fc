import { currentOccupancy, solarOf, type Career } from '@president-fc/engine';
import { thousands } from './format.ts';

/**
 * Plan du stade vu du dessus : quatre tribunes colorées selon le remplissage du dernier match à
 * domicile (ou de la moyenne de la saison), panneaux solaires sur les toits, chantier en cours.
 */
export function StadiumPlan({ career }: { career: Career }) {
  const club = career.world.clubs[career.clubId]!;
  const f = career.world.finance[career.clubId]!;
  const occ = currentOccupancy(career);
  const cap = club.stadiumCapacity;
  const lastHome = [...career.season.fixtures].reverse().find((x) => x.result && x.homeId === career.clubId && x.attendance);
  const fill = lastHome?.attendance ? lastHome.attendance / cap : occ.matches ? occ.fillPct / 100 : 0;
  const solar = solarOf(career);
  const works = (f.stadium?.projects ?? []).find((p) => p.phase === 'works');
  // Répartition des places : tribune principale et tribune d'en face plus grandes que les virages.
  const stands = [
    { id: 'main', label: 'Tribune principale', share: 0.32, x: 40, y: 196, w: 240, h: 34, fill: Math.min(1, fill * 0.95 + 0.04) },
    { id: 'opp', label: 'Tribune d’en face', share: 0.3, x: 40, y: 10, w: 240, h: 34, fill: Math.min(1, fill * 1.0) },
    { id: 'west', label: 'Virage ouest', share: 0.19, x: 6, y: 48, w: 30, h: 144, fill: Math.min(1, fill * 1.08) },
    { id: 'east', label: 'Virage est (visiteurs)', share: 0.19, x: 284, y: 48, w: 30, h: 144, fill: Math.min(1, fill * 0.85) },
  ];
  const color = (v: number) => (v === 0 ? 'var(--surface-3)' : v >= 0.9 ? 'var(--ok)' : v >= 0.7 ? 'var(--ok)' : v >= 0.5 ? 'var(--warn)' : 'var(--danger)');
  const solarOn = solar.status === 'running' || solar.status === 'works';
  const roofs = solarOn ? Math.max(1, Math.round(solar.panels / 400)) : 0;
  return (
    <figure className="stadium-plan" data-testid="stadium-plan">
      <svg viewBox="0 0 320 240" role="img" aria-label={`Plan du stade : ${thousands(cap)} places, remplissage ${Math.round(fill * 100)} %`}>
        <rect x="0" y="0" width="320" height="240" rx="14" fill="var(--sunken)" />
        {/* Pelouse */}
        <rect x="44" y="50" width="232" height="140" rx="4" fill="var(--pitch)" />
        {Array.from({ length: 8 }, (_, i) => <rect key={i} x={44 + i * 29} y="50" width="14.5" height="140" fill="var(--pitch-stripe)" />)}
        <g stroke="#dcfce7" strokeOpacity=".7" fill="none" strokeWidth="1.2">
          <rect x="50" y="56" width="220" height="128" />
          <line x1="160" y1="56" x2="160" y2="184" />
          <circle cx="160" cy="120" r="16" />
          <rect x="50" y="92" width="26" height="56" />
          <rect x="244" y="92" width="26" height="56" />
        </g>
        {/* Tribunes */}
        {stands.map((s) => {
          const hatched = works && (s.id === 'opp');
          return (
            <g key={s.id}>
              <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="4" fill={color(s.fill)} opacity={hatched ? 0.35 : 0.9}>
                <title>{s.label} : environ {thousands(Math.round(cap * s.share))} places, {Math.round(s.fill * 100)} % rempli</title>
              </rect>
              {hatched && <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="4" fill="url(#hatch)" />}
            </g>
          );
        })}
        {/* Loges dans la tribune principale */}
        {Array.from({ length: 6 }, (_, i) => <rect key={i} x={112 + i * 16} y="198" width="12" height="6" rx="1" fill="var(--brand)" opacity=".85" />)}
        {/* Panneaux solaires sur les toits */}
        {Array.from({ length: roofs }, (_, i) => {
          const r = [{ x: 60, y: 12 }, { x: 180, y: 12 }, { x: 60, y: 222 }, { x: 180, y: 222 }, { x: 8, y: 80 }][i % 5]!;
          return <g key={i} opacity={solar.status === 'works' ? 0.45 : 1}>{Array.from({ length: 6 }, (_, k) => <rect key={k} x={r.x + k * 13} y={r.y} width="11" height="6" fill="var(--info-bg)" stroke="var(--info)" strokeWidth=".6" />)}</g>;
        })}
        <defs>
          <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="8" fill="var(--brand)" opacity=".6" />
          </pattern>
        </defs>
      </svg>
      <figcaption className="plan-legend small">
        <span><i style={{ background: 'var(--ok)' }} />90 % et plus</span>
        <span><i style={{ background: 'var(--warn)' }} />50 à 70 %</span>
        <span><i style={{ background: 'var(--danger)' }} />moins de 50 %</span>
        {solarOn && <span><i style={{ background: '#1e3a8a' }} />panneaux solaires</span>}
        {works && <span><i style={{ background: '#e8b931' }} />chantier</span>}
        <span><i style={{ background: '#e8b931', borderRadius: 2 }} />loges</span>
      </figcaption>
      <p className="small center">{thousands(cap)} places · {lastHome?.attendance ? `${thousands(lastHome.attendance)} spectateurs au dernier match à domicile` : 'pas encore de match à domicile'}</p>
    </figure>
  );
}
