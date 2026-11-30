import { useState } from 'react';
import { CONT_NAME, IC_NAME, IC_STAGE_NAME, contStageDate, contStageName, contStages, contTable, groupIds, u, type Career, type ContinentalState, type ContMatch } from '@president-fc/engine';
import { Fine, compactEuros } from './ui.tsx';
import { longDate, shortDate } from './format.ts';

function score(m: ContMatch): string {
  if (!m.result) return '–';
  const r = m.result;
  return `${r.home}-${r.away}${r.penalties ? ` (t.a.b. ${r.penalties.home}-${r.penalties.away})` : r.extraTime ? ' a.p.' : ''}`;
}

/** Coupe intercontinentale : tableau à six clubs, parcours du club du pays. */
function IntercontinentalCard({ career }: { career: Career }) {
  const ic = career.world.intercontinental!;
  const name = (id: string) => ic.teams[id]?.name ?? id;
  const pack = career.world.clubs[ic.packClubId]?.name ?? ic.packClubId;
  return (
    <section className="card" data-testid="intercontinental">
      <h2>{IC_NAME} {ic.year}</h2>
      <p className="muted small">{pack} · {ic.winnerId ? (ic.winnerId === ic.packClubId ? 'vainqueur' : `vainqueur : ${name(ic.winnerId)}`) : 'en cours'} · {compactEuros(Math.round(u(ic.prizeEuros)))}</p>
      <ul className="list">
        {ic.matches.map((m) => (
          <li key={m.id} className={m.homeId === ic.packClubId || m.awayId === ic.packClubId ? 'mine' : ''}>
            <div className="row"><span>{name(m.homeId)} – {name(m.awayId)}</span><strong>{m.result ? `${m.result.home}-${m.result.away}${m.result.penalties ? ` (t.a.b. ${m.result.penalties.home}-${m.result.penalties.away})` : m.result.extraTime ? ' a.p.' : ''}` : '–'}</strong></div>
            <span className="muted small">{IC_STAGE_NAME[m.stage]} · {longDate(m.date)}{m.neutral ? ' · terrain neutre' : ''}</span>
          </li>
        ))}
      </ul>
      {!ic.winnerId && <Fine>La finale oppose le qualifié au vainqueur de la Ligue des champions de l’UEFA.</Fine>}
    </section>
  );
}

/** Compétition continentale des packs (et Coupe intercontinentale quand un club du pays s'est qualifié). */
export function ContinentalView({ career }: { career: Career }) {
  return (
    <>
      {career.world.intercontinental && <IntercontinentalCard career={career} />}
      {career.season.continental && <ContinentalEdition career={career} ct={career.season.continental} />}
      {career.season.continental2 && <ContinentalEdition career={career} ct={career.season.continental2} />}
    </>
  );
}

function ContinentalEdition({ career, ct }: { career: Career; ct: ContinentalState }) {
  const stages = contStages(ct).filter((s) => !s.packOnly && ct.drawn[s.id]);
  const table = stages.find((s) => s.kind !== 'ko');
  const [group, setGroup] = useState(() => {
    if (!table || table.kind !== 'groups') return 0;
    for (let g = 0; g < (table.groups ?? 1); g++) if (groupIds(ct, table.id, g).includes(career.clubId)) return g;
    return 0;
  });
  const next = contStages(ct).find((s) => !s.packOnly && !ct.drawn[s.id]);
  const name = (id: string) => ct.teams[id]?.name ?? career.world.clubs[id]?.name ?? id;
  const mine = ct.matches.filter((m) => m.homeId === career.clubId || m.awayId === career.clubId).sort((a, b) => a.date.localeCompare(b.date));
  const ko = ct.matches.filter((m) => contStages(ct).some((s) => s.id === m.stage && s.kind === 'ko' && !s.packOnly)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const rows = table ? contTable(ct, table.id, table.kind === 'groups' ? group : undefined) : [];
  const leg = (m: ContMatch) => {
    const s = contStages(ct).find((x) => x.id === m.stage)!;
    return s.kind !== 'ko' ? ` (journée ${m.round})` : s.legs === 2 ? (m.round === 2 ? ' (retour)' : ' (aller)') : m.neutral ? ' (terrain neutre)' : '';
  };
  return (
    <>
      <section className="card">
        <h2>{CONT_NAME[ct.comp]}</h2>
        <ul className="list">
          {ct.runs.map((r) => (
            <li key={r.clubId} className={r.clubId === career.clubId ? 'mine' : ''}>
              <div className="row">
                <strong>{career.world.clubs[r.clubId]?.name ?? r.clubId}</strong>
                <span className="muted small">{ct.winnerId === r.clubId ? 'vainqueur' : r.out ? 'éliminé' : contStageName(ct, r.stage)} · {compactEuros(Math.round(u(r.prizeEuros)))}</span>
              </div>
              {r.history.length > 0 && <p className="muted small">{r.history.map((h) => h.replace(/^[^:]+: /, '')).join(' · ')}</p>}
            </li>
          ))}
        </ul>
        <Fine>Primes de la confédération touchées cette saison.</Fine>
      </section>

      {next && (
        <section className="card" data-testid={`continental-next-${ct.comp}`}>
          <h2>{CONT_NAME[ct.comp]} : {next.name.charAt(0).toLowerCase() + next.name.slice(1)}</h2>
          <p className="muted">Tirage à l’issue du tour précédent. Premier match le {longDate(contStageDate(career.world, ct, next.id)!)}.</p>
        </section>
      )}

      {mine.length > 0 && (
        <section className="card" data-testid="continental-matches">
          <h2>Vos matchs : {CONT_NAME[ct.comp]}</h2>
          <ul className="list">
            {mine.map((m) => (
              <li key={m.id}>
                <div className="row"><span>{name(m.homeId)} – {name(m.awayId)}</span><strong>{score(m)}</strong></div>
                <span className="muted small">{shortDate(m.date)} · {contStageName(ct, m.stage)}{leg(m)}{m.attendance ? ` · ${m.attendance} spectateurs` : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {table && (
        <section className="card">
          <h2>{CONT_NAME[ct.comp]} : {table.name.charAt(0).toLowerCase() + table.name.slice(1)}</h2>
          {table.kind === 'groups' && (
            <div className="segmented">
              {Array.from({ length: table.groups ?? 1 }, (_, g) => (
                <button key={g} className={group === g ? 'on' : ''} onClick={() => setGroup(g)}>{String.fromCharCode(65 + g)}</button>
              ))}
            </div>
          )}
          <table className="standings">
            <thead><tr><th>#</th><th className="club">Club</th><th>J</th><th>V</th><th>N</th><th>D</th><th>Diff.</th><th>Pts</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={`${i < (table.qualify ?? 2) ? 'up' : ''} ${r.id === career.clubId ? 'mine' : ''}`}>
                  <td>{i + 1}</td>
                  <td className="club">{ct.teams[r.id]?.pack ? <strong>{name(r.id)}</strong> : name(r.id)} <span className="muted small">{ct.teams[r.id]?.country}</span></td>
                  <td>{r.played}</td><td>{r.w}</td><td>{r.d}</td><td>{r.l}</td>
                  <td>{r.gf - r.ga > 0 ? `+${r.gf - r.ga}` : r.gf - r.ga}</td>
                  <td><strong>{r.pts}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
          <Fine>{table.kind === 'groups' ? `Les ${table.qualify} premiers de chaque groupe sont qualifiés.` : `Les ${table.qualify} premiers sont qualifiés.`} Départage : points, différence de buts, buts marqués.</Fine>
        </section>
      )}

      {ko.length > 0 && (
        <section className="card">
          <h2>{CONT_NAME[ct.comp]} : phase finale</h2>
          <ul className="list">
            {ko.map((m) => (
              <li key={m.id}>
                <div className="row"><span>{name(m.homeId)} – {name(m.awayId)}</span><strong>{score(m)}</strong></div>
                <span className="muted small">{contStageName(ct, m.stage)}{leg(m)} · {shortDate(m.date)}</span>
              </li>
            ))}
          </ul>
          {ct.winnerId && <p><strong>Vainqueur : {name(ct.winnerId)}</strong></p>}
        </section>
      )}
    </>
  );
}
