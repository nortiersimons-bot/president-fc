/** Réseau local : relations avec les acteurs du territoire et projets communs. */
import { useState } from 'react';
import { ACTORS, cents, formatEuros, grudge, territoryOf, territoryProjects, type ActorId, type Career, type ProjectId } from '@president-fc/engine';
import { shortDate } from './format.ts';

const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));
const tone = (v: number) => (v >= 60 ? 'var(--win)' : v >= 40 ? 'var(--accent)' : 'var(--loss)');
const mood = (v: number) => (v >= 75 ? 'allié' : v >= 60 ? 'bienveillant' : v >= 40 ? 'neutre' : v >= 30 ? 'méfiant' : 'hostile');

export function TerritoryScreen({ career, onStart }: { career: Career; onStart: (id: ProjectId) => void }) {
  const t = territoryOf(career);
  const projects = territoryProjects(career);
  const [open, setOpen] = useState<ActorId | null>(null);
  const ids = Object.keys(ACTORS) as ActorId[];
  return (
    <>
      <section className="card" data-testid="territory">
        <h2>Réseau local</h2>
        <p className="small">Recevoir ou refuser leurs demandes dans l’agenda change ces relations. Chacun se souvient de vos derniers gestes.</p>
        <ul className="actors">
          {ids.map((id) => {
            const v = Math.round(t.relations[id]);
            const g = grudge(career, id);
            const last = t.memory[id][0];
            return (
              <li key={id} className="actor">
                <button className="actor-head" aria-expanded={open === id} aria-label={`${ACTORS[id].label} : relation ${v} sur 100, ${mood(v)}`} onClick={() => setOpen(open === id ? null : id)}>
                  <span className="actor-name">{ACTORS[id].label}</span>
                  <span className="actor-val" style={{ color: tone(v) }}>{v} · {mood(v)}</span>
                  <span className="meter" aria-hidden="true"><span className="meter-track"><span className="meter-fill" style={{ width: `${Math.max(3, v)}%`, background: tone(v) }} /></span></span>
                </button>
                {g && <p className="small warn-text">Il vous en veut encore : {g.text.toLowerCase()}.</p>}
                {open === id && (
                  <div className="small actor-more">
                    <p>Attend : {ACTORS[id].wants}.</p>
                    {last ? (
                      <ul>{t.memory[id].slice(0, 4).map((m, i) => <li key={i}>{shortDate(m.date)} · {m.text} <b style={{ color: m.delta >= 0 ? 'var(--win)' : 'var(--loss)' }}>{m.delta > 0 ? '+' : ''}{m.delta}</b></li>)}</ul>
                    ) : <p>Aucun contact pour l’instant.</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="card" data-testid="territory-projects">
        <h2>Projets avec le territoire</h2>
        {projects.map((p) => {
          const run = p.run;
          return (
            <article key={p.id} className="tproject" data-testid="tproject">
              <div className="row-between"><h3>{p.label}</h3>{run && <span className={`pill ${run.status === 'done' ? 'ok' : 'warn'}`}>{run.status === 'done' ? 'livré' : `livraison ${shortDate(run.doneOn)}`}</span>}</div>
              <p className="small">{p.pitch}</p>
              <div className="tp-figures">
                <span><small>Part du club</small><b>{eur(p.clubCost)}</b></span>
                {p.thirdCost > 0 && <span><small>{p.thirdLabel}</small><b>{eur(p.thirdCost)}</b></span>}
                <span><small>Durée</small><b>{p.days} j</b></span>
                {p.delayRisk > 0 && !run && <span className="warn-text"><small>Risque de retard</small><b>{p.delayRisk} %</b></span>}
              </div>
              <p className="small"><strong>Effet :</strong> {p.effectText}</p>
              {!run && p.blockers.length > 0 && <p className="small warn-text">{p.blockers.join(' · ')}</p>}
              {!run && <button className="primary block" disabled={career.phase === 'ended' || p.blockers.length > 0} onClick={() => onStart(p.id)}>Lancer le projet</button>}
            </article>
          );
        })}
      </section>
    </>
  );
}
