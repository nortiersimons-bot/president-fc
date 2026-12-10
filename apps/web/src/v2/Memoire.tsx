/** Histoire du club : vitrine des trophées, légendes, records. */
import { assurerMemoire, legendes, type Partie } from '@president-fc/engine';
import { Card, dateCourte, POSTES_COURTS } from './ui.tsx';
import { Visage } from './Visage.tsx';

const NOMS_RECORDS = { victoire: 'Plus large victoire', affluence: 'Record d’affluence', serie: 'Plus longue série de victoires', buteurSaison: 'Meilleur buteur sur une saison', place: 'Meilleur classement', buteurHistoire: 'Meilleur buteur de l’histoire', capes: 'Joueur le plus capé', jeune: 'Plus jeune buteur', points: 'Plus de points en une saison', defaite: 'Plus lourde défaite' } as const;

export function MemoireClub({ p }: { p: Partie }) {
  const m = assurerMemoire(p);
  const leg = legendes(p);
  const recs = (Object.keys(NOMS_RECORDS) as (keyof typeof NOMS_RECORDS)[]).filter((k) => m.records[k]);
  return (
    <Card title="Histoire du club">
      <h3 className="v2-sub">Vitrine</h3>
      {m.trophees.length === 0 ? <p className="v2-muted">La vitrine attend son premier trophée.</p> : (
        <ul className="v2-vitrine">{m.trophees.map((t, i) => <li key={i}><span aria-hidden="true">🏆</span><strong>{t.titre}</strong><small>{t.annee}-{String(t.annee + 1).slice(2)}</small></li>)}</ul>
      )}
      <h3 className="v2-sub">Ceux qui ont marqué le club</h3>
      {leg.length === 0 ? <p className="v2-muted">Les premiers matchs s’écrivent.</p> : (
        <ul className="v2-ca">
          {leg.map((a) => (
            <li key={a.id}>
              <Visage p={p} id={a.id} nom={a.nom} genre="player" taille={36} />
              <strong>{a.nom}{a.legende ? ' · légende' : ''}</strong>
              <small className="v2-muted">{POSTES_COURTS[a.poste as keyof typeof POSTES_COURTS] ?? a.poste} · {a.matchs} matchs · {a.buts} buts · {a.saisons.length} saison{a.saisons.length > 1 ? 's' : ''}{a.parti !== undefined ? ' · ancien' : ''}{a.revenu ? ', revenu comme bénévole' : ''}</small>
            </li>
          ))}
        </ul>
      )}
      {recs.length > 0 && (
        <>
          <h3 className="v2-sub">Records depuis {m.depuis}</h3>
          <ul className="v2-news">{recs.map((k) => <li key={k}><time>{dateCourte(m.records[k]!.date)}</time><strong>{NOMS_RECORDS[k]}</strong> : {m.records[k]!.texte}</li>)}</ul>
        </>
      )}
    </Card>
  );
}
