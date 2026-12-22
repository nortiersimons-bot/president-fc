/** École des jeunes : catégories, formateurs, cotisation, journées, pépites à faire monter. */
import { useState } from 'react';
import {
  assurerJeunes, selonClub, assurerVie, CATEGORIES, changerFormateur, faireMonter, FRAIS_ENFANT, organiserStage, ouvrirCategorie, portesOuvertes,
  reglerCotisationJeunes, totalEnfants, type CategorieJeunes, type Partie, type Resultat,
} from '@president-fc/engine';
import { Card, POSTES } from './ui.tsx';
import { euros, Jauge, Pas } from './ClubVie.tsx';

export function EcoleDesJeunes({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const j = assurerJeunes(p);
  const v = assurerVie(p);
  const act = (r: Resultat) => onChange(r.texte);
  const manquantes = CATEGORIES.filter((c) => !j.equipes.some((e) => e.cat === c));
  const [nouvelle, setNouvelle] = useState<CategorieJeunes | ''>('');
  const formateurs = v.benevoles.filter((b) => b.role === 'formateur');
  const enfants = totalEnfants(j);
  return (
    <>
      <Card title={selonClub(p, `École des jeunes · ${enfants} enfants`, `Centre de formation · ${enfants} jeunes`)}>
        <p className="v2-muted">{selonClub(p, 'Chaque équipe a besoin d’un formateur bénévole motivé. Sans lui, les enfants s’en vont, à moins qu’un parent ne se dévoue. Chaque été, les plus grands passent dans la catégorie du dessus.', 'Chaque équipe a besoin d’un entraîneur motivé. Sans lui, les jeunes signent ailleurs. Chaque été, les plus grands passent dans la catégorie du dessus.')}</p>
        <Pas label="Cotisation des jeunes" aide={`Par enfant et par saison. Le club dépense environ ${FRAIS_ENFANT} € par enfant.`} valeur={j.cotisation} unite="€" pas={10}
          onSet={(x) => { reglerCotisationJeunes(p, x); onChange(); }} />
        <p className="v2-muted">Recette attendue à la rentrée : {euros(enfants * j.cotisation)}.</p>
        <div className="v2-actions">
          <button className="v2-ghost" onClick={() => act(portesOuvertes(p))}>Journée portes ouvertes</button>
          <button className="v2-ghost" onClick={() => act(organiserStage(p))}>Stage de vacances</button>
        </div>
      </Card>
      {j.pepites.length > 0 && (
        <Card title={`Jeunes prêts pour le noyau A · ${j.pepites.length}`}>
          <p className="v2-muted">Ceux que vous ne faites pas monter partiront à la fin de la saison.</p>
          <ul className="v2-cands">
            {j.pepites.map((pe) => (
              <li key={pe.id}>
                <div className="hd"><strong>{pe.nom}</strong><small>{pe.age} ans · {POSTES[pe.poste]}</small></div>
                <p className="v2-muted">{pe.potentiel >= p.pyramid.clubs[p.clubId]!.strength + 2 ? 'Les formateurs le disent très doué.' : pe.potentiel >= p.pyramid.clubs[p.clubId]!.strength ? 'Un bon élément du club.' : 'Un jeune motivé, sans plus.'}</p>
                <div className="v2-actions"><button className="v2-ghost" onClick={() => act(faireMonter(p, pe.id))}>Faire monter en équipe A</button></div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {j.equipes.map((e) => {
        const f = formateurs.find((b) => b.id === e.formateur);
        return (
          <Card key={e.cat} title={`${e.cat} · ${e.enfants} enfants`}>
            <Jauge value={e.qualite} label={`Qualité de l’encadrement des ${e.cat}`} large />
            <div className="v2-actions">
              <select className="v2-ghost" aria-label={`Formateur des ${e.cat}`} value={e.formateur ?? ''} onChange={(ev) => { changerFormateur(p, e.cat, ev.target.value || null); onChange(); }}>
                <option value="">Sans formateur</option>
                {formateurs.map((b) => <option key={b.id} value={b.id}>{b.nom}{b.profil === 'parent' ? ' (parent)' : ''}</option>)}
              </select>
              {f && f.motivation < 25 && <small className="v2-err">{f.nom} n’a plus la motivation.</small>}
            </div>
          </Card>
        );
      })}
      {manquantes.length > 0 && (
        <Card title="Ouvrir une catégorie">
          <p className="v2-muted">Il faut un formateur libre (Club › {selonClub(p, 'Bénévoles', 'Jour de match')}, poste « formateur ») et 400 € d’équipement.</p>
          <div className="v2-actions">
            <select className="v2-ghost" aria-label="Catégorie à ouvrir" value={nouvelle} onChange={(e) => setNouvelle(e.target.value as CategorieJeunes | '')}>
              <option value="">Choisir</option>
              {manquantes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <button className="v2-ghost" disabled={!nouvelle} onClick={() => nouvelle && act(ouvrirCategorie(p, nouvelle))}>Ouvrir</button>
          </div>
        </Card>
      )}
    </>
  );
}
