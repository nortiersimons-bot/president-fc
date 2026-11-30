import { PostMatchReaction } from './postMatchScreens.tsx';
import type { PostMatchOption } from '@president-fc/engine';
import { useState } from 'react';
import { DILEMMA_METHOD, dilemmasOf, pendingDilemmas, slotsLeft, type Career } from '@president-fc/engine';
import { shortDate } from './format.ts';
import { Icon, Fine } from './ui.tsx';

/** Haut de l'accueil : ce qu'il y a à décider aujourd'hui (dilemmes et dossiers), puis les suites des décisions. */
export function TodayPanel({ career, onChoose, onOpenProposal, onReact, noReaction }: {
  career: Career;
  /** Nouvelle interface : la réaction d'après-match est déjà en tête du bureau (pas de doublon). */
  noReaction?: boolean;
  onReact: (fixtureId: string, optionId: PostMatchOption['id']) => string | undefined;
  onChoose: (id: string, optionId: string) => string | undefined;
  onOpenProposal: (id: string) => void;
}) {
  const dilemmas = pendingDilemmas(career);
  const proposals = career.proposals.filter((p) => p.status === 'pending');
  const followUps = dilemmasOf(career).log.filter((o) => o.later).slice(0, 3);
  const [flash, setFlash] = useState<{ title: string; text: string } | null>(null);
  const total = dilemmas.length + proposals.length;
  const noSlot = slotsLeft(career) === 0;
  return (
    <section className="today" data-testid="today">
      <header className="today-head">
        <span className="today-k">Bureau du président</span>
        <strong>{total === 0 ? 'Rien d’urgent aujourd’hui' : `${total} décision${total > 1 ? 's' : ''} vous attend${total > 1 ? 'ent' : ''}`}</strong>
      </header>

      {flash && (
        <div className="impact" role="status" key={flash.title + flash.text}>
          <span className="impact-k">Décision prise · {flash.title}</span>
          <span>{flash.text}</span>
        </div>
      )}

      {!noReaction && <PostMatchReaction career={career} onReact={onReact} />}

      {proposals.map((p) => (
        <button key={p.id} className="todo" onClick={() => onOpenProposal(p.id)}>
          <span className="todo-tag">Dossier</span>
          <span className="todo-t"><strong>{p.title}</strong><small>{p.reserved ? 'Domaine réservé · bloque le temps' : 'Bloque le temps jusqu’à votre réponse'}</small></span>
          <Icon name="chevron" size={16} />
        </button>
      ))}

      {dilemmas.map((d) => (
        <article key={d.id} className="dilemma" data-testid="dilemma">
          <div className="dilemma-top">
            <span className="todo-tag hot">Dilemme</span>
            <span className="small muted-c">jusqu’au {shortDate(d.expires)}</span>
          </div>
          <h3>{d.title}</h3>
          <p className="small">{d.situation}</p>
          <div className="choices">
            {d.options.map((o) => {
              const blocked = !!o.fx.slot && noSlot;
              return (
                <button key={o.id} className="choice" disabled={blocked} onClick={() => { const r = onChoose(d.id, o.id); if (r) setFlash({ title: d.title, text: r }); }}>
                  <strong>{o.label}</strong>
                  <span className="small">{blocked ? 'Agenda plein cette semaine' : o.effect}</span>
                </button>
              );
            })}
          </div>
        </article>
      ))}

      {followUps.length > 0 && (
        <div className="followups">
          <span className="today-k">Ce que vos décisions ont donné</span>
          {followUps.map((o) => (
            <div key={o.id} className="followup">
              <span className="small muted-c">{shortDate(o.date)} · {o.title}</span>
              <span className="small"><strong>{o.choice}</strong> → {o.later}</span>
            </div>
          ))}
        </div>
      )}
      {dilemmas.length > 0 && <Fine>{DILEMMA_METHOD}</Fine>}
    </section>
  );
}
