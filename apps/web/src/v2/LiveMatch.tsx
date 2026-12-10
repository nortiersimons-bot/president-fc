/**
 * Match en direct, vu d'en haut en 2D : les joueurs, le ballon, le chrono, les buts et les cartons.
 * Le match est déjà calculé par le moteur ; le direct le raconte minute par minute (on peut accélérer ou sauter).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { FORMATIONS, MI_TEMPS, type CauserieMiTemps, type MatchJoue, type Partie } from '@president-fc/engine';
import { contrast } from './ui.tsx';
import { animationsReduites } from './reglages.ts';
import { commentaires, tempsForts } from './commentaire.ts';
import { clameur, occasion, reglerSon, sifflet, sonActif } from './son.ts';

/** Places de base (en % du terrain, l'équipe attaque vers le haut) dans l'ordre des postes de la formation. */
const BASE: Record<string, [number, number][]> = {
  '4-4-2': [[50, 94], [15, 74], [38, 78], [62, 78], [85, 74], [15, 52], [38, 55], [62, 55], [85, 52], [40, 32], [60, 32]],
  '4-3-3': [[50, 94], [15, 74], [38, 78], [62, 78], [85, 74], [50, 62], [32, 50], [68, 50], [18, 32], [50, 28], [82, 32]],
  '4-5-1': [[50, 94], [15, 74], [38, 78], [62, 78], [85, 74], [12, 50], [50, 64], [33, 54], [66, 44], [88, 50], [50, 28]],
};

function rgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function proches(a: string, b: string): boolean {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110;
}
/** Tenue de l'équipe visiteuse : la deuxième couleur, ou une tenue neutre si elle se confond avec celle de l'hôte. */
export function tenues(h: [string, string], a: [string, string]): { home: [string, string]; away: [string, string] } {
  if (!proches(h[0], a[0])) return { home: h, away: a };
  if (!proches(h[0], a[1])) return { home: h, away: [a[1], a[0]] };
  const neutre = proches(h[0], '#f4f4f4') ? '#1d2733' : '#f4f4f4';
  return { home: h, away: [neutre, a[0]] };
}

const L = 105, W = 68; // dimensions du terrain (m)
const VITESSES = [1, 2, 4] as const;

export function LiveMatch({ p, m: m0, onFin, miTemps }: { p: Partie; m: MatchJoue; onFin: (m: MatchJoue) => void; miTemps?: (c: CauserieMiTemps) => MatchJoue }) {
  const [m, setM] = useState(m0);
  const [consigne, setConsigne] = useState<CauserieMiTemps | null>(null);
  const attente = !!miTemps && !consigne;
  const r = m.result;
  const home = p.pyramid.clubs[m.homeId]!;
  const away = p.pyramid.clubs[m.awayId]!;
  const kit = tenues(home.colors, away.colors);
  const [minute, setMinute] = useState(0);
  const [vitesse, setVitesse] = useState<(typeof VITESSES)[number]>(1);
  const [pause, setPause] = useState(false);
  const t0 = useRef<number | null>(null);
  const last = useRef(0);
  const fin = 90 + (r.extraTime ? 30 : 0);
  const forts = useMemo(() => tempsForts(r.events), [r]);
  const [revoir, setRevoir] = useState<number | null>(null);
  const cible = revoir !== null ? forts[revoir] : undefined;
  const butee = cible ? Math.min(fin, cible.minute + 1.5) : attente ? 45 : fin;
  const reduit = animationsReduites();
  const [son, setSon] = useState(sonActif());
  const nomCourt = (id: string) => { const j = p.players[id]; return j ? `${j.firstName[0]}. ${j.lastName}` : ''; };
  const lignes = useMemo(() => commentaires(r.events, r.pressure, nomCourt, { home: home.short, away: away.short }, fin), [r]);
  const nous: 'home' | 'away' = m.homeId === p.clubId ? 'home' : 'away';

  // Sons : sifflets et réactions du public quand le chrono passe sur un fait (pas pendant les temps forts rejoués).
  const vu = useRef(0);
  const finSifflee = useRef(false);
  useEffect(() => {
    const avant = vu.current;
    vu.current = minute;
    if (minute <= avant || minute - avant > 5) {
      if (revoir === null && minute >= fin && avant < fin && avant > 0 && !finSifflee.current) { finSifflee.current = true; sifflet(3); }
      return;
    }
    if (revoir === null) {
      if (avant === 0 && minute > 0) sifflet(1);
      if (avant < 45 && minute >= 45) sifflet(2);
      if (avant < fin && minute >= fin && !finSifflee.current) { finSifflee.current = true; sifflet(3); }
    }
    for (const e of r.events) {
      if (e.minute <= avant || e.minute > minute) continue;
      if (e.type === 'goal') clameur(e.side === nous);
      else if (e.type === 'shot' && e.xg >= 0.3) occasion();
      else if (e.type === 'red') sifflet(1);
    }
  }, [minute]);

  // Temps forts : on rejoue chaque moment, puis on passe au suivant.
  useEffect(() => {
    if (revoir === null || !cible || minute < butee) return;
    const t = setTimeout(() => {
      const suivant = revoir + 1;
      if (suivant < forts.length) { setRevoir(suivant); setMinute(Math.max(0, forts[suivant]!.minute - 2.5)); }
      else { setRevoir(null); setMinute(fin); }
    }, 1400);
    return () => clearTimeout(t);
  }, [revoir, minute >= butee]);
  const lancerRevoir = () => { if (!forts.length) return; setPause(false); setVitesse(1); setRevoir(0); setMinute(Math.max(0, forts[0]!.minute - 2.5)); };

  useEffect(() => {
    if (pause || minute >= butee) return;
    let raf = 0;
    const step = (t: number) => {
      if (t0.current === null) t0.current = t;
      const dt = (t - (last.current || t)) / 1000;
      last.current = t;
      // 90 minutes en 45 secondes à vitesse 1.
      setMinute((x) => Math.min(butee, x + dt * 2 * vitesse));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); last.current = 0; };
  }, [pause, vitesse, butee, minute >= butee]);

  const passes = r.events.filter((e) => e.minute <= minute);
  const score = { h: passes.filter((e) => e.type === 'goal' && e.side === 'home').length, a: passes.filter((e) => e.type === 'goal' && e.side === 'away').length };
  const dernierBut = [...passes].reverse().find((e) => e.type === 'goal');
  const celebre = dernierBut && minute - dernierBut.minute < 3 ? dernierBut : null;
  const expulses = new Set(passes.filter((e) => e.type === 'red').map((e) => (e as { playerId: string }).playerId));
  const sortis = new Set(passes.flatMap((e) => (e.type === 'sub' ? [e.offId] : [])));
  const entres = new Map(passes.flatMap((e) => (e.type === 'sub' ? [[e.offId, e.onId] as const] : [])));

  // Domination : part du danger créé par l'équipe à domicile dans la tranche en cours.
  const seg = Math.min((r.pressure?.length ?? 1) - 1, Math.floor(minute / 5));
  const dom = r.pressure?.[Math.max(0, seg)] ?? 0.5;
  const tt = minute * 1.7;
  // Le ballon : il penche vers le camp de l'équipe qui domine, file au but sur un but.
  let bx = L / 2 + (dom - 0.5) * 60 + Math.sin(tt * 1.3) * 14 + Math.sin(tt * 0.37) * 8;
  let by = W / 2 + Math.sin(tt * 0.9 + 1) * 20 + Math.cos(tt * 0.41) * 6;
  if (celebre) {
    bx = celebre.side === 'home' ? L - 1 : 1;
    by = W / 2;
  }
  bx = Math.max(2, Math.min(L - 2, bx));
  by = Math.max(2, Math.min(W - 2, by));

  const joueurs = useMemo(() => {
    const out: { id: string; side: 'home' | 'away'; bx: number; by: number; num: number }[] = [];
    (['home', 'away'] as const).forEach((side) => {
      const lu = r.lineups[side];
      const base = BASE[lu.formation] ?? BASE['4-4-2']!;
      lu.starters.forEach((s, i) => {
        const [px, py] = base[i] ?? [50, 50];
        // Passage en coordonnées du terrain horizontal : domicile attaque vers la droite.
        const x = side === 'home' ? ((100 - py) / 100) * L * 0.92 + 2 : L - (((100 - py) / 100) * L * 0.92 + 2);
        const y = side === 'home' ? (px / 100) * W : W - (px / 100) * W;
        out.push({ id: s.playerId, side, bx: x, by: y, num: i + 1 });
      });
    });
    return out;
  }, [r]);
  void FORMATIONS;

  const fil = revoir !== null && cible ? lignes.filter((l) => l.minute === cible.minute && l.type === cible.type) : lignes.filter((l) => l.minute <= minute).reverse().slice(0, 6);
  const tirs = (side: 'home' | 'away') => passes.filter((e) => (e.type === 'goal' || e.type === 'shot') && e.side === side);
  const cadres = (side: 'home' | 'away') => tirs(side).filter((e) => e.type === 'goal' || (e.type === 'shot' && e.onTarget)).length;
  const tranches = r.pressure?.slice(0, Math.max(1, Math.floor(minute / 5) + 1)) ?? [];
  const posDom = tranches.length ? Math.round((tranches.reduce((a, b) => a + b, 0) / tranches.length) * 100) : 50;
  const termine = minute >= fin && revoir === null;
  const auVestiaire = attente && minute >= 45;
  const choisir = (c: CauserieMiTemps) => { setConsigne(c); if (miTemps) setM(miTemps(c)); };

  return (
    <div className="v2-modal v2-live-wrap" role="dialog" aria-modal="true" aria-label="Match en direct">
      <div className="v2-live">
        <div className="v2-live-score">
          <span className="t" style={{ background: kit.home[0], color: contrast(kit.home[0]) }}>{home.short}</span>
          <span className="s" aria-live="polite">{score.h} – {score.a}</span>
          <span className="t" style={{ background: kit.away[0], color: contrast(kit.away[0]) }}>{away.short}</span>
          <span className="clock">{termine ? 'Fin' : auVestiaire ? 'Mi-temps' : `${Math.floor(minute)}'`}</span>
        </div>
        <svg viewBox={`-3 -3 ${L + 6} ${W + 6}`} className="v2-live-pitch" role="img" aria-label="Terrain">
          {Array.from({ length: 10 }, (_, i) => <rect key={i} x={(i * L) / 10} y={0} width={L / 10} height={W} fill={i % 2 ? 'var(--pitch)' : 'var(--pitch-stripe)'} />)}
          <g fill="none" stroke="rgb(255 255 255 / .55)" strokeWidth=".4">
            <rect x={0} y={0} width={L} height={W} />
            <line x1={L / 2} y1={0} x2={L / 2} y2={W} />
            <circle cx={L / 2} cy={W / 2} r={9.15} />
            <rect x={0} y={W / 2 - 20.15} width={16.5} height={40.3} />
            <rect x={L - 16.5} y={W / 2 - 20.15} width={16.5} height={40.3} />
            <rect x={0} y={W / 2 - 9.16} width={5.5} height={18.32} />
            <rect x={L - 5.5} y={W / 2 - 9.16} width={5.5} height={18.32} />
            <rect x={-2} y={W / 2 - 3.66} width={2} height={7.32} />
            <rect x={L} y={W / 2 - 3.66} width={2} height={7.32} />
          </g>
          {joueurs.map((j, i) => {
            const remplacant = entres.get(j.id);
            if (expulses.has(j.id) || (sortis.has(j.id) && !remplacant)) return null;
            const c = kit[j.side];
            const k = i * 0.7;
            const pousse = (j.side === 'home' ? dom - 0.5 : 0.5 - dom) * 16;
            const versBallon = reduit ? 0 : 0.12;
            const x = j.bx + pousse * (j.side === 'home' ? 1 : -1) + (bx - j.bx) * versBallon + (reduit ? 0 : Math.sin(tt * 0.8 + k) * 2.5);
            const y = j.by + (by - j.by) * versBallon + (reduit ? 0 : Math.cos(tt * 0.7 + k) * 2.5);
            return (
              <g key={j.id} transform={`translate(${Math.max(1, Math.min(L - 1, x))} ${Math.max(1, Math.min(W - 1, y))})`}>
                <circle r={1.9} fill={c[0]} stroke={c[1]} strokeWidth=".6" />
                <text y={0.75} textAnchor="middle" fontSize="2" fontWeight="800" fill={contrast(c[0])}>{j.num}</text>
              </g>
            );
          })}
          <circle cx={bx} cy={by} r={1} fill="#fff" stroke="#111" strokeWidth=".25" />
          {celebre && <text x={L / 2} y={W / 2 + 3} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff" stroke="#000" strokeWidth=".3" className="v2-but">BUT !</text>}
        </svg>
        <div className="v2-live-bar" aria-hidden="true"><i style={{ width: `${(minute / fin) * 100}%` }} /></div>
        <dl className="v2-live-stats">
          <div><dd>{tirs('home').length} ({cadres('home')})</dd><dt>Tirs (cadrés)</dt><dd>{tirs('away').length} ({cadres('away')})</dd></div>
          <div><dd>{posDom} %</dd><dt>Domination</dt><dd>{100 - posDom} %</dd></div>
        </dl>
        {revoir !== null && <p className="v2-live-tf" aria-live="polite">Temps fort {revoir + 1} sur {forts.length}</p>}
        <ul className="v2-live-fil" aria-live="polite">
          {fil.map((l, i) => (
            <li key={`${l.minute}-${i}`} className={`${l.side}${l.fort ? ' fort' : ''}${l.type === 'ambiance' ? ' amb' : ''}`}>
              <span className="mn">{l.minute}'</span>
              {l.fort ? <strong>{l.texte}</strong> : <span>{l.texte}</span>}
            </li>
          ))}
        </ul>
        {auVestiaire && (
          <div className="v2-mitemps" role="group" aria-label="Mi-temps">
            <strong>Mi-temps : que dites-vous au vestiaire ?</strong>
            <div className="v2-choice">
              {(Object.keys(MI_TEMPS) as CauserieMiTemps[]).map((c) => (
                <button key={c} onClick={() => choisir(c)}><strong>{MI_TEMPS[c].nom}</strong><small>{MI_TEMPS[c].texte}</small></button>
              ))}
            </div>
          </div>
        )}
        <div className="v2-actions">
          {!termine && !auVestiaire && (
            <>
              <button className="v2-ghost" onClick={() => setPause((x) => !x)}>{pause ? 'Reprendre' : 'Pause'}</button>
              <div className="v2-seg" role="radiogroup" aria-label="Vitesse">
                {VITESSES.map((v) => <button key={v} role="radio" aria-checked={vitesse === v} className={vitesse === v ? 'on' : ''} onClick={() => setVitesse(v)}>×{v}</button>)}
              </div>
            </>
          )}
          <button className="v2-ghost" aria-pressed={son} onClick={() => { reglerSon(!son); setSon(!son); }} aria-label={son ? 'Couper le son' : 'Activer le son'}>{son ? '🔊' : '🔇'}</button>
          {termine && forts.length > 0 && <button className="v2-ghost" onClick={lancerRevoir}>Revoir les temps forts</button>}
          {revoir !== null && <button className="v2-ghost" onClick={() => { setRevoir(null); setMinute(fin); }}>Passer</button>}
          {!auVestiaire && revoir === null && <button className="v2-primary" onClick={() => (termine ? onFin(m) : setMinute(butee))}>{termine ? 'Voir la feuille de match' : attente ? 'Aller à la mi-temps' : 'Aller au résultat'}</button>}
        </div>
      </div>
    </div>
  );
}
