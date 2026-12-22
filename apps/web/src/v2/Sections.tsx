/** Les autres équipes du club : dames, vétérans, walking football, foot adapté, futsal, e-sport. */
import {
  creerSection, empechement, fermerSection, recruterSection, section, ficheSection, subsideSection, TYPES_SECTIONS, type Partie, type Resultat,
} from '@president-fc/engine';
import { Card } from './ui.tsx';
import { euros } from './ClubVie.tsx';

export function SectionsVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const act = (r: Resultat) => onChange(r.texte);
  const actives = TYPES_SECTIONS.filter((t) => section(p, t));
  const autres = TYPES_SECTIONS.filter((t) => !section(p, t));
  return (
    <>
      {actives.map((t) => {
        const s = section(p, t)!;
        const f = ficheSection(p, t);
        const der = s.resultats[s.resultats.length - 1];
        return (
          <Card key={t} title={f.nom}>
            <p>{f.divisions[s.division]} · {s.joueurs} joueurs sur {f.effectif} souhaités · ambiance {s.ambiance >= 65 ? 'bonne' : s.ambiance >= 40 ? 'moyenne' : 'mauvaise'}</p>
            <p className="v2-muted">Frais : {euros(f.parMois)} par mois de compétition{f.cotisation ? ` · cotisation ${euros(f.cotisation)}` : ''}{f.buvette ? ` · buvette ${euros(f.buvette)} par mois` : ''}{f.herbe ? ' · joue sur le terrain du club' : ''}.</p>
            {der && <p className="v2-muted">Saison dernière : {der.rang === 1 ? 'champions' : `${der.rang}e sur ${der.taille}`}.</p>}
            <div className="v2-actions">
              <button className="v2-ghost" onClick={() => act(recruterSection(p, t))}>Lancer un appel aux joueurs</button>
              {f.subside > 0 && s.subside !== p.pyramid.year && <button className="v2-ghost" onClick={() => act(subsideSection(p, t))}>Demander le subside</button>}
              <button className="v2-ghost" onClick={() => act(fermerSection(p, t))}>Fermer la section</button>
            </div>
          </Card>
        );
      })}
      <Card title="Créer une section">
        <ul className="v2-cands">
          {autres.map((t) => {
            const f = ficheSection(p, t);
            const e = empechement(p, t);
            return (
              <li key={t} className={e ? 'off' : ''}>
                <div className="hd"><strong>{f.nom}</strong><small>{euros(f.creation)} au départ, {euros(f.parMois)} par mois</small></div>
                <p className="v2-muted">{f.texte}</p>
                {e ? <p className="v2-warn">{e}</p> : <div className="v2-actions"><button className="v2-ghost" onClick={() => act(creerSection(p, t))}>Créer</button></div>}
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
