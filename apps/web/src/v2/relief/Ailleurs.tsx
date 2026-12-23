/** Dernière journée : notre place à cet instant, les buts des autres terrains, et le classement qui bouge. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { classementEnDirect, enjeuEnDirect, scoreAilleurs, type MatchJoue, type Partie } from '@president-fc/engine';

export function Ailleurs({ p, m, minute }: { p: Partie; m: MatchJoue; minute: number }) {
  const [ouvert, setOuvert] = useState(false), min = Math.floor(minute), t = useMemo(() => classementEnDirect(p, m, min), [m, min]), i = t.findIndex((x) => x.clubId === p.clubId), nous = t[i], nom = (id: string) => p.pyramid.clubs[id]?.short ?? id;
  const [flash, setFlash] = useState<string | null>(null), vu = useRef(min);
  useEffect(() => {
    const avant = vu.current; vu.current = min; if (min <= avant || min - avant > 5) return;
    for (const x of m.ailleurs ?? []) if (x.b.some((y) => y[0] > avant && y[0] <= min)) { const [a, b] = scoreAilleurs(x, min); setFlash(`But : ${nom(x.h)} ${a}-${b} ${nom(x.a)}`); }
  }, [min]);
  useEffect(() => { if (!flash) return; const h = setTimeout(() => setFlash(null), 3800); return () => clearTimeout(h); }, [flash]);
  if (!nous) return null;
  const de = Math.max(0, Math.min(t.length - 5, i - 2)), lignes = ouvert ? t : [];
  return (
    <div className={`ailleurs ${nous.zone === 'montée' ? 'haut' : nous.zone === 'descente' ? 'bas' : ''}`}>
      <button aria-expanded={ouvert} onClick={() => setOuvert((x) => !x)}><b>{nous.pos}<sup>{nous.pos === 1 ? 'er' : 'e'}</sup></b><span aria-live="polite">{flash ?? (minute >= 90 ? enjeuEnDirect(p, m, t).replace('À cet instant, vous êtes champions', 'Vous êtes champions').replace('À cet instant, vous montez.', 'Vous montez !').replace('À cet instant, vous êtes dans la zone rouge', 'Vous terminez dans la zone rouge').replace(/^La montée est à.*|^À égalité.*/, 'Si près de la montée…') : enjeuEnDirect(p, m, t))}</span><small>{ouvert ? 'Fermer' : 'Classement'}</small></button>
      {ouvert && <ol start={1} aria-label="Classement en direct" ref={(el) => { if (el && !el.dataset.vu) { el.dataset.vu = '1'; (el.children[de] as HTMLElement | undefined)?.scrollIntoView({ block: 'nearest' }); } }}>
        {lignes.map((x) => { const autre = m.ailleurs?.find((y) => y.h === x.clubId || y.a === x.clubId), s = autre ? scoreAilleurs(autre, min) : null, chez = autre?.h === x.clubId; return (
          <li key={x.clubId} className={`${x.clubId === p.clubId ? 'moi' : ''} ${x.zone === 'montée' ? 'up' : x.zone === 'descente' ? 'down' : ''}`}><i>{x.pos}</i><span>{nom(x.clubId)}</span><em aria-label={x.bouge > 0 ? `gagne ${x.bouge}` : x.bouge < 0 ? `perd ${-x.bouge}` : 'ne bouge pas'} className={x.bouge > 0 ? 'plus' : x.bouge < 0 ? 'moins' : ''}>{x.bouge > 0 ? `▲${x.bouge}` : x.bouge < 0 ? `▼${-x.bouge}` : ''}</em><small>{s ? (chez ? `${s[0]}-${s[1]}` : `${s[1]}-${s[0]}`) : ''}</small><strong>{x.points}</strong></li>
        ); })}
      </ol>}
    </div>
  );
}
