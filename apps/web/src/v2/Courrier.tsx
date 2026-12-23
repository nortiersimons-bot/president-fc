/** Courrier du club, gazette du lundi, réseaux sociaux. */
import {
  assurerCourrier, enPro, gazette, publier, PUBLICATIONS, type Partie, type Publication, type Resultat,
} from '@president-fc/engine';
import { allerA } from './nav.ts';
import { Card, dateCourte, Pli } from './ui.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

export function GazetteVue({ p }: { p: Partie }) {
  const g = gazette(p);
  if (!g) return null;
  return (
    <section className="v2-gazette" aria-label="La gazette du lundi">
      <small>La gazette locale · {dateCourte(g.date)}</small>
      <h2>{g.une.titre}</h2>
      <p>{g.une.texte}</p>
      <button className="v2-ghost" onClick={() => allerA({ quoi: 'journal' })}>Feuilleter le journal</button>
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
          {(Object.keys(PUBLICATIONS) as Publication[]).filter((t) => t !== 'benevoles' || !enPro(p)).map((t) => (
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
