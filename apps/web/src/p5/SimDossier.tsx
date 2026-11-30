/**
 * Reconstruction · Lot A : un dossier de décision. Situation et cause, personnes et positions, connu / incertain,
 * options avec coûts, gagnants, perdants, risques et suites, échéance, délégation au responsable.
 */
import { useState } from 'react';
import {
  ROLE_LABEL, causalChain, runCommand, delegateDossier, dossierById, formatEuros, cents, agentViews,
  type Career, type Dossier, type JournalEntry,
} from '@president-fc/engine';
import { shortDate } from '../format.ts';
import { Avatar } from './Avatar.tsx';

const BY_LABEL: Record<JournalEntry['by'], string> = { president: 'Vous', delegue: 'Délégué', initiative: 'Initiative', monde: 'Le monde' };
const CERT_LABEL: Record<JournalEntry['certainty'], string> = { fait: 'fait', estimation: 'estimation', rumeur: 'rumeur', projection: 'projection' };

export function CauseChain({ career, id }: { career: Career; id: number }) {
  const chain = causalChain(career, id);
  if (chain.length === 0) return null;
  return (
    <ol className="rc-chain" aria-label="Enchaînement des causes">
      {chain.map((e) => (
        <li key={e.id}>
          <span className="rc-chain-d">{shortDate(e.date)}</span>
          <span className={`rc-by by-${e.by}`}>{BY_LABEL[e.by]}</span>
          <span>{e.title}{e.certainty !== 'fait' && <em className="rc-cert"> ({CERT_LABEL[e.certainty]})</em>}</span>
        </li>
      ))}
    </ol>
  );
}

export function SimDossierSheet({ career, id, onClose, onAct }: {
  career: Career; id: number; onClose: () => void; onAct: (fn: (c: Career) => string) => void;
}) {
  const d: Dossier | undefined = dossierById(career, id);
  const [err, setErr] = useState<string | null>(null);
  if (!d) return null;
  const club = career.world.clubs[career.clubId]!;
  const open = d.status === 'ouvert';
  const people = agentViews(career);
  const days = Math.round((Date.parse(d.deadline) - Date.parse(career.world.currentDate)) / 86_400_000);
  const choose = (optionId: string) => {
    // Transformation : la décision passe par la commande typée du moteur (événements datés et reliés).
    const r = runCommand(career, { kind: 'decide', dossierId: d.id, optionId });
    if (!r.ok) { setErr(r.message); return; }
    onAct(() => `Décision prise : ${d.options.find((o) => o.id === optionId)!.label}`);
  };
  const delegate = () => {
    const e = delegateDossier(career, d.id);
    if (e) { setErr(e); return; }
    onAct(() => `Dossier confié : ${ROLE_LABEL[d.owner]}`);
  };
  const outcome = d.outcome ? career.sim?.journal.find((e) => e.id === d.outcome) : undefined;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet rc-dossier" role="dialog" aria-label={`Dossier : ${d.title}`} data-testid="sim-dossier" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <span className="p5-kicker">Dossier · {open ? (days <= 0 ? 'à trancher aujourd’hui' : `échéance dans ${days} jour${days > 1 ? 's' : ''}`) : `traité le ${shortDate(d.decidedOn ?? d.opened)} par ${d.decidedBy}`}</span>
        <h2>{d.title}</h2>
        <p>{d.situation}</p>

        <details className="rc-why">
          <summary>Pourquoi maintenant ?</summary>
          <CauseChain career={career} id={d.cause} />
        </details>

        {d.actors.length > 0 && (
          <>
            <h3>Ce qu’en pensent vos responsables</h3>
            <ul className="rc-voices">
              {d.actors.map((a) => {
                const v = people.find((p) => p.id === a.agent);
                const opt = d.options.find((o) => o.id === a.optionId);
                return (
                  <li key={a.who}>
                    <Avatar kind={v?.kind ?? 'staff'} colors={club.colors} mood={v?.trust ?? 50} label={a.who} size={36} />
                    <div>
                      <strong>{a.who}</strong> <small>{a.role}</small>
                      <p>« {a.argument} »</p>
                      <small className="rc-pick">Défend : <b>{opt?.label}</b> · conviction {a.confidence}/100</small>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="rc-know">
          {d.known.length > 0 && <div><h4>Ce qu’on sait</h4><ul>{d.known.map((k) => <li key={k}>{k}</li>)}</ul></div>}
          {d.uncertain.length > 0 && <div><h4>Ce qu’on ignore</h4><ul>{d.uncertain.map((k) => <li key={k}>{k}</li>)}</ul></div>}
        </div>

        <h3>{open ? 'Vos options' : 'Les options'}</h3>
        <ul className="rc-options">
          {d.options.map((o) => {
            const chosen = d.choice === o.id;
            return (
              <li key={o.id} className={chosen ? 'chosen' : ''}>
                <strong>{o.label}</strong>
                <p>{o.summary}</p>
                <dl>
                  {o.cost !== 0 && <><dt>Coût</dt><dd>{formatEuros(cents(o.cost))}{o.cost > 0 ? ' sur un an' : ''}</dd></>}
                  {o.gains.length > 0 && <><dt>Y gagnent</dt><dd>{o.gains.join(', ')}</dd></>}
                  {o.losers.length > 0 && <><dt>Y perdent</dt><dd>{o.losers.join(', ')}</dd></>}
                  {o.risk && <><dt>Risque</dt><dd>{o.risk}</dd></>}
                  {o.later.length > 0 && <><dt>Ensuite</dt><dd>{o.later.join(' ')}</dd></>}
                </dl>
                {open && <button className="primary" onClick={() => choose(o.id)} data-option={o.id}>{o.actions.some((a) => a.kind === 'slot') ? 'Choisir (1 créneau)' : 'Choisir'}</button>}
                {chosen && <span className="rc-chosen">Retenu</span>}
              </li>
            );
          })}
        </ul>
        {err && <p className="error" role="alert">{err}</p>}
        {open && (
          <p className="rc-delegate">
            <button className="secondary" onClick={delegate} data-testid="sim-delegate">Confier à {ROLE_LABEL[d.owner].toLowerCase()}</button>
            <small> Il tranchera selon sa position. Sans décision à l’échéance, c’est aussi lui qui tranche.</small>
          </p>
        )}
        {outcome && outcome.effects.length > 0 && (
          <>
            <h3>Effets constatés</h3>
            <ul className="rc-effects">{outcome.effects.map((e, i) => <li key={i}>{e.label}</li>)}</ul>
          </>
        )}
      </div>
    </div>
  );
}
