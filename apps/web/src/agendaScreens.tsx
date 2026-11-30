/**
 * Agenda du président (refonte du 30/11/2026, choix de Simon) : une vraie semaine de 7 jours en trois
 * moments (matin, après-midi, soirée). Le match bloque ses moments ; les demandes arrivent avec un moment
 * proposé et une date limite ; on reçoit, on propose un autre moment, on confie au staff ou on décline.
 * L'accueil n'en montre qu'un bandeau ; l'agenda complet vit dans l'onglet Calendrier.
 */
import { useState } from 'react';
import {
  ACTIVITIES, DAY_PARTS, DAY_PART_LABEL, activityAvailable, activityEffect, bookingsOf, delegateLabel, freeMoments, matchMoments,
  meetingRequests, slotsLeft, weekDays, weeklySlots,
  type ActivityId, type Career, type DayPart, type MeetingRequest, type Moment, type RequestAnswer,
} from '@president-fc/engine';
import { shortDate } from './format.ts';
import { Icon } from './ui.tsx';

const DOW = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const dayNum = (d: string) => Number(d.slice(8, 10));
const momentText = (m: Moment) => `${shortDate(m.date)}, ${DAY_PART_LABEL[m.part]}`;

type Cell = { kind: 'match'; label: string } | { kind: 'booked'; label: string; booking: 'request' | 'initiative' | 'other' } | { kind: 'proposed'; label: string } | { kind: 'free' } | { kind: 'past' };

function cellOf(career: Career, date: string, part: DayPart): Cell {
  const { world, clubId } = career;
  if (matchMoments(career, date).includes(part)) {
    const f = career.season.fixtures.find((x) => x.date === date && (x.homeId === clubId || x.awayId === clubId))!;
    const home = f.homeId === clubId;
    const opp = world.clubs[home ? f.awayId : f.homeId]!;
    return { kind: 'match', label: home ? `Match : ${opp.name}` : `Déplacement : ${opp.name}` };
  }
  const b = bookingsOf(career).find((x) => x.date === date && x.part === part);
  if (b) return { kind: 'booked', label: b.label, booking: b.kind };
  const p = meetingRequests(career).find((r) => r.status === 'pending' && r.proposed?.date === date && r.proposed.part === part);
  if (p) return { kind: 'proposed', label: p.from };
  if (date < world.currentDate) return { kind: 'past' };
  return { kind: 'free' };
}

/** Bandeau de l'accueil : la semaine en une ligne et ce qui attend une réponse. */
export function AgendaStrip({ career, onOpen }: { career: Career; onOpen: () => void }) {
  const days = weekDays(career);
  const pending = meetingRequests(career).filter((r) => r.status === 'pending').sort((a, b) => (a.deadline ?? '').localeCompare(b.deadline ?? ''));
  const left = slotsLeft(career);
  return (
    <section className="panel agenda-strip" data-testid="agenda-strip">
      <header className="panel-head">
        <span><Icon name="calendar" size={15} />Cette semaine</span>
        <span className="small"><strong>{left}</strong>/{weeklySlots(career)} rendez-vous possibles</span>
      </header>
      <button className="week-strip" onClick={onOpen} aria-label="Ouvrir l’agenda de la semaine">
        {days.map((d, i) => (
          <span key={d} className={`ws-day ${d === career.world.currentDate ? 'today' : ''} ${d < career.world.currentDate ? 'past' : ''}`}>
            <small>{DOW[i]}</small>
            <b>{dayNum(d)}</b>
            <span className="ws-dots" aria-hidden="true">{DAY_PARTS.map((p) => <i key={p} className={`ws-dot k-${cellOf(career, d, p).kind}`} />)}</span>
          </span>
        ))}
      </button>
      {pending.length > 0 ? (
        <button className="todo" onClick={onOpen} data-testid="agenda-pending">
          <span className="todo-tag">Agenda</span>
          <span className="todo-t">
            <strong>{pending.length} demande{pending.length > 1 ? 's' : ''} de rendez-vous</strong>
            <small>{pending[0]!.from}{pending.length > 1 ? ` et ${pending.length - 1} autre${pending.length > 2 ? 's' : ''}` : ''} · réponse avant le {shortDate(pending[0]!.deadline ?? days[6]!)}</small>
          </span>
          <Icon name="chevron" size={16} />
        </button>
      ) : <p className="small muted-c">Aucune demande en attente. Touchez la semaine pour prendre une initiative.</p>}
      <p className="ws-legend small"><span><i className="ws-dot k-match" />match</span><span><i className="ws-dot k-booked" />rendez-vous</span><span><i className="ws-dot k-proposed" />proposé</span><span><i className="ws-dot k-free" />libre</span></p>
    </section>
  );
}

function RequestCard({ career, r, onAnswer }: { career: Career; r: MeetingRequest; onAnswer: (id: string, how: RequestAnswer, at?: Moment) => void }) {
  const [other, setOther] = useState(false);
  const proposedFree = !!r.proposed && freeMoments(career, r.proposed.date, r.proposed.date).some((m) => m.part === r.proposed!.part);
  const full = slotsLeft(career) === 0;
  const week = weekDays(career);
  const alternatives = freeMoments(career, career.world.currentDate, week[6]!).filter((m) => !(r.proposed && m.date === r.proposed.date && m.part === r.proposed.part)).slice(0, 8);
  return (
    <article className="request" data-testid="request">
      <div className="row-between">
        <span className="small muted-c">{r.from}</span>
        <span className="pill warn">avant le {shortDate(r.deadline ?? week[6]!)}</span>
      </div>
      <strong>{r.title}</strong>
      <span className="small">{r.text}</span>
      {r.proposed && <span className="small">Propose : <strong>{momentText(r.proposed)}</strong>{proposedFree ? '' : ' (plus libre)'}</span>}
      <div className="req-actions">
        <button className="choice" disabled={full || !proposedFree} onClick={() => onAnswer(r.id, 'accept')}>
          <strong>Recevoir{r.proposed ? ` · ${DOW[weekDays(career).indexOf(r.proposed.date)] ?? shortDate(r.proposed.date)} ${DAY_PART_LABEL[r.proposed.part]}` : ''}</strong>
          <span className="small">{full ? 'Agenda plein cette semaine' : r.acceptText}</span>
        </button>
        {r.delegate ? (
          <button className="choice" onClick={() => onAnswer(r.id, 'delegate')}>
            <strong>Confier au staff</strong><span className="small">Votre {delegateLabel(career, r.delegate)} le reçoit : moitié de l’effet</span>
          </button>
        ) : (
          <div className="choice static"><strong>Pas de délégation</strong><span className="small">Il veut voir le président lui-même</span></div>
        )}
      </div>
      <div className="btn-row">
        <button className="secondary" disabled={full || alternatives.length === 0} onClick={() => setOther(!other)} aria-expanded={other}>Autre moment</button>
        <button className="secondary refuse" onClick={() => onAnswer(r.id, 'refuse')}>Décliner</button>
      </div>
      {other && (
        <div className="moment-pick" role="group" aria-label="Choisir un autre moment">
          {alternatives.map((m) => <button key={`${m.date}${m.part}`} className="secondary" onClick={() => onAnswer(r.id, 'accept', m)}>{momentText(m)}</button>)}
        </div>
      )}
      <p className="small muted-c">Si vous déclinez : {r.refuseText.toLowerCase()}. Sans réponse : {r.delegate ? 'le staff le reçoit à votre place' : 'il le prendra mal'}.</p>
    </article>
  );
}

/** Agenda complet (onglet Calendrier). */
export function AgendaScreen({ career, onActivity, onAnswer }: {
  career: Career;
  onActivity: (id: ActivityId, at: Moment) => void;
  onAnswer: (id: string, how: RequestAnswer, at?: Moment) => void;
}) {
  const days = weekDays(career);
  const reqs = meetingRequests(career);
  const pending = reqs.filter((r) => r.status === 'pending').sort((a, b) => (a.deadline ?? '').localeCompare(b.deadline ?? ''));
  const done = reqs.filter((r) => r.status !== 'pending');
  const [pick, setPick] = useState<Moment | null>(null);
  const left = slotsLeft(career);
  return (
    <section className="card" data-testid="agenda">
      <div className="page-head">
        <div>
          <h2>Agenda de la semaine</h2>
          <p>Du {shortDate(days[0]!)} au {shortDate(days[6]!)} · {left}/{weeklySlots(career)} rendez-vous possibles selon votre implication</p>
        </div>
      </div>
      {career.phase !== 'season' && <p className="empty small">L’agenda s’ouvre avec la saison.</p>}

      <div className="agenda-split">
      <div>
      {pending.length > 0 ? (
        <>
          <h3>À répondre ({pending.length})</h3>
          {pending.map((r) => <RequestCard key={r.id} career={career} r={r} onAnswer={onAnswer} />)}
        </>
      ) : <><h3>À répondre</h3><p className="empty small">Aucune demande en attente. Les interlocuteurs se manifestent quand la situation l’exige.</p></>}
      </div>
      <div>
      <h3>La semaine</h3>
      <div className="week-grid" role="table" aria-label="Agenda de la semaine">
        <div className="wg-row wg-head" role="row">
          <span role="columnheader" />
          {DAY_PARTS.map((p) => <span key={p} role="columnheader">{DAY_PART_LABEL[p]}</span>)}
        </div>
        {days.map((d, i) => (
          <div key={d} className={`wg-row ${d === career.world.currentDate ? 'today' : ''}`} role="row">
            <span className="wg-day" role="rowheader"><small>{DOW[i]}</small> <b>{dayNum(d)}</b></span>
            {DAY_PARTS.map((p) => {
              const c = cellOf(career, d, p);
              if (c.kind === 'free') {
                return <button key={p} role="cell" className="wg-cell free" disabled={left === 0} onClick={() => setPick({ date: d, part: p })} aria-label={`${DOW[i]} ${dayNum(d)}, ${DAY_PART_LABEL[p]} : libre, prendre une initiative`}>{left === 0 ? 'libre' : '+ initiative'}</button>;
              }
              return <span key={p} role="cell" className={`wg-cell ${c.kind}${c.kind === 'booked' ? ` ${c.booking}` : ''}`}>{c.kind === 'past' ? '' : c.label}</span>;
            })}
          </div>
        ))}
      </div>

      {done.length > 0 && (
        <>
          <h3>Déjà traité</h3>
          <ul className="ledger small">
            {done.map((r) => (
              <li key={r.id}><span>{r.title}</span><strong>{r.status === 'accepted' ? (r.booked ? `reçu · ${momentText(r.booked)}` : 'reçu') : r.status === 'delegated' ? 'confié au staff' : 'décliné'}</strong></li>
            ))}
          </ul>
        </>
      )}
      </div>
      </div>

      {pick && (
        <div className="sheet-backdrop" onClick={() => setPick(null)}>
          <div className="sheet" role="dialog" aria-label="Prendre une initiative" onClick={(e) => e.stopPropagation()}>
            <button className="sheet-close" onClick={() => setPick(null)} aria-label="Fermer">✕</button>
            <h2>{momentText(pick)}</h2>
            <p className="small">Choisissez une initiative pour ce moment. La refaire dans les trois semaines rapporte moitié moins.</p>
            {(Object.keys(ACTIVITIES) as ActivityId[]).map((id) => {
              const why = activityAvailable(career, id);
              return (
                <button key={id} className="option" disabled={!!why} onClick={() => { onActivity(id, pick); setPick(null); }}>
                  <strong>{ACTIVITIES[id].label}</strong>
                  <span className="muted small">{why ? `Indisponible : ${why}` : activityEffect(career, id)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
