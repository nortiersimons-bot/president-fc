/** Réseau local : schéma du territoire, interlocuteurs, et projets communs avec leur entretien. */
import { useState } from 'react';
import { ACTORS, TEMPERAMENT, cents, formatEuros, grudge, territoryOf, territoryProjects, type ActorId, type Career, type ProjectId } from '@president-fc/engine';
import { shortDate } from './format.ts';

const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));
const tone = (v: number) => (v >= 60 ? 'var(--ok-text)' : v >= 40 ? 'var(--brand-text)' : 'var(--danger-text)');
const mood = (v: number) => (v >= 75 ? 'allié' : v >= 60 ? 'bienveillant' : v >= 40 ? 'neutre' : v >= 30 ? 'méfiant' : 'hostile');
const SHORT: Record<ActorId, string> = { commune: 'Commune', riverains: 'Riverains', commercants: 'Commerçants', police: 'Police', amateur: 'Club amateur', ecole: 'Écoles', media: 'Média local' };

/** Schéma : le club au centre, chaque acteur autour, le trait dit l'état de la relation. */
function TerritoryMap({ career, onPick }: { career: Career; onPick: (id: ActorId) => void }) {
  const t = territoryOf(career);
  const ids = Object.keys(ACTORS) as ActorId[];
  const W = 360, H = 230, cx = W / 2, cy = H / 2, R = 88;
  const pos = (i: number) => ({ x: cx + R * 1.35 * Math.cos((i / ids.length) * 2 * Math.PI - Math.PI / 2), y: cy + R * Math.sin((i / ids.length) * 2 * Math.PI - Math.PI / 2) });
  const running = new Set(t.projects.filter((r) => r.status === 'running').flatMap((r) => Object.keys(territoryProjects(career).find((p) => p.id === r.id)!.needs)));
  return (
    <svg className="terr-map" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Schéma du territoire : ${ids.map((k) => `${SHORT[k]} ${Math.round(t.relations[k])}`).join(', ')}`}>
      {ids.map((k, i) => {
        const p = pos(i);
        const v = t.relations[k];
        return <line key={k} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={tone(v)} strokeWidth={1 + (v / 100) * 4} strokeDasharray={v < 40 ? '4 4' : undefined} opacity={0.85} />;
      })}
      <circle cx={cx} cy={cy} r={22} className="terr-club" />
      <text x={cx} y={cy + 4} textAnchor="middle" className="terr-club-t">Club</text>
      {ids.map((k, i) => {
        const p = pos(i);
        const v = Math.round(t.relations[k]);
        return (
          <g key={k} className="terr-node" role="button" tabIndex={0} aria-label={`${ACTORS[k].label} : ${v} sur 100`} onClick={() => onPick(k)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onPick(k); }}>
            <rect className="terr-hit" x={p.x - 32} y={p.y > cy ? p.y - 26 : p.y - 38} width={64} height={64} rx={8} />
            <circle cx={p.x} cy={p.y} r={7 + ACTORS[k].influence * 2} fill={tone(v)} />
            {running.has(k) && <circle cx={p.x} cy={p.y} r={14 + ACTORS[k].influence * 2} className="terr-busy" />}
            <text x={p.x} y={p.y + (p.y > cy ? 26 : -16)} textAnchor="middle" className="terr-label">{SHORT[k]} {v}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function TerritoryScreen({ career, onStart, onUpkeep }: { career: Career; onStart: (id: ProjectId) => void; onUpkeep: (id: ProjectId, on: boolean) => void }) {
  const t = territoryOf(career);
  const projects = territoryProjects(career);
  const [open, setOpen] = useState<ActorId | null>(null);
  const ids = Object.keys(ACTORS) as ActorId[];
  return (
    <>
      <section className="card" data-testid="territory">
        <h2>Réseau local</h2>
        <TerritoryMap career={career} onPick={(k) => setOpen(k)} />
        <p className="small muted-c">Trait épais : bonne relation ; pointillé : relation tendue ; cercle autour : partenaire mobilisé par un chantier. Taille du point : poids de l’acteur. Les interlocuteurs sont des personnages fictifs.</p>
        <ul className="actors">
          {ids.map((id) => {
            const v = Math.round(t.relations[id]);
            const g = grudge(career, id);
            const who = t.contacts![id];
            return (
              <li key={id} className="actor">
                <button className="actor-head" aria-expanded={open === id} aria-label={`${ACTORS[id].label} : relation ${v} sur 100, ${mood(v)}`} onClick={() => setOpen(open === id ? null : id)}>
                  <span className="actor-name">{ACTORS[id].label}</span>
                  <span className="actor-val" style={{ color: tone(v) }}>{v} · {mood(v)}</span>
                  <span className="actor-who small muted-c">{who.name}, {ACTORS[id].role.toLowerCase()} · {who.temperament}</span>
                  <span className="meter" aria-hidden="true"><span className="meter-track"><span className="meter-fill" style={{ width: `${Math.max(3, v)}%`, background: tone(v) }} /></span></span>
                </button>
                {g && <p className="small warn-text">Il vous en veut encore : {g.text.toLowerCase()}.</p>}
                {open === id && (
                  <div className="small actor-more">
                    <p>Attend {ACTORS[id].wants}. Tempérament : {TEMPERAMENT[who.temperament].text}.</p>
                    {t.memory[id].length ? (
                      <ul>{t.memory[id].slice(0, 5).map((m, i) => <li key={i}>{shortDate(m.date)} · {m.text} {m.delta !== 0 && <b style={{ color: m.delta >= 0 ? 'var(--ok-text)' : 'var(--danger-text)' }}>{m.delta > 0 ? '+' : ''}{m.delta}</b>}</li>)}</ul>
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
          const cond = run?.condition ?? 0;
          return (
            <article key={p.id} className="tproject" data-testid="tproject">
              <div className="row-between"><h3>{p.label}</h3>{run && <span className={`pill ${run.status === 'done' ? (cond >= 50 ? 'ok' : 'warn') : 'warn'}`}>{run.status === 'done' ? `état ${Math.round(cond)} %` : `livraison ${shortDate(run.doneOn)}`}</span>}</div>
              <p className="small">{p.pitch}</p>
              <div className="tp-figures">
                <span><small>Part du club</small><b>{eur(p.clubCost)}</b></span>
                {p.thirdCost > 0 && <span><small>{p.thirdLabel}</small><b>{eur(p.thirdCost)}</b></span>}
                <span><small>Entretien</small><b>{eur(p.upkeep)}/an</b></span>
                <span><small>Durée</small><b>{p.days} j</b></span>
                {p.delayRisk > 0 && !run && <span className="warn-text"><small>Risque de retard</small><b>{p.delayRisk} %</b></span>}
              </div>
              <p className="small"><strong>À la livraison :</strong> {p.effectText}</p>
              {p.onStart && !run && <p className="small muted-c">Dès le lancement : {Object.entries(p.onStart).map(([k, v]) => `${SHORT[k as ActorId].toLowerCase()} ${v! > 0 ? '+' : ''}${v}`).join(', ')}.</p>}
              {!run && p.blockers.length > 0 && <p className="small warn-text">{p.blockers.join(' · ')}</p>}
              {!run && <button className="primary block" disabled={career.phase === 'ended' || p.blockers.length > 0} onClick={() => onStart(p.id)}>Lancer le projet</button>}
              {run?.status === 'done' && (
                <label className="toggle small">
                  <input type="checkbox" checked={run.maintained !== false} disabled={career.phase === 'ended'} onChange={(e) => onUpkeep(p.id, e.target.checked)} />
                  {run.maintained !== false ? 'Entretien payé : l’effet se maintient' : 'Entretien suspendu : l’effet s’érode chaque mois'}
                </label>
              )}
            </article>
          );
        })}
      </section>
    </>
  );
}
