/**
 * Reprise 0.67 · lot 4 : la gazette du club. Couverture, articles avec leur « pourquoi », résultats, rumeurs et leur
 * source, archives des numéros. Chaque article vient d'une entrée du journal (moteur : gazette.ts).
 */
import { useState } from 'react';
import { gazetteOf, type Career, type GazetteArticle } from '@president-fc/engine';
import { longDate, shortDate } from '../format.ts';

function Article({ a, big }: { a: GazetteArticle; big?: boolean }) {
  return (
    <article className={`gz-art ${big ? 'gz-cover' : ''}`}>
      <span className="gz-kicker">{a.section}{a.certainty === 'estimation' ? ' · estimation' : a.certainty === 'projection' ? ' · projection' : ''}</span>
      {big ? <h3>{a.title}</h3> : <h4>{a.title}</h4>}
      {a.body && <p>{a.body}</p>}
      {a.why.length > 0 && <p className="gz-why">Pourquoi : {a.why.join(' ; ')}.</p>}
    </article>
  );
}

export function GazettePanel({ career }: { career: Career }) {
  const g = gazetteOf(career);
  const [n, setN] = useState<number | null>(null);
  const club = career.world.clubs[career.clubId]!;
  const issue = (n !== null ? g.issues.find((i) => i.number === n) : undefined) ?? g.issues.at(-1);
  return (
    <section className="card gz" data-testid="gazette">
      <header className="gz-mast">
        <span className="gz-title">La Gazette {club.shortName ?? club.name}</span>
        {issue && <span className="small">N° {issue.number} · {longDate(issue.date)}</span>}
      </header>
      {!issue ? <p className="small muted-c">Le premier numéro paraîtra lundi.</p> : (
        <>
          {issue.cover && <Article a={issue.cover} big />}
          <div className="gz-cols">
            <div>
              {issue.articles.map((a) => <Article key={a.journalId} a={a} />)}
            </div>
            <aside>
              {issue.results.length > 0 && (
                <div className="gz-box"><h4>Résultats</h4><ul>{issue.results.map((r) => <li key={r}>{r}</li>)}</ul><p className="small">Classement : {issue.position}e</p></div>
              )}
              {issue.rumours.length > 0 && (
                <div className="gz-box gz-rumours" data-testid="gazette-rumours"><h4>On en parle</h4>
                  <ul>{issue.rumours.map((r) => <li key={r.journalId}>{r.text}<br /><span className="small muted-c">Source : {r.source}</span></li>)}</ul>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
      {g.issues.length > 1 && (
        <details className="small gz-archive">
          <summary>Archives ({g.issues.length} numéros)</summary>
          <ul>{[...g.issues].reverse().map((i) => <li key={i.number}><button type="button" className="link small" onClick={() => setN(i.number)}>N° {i.number} · {shortDate(i.date)} · {i.cover?.title ?? 'Semaine sans fait marquant'}</button></li>)}</ul>
        </details>
      )}
    </section>
  );
}
