import { useState } from 'react';
import { ACADEMY_SOURCE, FIFA_TRAINING_COST, academyOf, academyQuality, ageAt, cents, formatEuros, leagueSituation, type Career } from '@president-fc/engine';
import { shortDate } from './format.ts';
import { InfoTip, Meter } from './ui.tsx';

const eur = (euros: number) => formatEuros(cents(Math.round(euros) * 100));

/** Formation : qualité réelle du centre, budget supplémentaire, équipe U23, approches étrangères. */
export function AcademyCard({ career, onBudget, onAnswer }: { career: Career; onBudget: (euros: number) => void; onAnswer: (id: string, keep: boolean) => void }) {
  const club = career.world.clubs[career.clubId]!;
  const q = academyQuality(career.world, club);
  const a = academyOf(career);
  const [budget, setBudget] = useState(a.extraBudgetEuros);
  const u23 = Object.values(career.world.clubs).find((x) => x.reserveOf === club.id);
  const u23Pos = u23 ? leagueSituation(career.world, career.season).get(u23.id) : undefined;
  const pending = a.approaches.find((x) => x.status === 'pending');
  const ended = career.phase === 'ended';
  return (
    <section className="card" data-testid="academy">
      <h2>Formation</h2>
      <p className="small">Qualité du centre : <strong>{q.quality.toFixed(1).replace('.', ',')}/20</strong> ({q.basis}).</p>
      <Meter value={q.quality * 5} />
      {u23 && <p className="small">Équipe U23 : <strong>{u23.name}</strong> en D2{u23Pos && u23Pos.played > 0 ? `, ${u23Pos.position}e` : ''}. Elle ne peut pas monter en D1 mais peut descendre.</p>}
      {pending && (() => {
        const p = career.world.players[pending.playerId]!;
        return (
          <div className="offer">
            <h3>{p.firstName} {p.lastName} ({ageAt(p.birthDate, career.world.currentDate)} ans) approché ({pending.country})</h3>
            <p className="small">Premier contrat pro demandé : {eur(pending.wageAsked)} par mois sur 3 saisons. S’il part, indemnité de formation FIFA : <strong>{eur(pending.compensation)}</strong>. Réponse avant le {shortDate(pending.decideBy)}.</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="primary" disabled={ended} onClick={() => onAnswer(pending.id, true)}>Proposer le contrat</button>
              <button className="secondary" disabled={ended} onClick={() => onAnswer(pending.id, false)}>Le laisser partir</button>
            </div>
          </div>
        );
      })()}
      <label className="field"><span>Budget supplémentaire par saison : {eur(budget)}</span>
        <input type="range" min={0} max={3_000_000} step={50_000} value={budget} onChange={(e) => setBudget(Number(e.target.value))} />
      </label>
      <button className="secondary block" disabled={ended || budget === a.extraBudgetEuros} onClick={() => onBudget(budget)}>Voter ce budget</button>
      <p className="muted small">
        Chaque million d’euros par saison fait gagner 0,5 point de qualité au 1er juillet (au plus 1 point par saison, 4 au total : règle du jeu). Un meilleur centre sort de meilleurs jeunes, mais attire aussi les grands clubs étrangers.
        <InfoTip>
          Qualité : {ACADEMY_SOURCE}. Le classement note trois piliers : infrastructures, staff et encadrement, passage en équipe première. Le jeu en tire une note de 18 (1er) à 8 (27e).
          Indemnités de formation (annexe 4 du règlement FIFA du statut et du transfert des joueurs, circulaire n° 1936 du 16/07/2025) : {eur(FIFA_TRAINING_COST[4])} par an de 12 à 15 ans, puis selon la catégorie du nouveau club ({eur(FIFA_TRAINING_COST[1])} en catégorie I, {eur(FIFA_TRAINING_COST[2])} en catégorie II, celle des clubs belges selon Inside World Football). Un mineur ne peut signer à l’étranger qu’à 18 ans, sauf exceptions.
        </InfoTip>
      </p>
      {a.approaches.filter((x) => x.status !== 'pending').length > 0 && (
        <ul className="ledger small">
          {a.approaches.filter((x) => x.status !== 'pending').slice(0, 5).map((x) => {
            const p = career.world.players[x.playerId];
            return <li key={x.id}><span>{shortDate(x.date)} · {p ? `${p.firstName} ${p.lastName}` : 'joueur'} ({x.country})</span><strong>{x.status === 'kept' ? 'resté' : `parti, ${eur(x.compensation)}`}</strong></li>;
          })}
        </ul>
      )}
    </section>
  );
}
