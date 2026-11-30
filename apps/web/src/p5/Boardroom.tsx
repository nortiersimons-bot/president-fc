/**
 * Phase 5 · Réunion de direction (M4). Ordre du jour, position de chaque responsable, décision par sujet.
 * Toute la logique est dans le moteur (boardroom.ts).
 */
import { agentViews, currentMeeting, decideItem, holdMeeting, slotsLeft, type BoardAction, type Career } from '@president-fc/engine';
import { shortDate } from '../format.ts';
import { Avatar } from './Avatar.tsx';

export function BoardroomSheet({ career, onClose, run }: { career: Career; onClose: () => void; run: (fn: (c: Career) => string) => void }) {
  const m = currentMeeting(career) ?? career.boardroom?.meetings[0] ?? null;
  const colors = career.world.clubs[career.clubId]!.colors;
  const views = agentViews(career);
  const trust = (id: string) => views.find((v) => v.id === id)?.trust;
  const kindOf = (id: string) => (id === 'shareholder' ? 'owner' : ['star', 'veteran', 'prospect'].includes(id) ? 'player' : 'staff') as 'owner' | 'player' | 'staff';
  const act = (itemId: string, a: BoardAction) => run((c) => decideItem(c, itemId, a));
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet br-sheet" role="dialog" aria-label="Réunion de direction" data-testid="boardroom" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        {!m ? <p>Aucune réunion de direction pour l’instant. Le directeur général la convoque le premier lundi du mois.</p> : (
          <>
            <p className="md-kicker">Réunion de direction · {shortDate(m.date)}{m.status === 'open' ? ` · à tenir avant le ${shortDate(m.deadline)}` : ''}</p>
            <h2 className="rd-title">Ordre du jour</h2>
            {m.status === 'open' && (
              <div className="br-open">
                <p>{m.items.length} sujet{m.items.length > 1 ? 's' : ''}. Sans vous, le directeur général tranchera seul jeudi, et l’actionnaire le remarquera.</p>
                <button className="primary" onClick={() => run((c) => holdMeeting(c))} disabled={slotsLeft(career) <= 0} data-testid="br-hold">Tenir la réunion <small>1 créneau</small></button>
              </div>
            )}
            {m.status === 'closed' && <p className="rd-closed">{m.auto ? 'Réunion tenue sans vous par le directeur général.' : 'Réunion close.'}</p>}
            <ol className="br-items">
              {m.items.map((it) => (
                <li key={it.id} className={`br-item ${it.decision ? 'done' : ''}`} data-testid="br-item">
                  <h3>{it.title}{it.postponed > 0 && <small> · reporté {it.postponed} fois</small>}</h3>
                  <p className="br-ctx">{it.context}</p>
                  <ul className="br-pos">
                    {it.positions.map((p) => (
                      <li key={p.agent}>
                        <Avatar kind={kindOf(p.agent)} colors={colors} label={p.name} size={32} {...(trust(p.agent) !== undefined ? { mood: trust(p.agent)! } : {})} />
                        <span><b>{p.name}</b> : « {it.options.find((o) => o.id === p.optionId)?.label} », {p.reason}.</span>
                      </li>
                    ))}
                  </ul>
                  {it.decision ? <p className="br-decision">Décision : {it.decision}</p> : m.status === 'held' && (
                    <div className="br-opts">
                      {it.options.map((o) => {
                        const pro = it.positions.filter((p) => p.optionId === o.id).map((p) => p.name);
                        return (
                          <button key={o.id} onClick={() => act(it.id, { kind: 'option', optionId: o.id })}>
                            <strong>{o.label}</strong><small>{o.effect}{pro.length ? ` Pour : ${pro.join(', ')}.` : ''}</small>
                          </button>
                        );
                      })}
                      <div className="br-side">
                        <button onClick={() => act(it.id, { kind: 'delegate' })}>Déléguer au responsable</button>
                        <button onClick={() => act(it.id, { kind: 'postpone' })}>Reporter</button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
