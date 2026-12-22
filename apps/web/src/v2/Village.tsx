/** Les gens du village et les histoires qui durent. */
import {
  assurerVillage, choisirHistoire, decisionsJourMatch, deciderJourMatch, histoireDuJour, nosRivaux, rendreVisite, ROLES_VILLAGE, TITRES_VILLAGE, titreHabitant, estPrenomFeminin, type Partie,
} from '@president-fc/engine';
import { Card, dateCourte } from './ui.tsx';
import { Jauge } from './ClubVie.tsx';
import { Visage } from './Visage.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

/** Sur l'accueil : l'étape d'histoire à trancher. */
export function HistoireAccueil({ p, onChange }: Props) {
  const h = histoireDuJour(p);
  if (!h) return null;
  return (
    <section className="v2-situation" aria-label="Histoire en cours">
      <small>Histoire en cours</small>
      <h2>{h.titre}</h2>
      <p>{h.texte}</p>
      <div className="v2-actions">
        {h.choix.map((c, i) => <button key={i} className="v2-ghost" onClick={() => onChange(choisirHistoire(p, h.id, i))}>{c}</button>)}
      </div>
    </section>
  );
}

/** Sur l'accueil : la dernière chose dite au village cette semaine. */
export function ParoleAccueil({ p }: { p: Partie }) {
  const v = p.village;
  const der = v?.paroles.at(-1);
  if (!v || !der || der.date < new Date(Date.parse(p.date) - 7 * 864e5).toISOString().slice(0, 10)) return null;
  const h = v.habitants[der.role];
  return (
    <Card title="Au village">
      <p className="v2-avec-visage"><Visage p={p} id={`village-${der.role}`} nom={h.nom} moral={h.relation} genre={der.role === 'doyen' ? 'supporter' : 'staff'} /><span><strong>{h.nom}</strong> <small className="v2-muted">{titreHabitant(h).toLowerCase()}</small><br />{der.texte}</span></p>
    </Card>
  );
}

export function VillageVue({ p, onChange }: Props) {
  const v = assurerVillage(p);
  return (
    <>
      <Card title="Les gens du village">
        <p className="v2-muted">Ils reviennent, ils jugent, et ils se souviennent de ce que vous avez fait. Une visite de temps en temps entretient la relation.</p>
      </Card>
      {ROLES_VILLAGE.map((role) => {
        const h = v.habitants[role];
        return (
          <Card key={role} title={titreHabitant(h)}>
            <p className="v2-avec-visage"><Visage p={p} id={`village-${role}`} nom={h.nom} moral={h.relation} genre={role === 'doyen' ? 'supporter' : 'staff'} taille={48} /><span><strong>{h.nom}</strong><br /><small className="v2-muted">{TITRES_VILLAGE[role].texte}</small></span></p>
            <Jauge value={h.relation} label="Relation" />
            {h.souvenirs.length > 0 && (
              <ul className="v2-news">
                {h.souvenirs.slice(-3).reverse().map((s, i) => <li key={i} className={s.delta < 0 ? 'v2-neg' : ''}><time>{dateCourte(s.date)}</time>{s.texte}</li>)}
              </ul>
            )}
            <button className="v2-ghost" onClick={() => onChange(rendreVisite(p, role).texte)}>{estPrenomFeminin(h.nom) ? 'Passer la voir' : 'Passer le voir'}</button>
          </Card>
        );
      })}
      <Card title="Nos rivaux">
        {nosRivaux(p).length === 0 ? <p className="v2-muted">Pas de rival proche pour l’instant.</p> : (
          <ul className="v2-news">
            {nosRivaux(p).map((r) => <li key={r.id}><strong>{p.pyramid.clubs[r.id]?.short}</strong>{r.derby ? ' · derby' : ''}{r.histoire >= 10 ? ' · vieille histoire (matchs chauds, transferts)' : ''}<Jauge value={r.niveau} label="Rivalité" /></li>)}
          </ul>
        )}
        <p className="v2-muted">Un derby remplit le stade et pèse sur l’humeur du village. Les matchs chauds et les transferts entre voisins nourrissent la rivalité.</p>
      </Card>
      {v.paroles.length > 0 && (
        <Card title="Ce qui se dit">
          <ul className="v2-news">{v.paroles.slice(-8).reverse().map((x, i) => <li key={i}><time>{dateCourte(x.date)}</time>{v.habitants[x.role].nom} : {x.texte}</li>)}</ul>
        </Card>
      )}
    </>
  );
}

/** Sur l'accueil, le jour d'un match à domicile (et après) : les petites décisions du président au stade. */
export function JourMatchAccueil({ p, onChange }: Props) {
  const ds = decisionsJourMatch(p);
  if (!ds.length) return null;
  return (
    <>
      {ds.map((d) => (
        <section key={d.cle} className="v2-situation" aria-label={d.apres ? 'Après le match' : 'Avant le match'}>
          <small>{d.apres ? 'Après le match' : 'Avant le coup d’envoi'}</small>
          <h2>{d.titre}</h2>
          <p>{d.texte}</p>
          <div className="v2-actions">
            {d.choix.map((c, i) => <button key={i} className="v2-ghost" onClick={() => onChange(deciderJourMatch(p, d.cle, i))}>{c}</button>)}
          </div>
        </section>
      ))}
    </>
  );
}
