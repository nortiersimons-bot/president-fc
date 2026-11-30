import { useEffect, useState } from 'react';
import type { Career, Fixture, MatchEvent } from '@president-fc/engine';
import { fixtureLabel } from '@president-fc/engine';
import { longDate } from './format.ts';
import { PostMatchReaction } from './postMatchScreens.tsx';
import type { PostMatchOption } from '@president-fc/engine';

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

interface Chance { minute: number; side: 'home' | 'away'; saved: boolean; playerId: string }

/** Occasions manquées, tirées des statistiques du match (tirs non cadrés, arrêts du gardien). */
function chancesOf(fixture: Fixture): Chance[] {
  const r = fixture.result!;
  const real = r.events.filter((e): e is Extract<MatchEvent, { type: 'shot' }> => e.type === 'shot');
  if (real.length) return real.map((e) => ({ minute: e.minute, side: e.side, saved: e.onTarget, playerId: e.playerId }));
  const end = r.extraTime ? 120 : 90;
  const taken = new Set(r.events.map((e) => e.minute));
  const out: Chance[] = [];
  for (const side of ['home', 'away'] as const) {
    const st = r.stats[side];
    const goals = side === 'home' ? r.homeGoals : r.awayGoals;
    const saves = Math.max(0, st.shotsOnTarget - goals);
    const wide = Math.max(0, st.shots - st.shotsOnTarget);
    const starters = r.lineups[side].starters.map((l) => l.playerId);
    const n = Math.min(saves + wide, 5);
    for (let k = 0; k < n; k++) {
      const h = hash(`${fixture.id}-${side}-${k}`);
      let m = 2 + (h % (end - 3));
      while (taken.has(m)) m = m >= end - 1 ? 2 : m + 1;
      taken.add(m);
      out.push({ minute: m, side, saved: k < Math.min(saves, n), playerId: starters[starters.length - 1 - ((h >>> 8) % Math.min(4, starters.length))] ?? starters[0]! });
    }
  }
  return out;
}

/** Terrain vu du dessus : le ballon se déplace vers l'équipe qui attaque, file au fond des filets sur un but. */
function LivePitch({ fixture, minute, homeColor, awayColor }: { fixture: Fixture; minute: number; homeColor: string; awayColor: string }) {
  const r = fixture.result!;
  const chances = chancesOf(fixture);
  const goal = r.events.find((e) => e.type === 'goal' && e.minute <= minute && e.minute >= minute - 1);
  const soon = [...r.events.filter((e) => e.type === 'goal').map((e) => ({ minute: e.minute, side: e.side })), ...chances].find((e) => e.minute > minute && e.minute <= minute + 2)
    ?? chances.find((c) => c.minute === minute);
  const h = hash(`${fixture.id}-${minute}`);
  const poss = r.stats.home.possession / 100;
  const attacking: 'home' | 'away' = goal ? goal.side : soon ? soon.side : (h % 1000) / 1000 < poss ? 'home' : 'away';
  // Le domicile attaque vers la droite.
  const depth = goal ? 1.02 : soon ? 0.82 : 0.45 + ((h >>> 10) % 30) / 100;
  const x = 160 + (attacking === 'home' ? 1 : -1) * depth * 140;
  const y = goal ? 80 : 30 + ((h >>> 4) % 100);
  return (
    <figure className="live-pitch" data-testid="live-pitch">
      <svg viewBox="0 0 320 160" role="img" aria-label="Terrain : position du ballon">
        <rect x="0" y="0" width="320" height="160" rx="6" className="lp-grass" />
        {Array.from({ length: 8 }, (_, i) => <rect key={i} x={10 + i * 37.5} y="10" width="18.75" height="140" className="lp-stripe" />)}
        <rect x="10" y="10" width="300" height="140" className="lp-line" />
        <line x1="160" y1="10" x2="160" y2="150" className="lp-line" />
        <circle cx="160" cy="80" r="20" className="lp-line" />
        <rect x="10" y="45" width="36" height="70" className="lp-line" />
        <rect x="274" y="45" width="36" height="70" className="lp-line" />
        <rect x="4" y="66" width="6" height="28" style={{ fill: homeColor }} />
        <rect x="310" y="66" width="6" height="28" style={{ fill: awayColor }} />
        <rect x="0" y="0" width="6" height="160" style={{ fill: homeColor, opacity: 0.6 }} />
        <rect x="314" y="0" width="6" height="160" style={{ fill: awayColor, opacity: 0.6 }} />
        <circle cx={x} cy={y} r="5" className="lp-ball" />
      </svg>
      {goal && <div className="lp-goal" key={`${goal.minute}-${goal.side}`}>BUT !</div>}
    </figure>
  );
}

/** Vitesse de la tribune : millisecondes par minute de jeu (0 : résultat direct). */
const SPEEDS = [
  { id: 'rapide', label: 'Rapide', ms: 90 },
  { id: 'normal', label: 'Normal', ms: 330 },
  { id: 'lent', label: 'Lent', ms: 800 },
  { id: 'direct', label: 'Résultat', ms: 0 },
] as const;
type SpeedId = (typeof SPEEDS)[number]['id'];
const SPEED_KEY = 'pfc-tribune-vitesse';

function savedSpeed(): SpeedId {
  try {
    const v = localStorage.getItem(SPEED_KEY);
    if (v && SPEEDS.some((s) => s.id === v)) return v as SpeedId;
  } catch { /* stockage indisponible */ }
  return 'rapide';
}

/** Réaction de la loge présidentielle à un événement (texte générique, aucun nom réel). */
function logeReaction(e: MatchEvent, mine: boolean, i: number): string | null {
  const pick = (list: string[]) => list[i % list.length]!;
  if (e.type === 'goal') return mine
    ? pick(['La loge se lève d’un bond, vos partenaires applaudissent.', 'Accolades dans la loge : le directeur général serre le poing.', 'Un sponsor vous tape sur l’épaule : « Voilà pourquoi on est là ! »'])
    : pick(['Silence dans la loge. Quelques regards vers vous.', 'Un invité soupire, le directeur sportif prend des notes.', 'La loge visiteuse exulte à quelques mètres.']);
  if (e.type === 'red') return mine ? 'Le directeur sportif secoue la tête : on finira à dix.' : 'Murmures satisfaits dans la loge : l’adversaire est réduit.';
  if (e.type === 'injury' && mine) return 'Le médecin du club descend vers le vestiaire.';
  return null;
}

export function MatchReport({ career, fixture, onClose, live = false, onReact }: { career: Career; fixture: Fixture; onClose: () => void; live?: boolean; onReact?: (fixtureId: string, optionId: PostMatchOption['id']) => string | undefined }) {
  const result = fixture.result;
  const { world } = career;
  const home = world.clubs[fixture.homeId]!;
  const away = world.clubs[fixture.awayId]!;
  const name = (id: string) => {
    const p = world.players[id];
    return p ? `${p.firstName.charAt(0)}. ${p.lastName}` : 'Joueur parti';
  };
  const end = result ? (result.extraTime ? 120 : 90) : 0;
  const [speed, setSpeed] = useState<SpeedId>(savedSpeed);
  const ms = SPEEDS.find((s) => s.id === speed)!.ms;
  const [minute, setMinute] = useState(live && result && ms > 0 ? 0 : end);
  useEffect(() => {
    if (minute >= end || ms === 0) return;
    const t = setTimeout(() => setMinute((m) => Math.min(end, m + 1)), ms);
    return () => clearTimeout(t);
  }, [minute, end, ms]);
  const pickSpeed = (id: SpeedId) => {
    setSpeed(id);
    if (id === 'direct') setMinute(end);
    try { localStorage.setItem(SPEED_KEY, id); } catch { /* stockage indisponible */ }
  };
  const running = !!result && minute < end;
  if (running && result) {
    const side = (s: 'home' | 'away') => (s === 'home' ? fixture.homeId : fixture.awayId);
    const shown = result.events.map((e, i) => ({ e, i })).filter(({ e }) => e.minute <= minute && e.type !== 'sub' && e.type !== 'shot');
    const hg = shown.filter(({ e }) => e.type === 'goal' && e.side === 'home').length;
    const ag = shown.filter(({ e }) => e.type === 'goal' && e.side === 'away').length;
    const lines: { key: string; min: number; text: string; loge?: string | null; side?: string }[] = [{ key: 'ko', min: 0, text: `Coup d’envoi. Vous prenez place dans la tribune présidentielle.` }];
    for (const { e, i } of shown) {
      const club = world.clubs[side(e.side)]!.shortName;
      const text = e.type === 'goal' ? `BUT pour ${club} ! ${name(e.playerId)}${e.assistId ? `, servi par ${name(e.assistId)}` : ''}.`
        : e.type === 'yellow' ? `Carton jaune pour ${name(e.playerId)} (${club}).`
          : e.type === 'red' ? `Carton rouge pour ${name(e.playerId)} (${club})${e.type === 'red' && e.secondYellow ? ', deuxième jaune' : ''}.`
            : e.type === 'injury' ? `${name(e.playerId)} (${club}) se blesse.` : '';
      lines.push({ key: `e${i}`, min: e.minute, text, loge: logeReaction(e, side(e.side) === career.clubId, i), side: e.side });
    }
    for (const ch of chancesOf(fixture).filter((x) => x.minute <= minute)) {
      const club = world.clubs[side(ch.side)]!.shortName;
      lines.push({ key: `c${ch.minute}${ch.side}`, min: ch.minute, text: ch.saved ? `Occasion pour ${club} : frappe de ${name(ch.playerId)}, le gardien s’interpose.` : `Occasion pour ${club} : ${name(ch.playerId)} tire à côté.`, side: ch.side });
    }
    if (minute >= 45) lines.push({ key: 'ht', min: 45, text: 'Mi-temps. Café dans la loge avec les partenaires.' });
    if (minute >= 90 && result.extraTime) lines.push({ key: 'et', min: 90, text: 'Prolongation.' });
    lines.sort((a, b) => b.min - a.min || b.key.localeCompare(a.key));
    return (
      <div className="sheet-backdrop" onClick={onClose}>
        <div className="sheet" role="dialog" aria-label="Tribune" data-testid="tribune" onClick={(e) => e.stopPropagation()}>
          <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
          <p className="muted small">Tribune présidentielle · {fixtureLabel(career, fixture)}</p>
          <div className="scoreboard">
            <span className={fixture.homeId === career.clubId ? 'mine' : ''}>{home.name}</span>
            <strong>{hg} – {ag}</strong>
            <span className={fixture.awayId === career.clubId ? 'mine' : ''}>{away.name}</span>
          </div>
          <p className="center"><span className="live-min">{minute}’</span></p>
          <LivePitch fixture={fixture} minute={minute} homeColor={home.colors?.[0] ?? '#3fb950'} awayColor={away.colors?.[0] ?? '#58a6ff'} />
          <div className="segmented small-seg" role="group" aria-label="Vitesse">
            {SPEEDS.map((s) => <button key={s.id} className={speed === s.id ? 'on' : ''} onClick={() => pickSpeed(s.id)}>{s.label}</button>)}
          </div>
          <ul className="tribune">
            {lines.map((l) => (
              <li key={l.key}>
                <span className="min">{l.min || 1}’</span> {l.text}
                {l.loge && <em className="loge">{l.loge}</em>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Rapport de match" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <p className="muted small">{fixtureLabel(career, fixture)} · {longDate(fixture.date)}</p>
        <div className="scoreboard">
          <span className={fixture.homeId === career.clubId ? 'mine' : ''}>{home.name}</span>
          <strong>{result ? `${result.homeGoals} – ${result.awayGoals}` : 'à jouer'}</strong>
          <span className={fixture.awayId === career.clubId ? 'mine' : ''}>{away.name}</span>
        </div>
        {result && onReact && <PostMatchReaction career={career} fixture={fixture} onReact={onReact} />}
        {result?.penalties && <p className="center muted">Tirs au but : {result.penalties.home} – {result.penalties.away}</p>}
        {result && !result.penalties && result.extraTime && <p className="center muted">Après prolongation</p>}
        {result && (
          <>
            <ul className="events">
              {result.events.filter((e) => e.type !== 'sub' && e.type !== 'shot').map((e, i) => (
                <li key={i} className={e.side}>
                  <span className="min">{e.minute}’</span>{' '}
                  {e.type === 'goal' && <>⚽ {name(e.playerId)}{e.assistId ? ` (passe : ${name(e.assistId)})` : ''}</>}
                  {e.type === 'yellow' && <>🟨 {name(e.playerId)}</>}
                  {e.type === 'red' && <>🟥 {name(e.playerId)}{e.secondYellow ? ' (2e jaune)' : ''}</>}
                  {e.type === 'injury' && <>🩹 {name(e.playerId)}, environ {e.days} jours</>}
                </li>
              ))}
            </ul>
            <table className="stats">
              <tbody>
                <tr><td>{result.stats.home.shots}</td><th>Tirs</th><td>{result.stats.away.shots}</td></tr>
                <tr><td>{result.stats.home.shotsOnTarget}</td><th>Cadrés</th><td>{result.stats.away.shotsOnTarget}</td></tr>
                <tr><td>{result.stats.home.xg.toFixed(2)}</td><th>Buts attendus (xG)</th><td>{result.stats.away.xg.toFixed(2)}</td></tr>
                <tr><td>{result.stats.home.possession} %</td><th>Possession</th><td>{result.stats.away.possession} %</td></tr>
              </tbody>
            </table>
            <h3>Titulaires</h3>
            <div className="lineups">
              {(['home', 'away'] as const).map((side) => (
                <ul key={side}>
                  {result.lineups[side].starters.map((l) => {
                    const line = result.players.find((x) => x.playerId === l.playerId);
                    return (
                      <li key={l.playerId}>
                        {name(l.playerId)} {line && <span className="muted">{line.rating.toFixed(1)}</span>}
                      </li>
                    );
                  })}
                </ul>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
