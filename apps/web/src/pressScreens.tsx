import { useState } from 'react';
import {
  DERBIES_SOURCE, FREE_INTERVIEW_DAYS, FREE_TOPICS, INTERVIEW_METHOD, answersFor, isDerby, lunchAvailable, nextFreeInterview, pressOf, relationFeeFactor,
  relationLabel, relationWith, type Career, type FreeTopic,
} from '@president-fc/engine';
import { shortDate } from './format.ts';
import { InfoTip } from './ui.tsx';

/** Presse : interview en attente, interview libre et revue de presse. */
export function PressCard({ career, onAnswer, onFree }: { career: Career; onAnswer: (id: string, answerId: string) => void; onFree: (topic: FreeTopic) => void }) {
  const s = pressOf(career);
  const pending = s.interviews.find((i) => i.status === 'pending');
  const next = nextFreeInterview(career);
  const [topic, setTopic] = useState<FreeTopic>('ambitions');
  const ended = career.phase === 'ended';
  return (
    <section className="card" data-testid="press">
      <h2>Presse</h2>
      {pending && (
        <div className="offer" data-testid="interview">
          <h3>{pending.outlet}</h3>
          <p className="small">{pending.question} Réponse avant le {shortDate(pending.decideBy)}.</p>
          <div className="choice-list">
            {answersFor(pending.kind).map((a) => (
              <button key={a.id} className="option" disabled={ended} onClick={() => onAnswer(pending.id, a.id)}>
                <strong>{a.label}</strong>
                <span className="muted small">{a.effect}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <h3>Demander une interview</h3>
      <label className="field"><span>Sujet</span>
        <select value={topic} onChange={(e) => setTopic(e.target.value as FreeTopic)}>
          {(Object.keys(FREE_TOPICS) as FreeTopic[]).map((k) => <option key={k} value={k}>{FREE_TOPICS[k].label}</option>)}
        </select>
      </label>
      <p className="muted small">Effet : {FREE_TOPICS[topic].effect}. Une interview utile toutes les {FREE_INTERVIEW_DAYS} jours.</p>
      <button className="secondary block" disabled={ended || !!next} onClick={() => onFree(topic)}>{next ? `Prochaine interview le ${shortDate(next)}` : 'Donner l’interview'}</button>
      <h3>Revue de presse</h3>
      {s.review.length === 0 ? <p className="small">Rien dans la presse pour l’instant.</p> : (
        <ul className="ledger small" data-testid="press-review">
          {s.review.slice(0, 10).map((r, i) => <li key={i}><span>{shortDate(r.date)} · <em>{r.outlet}</em> · {r.text}</span></li>)}
        </ul>
      )}
      <p className="muted small">
        Médias génériques : aucun vrai titre de presse, aucune déclaration prêtée à une personne réelle. Les rumeurs viennent seulement des vraies offres reçues.
        <InfoTip>{INTERVIEW_METHOD}</InfoTip>
      </p>
    </section>
  );
}

/** Relations avec les présidents des clubs de la division et des rivaux. */
export function RelationsCard({ career, onLunch }: { career: Career; onLunch: (clubId: string) => void }) {
  const club = career.world.clubs[career.clubId]!;
  const div = career.world.divisions.find((d) => d.id === club.divisionId)!;
  const ids = [...new Set([...div.clubIds, ...Object.keys(career.world.clubs).filter((id) => isDerby(club.id, id))])].filter((id) => id !== club.id && !career.world.clubs[id]!.reserveOf);
  const rows = ids.map((id) => ({ id, name: career.world.clubs[id]!.name, rel: relationWith(career, id), derby: isDerby(club.id, id), wait: lunchAvailable(career, id) }))
    .sort((a, b) => Number(b.derby) - Number(a.derby) || b.rel - a.rel || a.name.localeCompare(b.name));
  const ended = career.phase === 'ended';
  return (
    <section className="card" data-testid="relations">
      <h2>Relations avec les présidents</h2>
      <ul className="ledger small">
        {rows.map((r) => (
          <li key={r.id}>
            <span>{r.name}{r.derby ? ' · derby' : ''}<br /><span className="muted">{relationLabel(r.rel)} ({r.rel}/100), transferts {(() => { const f = Math.round((relationFeeFactor(career, r.id) - 1) * 100); return f === 0 ? 'sans effet' : `${f > 0 ? '+' : ''}${f} %`; })()}</span></span>
            <button className="secondary small-btn" disabled={ended || !!r.wait} onClick={() => onLunch(r.id)}>{r.wait ? `dès le ${shortDate(r.wait)}` : 'Déjeuner'}</button>
          </li>
        ))}
      </ul>
      <p className="muted small">
        Les présidents restent anonymes. Une affaire conclue ensemble rapproche (+4), un déjeuner aussi (+6, une fois par mois, jusqu’à 75), une provocation avant un derby éloigne (−10). Une bonne relation fait juger vos offres de transfert jusqu’à 10 % plus favorablement (règle du jeu).
        <InfoTip>Derbies : {DERBIES_SOURCE}. Une relation part de 50, ou de 35 avec un rival historique.</InfoTip>
      </p>
    </section>
  );
}
