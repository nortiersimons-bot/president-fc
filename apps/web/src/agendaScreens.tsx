import { ACTIVITIES, activityAvailable, agendaOf, slotsLeft, weeklySlots, INVOLVEMENT_LABEL, type ActivityId, type Career } from '@president-fc/engine';
import { shortDate } from './format.ts';
import { Section } from './ui.tsx';

/** Agenda de la semaine : créneaux libres selon l'implication et rendez-vous à placer. */
export function AgendaCard({ career, onActivity }: { career: Career; onActivity: (id: ActivityId) => void }) {
  const a = agendaOf(career);
  const left = slotsLeft(career);
  const total = weeklySlots(career);
  const level = INVOLVEMENT_LABEL[career.involvement ?? 'seuils'].label;
  return (
    <Section icon="calendar" title="Mon agenda de la semaine" right={<span className="small"><strong>{left}</strong>/{total} créneaux</span>}>
      <div data-testid="agenda">
        <p className="muted small">Semaine du {shortDate(a.week)} · implication « {level} » : {total} créneaux libres. Les matchs et les dossiers s’imposent ; déjeuners et interviews (Club &gt; Image et presse) prennent aussi un créneau.</p>
        <div className="slots" aria-hidden="true">{Array.from({ length: total }, (_, i) => <span key={i} className={i < total - left ? 'used' : ''} />)}</div>
        {(Object.keys(ACTIVITIES) as ActivityId[]).map((id) => {
          const why = activityAvailable(career, id);
          return (
            <button key={id} className="option" disabled={!!why} onClick={() => onActivity(id)}>
              <strong>{ACTIVITIES[id].label}</strong>
              <span className="muted small">{why ? `Indisponible : ${why}` : ACTIVITIES[id].effect}</span>
            </button>
          );
        })}
        {a.log.length > 0 && (
          <ul className="ledger small">
            {a.log.slice(0, 4).map((e, i) => <li key={i}><span>{shortDate(e.date)} · {e.label}</span></li>)}
          </ul>
        )}
        <p className="muted small">Nombre de créneaux et effets : règles du jeu.</p>
      </div>
    </Section>
  );
}
