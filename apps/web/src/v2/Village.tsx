/** Les gens du village et les histoires qui durent. */
import { EntraideCarte } from './relief/Entraide.tsx';
import {
  assurerVillage, nosRivaux, rendreVisite, ROLES_VILLAGE, selonClub, texteHabitant, titreHabitant, estPrenomFeminin, type Partie,
} from '@president-fc/engine';
import { Card, dateCourte } from './ui.tsx';
import { Jauge } from './ClubVie.tsx';
import { Visage } from './Visage.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

/** Sur l'accueil : la dernière chose dite au village cette semaine. */
export function ParoleAccueil({ p }: { p: Partie }) {
  const v = p.village;
  const der = v?.paroles.at(-1);
  if (!v || !der || der.date < new Date(Date.parse(p.date) - 7 * 864e5).toISOString().slice(0, 10)) return null;
  const h = v.habitants[der.role];
  return (
    <Card title={selonClub(p, 'Au village', 'En ville')}>
      <p className="v2-avec-visage"><Visage p={p} id={`village-${der.role}`} nom={h.nom} moral={h.relation} genre={der.role === 'doyen' ? 'supporter' : 'staff'} /><span><strong>{h.nom}</strong> <small className="v2-muted">{titreHabitant(h, p).toLowerCase()}</small><br />{der.texte}</span></p>
    </Card>
  );
}

export function VillageVue({ p, onChange }: Props) {
  const v = assurerVillage(p);
  return (
    <>
      <Card title={selonClub(p, 'Les gens du village', 'Ceux qui comptent en ville')}>
        <p className="v2-muted">Ils reviennent, ils jugent, et ils se souviennent de ce que vous avez fait. Une visite de temps en temps entretient la relation.</p>
      </Card>
      <EntraideCarte p={p} />
      {ROLES_VILLAGE.map((role) => {
        const h = v.habitants[role];
        return (
          <Card key={role} title={titreHabitant(h, p)}>
            <p className="v2-avec-visage"><Visage p={p} id={`village-${role}`} nom={h.nom} moral={h.relation} genre={role === 'doyen' ? 'supporter' : 'staff'} taille={48} /><span><strong>{h.nom}</strong><br /><small className="v2-muted">{texteHabitant(p, role)}</small></span></p>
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
        <p className="v2-muted">Un derby remplit le stade et pèse sur l’humeur {selonClub(p, 'du village', 'de la ville')}. Les matchs chauds et les transferts entre voisins nourrissent la rivalité.</p>
      </Card>
      {v.paroles.length > 0 && (
        <Card title="Ce qui se dit">
          <ul className="v2-news">{v.paroles.slice(-8).reverse().map((x, i) => <li key={i}><time>{dateCourte(x.date)}</time>{v.habitants[x.role].nom} : {x.texte}</li>)}</ul>
        </Card>
      )}
    </>
  );
}
