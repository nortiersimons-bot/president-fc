import { useEffect, useState } from 'react';
import type { Career, Fixture, MatchEvent } from '@president-fc/engine';
import { fixtureLabel } from '@president-fc/engine';
import { longDate } from './format.ts';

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

export function MatchReport({ career, fixture, onClose, live = false }: { career: Career; fixture: Fixture; onClose: () => void; live?: boolean }) {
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
    const shown = result.events.map((e, i) => ({ e, i })).filter(({ e }) => e.minute <= minute && e.type !== 'sub');
    const hg = shown.filter(({ e }) => e.type === 'goal' && e.side === 'home').length;
    const ag = shown.filter(({ e }) => e.type === 'goal' && e.side === 'away').length;
    const lines: { key: string; min: number; text: string; loge?: string | null; side?: string }[] = [{ key: 'ko', min: 1, text: `Coup d’envoi. Vous prenez place dans la tribune présidentielle.` }];
    for (const { e, i } of shown) {
      const club = world.clubs[side(e.side)]!.shortName;
      const text = e.type === 'goal' ? `BUT pour ${club} ! ${name(e.playerId)}${e.assistId ? `, servi par ${name(e.assistId)}` : ''}.`
        : e.type === 'yellow' ? `Carton jaune pour ${name(e.playerId)} (${club}).`
          : e.type === 'red' ? `Carton rouge pour ${name(e.playerId)} (${club})${e.type === 'red' && e.secondYellow ? ', deuxième jaune' : ''}.`
            : e.type === 'injury' ? `${name(e.playerId)} (${club}) se blesse.` : '';
      lines.push({ key: `e${i}`, min: e.minute, text, loge: logeReaction(e, side(e.side) === career.clubId, i), side: e.side });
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
          <div className="segmented small-seg" role="group" aria-label="Vitesse">
            {SPEEDS.map((s) => <button key={s.id} className={speed === s.id ? 'on' : ''} onClick={() => pickSpeed(s.id)}>{s.label}</button>)}
          </div>
          <ul className="tribune">
            {lines.map((l) => (
              <li key={l.key}>
                <span className="min">{l.min}’</span> {l.text}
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
        {result?.penalties && <p className="center muted">Tirs au but : {result.penalties.home} – {result.penalties.away}</p>}
        {result && !result.penalties && result.extraTime && <p className="center muted">Après prolongation</p>}
        {result && (
          <>
            <ul className="events">
              {result.events.filter((e) => e.type !== 'sub').map((e, i) => (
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
