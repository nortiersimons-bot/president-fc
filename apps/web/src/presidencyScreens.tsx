/** Bilan de présidence (fin de saison) et livre d'histoire du club. */
import { presidencyOf, RECORD_LABELS, type Career, type PresidencyReview, type RecordKey } from '@president-fc/engine';

const tone = (v: number) => (v >= 65 ? 'var(--ok-text)' : v >= 45 ? 'var(--brand-text)' : 'var(--danger-text)');
const season = (y: number) => `${y}-${String(y + 1).slice(2)}`;

export function ReviewCard({ review }: { review: PresidencyReview }) {
  return (
    <section className="card" data-testid="presidency-review">
      <div className="row-between">
        <h2>Bilan du président {season(review.year)}</h2>
        <span className="review-score" style={{ color: tone(review.overall) }}>{review.overall}/100</span>
      </div>
      <p><strong>{review.verdict}.</strong> {review.partial ? 'Bilan partiel : vous êtes arrivé en cours de saison.' : ''}</p>
      <ul className="review-list">
        {review.criteria.map((k) => (
          <li key={k.key} className="review-row">
            <span className="review-k">{k.label}</span>
            <span className="review-v" style={{ color: tone(k.score) }}>{k.score}</span>
            <span className="meter" aria-hidden="true"><span className="meter-track"><span className="meter-fill" style={{ width: `${Math.max(3, k.score)}%`, background: tone(k.score) }} /></span></span>
            <span className="small muted-c review-t">{k.text}</span>
          </li>
        ))}
      </ul>
      {review.highlights.length > 0 && <><h3>Faits marquants</h3><ul className="small">{review.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul></>}
      <p className="small muted-c">Chaque volet est jugé par rapport au contexte : objectif fixé, niveau de l’effectif, point de départ de la saison. Poids : sport 30 %, finances 25 %, actionnaire 15 %, formation, territoire et image 10 % chacun.</p>
    </section>
  );
}

export function ClubBook({ career }: { career: Career }) {
  const p = presidencyOf(career);
  const recs = (Object.keys(RECORD_LABELS) as RecordKey[]).filter((k) => p.records[k]);
  return (
    <section className="card" data-testid="club-book">
      <h2>Livre du club</h2>
      {p.reviews.length === 0 && recs.length === 0 && p.book.length === 0 && <p className="muted">Le livre s’écrira au fil des saisons : bilans, records et moments marquants.</p>}
      {p.reviews.length > 0 && (
        <>
          <h3>Bilans de présidence</h3>
          <table className="standings">
            <thead><tr><th>Saison</th><th className="club">Verdict</th><th>Rang</th><th>Note</th></tr></thead>
            <tbody>{p.reviews.map((r) => <tr key={r.year}><td>{season(r.year)}</td><td className="club">{r.verdict}</td><td>{r.position ?? '–'}</td><td style={{ color: tone(r.overall) }}>{r.overall}</td></tr>)}</tbody>
          </table>
        </>
      )}
      {recs.length > 0 && (
        <>
          <h3>Records</h3>
          <dl className="records">{recs.map((k) => <div key={k}><dt>{RECORD_LABELS[k]}</dt><dd>{p.records[k]!.text}</dd></div>)}</dl>
        </>
      )}
      {p.book.length > 0 && (
        <>
          <h3>Moments</h3>
          <ul className="small">{p.book.slice(0, 20).map((b, i) => <li key={i}>{b.text}</li>)}</ul>
        </>
      )}
    </section>
  );
}
