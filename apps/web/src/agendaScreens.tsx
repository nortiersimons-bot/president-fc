import { useState } from 'react';
import { ACTIVITIES, activityAvailable, activityEffect, agendaOf, meetingRequests, slotsLeft, weeklySlots, type ActivityId, type Career } from '@president-fc/engine';
import { shortDate } from './format.ts';
import { Section } from './ui.tsx';

/** Agenda de la semaine : demandes de rendez-vous qui arrivent d'elles-mêmes, puis initiatives du président. */
export function AgendaCard({ career, onActivity, onAnswer }: { career: Career; onActivity: (id: ActivityId) => void; onAnswer: (id: string, accept: boolean) => void }) {
  const a = agendaOf(career);
  const left = slotsLeft(career);
  const total = weeklySlots(career);
  const reqs = meetingRequests(career);
  const pending = reqs.filter((r) => r.status === 'pending');
  const done = reqs.filter((r) => r.status !== 'pending');
  const [initiatives, setInitiatives] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <Section icon="calendar" title="Agenda de la semaine" right={<span className="small"><strong>{left}</strong>/{total} créneaux libres</span>}>
      <div data-testid="agenda">
        <div className="slots" aria-hidden="true">{Array.from({ length: total }, (_, i) => <span key={i} className={i < total - left ? 'used' : ''} />)}</div>
        {pending.length > 0 && <p className="small"><strong>{pending.length} demande{pending.length > 1 ? 's' : ''}</strong> pour {left} créneau{left > 1 ? 'x' : ''} : sans réponse d’ici dimanche, c’est un refus{career.involvement === 'stratege' ? ' (votre directeur général reçoit à votre place, à moitié d’effet)' : ''}.</p>}
        {pending.map((r, i) => {
          const open = openId === r.id || (openId === null && i === 0);
          return open ? (
            <article key={r.id} className="request" data-testid="request">
              <span className="small muted-c">{r.from}</span>
              <strong>{r.title}</strong>
              <span className="small">{r.text}</span>
              <div className="req-actions">
                <button className="choice" disabled={left === 0} onClick={() => onAnswer(r.id, true)}>
                  <strong>Recevoir</strong><span className="small">{left === 0 ? 'Agenda plein' : r.acceptText}</span>
                </button>
                <button className="choice refuse" onClick={() => onAnswer(r.id, false)}>
                  <strong>Refuser</strong><span className="small">{r.refuseText}</span>
                </button>
              </div>
            </article>
          ) : (
            <article key={r.id} className="request compact" data-testid="request">
              <button className="req-open" onClick={() => setOpenId(r.id)} aria-expanded="false">
                <span className="small muted-c">{r.from}</span>
                <strong>{r.title}</strong>
              </button>
              <div className="req-quick">
                <button className="secondary" disabled={left === 0} onClick={() => onAnswer(r.id, true)} aria-label={`Recevoir : ${r.title}`}>Recevoir</button>
                <button className="secondary refuse" onClick={() => onAnswer(r.id, false)} aria-label={`Refuser : ${r.title}`}>Refuser</button>
              </div>
            </article>
          );
        })}
        {done.length > 0 && (
          <ul className="ledger small">
            {done.map((r) => <li key={r.id}><span>{r.title}</span><strong>{r.status === 'accepted' ? 'reçu' : r.status === 'delegated' ? 'reçu par le DG' : 'refusé'}</strong></li>)}
          </ul>
        )}
        <button className="link small" onClick={() => setInitiatives(!initiatives)}>{initiatives ? 'Masquer mes initiatives' : 'Prendre une initiative…'}</button>
        {initiatives && (Object.keys(ACTIVITIES) as ActivityId[]).map((id) => {
          const why = activityAvailable(career, id);
          return (
            <button key={id} className="option" disabled={!!why} onClick={() => onActivity(id)}>
              <strong>{ACTIVITIES[id].label}</strong>
              <span className="muted small">{why ? `Indisponible : ${why}` : activityEffect(career, id)}</span>
            </button>
          );
        })}
        {a.log.length > 0 && (
          <ul className="ledger small">
            {a.log.slice(0, 3).map((e, i) => <li key={i}><span>{shortDate(e.date)} · {e.label}</span></li>)}
          </ul>
        )}
      </div>
    </Section>
  );
}
