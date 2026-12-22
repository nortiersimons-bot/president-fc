/** Courrier du club, gazette du lundi, réseaux sociaux. */
import {
  assurerCourrier, gazette, nonLues, publier, PUBLICATIONS, repondre, type Partie, type Publication, type Resultat,
} from '@president-fc/engine';
import { Card, dateCourte, Pli } from './ui.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

export function CourrierAccueil({ p, onChange }: Props) {
  const l = nonLues(p);
  if (!l.length) return null;
  return (
    <Card title={`Courrier · ${l.length} à traiter`}>
      <ul className="v2-ca">
        {l.slice(0, 1).map((x) => (
          <li key={x.id} className="v2-lettre">
            <small className="v2-muted">{dateCourte(x.date)} · {x.de}</small>
            <strong>{x.objet.replace(/ \[.+\]$/, '')}</strong>
            <span>{x.texte}</span>
            <div className="v2-actions">
              {x.choix.map((c, i) => <button key={i} className="v2-ghost" onClick={() => onChange(repondre(p, x.id, i).texte)}>{c}</button>)}
            </div>
          </li>
        ))}
      </ul>
      {l.length > 1 && <p className="v2-muted">{l.length === 2 ? 'Une autre lettre attend' : `${l.length - 1} autres lettres attendent`} après celle-ci.</p>}
    </Card>
  );
}

export function GazetteVue({ p }: { p: Partie }) {
  const g = gazette(p);
  if (!g) return null;
  return (
    <section className="v2-gazette" aria-label="La gazette du lundi">
      <small>La gazette locale · {dateCourte(g.date)}</small>
      <h2>{g.une.titre}</h2>
      <p>{g.une.texte}</p>
      {(g.breves.length > 0 || g.ailleurs.length > 0) && (
        <details>
          <summary>Lire la suite</summary>
          {g.breves.length > 0 && <ul>{g.breves.map((b, i) => <li key={i}>{b}</li>)}</ul>}
          {g.ailleurs.length > 0 && <p className="v2-muted"><strong>Ailleurs dans la série :</strong> {g.ailleurs.join(' · ')}</p>}
        </details>
      )}
    </section>
  );
}

export function ReseauVue({ p, onChange }: Props) {
  const c = assurerCourrier(p);
  const act = (r: Resultat) => onChange(r.texte);
  const traitees = c.lettres.filter((l) => l.resultat).slice(-6).reverse();
  return (
    <>
      <Card title={`Réseaux du club · ${c.reseau.abonnes.toLocaleString('fr-BE')} abonnés`}>
        <p className="v2-muted">Une publication tous les deux jours au plus.</p>
        <div className="v2-choix">
          {(Object.keys(PUBLICATIONS) as Publication[]).map((t) => (
            <button key={t} className="v2-ghost" onClick={() => act(publier(p, t))}>
              <strong>{PUBLICATIONS[t].nom}</strong><small>{PUBLICATIONS[t].effet}</small>
            </button>
          ))}
        </div>
      </Card>
      {traitees.length > 0 && (
        <Pli title="Courrier traité" resume="Vos dernières réponses et leurs suites">
          <ul className="v2-ca">
            {traitees.map((l) => (
              <li key={l.id}>
                <strong>{l.objet.replace(/ \[.+\]$/, '')}</strong>
                <small className="v2-muted">{dateCourte(l.date)} · {l.de}{l.reponse !== undefined ? ` · « ${l.choix[l.reponse]} »` : ''}</small>
                <span>{l.resultat}</span>
              </li>
            ))}
          </ul>
        </Pli>
      )}
    </>
  );
}
