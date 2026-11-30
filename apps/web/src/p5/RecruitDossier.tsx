/**
 * Phase 5 · Dossier de recrutement (M2) : candidats comparés côte à côte, avis du DS et de l'entraîneur,
 * rapport approfondi, arbitrage, négociation. Tout vient de recruitment.ts (moteur).
 */
import { useState } from 'react';
import { agentViews, arbitrate, deepReport, dossierOf, formatEuros, slotsLeft, type Arbitration, type Career, type Candidate } from '@president-fc/engine';
import { Badge } from '../ui.tsx';
import { shortDate } from '../format.ts';
import { NegotiationPanel } from '../negotiationScreens.tsx';
import { Avatar } from './Avatar.tsx';

const DAY = 86_400_000;
const daysTo = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY);
const ROLE_LABEL: Record<Candidate['role'], string> = { titulaire: 'Titulaire', rotation: 'Rotation', doublure: 'Doublure' };

function Level({ value, margin, max = 20 }: { value: number; margin: number; max?: number }) {
  const lo = Math.max(0, value - margin), hi = Math.min(max, value + margin);
  return (
    <div className="rd-level" aria-label={`Niveau estimé ${value.toFixed(1)} sur 20, marge plus ou moins ${margin.toFixed(1)}`}>
      <span className="rd-range" style={{ left: `${(lo / max) * 100}%`, width: `${((hi - lo) / max) * 100}%` }} />
      <span className="rd-dot" style={{ left: `${(value / max) * 100}%` }} />
    </div>
  );
}

export function RecruitDossierSheet({ career, proposalId, onClose, run }: { career: Career; proposalId: string; onClose: () => void; run: (fn: (c: Career) => string) => void }) {
  const prop = career.proposals.find((p) => p.id === proposalId);
  const d = prop ? dossierOf(career, prop) : null;
  const [nego, setNego] = useState<string | null>(career.negotiation?.playerId && d?.candidates.some((x) => x.player.id === career.negotiation!.playerId) ? career.negotiation.playerId : null);
  if (!prop || !d) {
    return (
      <div className="sheet-backdrop" onClick={onClose}>
        <div className="sheet" role="dialog" aria-label="Dossier de recrutement" onClick={(e) => e.stopPropagation()}>
          <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
          <p>Ce dossier n’est plus d’actualité.</p>
        </div>
      </div>
    );
  }
  const today = career.world.currentDate;
  const views = agentViews(career);
  const ds = views.find((v) => v.id === 'DS');
  const coach = views.find((v) => v.id === 'COACH');
  const colors = career.world.clubs[career.clubId]!.colors;
  const byId = (id: string | null) => d.candidates.find((x) => x.player.id === id);
  const dsC = byId(d.dsPick), coachC = byId(d.coachPick);
  const pending = prop.status === 'pending';
  const slots = slotsLeft(career);
  const go = (a: Arbitration) => run((c) => arbitrate(c, c.proposals.find((p) => p.id === proposalId)!, a));
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet rd-sheet" role="dialog" aria-label="Dossier de recrutement" data-testid="recruit-dossier" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <p className="md-kicker">Dossier de recrutement · ouvert le {shortDate(prop.createdOn)}</p>
        <h2 className="rd-title">Recruter un {d.positionLabel}</h2>
        <p className="rd-budget">Budget restant <b>{formatEuros(d.budget)}</b> · marge salariale <b>{formatEuros(d.wageRoom)}</b> par mois · <b>{slots}</b> créneau{slots > 1 ? 'x' : ''} d’agenda</p>

        <div className="rd-voices">
          <div className="rd-voice">
            <Avatar kind="staff" colors={colors} label={d.dsName} size={44} {...(ds ? { mood: ds.trust } : {})} />
            <div><small>Directeur sportif · {d.dsName}</small><p>« Mon premier choix : <b>{dsC?.name ?? '–'}</b>. {dsC?.dsNote ? `${dsC.dsNote.charAt(0).toUpperCase()}${dsC.dsNote.slice(1)}.` : ''} »</p></div>
          </div>
          {coachC && (
            <div className="rd-voice">
              <Avatar kind="staff" colors={colors} label={d.coachName} size={44} {...(coach ? { mood: coach.trust } : {})} />
              <div><small>Entraîneur · {d.coachName}</small><p>« {coachC === dsC ? 'D’accord avec le DS' : 'Moi, je veux'} : <b>{coachC.name}</b>. {coachC.coachNote.charAt(0).toUpperCase()}{coachC.coachNote.slice(1)}. »</p></div>
            </div>
          )}
          {d.split && pending && <p className="rd-split">Ils ne sont pas d’accord. Celui que vous ne suivez pas s’en souviendra.</p>}
        </div>

        <div className="rd-cands">
          {d.candidates.map((x) => {
            const isDs = x.player.id === d.dsPick, isCoach = x.player.id === d.coachPick;
            const club = x.player.clubId ? career.world.clubs[x.player.clubId] : undefined;
            return (
              <article key={x.player.id} className={`rd-cand ${isDs ? 'ds' : ''} ${isCoach ? 'coach' : ''}`} data-testid="rd-cand">
                <header>
                  {club ? <Badge club={club} size={28} /> : <span className="rd-free">{x.clubName.slice(0, 3)}</span>}
                  <div><b>{x.name}</b><small>{x.clubName} · {x.age} ans</small></div>
                </header>
                <div className="rd-tags">
                  {isDs && <span className="rd-tag ds">Choix du DS</span>}
                  {isCoach && <span className="rd-tag coach">Choix de l’entraîneur</span>}
                  <span className="rd-tag">{ROLE_LABEL[x.role]}</span>
                </div>
                <dl className="rd-facts">
                  <div className="wide"><dt>Niveau estimé</dt><dd><strong>{x.perceived.toFixed(1)}</strong> <small>±{x.margin.toFixed(1)}{x.deep ? ' · rapport approfondi' : ''}</small><Level value={x.perceived} margin={x.margin} /></dd></div>
                  <div><dt>Potentiel</dt><dd>{x.potential.toFixed(1)}</dd></div>
                  <div><dt>Chances d’accord</dt><dd>{Math.round(x.chance * 100)} %</dd></div>
                  <div><dt>Indemnité</dt><dd>{x.ask > 0 ? formatEuros(x.ask) : 'libre'}</dd></div>
                  <div><dt>Salaire</dt><dd>{formatEuros(x.wage)}/mois</dd></div>
                  <div><dt>Valeur</dt><dd>{formatEuros(x.value)}</dd></div>
                  <div><dt>Contrat</dt><dd>{x.years} saison{x.years > 1 ? 's' : ''}</dd></div>
                </dl>
                {x.rival && pending && (
                  <p className="rd-rival">{x.rival.name} s’y intéresse aussi : réponse attendue {daysTo(today, x.rival.deadline) <= 0 ? 'aujourd’hui' : `d’ici ${daysTo(today, x.rival.deadline)} jours`}.</p>
                )}
                {pending && (
                  <div className="rd-acts">
                    {!x.deep && <button onClick={() => run((c) => deepReport(c, x.player.id))} disabled={slots <= 0}>Rapport approfondi <small>1 créneau</small></button>}
                    <button className="primary" onClick={() => { setNego(x.player.id); go({ kind: 'sign', playerId: x.player.id, how: 'negotiate' }); }} disabled={slots <= 0}>Négocier <small>1 créneau</small></button>
                    <button onClick={() => go({ kind: 'sign', playerId: x.player.id, how: 'offer' })}>Offre au prix demandé</button>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {pending && (
          <div className="rd-bottom">
            <button onClick={() => go({ kind: 'delegate' })}>Confier le dossier au DS <small>il conclut son choix, mandat d’achat élargi</small></button>
            <button onClick={() => go({ kind: 'none' })}>Ne recruter personne</button>
          </div>
        )}
        {!pending && nego && career.negotiation?.playerId === nego && (
          <section className="rd-nego">
            <h3>Négociation : {byId(nego)?.name}</h3>
            <NegotiationPanel career={career} playerId={nego} run={run} />
          </section>
        )}
        {!pending && !(nego && career.negotiation?.playerId === nego) && <p className="rd-closed">Dossier clos : {prop.decision ?? 'décision prise'}.</p>}
      </div>
    </div>
  );
}
