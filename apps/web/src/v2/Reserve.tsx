/** Équipe réserve : inscription, classement, derniers matchs, joueurs concernés. */
import { assurerReserve, classementReserve, inscrireReserve, joueursReserve, renfortsJeunes, type Partie, type Resultat } from '@president-fc/engine';
import { Card, dateCourte } from './ui.tsx';

import { U23Carte } from './relief/Sorties.tsx';

export function ReserveVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const r = assurerReserve(p);
  const act = (x: Resultat) => onChange(x.texte);
  const ids = joueursReserve(p);
  return (
    <>
      <U23Carte p={p} />
      <Card title="Équipe réserve">
        <p className="v2-muted">
          {r.active
            ? 'Elle joue la veille de chaque match de l’équipe première, avec ceux qui ne sont pas titulaires, complétés par les grands de l’école des jeunes. Il faut au moins sept joueurs et un délégué, sinon c’est forfait.'
            : 'Pas de réserve cette saison. Les remplaçants jouent peu et risquent de partir.'}
        </p>
        <p className="v2-muted">Disponibles pour la réserve : {ids.length} joueurs du noyau et {renfortsJeunes(p)} jeunes.</p>
        <div className="v2-actions">
          <button className="v2-ghost" onClick={() => act(inscrireReserve(p, !r.active))}>{r.active ? 'Retirer la réserve' : 'Inscrire une réserve'}</button>
        </div>
      </Card>
      {r.active && (
        <>
          <Card title="Classement des réserves">
            <table className="v2-table">
              <thead><tr><th>#</th><th>Club</th><th>J</th><th>Diff</th><th>Pts</th></tr></thead>
              <tbody>
                {classementReserve(p).map((x, i) => (
                  <tr key={x.clubId} className={x.clubId === p.clubId ? 'me' : ''}>
                    <td>{i + 1}</td><td className="cl">{p.pyramid.clubs[x.clubId]!.short}</td><td>{x.l.j}</td><td>{x.l.bp - x.l.bc}</td><td><strong>{x.l.pts}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card title="Derniers matchs">
            {r.matchs.length === 0 ? <p className="v2-muted">Pas encore joué.</p> : (
              <ul className="v2-news">
                {r.matchs.slice(-6).reverse().map((m, i) => (
                  <li key={i}><time>{dateCourte(m.date)}</time>{m.forfait ? 'Forfait' : `${m.pour}-${m.contre}`} {m.domicile ? 'contre' : 'à'} {p.pyramid.clubs[m.adversaire]!.short}</li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
