/**
 * Reconstruction · Lot A : « Pendant ce temps » (ce qui a changé, qui l'a fait, pourquoi) et « Ce qui vient »
 * (suites programmées par vos décisions passées). Contrôle a posteriori des choix du staff.
 */
import { useState } from 'react';
import {
  disavowAct, disavowDossier, journalNature, reviewableActs, JOURNAL_NATURE_LABEL, reviewableDossiers, simOf, upcomingEffects,
  type Career, type JournalEntry,
} from '@president-fc/engine';
import { shortDate } from '../format.ts';
import { Icon } from '../ui.tsx';
import { CauseChain } from './SimDossier.tsx';

const BY: Record<JournalEntry['by'], string> = { president: 'Vous', delegue: 'Délégué', initiative: 'Initiative', monde: 'Monde' };

export function JournalPanel({ career, onOpenDossier, onAct, limit = 8 }: {
  career: Career; onOpenDossier: (id: number) => void; onAct: (fn: (c: Career) => string) => void; limit?: number;
}) {
  const [why, setWhy] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  const s = simOf(career);
  const entries = [...s.journal].filter((e) => e.kind !== 'signal' || e.by === 'initiative').reverse().slice(0, all ? 60 : limit);
  const coming = upcomingEffects(career, 90).slice(0, 6);
  const review = reviewableDossiers(career);
  const acts = reviewableActs(career);
  return (
    <section className="rc-journal" aria-labelledby="rc-journal-h" data-testid="sim-journal">
      <h2 id="rc-journal-h" className="p5-h"><Icon name="inbox" size={16} />Pendant ce temps</h2>
      {review.length > 0 && (
        <ul className="rc-review">
          {review.map((d) => (
            <li key={d.id}>
              <span><b>{d.decidedBy}</b> a tranché « {d.title} » : {d.options.find((o) => o.id === d.choice)?.label}.</span>
              <span className="rc-review-a">
                <button className="link small" onClick={() => onOpenDossier(d.id)}>Voir</button>
                <button className="link small" aria-label={`Désavouer ${d.decidedBy} sur « ${d.title} »`} onClick={() => { const e = disavowDossier(career, d.id); onAct(() => e ?? 'Vous avez désavoué ce choix. Votre responsable s’en souviendra.'); }}>Désavouer</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {acts.length > 0 && (
        <ul className="rc-review" aria-label="Actes conclus seuls par vos responsables, encore désavouables">
          {acts.map((a) => (
            <li key={`${a.date}|${a.actor}|${a.action}|${a.detail}`}>
              <span><b>{a.actor}</b> a conclu seul : {a.action.toLowerCase()} ({a.detail}).</span>
              <span className="rc-review-a">
                <button className="link small" aria-label={`Désavouer ${a.actor} : ${a.action}`} onClick={() => { const e = disavowAct(career, a); onAct(() => e ?? 'Désavoué : l’acte reste conclu, mais ce mandat repasse en validation par vous.'); }}>Désavouer</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {entries.length === 0 ? <p className="small muted-c">Rien de marquant pour l’instant.</p> : (
        <ol className="rc-entries">
          {entries.map((e) => (
            <li key={e.id} className={e.major ? 'major' : ''}>
              <span className="rc-entry-h">
                <span className="rc-chain-d">{shortDate(e.date)}</span>
                <span className={`rc-by by-${e.by}`}>{BY[e.by]}</span>
                <em className={`rc-cert nat-${journalNature(e)}`}>{JOURNAL_NATURE_LABEL[journalNature(e)]}</em>
              </span>
              <span className="rc-entry-t">
                {e.dossierId ? <button className="linkish" onClick={() => onOpenDossier(e.dossierId!)}>{e.title}</button> : e.title}
              </span>
              {e.kind === 'decision' && e.detail && <small className="rc-entry-ctx">{e.detail}</small>}
              {e.effects.length > 0 && <small className="rc-entry-fx">{e.effects.slice(0, 3).map((f) => f.label).join(' · ')}</small>}
              {e.causes.length > 0 && (why === e.id ? <CauseChain career={career} id={e.id} /> : <button className="link small" aria-expanded={false} aria-label={`Pourquoi : ${e.title}`} onClick={() => setWhy(e.id)}>Pourquoi ?</button>)}
            </li>
          ))}
        </ol>
      )}
      {s.journal.length > limit && <button className="link small" onClick={() => setAll(!all)}>{all ? 'Réduire' : 'Tout le journal'}</button>}
      {coming.length > 0 && (
        <>
          <h3 className="rc-sub">Ce qui vient</h3>
          <ul className="rc-coming">
            {coming.map((f) => <li key={f.id}><span className="rc-chain-d">{shortDate(f.due)}</span>{f.label}</li>)}
          </ul>
        </>
      )}
    </section>
  );
}
