/**
 * Reprise 0.67 · lot 5 : les clubs de votre division et leur modèle économique (formateur, vendeur, acheteur,
 * stable), leur tolérance au risque et ce qui l'a changé (rachat, crise, réaction à vos succès). Tout vient du
 * moteur (clubModels.ts) ; les montants ne sont pas affichés.
 */
import { CLUB_MODEL_LABEL, clubModelOf, myLeagueCompetitionId, standingsFor, type Career } from '@president-fc/engine';
import { shortDate } from '../format.ts';

const riskLabel = (r: number) => (r >= 0.7 ? 'vit au-dessus de ses moyens' : r >= 0.45 ? 'prend des risques' : 'prudent');

export function ClubModelsPanel({ career }: { career: Career }) {
  const rows = standingsFor(career.season, myLeagueCompetitionId(career));
  return (
    <section className="card" data-testid="club-models">
      <h2>Les clubs de la division</h2>
      <ul className="cm-list small">
        {rows.map((r, i) => {
          const club = career.world.clubs[r.clubId]!;
          const m = clubModelOf(career.world, r.clubId);
          const last = m.history[0];
          return (
            <li key={r.clubId} className={r.clubId === career.clubId ? 'me' : ''}>
              <span className="cm-pos">{i + 1}</span>
              <span className="cm-name">{club.shortName ?? club.name}</span>
              <span className={`pill cm-${m.model}`}>{CLUB_MODEL_LABEL[m.model]}</span>
              <span className="muted-c">{riskLabel(m.risk)}{last ? ` · depuis le ${shortDate(last.date)} : ${last.reason}` : ''}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
