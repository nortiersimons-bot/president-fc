import type { Career, Fixture } from '@president-fc/engine';
import { fixtureLabel } from '@president-fc/engine';
import { longDate } from './format.ts';

export function MatchReport({ career, fixture, onClose }: { career: Career; fixture: Fixture; onClose: () => void }) {
  const result = fixture.result;
  const { world } = career;
  const home = world.clubs[fixture.homeId]!;
  const away = world.clubs[fixture.awayId]!;
  const name = (id: string) => {
    const p = world.players[id];
    return p ? `${p.firstName.charAt(0)}. ${p.lastName}` : 'Joueur parti';
  };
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
