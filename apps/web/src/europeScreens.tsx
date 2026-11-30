import { useState } from 'react';
import { COMP_NAME, STAGE_NAME, leagueTable, liveHomeStanding, type Career, type EuroComp, type EuroMatch, type EuropeState } from '@president-fc/engine';
import { Fine } from './ui.tsx';

const COMPS: EuroComp[] = ['UCL', 'UEL', 'UECL'];
const SHORT: Record<EuroComp, string> = { UCL: 'C1', UEL: 'C3', UECL: 'C4' };
const meur = (e: number) => `${(e / 1e6).toFixed(1).replace('.', ',')} M€`;
const day = (d: string) => d.split('-').reverse().join('/');

function score(m: EuroMatch): string {
  if (!m.result) return '–';
  const r = m.result;
  return `${r.home}-${r.away}${r.penalties ? ` (t.a.b. ${r.penalties.home}-${r.penalties.away})` : r.extraTime ? ' a.p.' : ''}`;
}

/** Coupes d'Europe : parcours des clubs belges, phase de ligue et phase finale de chaque compétition. */
export function EuropeView({ career }: { career: Career }) {
  const eu = career.season.europe as EuropeState;
  const mine = eu.runs.find((r) => r.clubId === career.clubId);
  const [comp, setComp] = useState<EuroComp>(mine?.comp ?? 'UCL');
  const name = (id: string) => eu.teams[id]?.name ?? id;
  const cs = eu.comps[comp];
  const table = cs.leagueDrawn ? leagueTable(eu, comp) : [];
  const ko = eu.matches.filter((m) => m.comp === comp && !['league', 'Q2', 'Q3', 'PO'].includes(m.stage));
  const myMatches = mine ? eu.matches.filter((m) => m.homeId === career.clubId || m.awayId === career.clubId).sort((a, b) => a.date.localeCompare(b.date)) : [];
  const top = 8;
  return (
    <>
      <section className="card">
        <h2>Clubs {career.world.country === 'FRA' ? 'français' : 'belges'} en Europe {eu.year}-{String(eu.year + 1).slice(2)}</h2>
        <ul className="list">
          {eu.runs.map((r) => (
            <li key={r.clubId} className={r.clubId === career.clubId ? 'mine' : ''}>
              <div className="row">
                <strong>{career.world.clubs[r.clubId]?.name ?? r.clubId}</strong>
                <span className="muted small">{COMP_NAME[r.comp]} · {r.out ? 'éliminé' : STAGE_NAME[r.stage]} · {meur(r.prizeEuros)}</span>
              </div>
              {r.history.length > 0 && <p className="muted small">{r.history.join(' · ')}</p>}
            </li>
          ))}
        </ul>
        <Fine>Primes UEFA de la saison. La part « valeur » est une estimation du jeu.</Fine>
      </section>

      <UefaStandingCard career={career} eu={eu} />

      {myMatches.length > 0 && (
        <section className="card">
          <h2>Vos matchs européens</h2>
          <ul className="list">
            {myMatches.map((m) => (
              <li key={m.id}>
                <div className="row">
                  <span>{name(m.homeId)} – {name(m.awayId)}</span>
                  <strong>{score(m)}</strong>
                </div>
                <span className="muted small">{day(m.date)} · {COMP_NAME[m.comp]}, {STAGE_NAME[m.stage]}{m.stage === 'league' ? ` (journée ${m.round})` : m.round === 2 ? ' (retour)' : m.stage !== 'F' ? ' (aller)' : ''}{m.attendance ? ` · ${m.attendance} spectateurs` : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="segmented">
        {COMPS.map((c) => <button key={c} className={comp === c ? 'on' : ''} onClick={() => setComp(c)}>{SHORT[c]}</button>)}
      </div>
      <section className="card">
        <h2>{COMP_NAME[comp]} : phase de ligue</h2>
        {!cs.leagueDrawn ? <p className="muted">Tirage après les barrages, fin août.</p> : (
          <table className="standings">
            <thead><tr><th>#</th><th className="club">Club</th><th>J</th><th>V</th><th>N</th><th>D</th><th>Diff.</th><th>Pts</th></tr></thead>
            <tbody>
              {table.map((r, i) => (
                <tr key={r.id} className={`${i < top ? 'up' : i < 24 ? 'po' : 'down'} ${r.id === career.clubId ? 'mine' : ''}`}>
                  <td>{i + 1}</td>
                  <td className="club">{eu.teams[r.id]?.belgian ? <strong>{name(r.id)}</strong> : name(r.id)}{eu.teams[r.id]?.estimated ? ' *' : ''}</td>
                  <td>{r.played}</td><td>{r.w}</td><td>{r.d}</td><td>{r.l}</td>
                  <td>{r.gf - r.ga > 0 ? `+${r.gf - r.ga}` : r.gf - r.ga}</td>
                  <td><strong>{r.pts}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Fine>1er à 8e : huitièmes de finale. 9e à 24e : barrages. Départage simplifié : points, différence de buts, buts marqués. * Niveau estimé d'après le coefficient UEFA, faute de note publiée.</Fine>
      </section>
      {ko.length > 0 && (
        <section className="card">
          <h2>{COMP_NAME[comp]} : phase finale</h2>
          <ul className="list">
            {ko.map((m) => (
              <li key={m.id}>
                <div className="row"><span>{name(m.homeId)} – {name(m.awayId)}</span><strong>{score(m)}</strong></div>
                <span className="muted small">{STAGE_NAME[m.stage]}{m.stage === 'F' ? ' (terrain neutre)' : m.round === 2 ? ' retour' : ' aller'} · {day(m.date)}</span>
              </li>
            ))}
          </ul>
          {cs.winnerId && <p><strong>Vainqueur : {name(cs.winnerId)}</strong></p>}
        </section>
      )}
    </>
  );
}

/** Indice UEFA du pays : points de la saison, coefficient sur 5 saisons et rang provisoire. */
function UefaStandingCard({ career, eu }: { career: Career; eu: EuropeState }) {
  const st = liveHomeStanding(career.world, eu);
  const fr = (x: number) => x.toLocaleString('fr-FR', { maximumFractionDigits: 3 });
  const pays = career.world.country === 'FRA' ? 'La France' : 'La Belgique';
  const mine = st.clubPoints[career.clubId];
  return (
    <section className="card" data-testid="uefa-standing">
      <h2>Indice UEFA</h2>
      <p>{pays} est <strong>{st.rank}{st.rank === 1 ? 're' : 'e'}</strong> du classement des associations ({fr(st.coefficient)} points sur cinq saisons).</p>
      <p className="muted small">Cette saison : {fr(st.seasonPoints)} points par club engagé{mine !== undefined ? ` · votre club : ${fr(mine)} points` : ''}.</p>
      <Fine>Le rang en fin de saison fixe les places européennes de {st.year + 2}-{String(st.year + 3).slice(2)}.</Fine>
    </section>
  );
}
