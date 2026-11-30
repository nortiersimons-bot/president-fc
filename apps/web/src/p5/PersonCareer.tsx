/**
 * Reprise 0.67 · lot 2 : ce que veut une personne (objectif en cours, ce qu'elle sait, ce qu'elle suppose, étapes
 * datées) et, pour un joueur, sa carrière (statut, préférences, agent, historique). Tout vient du moteur.
 */
import { STATUS_LABEL, ambitionOfPerson, ambitionView, ambitionsOf, playerAgent, playerHistory, preferencesOf, squadStatus, type Career, type Player } from '@president-fc/engine';
import { shortDate } from '../format.ts';

const dmy = (iso: string) => iso.split('-').reverse().join('/');

export function PersonAmbition({ career, personId }: { career: Career; personId: string }) {
  const a = ambitionOfPerson(career, personId) ?? ambitionsOf(career).filter((x) => x.personId === personId).at(-1);
  if (!a) return null;
  const v = ambitionView(career, a);
  return (
    <section className="p5-ambition" data-testid="person-ambition">
      <h3>{v.status === 'active' ? 'Ce qu’il veut' : 'Ce qu’il voulait'}</h3>
      <p className="p5-ambition-want"><strong>{v.wants}</strong>{v.status === 'active' ? <span className="pill warn">{v.stepLabel}</span> : <span className={`pill ${v.status === 'obtenu' ? 'ok' : ''}`}>{v.status === 'obtenu' ? 'Obtenu' : v.status === 'parti' ? 'Parti' : 'Abandonné'}</span>}</p>
      {v.knows.length > 0 && <><h4>Ce qu’il sait</h4><ul className="small">{v.knows.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {v.assumes.length > 0 && <><h4>Ce qu’il suppose</h4><ul className="small">{v.assumes.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {v.promise && <p className="small"><b>Promesse en cours :</b> {v.promise.text}, vérifiée le {dmy(v.promise.due)}.</p>}
      {v.status === 'active' && v.next && <p className="small muted-c">Sans changement, prochaine démarche vers le {dmy(v.next)}.</p>}
      <ol className="p5-ambition-log small">
        {v.log.map((l, i) => <li key={i}><span className="muted-c">{shortDate(l.date)}</span> {l.text}</li>)}
      </ol>
    </section>
  );
}

export function PlayerCareer({ career, p }: { career: Career; p: Player }) {
  const pref = preferencesOf(career, p);
  const ag = playerAgent(career, p);
  const h = playerHistory(career, p);
  const club = (id: string) => career.world.clubs[id]?.shortName ?? career.world.clubs[id]?.name ?? '—';
  return (
    <section className="p5-career" data-testid="player-career">
      <h3>Carrière</h3>
      <dl className="recap small">
        <div><dt>Statut</dt><dd>{STATUS_LABEL[squadStatus(career, p)]}</dd></div>
        <div><dt>Rôle voulu</dt><dd>{pref.role === 'titulaire' ? 'Titulaire' : 'Accepte la rotation'}</dd></div>
        <div><dt>Préférence</dt><dd>{pref.countryLabel}</dd></div>
        <div><dt>Agent</dt><dd>{ag.name} · commission {Math.round(ag.commission * 100)} % · influence {ag.influence >= 0.66 ? 'forte' : ag.influence >= 0.4 ? 'moyenne' : 'faible'}</dd></div>
      </dl>
      <table className="p5-history small">
        <thead><tr><th>Saison</th><th>Club</th><th>Matchs</th><th>Titulaire</th><th>Minutes</th></tr></thead>
        <tbody>
          <tr><td>En cours</td><td>{club(p.clubId ?? '')}</td><td>{h.season.apps}</td><td>{h.season.starts}</td><td>{h.season.minutes}</td></tr>
          {h.past.map((l) => <tr key={l.season}><td>{l.season}-{String(l.season + 1).slice(2)}</td><td>{club(l.loanedTo || l.clubId)}</td><td>{l.apps ?? '—'}</td><td>{l.starts ?? '—'}</td><td>{l.minutes}</td></tr>)}
        </tbody>
      </table>
    </section>
  );
}
