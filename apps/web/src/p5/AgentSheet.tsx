/**
 * Phase 5 · Fiche d'un personnage : confiance, positions sur les cinq sujets, mémoire de ce que le président a fait,
 * liens avec les autres personnages. Le contrat et les compétences restent sur les fiches existantes.
 */
import { AGENTS_METHOD, TOPICS, TOPIC_LABEL, agentViews, opinion, personaOf, personaTraits, tieOf, type AgentKind, type Career } from '@president-fc/engine';
import { shortDate } from '../format.ts';
import { Avatar, faceOf } from './Avatar.tsx';
import { PersonAmbition } from './PersonCareer.tsx';

const tieWord = (v: number) => (v >= 70 ? 'alliés' : v >= 55 ? 'bonne entente' : v > 45 ? 'neutre' : v > 30 ? 'tensions' : 'hostiles');

export function AgentSheet({ career, id, onClose, onOpenStaff, onOpenPlayer }: {
  career: Career; id: AgentKind; onClose: () => void; onOpenStaff: (id: string) => void; onOpenPlayer: (id: string) => void;
}) {
  const all = agentViews(career);
  const a = all.find((x) => x.id === id);
  if (!a) return null;
  const club = career.world.clubs[career.clubId]!;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet p5-agent" role="dialog" aria-label={`Fiche : ${a.name}`} data-testid="agent-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <header className="p5-agent-head">
          <Avatar kind={a.kind} colors={club.colors} mood={a.trust} size={72} label={a.name} {...faceOf(career, a.refId)} />
          <div>
            <span className="p5-kicker">{a.role}</span>
            <h2>{a.name}</h2>
            <div className="p5-trust"><span>Confiance envers vous</span><strong>{a.trust}</strong><small>/100</small></div>
            <span className="p5-bar"><i style={{ width: `${Math.max(2, a.trust)}%` }} /></span>
          </div>
        </header>

        {a.kind === 'player' && a.refId && career.world.players[a.refId] && (() => {
          const traits = personaTraits(personaOf(career, career.world.players[a.refId!]!));
          return traits.length ? <p className="p5-traits" data-testid="agent-traits">Caractère : {traits.join(' · ')}</p> : null;
        })()}
        {a.refId && <PersonAmbition career={career} personId={a.refId} />}
        <h3>Ses positions</h3>
        <ul className="p5-stance">
          {TOPICS.map((t) => {
            const v = a.stance[t];
            const op = opinion(career, a.id, t);
            return (
              <li key={t}>
                <span className="p5-st-k">{TOPIC_LABEL[t]}</span>
                <span className="p5-st-scale" aria-label={`${v > 0 ? 'pour' : v < 0 ? 'contre' : 'neutre'} (${v})`}>
                  <i className="mid" />
                  <b style={{ left: `${((v + 2) / 4) * 100}%` }} className={v > 0.5 ? 'pos' : v < -0.5 ? 'neg' : ''} />
                </span>
                {op && <small>{op.text}</small>}
              </li>
            );
          })}
        </ul>

        <h3>Ce dont il se souvient</h3>
        {a.memory.length === 0 ? <p className="small muted-c">Rien de marquant entre vous pour l’instant.</p> : (
          <ul className="p5-memory">
            {a.memory.map((m, i) => (
              <li key={i}><span className="muted-c">{shortDate(m.date)}</span> {m.text} <b className={m.delta >= 0 ? 'pos' : 'neg'}>{m.delta > 0 ? '+' : ''}{m.delta}</b></li>
            ))}
          </ul>
        )}

        <h3>Ses relations</h3>
        <ul className="p5-ties">
          {all.filter((x) => x.id !== a.id).map((x) => {
            const v = tieOf(career, a.id, x.id);
            return <li key={x.id}><span>{x.name} <small className="muted-c">{x.role}</small></span><b className={v >= 55 ? 'pos' : v <= 45 ? 'neg' : ''}>{tieWord(v)}</b></li>;
          })}
        </ul>

        {a.refId && (a.kind === 'staff'
          ? <button className="secondary block" onClick={() => { onClose(); onOpenStaff(a.refId!); }}>Contrat et compétences</button>
          : a.kind === 'player' ? <button className="secondary block" onClick={() => { onClose(); onOpenPlayer(a.refId!); }}>Fiche du joueur</button> : null)}
        <p className="muted small">{AGENTS_METHOD}</p>
      </div>
    </div>
  );
}
