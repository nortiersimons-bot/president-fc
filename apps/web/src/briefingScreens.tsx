/** Briefing de la semaine : ce qui exige une décision, puis ce qui mérite surveillance, puis le reste. */
import { useState } from 'react';
import { weeklyBriefing, type BriefingTarget, type Career } from '@president-fc/engine';
import { shortDate } from './format.ts';
import { Icon } from './ui.tsx';

const LEVEL = { urgent: 'Urgent', watch: 'À surveiller', ok: 'En ordre' } as const;

export function BriefingCard({ career, onGo }: { career: Career; onGo: (t: BriefingTarget) => void }) {
  const b0 = weeklyBriefing(career);
  // Phase 4 : sur l'accueil, les décisions et le prochain match ont déjà leur bloc ; le briefing ne les répète pas.
  const b = { ...b0, items: b0.items.filter((x) => x.target !== 'home' && !(x.area === 'Sport' && !x.target)) };
  const [all, setAll] = useState(false);
  const hot = b.items.filter((x) => x.level !== 'ok').slice(0, 5);
  // Semaine calme : on montre quand même l'essentiel (sport, finances, vestiaire).
  const shown = all ? b.items : hot.length ? hot : b.items.slice(0, 3);
  const rest = b.items.length - shown.length;
  return (
    <section className="card briefing" data-testid="briefing" aria-labelledby="briefing-h">
      <div className="row-between">
        <h2 id="briefing-h">Briefing de la semaine</h2>
        <span className="small muted-c">semaine du {shortDate(b.weekOf)}</span>
      </div>
      {!hot.length && <p className="small">Rien d’alarmant cette semaine.</p>}
      <ul className="brief-list">
        {shown.map((x, i) => (
          <li key={i} className={`brief ${x.level}`}>
            <span className="brief-dot" aria-hidden="true" />
            <span className="brief-t"><span className="brief-k">{x.area} · {LEVEL[x.level]}</span>{x.text}</span>
            {x.target && x.target !== 'home' && <button className="icon brief-go" aria-label={`Ouvrir : ${x.area}`} onClick={() => onGo(x.target!)}><Icon name="chevron" size={16} /></button>}
          </li>
        ))}
      </ul>
      {rest > 0 && <button className="linkish" onClick={() => setAll(true)}>Voir les {rest} autres points</button>}
    </section>
  );
}
