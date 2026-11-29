import { useState } from 'react';
import {
  BELGIAN_SPEC_DIVISIONS,
  ENGINE_VERSION,
  createSeason,
  generateWorld,
  simulateWholeSeason,
  standingsFor,
  type MatchResult,
  type SeasonState,
  type StandingRow,
  type World,
} from '@president-fc/engine';

interface Demo {
  world: World;
  season: SeasonState;
  tables: { name: string; rows: StandingRow[] }[];
  ms: number;
}

function runDemo(seed: string): Demo {
  const t0 = performance.now();
  const world = generateWorld({ seed, seasonYear: 2026, divisions: BELGIAN_SPEC_DIVISIONS });
  const season = createSeason(world);
  simulateWholeSeason(world, season);
  const tables = season.competitions.map((c) => ({ name: c.name, rows: standingsFor(season, c.id) }));
  return { world, season, tables, ms: Math.round(performance.now() - t0) };
}

export function App() {
  const [demo, setDemo] = useState<Demo | null>(null);
  const [busy, setBusy] = useState(false);
  const [openMatch, setOpenMatch] = useState<string | null>(null);

  const start = () => {
    setBusy(true);
    setOpenMatch(null);
    // Laisse le temps d'afficher l'état « en cours » avant le calcul.
    setTimeout(() => {
      setDemo(runDemo(`demo-${Date.now()}`));
      setBusy(false);
    }, 30);
  };

  return (
    <main className="shell">
      <header>
        <h1>Président FC</h1>
        <p className="tagline">Le joueur dirige le club. Le staff le fait fonctionner.</p>
      </header>

      <section className="card">
        <h2>Aperçu du moteur (jalon 1)</h2>
        <p>
          Ce n’est pas encore une partie : il n’y a ni carrière, ni sauvegarde. Ce bouton génère un
          univers fictif d’inspiration belge (D1 de 18 clubs, D2 de 16) et simule une saison entière
          avec le vrai moteur de match.
        </p>
        <button className="primary" onClick={start} disabled={busy}>
          {busy ? 'Simulation en cours…' : demo ? 'Simuler une autre saison' : 'Simuler une saison'}
        </button>
        {demo && <p className="muted">{demo.season.fixtures.length} matchs simulés en {demo.ms} ms.</p>}
      </section>

      {demo &&
        demo.tables.map((t, ti) => (
          <section className="card" key={t.name}>
            <h2>{t.name} {demo.season.year}-{String(demo.season.year + 1).slice(2)}</h2>
            <table className="standings">
              <thead>
                <tr><th>#</th><th className="club">Club</th><th>J</th><th>Diff.</th><th>Pts</th></tr>
              </thead>
              <tbody>
                {t.rows.map((r, i) => (
                  <tr key={r.clubId} className={ti === 0 && i >= t.rows.length - 2 ? 'down' : ti === 1 && i < 2 ? 'up' : ''}>
                    <td>{i + 1}</td>
                    <td className="club">{demo.world.clubs[r.clubId]!.name}</td>
                    <td>{r.played}</td>
                    <td>{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
                    <td><strong>{r.points}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ti === 0 && <p className="muted">Les deux derniers descendent en D2.</p>}
          </section>
        ))}

      {demo && (
        <section className="card">
          <h2>Dernière journée de D1</h2>
          {lastRound(demo).map((f) => (
            <div key={f.id}>
              <button className="match" onClick={() => setOpenMatch(openMatch === f.id ? null : f.id)}>
                <span>{demo.world.clubs[f.homeId]!.shortName}</span>
                <strong>{f.result!.homeGoals} – {f.result!.awayGoals}</strong>
                <span>{demo.world.clubs[f.awayId]!.shortName}</span>
              </button>
              {openMatch === f.id && <MatchReport demo={demo} result={f.result!} />}
            </div>
          ))}
        </section>
      )}

      <footer>Moteur {ENGINE_VERSION}</footer>
    </main>
  );
}

function lastRound(demo: Demo) {
  const d1 = demo.season.fixtures.filter((f) => f.competitionId === demo.season.competitions[0]!.id);
  const max = Math.max(...d1.map((f) => f.round));
  return d1.filter((f) => f.round === max);
}

function MatchReport({ demo, result }: { demo: Demo; result: MatchResult }) {
  const name = (id: string) => {
    const p = demo.world.players[id]!;
    return `${p.firstName.charAt(0)}. ${p.lastName}`;
  };
  const { home, away } = result.stats;
  return (
    <div className="report">
      <ul>
        {result.events.filter((e) => e.type !== 'sub').map((e, i) => (
          <li key={i} className={e.side}>
            <span className="min">{e.minute}’</span>{' '}
            {e.type === 'goal' && <>⚽ {name(e.playerId)}{e.assistId ? ` (passe : ${name(e.assistId)})` : ''}</>}
            {e.type === 'yellow' && <>🟨 {name(e.playerId)}</>}
            {e.type === 'red' && <>🟥 {name(e.playerId)}{e.secondYellow ? ' (2e jaune)' : ''}</>}
            {e.type === 'injury' && <>🩹 {name(e.playerId)}, {e.days} jours</>}
          </li>
        ))}
      </ul>
      <table className="stats">
        <tbody>
          <tr><td>{home.shots}</td><th>Tirs</th><td>{away.shots}</td></tr>
          <tr><td>{home.shotsOnTarget}</td><th>Cadrés</th><td>{away.shotsOnTarget}</td></tr>
          <tr><td>{home.xg.toFixed(2)}</td><th>xG</th><td>{away.xg.toFixed(2)}</td></tr>
          <tr><td>{home.possession} %</td><th>Possession</th><td>{away.possession} %</td></tr>
        </tbody>
      </table>
    </div>
  );
}
