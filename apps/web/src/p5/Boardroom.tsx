/**
 * Phase 5 · Réunion de direction (M4). Ordre du jour, position de chaque responsable, décision par sujet.
 * Toute la logique est dans le moteur (boardroom.ts).
 */
import { useState } from 'react';
import { agentViews, boardroomScene, currentMeeting, decideItem, holdMeeting, slotsLeft, studyCost, type BoardAction, type Career, type FollowUp, type Meeting } from '@president-fc/engine';
import { compactEuros } from '../ui.tsx';
import { shortDate } from '../format.ts';
import { Avatar, faceOf } from './Avatar.tsx';

const fmtTrack = (f: FollowUp, v: number) => f.unit === 'eur' ? compactEuros(v / 100) : f.unit === 'pos' ? `${v}${v === 1 ? 'er' : 'e'}` : `${Math.round(v)}/100`;
/** Sens du changement : pour un classement, descendre dans le tableau est une baisse. */
const trend = (f: FollowUp) => { const d = f.unit === 'pos' ? f.before - f.now : f.now - f.before; return d > 0 ? 'pos' : d < 0 ? 'neg' : ''; };

/** Couleurs des options d'un sujet : les avis opposés se distinguent d'un coup d'œil (et par leur libellé). */
const OPT_COLORS = ['#2f7dc0', '#d08b2c', '#7a55b8', '#3a9a5b'];
const SEAT_AREAS = ['t1', 'b1', 't2', 'b2', 't3', 'b3'];

/**
 * Lot C · la salle du conseil : autour de la table, le président en bout, le directeur général en face, chaque
 * responsable qui a un avis sur l'ordre du jour. Pour le sujet choisi, chacun montre l'option qu'il défend.
 */
export function BoardroomRoom({ career, m }: { career: Career; m: Meeting }) {
  const scene = boardroomScene(career, m);
  const colors = career.world.clubs[career.clubId]!.colors;
  const firstOpen = m.items.findIndex((it) => !it.decision);
  const [sel, setSel] = useState(Math.max(0, firstOpen));
  const it = m.items[Math.min(sel, m.items.length - 1)];
  if (!it) return null;
  const colorOf = (optionId: string) => OPT_COLORS[Math.max(0, it.options.findIndex((o) => o.id === optionId)) % OPT_COLORS.length]!;
  const others = scene.seats.filter((x) => x.agent !== 'president' && x.agent !== 'DG');
  const head = scene.seats.find((x) => x.agent === 'president')!;
  const foot = scene.seats.find((x) => x.agent === 'DG');
  const seat = (x: typeof head, area: string) => {
    const opt = x.stances[it.id];
    const label = opt ? it.options.find((o) => o.id === opt)?.label : undefined;
    return (
      <div key={x.agent} className={`br-seat ${opt ? 'has' : ''}`} style={{ gridArea: area }} data-testid="br-seat" data-agent={x.agent} data-stance={opt ?? ''}>
        <Avatar kind={x.kind === 'president' ? 'owner' : x.kind} colors={colors} label={x.name} size={40} {...(x.trust !== null ? { mood: x.trust } : {})} {...faceOf(career, x.refId)} />
        <b>{x.agent === 'president' ? 'Vous' : x.name.split(' ')[0]}</b>
        {label ? <span className="br-chip" style={{ background: colorOf(opt!) }}>{label}</span> : <small>{x.agent === 'president' ? 'tranchez' : x.agent === 'DG' ? 'procès-verbal' : 'sans avis'}</small>}
      </div>
    );
  };
  return (
    <section className="br-room-wrap" aria-label="Salle du conseil" data-testid="br-room">
      <div className="br-topics" role="tablist" aria-label="Sujet à l’ordre du jour">
        {m.items.map((x, i) => (
          <button key={x.id} role="tab" aria-selected={i === sel} className={`${i === sel ? 'on' : ''} ${x.decision ? 'done' : ''}`} onClick={() => setSel(i)} data-testid="br-topic">
            {i + 1}. {x.title}{scene.contested.includes(x.id) && !x.decision ? <em> · désaccord</em> : ''}{x.decision ? ' ✓' : ''}
          </button>
        ))}
      </div>
      <div className="br-room">
        {seat(head, 'h')}
        <div className="br-table" style={{ gridArea: 'tb' }}>
          {scene.documents.length > 0 && <span className="br-docs" title="Notes d’étude">{scene.documents.length} note{scene.documents.length > 1 ? 's' : ''} d’étude</span>}
          <span className="br-table-t">{it.decision ? `Décidé : ${it.decision}` : it.title}</span>
        </div>
        {foot && seat(foot, 'f')}
        {others.slice(0, SEAT_AREAS.length).map((x, i) => seat(x, SEAT_AREAS[i]!))}
      </div>
      <ul className="br-legend">
        {it.options.map((o) => {
          const pro = scene.seats.filter((x) => x.stances[it.id] === o.id).map((x) => x.name.split(' ')[0]);
          return <li key={o.id}><i style={{ background: colorOf(o.id) }} /><b>{o.label}</b>{pro.length ? ` : ${pro.join(', ')}` : ' : personne'}</li>;
        })}
      </ul>
      {scene.commitments.length > 0 && (
        <div className="br-commit" data-testid="br-commitments">
          <b>Engagements pris en séance</b>
          <ul>{scene.commitments.map((k) => <li key={k.text}>{k.text} · échéance {shortDate(k.dueOn)}</li>)}</ul>
        </div>
      )}
    </section>
  );
}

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
            {(career.boardroom?.notices ?? []).map((n) => (
              <p key={n.staffId} className="br-notice" data-testid="br-notice">{n.name} a donné sa démission : préavis de {n.weeks} semaine{n.weeks > 1 ? 's' : ''}, départ le {shortDate(n.leavesOn)}.</p>
            ))}
            {m.followUps && m.followUps.length > 0 && (
              <section className="br-follow" data-testid="br-follow">
                <h3>Suivi des décisions du mois dernier</h3>
                <ul>
                  {m.followUps.map((f) => (
                    <li key={f.title}><span><b>{f.title}</b> · {f.decision}</span><span className={trend(f)}>{f.label} : {fmtTrack(f, f.before)} → {fmtTrack(f, f.now)}</span></li>
                  ))}
                </ul>
              </section>
            )}
            <BoardroomRoom career={career} m={m} />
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
                  {it.study?.text && (
                    <p className="br-study" data-testid="br-study">
                      <b>Note d’étude</b> {it.study.text} Recommandation : « {it.options.find((o) => o.id === it.study!.recommend)?.label ?? '—'} ».
                    </p>
                  )}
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
                        {(() => { const cost = studyCost(career, it); return cost !== null && <button onClick={() => act(it.id, { kind: 'study' })} data-testid="br-study-ask">Demander une étude <small>{compactEuros(cost)} · réponse à la prochaine réunion</small></button>; })()}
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
