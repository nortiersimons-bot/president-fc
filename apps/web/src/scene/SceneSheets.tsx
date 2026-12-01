/**
 * Transformation immersive · niveau 2 « Action » : la conversation avec une personne et la fiche d'un bâtiment.
 * Chaque geste passe par runCommand ; la fenêtre montre ensuite ce que le moteur a écrit (événements, effets).
 */
import { useState } from 'react';
import {
  conversationOf, playerConversationOf, runCommand, sceneView,
  type BuildingId, type Career, type JournalEntry, type SceneCommand, type StaffRole,
} from '@president-fc/engine';
import { figureSvg, moodOf } from './art.ts';
import { MOOD_LABEL } from './CampusScene.tsx';
import { shortDate } from '../format.ts';
import { artUrl, pickBuildingArt, useArtManifest } from './assets.ts';

type Act = (fn: (c: Career) => string) => void;

function Outcome({ events, message }: { events: JournalEntry[]; message: string }) {
  return (
    <section className="cs-outcome" role="status" data-testid="command-outcome">
      <h3>Ce qui a changé</h3>
      <p>{message}</p>
      {events.length > 0 && (
        <ul>
          {events.map((e) => (
            <li key={e.id}>
              <span className="cs-o-d">{shortDate(e.date)}</span> <b>{e.title}</b>
              {e.effects.length > 0 && <small> · {e.effects.map((f) => f.label + (f.delta ? ` (${f.delta > 0 ? '+' : ''}${f.delta})` : '')).join(', ')}</small>}
            </li>
          ))}
        </ul>
      )}
      <small className="muted-c">Retrouvez-le dans le journal, avec sa cause (« Pourquoi ? »).</small>
    </section>
  );
}

/** Exécute une commande ; en cas de refus, rien n'a changé et le message est montré dans la fenêtre. */
function useCommand(career: Career, onAct: Act) {
  const [result, setResult] = useState<{ ok: boolean; message: string; events: JournalEntry[] } | null>(null);
  const run = (cmd: SceneCommand) => {
    const r = runCommand(career, cmd);
    setResult(r);
    if (r.ok) onAct(() => r.message);
  };
  return { result, run };
}

export function ConversationSheet({ career, role, onClose, onAct, onOpenDossier, onPerson }: {
  career: Career; role: StaffRole; onClose: () => void; onAct: Act; onOpenDossier: (id: number) => void; onPerson: (r: StaffRole) => void;
}) {
  const { result, run } = useCommand(career, onAct);
  const conv = conversationOf(career, role);
  if (!conv) return null;
  const { person } = conv;
  const mood = moodOf(person.mood);
  const colors = sceneView(career).colors;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet cs-conv" role="dialog" aria-label={`Conversation : ${person.name}`} data-testid="conversation" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <header className="cs-conv-head">
          <svg viewBox="0 0 32 72" className="cs-conv-fig" aria-hidden="true" dangerouslySetInnerHTML={{ __html: figureSvg(person.id, person.age, person.role, mood, colors) }} />
          <div>
            <span className="p5-kicker">{person.roleLabel} · {person.age} ans</span>
            <h2>{person.name}</h2>
            <span className={`cs-mood-tag m-${mood}`}>{MOOD_LABEL[mood]} · humeur {person.mood}</span>
            <span className="cs-dims small" data-testid="person-dims">Relation {person.relation}/100 · confiance {person.trust}/100{person.present ? '' : ` · ${person.where}`}</span>
          </div>
        </header>
        <div className="cs-lines">
          {conv.lines.map((l, i) => <p key={i} className="cs-line">« {l} »</p>)}
        </div>
        <ul className="cs-choices">
          {conv.choices.map((ch) => (
            <li key={ch.label}>
              <button
                className={ch.openDossier ? 'primary' : 'secondary'}
                data-choice={ch.command?.kind ?? 'dossier'}
                onClick={() => (ch.openDossier ? onOpenDossier(ch.openDossier) : ch.openPerson ? onPerson(ch.openPerson) : ch.command && run(ch.command))}
              >
                <strong>{ch.label}</strong>
                <small>{ch.detail}</small>
              </button>
            </li>
          ))}
        </ul>
        {result && (result.ok ? <Outcome events={result.events} message={result.message} /> : <p className="error" role="alert">{result.message}</p>)}
      </div>
    </div>
  );
}

export function BuildingSceneSheet({ career, id, onClose, onPerson, onOpenDossier, onMore }: {
  career: Career; id: BuildingId; onClose: () => void; onPerson: (r: StaffRole) => void; onOpenDossier: (id: number) => void; onMore: () => void;
}) {
  const view = sceneView(career);
  const b = view.buildings.find((x) => x.id === id)!;
  const here = view.people.filter((p) => p.at === id);
  const owner = view.people.find((p) => p.role === b.ownerRole);
  const dossier = career.sim?.dossiers.find((d) => d.status === 'ouvert' && d.data.building === id);
  const art = pickBuildingArt(useArtManifest(), id, b.level, b.state, !!b.works);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet cs-bsheet" role="dialog" aria-label={`Lieu : ${b.label}`} data-testid="scene-building" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <span className="p5-kicker">Lieu · niveau {b.level} / 5</span>
        <h2>{b.label}</h2>
        {art && <img className="cs-bimg" src={artUrl(art.src)} width={art.w} height={art.h} alt="" data-art={art.key} decoding="async" />}
        <div className="cs-state">
          <span>État</span>
          <span className="p5-bar"><i style={{ width: `${b.state}%` }} className={b.state < 45 ? 'bad' : b.state < 70 ? 'warn' : 'ok'} /></span>
          <b>{b.state}/100</b>
        </div>
        {b.works && <p className="cs-works-line">Chantier ({b.works.kind === 'renovation' ? 'rénovation' : 'extension'}) : {Math.round(b.works.progress * 100)} %, fin prévue le {shortDate(b.works.end)}{b.works.delayed ? ', en retard' : ''}.</p>}
        <p className="small">{b.effect}</p>
        {dossier && <button className="primary cs-wide" onClick={() => onOpenDossier(dossier.id)} data-testid="building-dossier">Dossier ouvert : {dossier.title}</button>}
        <h3>Qui est là</h3>
        {here.length === 0 && !owner ? <p className="small muted-c">Personne en ce moment.</p> : (
          <ul className="cs-here">
            {[...here, ...(owner && !here.includes(owner) ? [owner] : [])].map((p) => (
              <li key={p.id}>
                <button className="secondary" onClick={() => onPerson(p.role)}>
                  Parler à {p.name} <small>({p.roleLabel.toLowerCase()}{p.role === b.ownerRole ? ', responsable du lieu' : ''})</small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p><button className="link small" onClick={onMore}>Dossiers et chiffres du campus</button></p>
      </div>
    </div>
  );
}

export function PlayerConversationSheet({ career, playerId, onClose, onOpenDossier, onPerson }: {
  career: Career; playerId: string; onClose: () => void; onOpenDossier: (id: number) => void; onPerson: (r: StaffRole) => void;
}) {
  const conv = playerConversationOf(career, playerId);
  if (!conv) return null;
  const { player } = conv;
  const mood = moodOf(player.mood);
  const colors = sceneView(career).colors;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet cs-conv" role="dialog" aria-label={`Conversation : ${player.name}`} data-testid="player-conversation" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <header className="cs-conv-head">
          <svg viewBox="0 0 32 72" className="cs-conv-fig" aria-hidden="true" dangerouslySetInnerHTML={{ __html: figureSvg(player.id, player.age, 'player', mood, colors) }} />
          <div>
            <span className="p5-kicker">Joueur · {player.position} · {player.age} ans</span>
            <h2>{player.name}</h2>
            <span className={`cs-mood-tag m-${mood}`}>{MOOD_LABEL[mood]} · moral {player.mood}/100</span>
          </div>
        </header>
        <div className="cs-lines">{conv.lines.map((l, i) => <p key={i} className="cs-line">« {l} »</p>)}</div>
        <ul className="cs-choices">
          {conv.choices.map((ch) => (
            <li key={ch.label}>
              <button className={ch.openDossier ? 'primary' : 'secondary'} data-choice={ch.openDossier ? 'dossier' : 'person'}
                onClick={() => (ch.openDossier ? onOpenDossier(ch.openDossier) : ch.openPerson && onPerson(ch.openPerson))}>
                <strong>{ch.label}</strong>
                <small>{ch.detail}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
