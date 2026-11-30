/** Registre des engagements du président : promesses en cours et promesses jugées. */
import { commitmentsOf, type Career } from '@president-fc/engine';
import { shortDate } from './format.ts';

export function CommitmentsCard({ career }: { career: Career }) {
  const list = commitmentsOf(career).list;
  const open = list.filter((k) => k.status === 'open');
  const done = list.filter((k) => k.status !== 'open').slice(0, 5);
  return (
    <section className="card" data-testid="commitments">
      <h2>Vos engagements</h2>
      {!list.length && <p className="small">Aucune promesse en cours. Ce que vous promettez en interview, à un sponsor ou à l’entraîneur sera vérifié à l’échéance.</p>}
      {open.length > 0 && (
        <ul className="commit-list">
          {open.map((k) => (
            <li key={k.id}>
              <span className="pill warn">avant le {shortDate(k.dueOn)}</span>
              <span>{k.text}</span>
              <small>promis à {k.to.toLowerCase()}</small>
            </li>
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <ul className="commit-list">
          {done.map((k) => (
            <li key={k.id}>
              <span className={`pill ${k.status === 'kept' ? 'ok' : 'warn'}`}>{k.status === 'kept' ? 'tenu' : 'non tenu'}</span>
              <span>{k.text}</span>
              <small>{k.outcome}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
