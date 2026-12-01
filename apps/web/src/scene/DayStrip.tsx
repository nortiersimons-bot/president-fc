/**
 * Transformation v2 · lot B : la journée du président en un coup d'œil.
 * Ce qui fait la journée (match, veille, rendez-vous, journée calme assumée), ses trois moments, ce qui occupe
 * chacun, les promesses et les échéances proches ; « Moment suivant » fait avancer la journée.
 */
import { ACTIVITIES, activityAvailable, activityEffect, currentPart, dayView, doActivity, myNextFixture, nextMoment, type ActivityId, type Career } from '@president-fc/engine';

const DAY = 86_400_000;
/** Lot D · avant le match : ce que le président peut faire dans son rôle (vestiaire, supporters, partenaires en loge). */
const PRE_MATCH: ActivityId[] = ['vestiaire', 'supporters', 'partenaires'];
import { shortDate } from '../format.ts';

export function DayStrip({ career, onAct, onNextDay }: { career: Career; onAct: (fn: (c: Career) => string) => void; onNextDay: () => void }) {
  const v = dayView(career);
  const last = currentPart(career) === 'eve';
  const next = career.phase === 'season' ? myNextFixture(career) : undefined;
  const inDays = next ? Math.round((Date.parse(`${next.date}T12:00:00Z`) - Date.parse(`${career.world.currentDate}T12:00:00Z`)) / DAY) : 99;
  const opp = next ? career.world.clubs[next.homeId === career.clubId ? next.awayId : next.homeId] : undefined;
  const preMatch = next && !next.result && inDays >= 1 && inDays <= 3 && opp ? `${inDays === 1 ? 'demain' : `dans ${inDays} jours`}, ${next.homeId === career.clubId ? 'contre' : 'à'} ${opp.shortName ?? opp.name}` : null;
  return (
    <section className={`ds-day k-${v.identity.kind}`} aria-labelledby="ds-day-h" data-testid="day-strip" data-part={v.part}>
      <div className="ds-id">
        <span className="p5-kicker">Aujourd’hui</span>
        <h2 id="ds-day-h">{v.identity.label}</h2>
        <p className="small">{v.identity.detail}</p>
      </div>
      <ol className="ds-moments" aria-label="Les trois moments de la journée">
        {v.moments.map((m) => (
          <li key={m.part} className={`${m.current ? 'now' : ''}${m.past ? ' past' : ''}`} aria-current={m.current ? 'time' : undefined} data-moment={m.part}>
            <b>{m.label}</b>
            <span className="small">{m.items.length ? m.items.join(' · ') : m.present ? `${m.present} responsable${m.present > 1 ? 's' : ''} au club` : 'personne au club'}</span>
          </li>
        ))}
      </ol>
      {(v.promises.length > 0 || v.deadlines.length > 0) && (
        <ul className="ds-follow" aria-label="À suivre">
          {v.promises.map((p) => <li key={`p${p.name}${p.due}`}>Promis à {p.name} : décision avant le {shortDate(p.due)}</li>)}
          {v.deadlines.map((d) => <li key={`d${d.id}`}>Échéance le {shortDate(d.deadline)} : {d.title}</li>)}
        </ul>
      )}
      {preMatch && (
        <div className="ds-pre" data-testid="pre-match">
          <span className="p5-kicker">Avant le match · {preMatch}</span>
          <div className="ds-pre-acts">
            {PRE_MATCH.map((id) => {
              const why = activityAvailable(career, id);
              return (
                <button key={id} className="secondary" disabled={why !== null} onClick={() => onAct((c) => doActivity(c, id))} data-activity={id}>
                  {ACTIVITIES[id].label}<small>{why ?? `1 créneau · ${activityEffect(career, id)}`}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {career.phase === 'season' && (
        <button className="primary ds-next" data-testid="next-moment"
          onClick={() => (last ? onNextDay() : onAct((c) => { nextMoment(c); return `${dayView(c).moments.find((m) => m.current)!.label} : la journée avance.`; }))}>
          {last ? 'Terminer la journée' : `Passer à ${v.part === 'am' ? 'l’après-midi' : 'la soirée'}`}
        </button>
      )}
    </section>
  );
}
