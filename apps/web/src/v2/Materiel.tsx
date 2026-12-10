/** Matériel : ballons, chasubles, maillots, trousse, filets, tondeuse, traceuse. */
import { acheterMateriel, assurerMateriel, OBJETS, type Objet, type Partie } from '@president-fc/engine';
import { Card } from './ui.tsx';
import { euros, Jauge } from './ClubVie.tsx';

export function MaterielVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const m = assurerMateriel(p);
  return (
    <Card title="Matériel du club">
      <p className="v2-muted">Tout s’use pendant la saison. Quand ça manque, l’entraînement, le terrain et le vestiaire en souffrent.</p>
      <ul className="v2-ca v2-materiel">
        {(Object.keys(OBJETS) as Objet[]).map((o) => {
          const f = OBJETS[o];
          const bas = o === 'ballons' ? m.ballons < 12 : m.etat[o] < 25;
          return (
            <li key={o}>
              <strong className={bas ? 'v2-neg' : ''}>{f.nom}{o === 'ballons' ? ` : ${m.ballons}` : ''}</strong>
              {o !== 'ballons' && <Jauge value={m.etat[o]} label={`État : ${f.nom.toLowerCase()}`} />}
              <small className="v2-muted">{f.effet}</small>
              <button className="v2-ghost" onClick={() => onChange(acheterMateriel(p, o).texte)}>{f.achat} ({euros(f.cout)})</button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
