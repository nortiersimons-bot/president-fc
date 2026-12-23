/** École des jeunes : catégories, formateurs, cotisation, journées, pépites à faire monter. */
import { useState } from 'react';
import {
  devoirsOuvrable, departTournoi, DESTINATIONS, ECOLES_SECONDAIRES, empechementEtudes, etudesNegociables, incidentParent, invitationPaques, jeudiDevoirs, lancerTombola, lavagePossible, ouvrirDevoirs, PRIX_DEVOIRS, resteAReunir, subsideDevoirs, tombolaPaques, voyagePrevu,
  albumPossible, ouvrirEveil, ouvrirFilles, ouvrirGants, PRIX_EVEIL, PRIX_FILLES, PRIX_GANTS, manquantesAlbum, mercrediFilles, mercrediGants, seanceEveilPossible, acheterMinibus, ageGamin, assurerGamins, catGamin, envieEnMots, motPossible, PRIX_MINIBUS, assurerJeunes, selonClub, assurerVie, CATEGORIES, changerFormateur, faireMonter, FRAIS_ENFANT, organiserStage, ouvrirCategorie, portesOuvertes,
  reglerCotisationJeunes, totalEnfants, type CategorieJeunes, type Partie, type Resultat,
} from '@president-fc/engine';
import { allerA } from './nav.ts';
import { Card, insecable, POSTES } from './ui.tsx';
import { euros, Jauge, Pas } from './ClubVie.tsx';

export function EcoleDesJeunes({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const j = assurerJeunes(p);
  const v = assurerVie(p), ec = p.ecoles, je = p.jeunesse, voyage = voyagePrevu(p), incident = incidentParent(p);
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
      <Card title="Les gamins">
        <ul className="v2-gamins">
          {assurerGamins(p).liste.map((g) => (
            <li key={g.id}>
              <details>
                <summary><strong>{g.prenom} {g.nom}</strong><small>{ageGamin(p, g)} ans · {catGamin(p, g)}</small><i className="v2-objectif" aria-label={`Envie, ${Math.round(g.envie)} %`}><b style={{ width: `${g.envie}%` }} /></i><em>{envieEnMots(g)}</em></summary>
                <p className="v2-muted">Vient avec {g.parent.nom}, {g.parent.lien === 'maman' || g.parent.lien === 'mamie' ? 'sa' : 'son'} {g.parent.lien}. {g.reve.startsWith('que ') ? `Rêve ${g.reve}` : `Rêve ${/^[aeiouhéè]/.test(g.reve) ? 'd’' : 'de '}${g.reve}`}.</p>
                {g.histoire.length > 0 && <ol>{g.histoire.map((h, i) => <li key={i}><small>{h.date.slice(0, 4)}</small>{h.texte}</li>)}</ol>}
                <button className="v2-ghost" disabled={!motPossible(p, g)} onClick={() => allerA({ quoi: 'gamin', id: g.id })}>{motPossible(p, g) ? 'Aller lui dire un mot' : 'Vous lui avez parlé il y a peu'}</button>
              </details>
            </li>
          ))}
        </ul>
        {(p.gamins?.partis.length ?? 0) > 0 && <p className="v2-muted">Passés par ici : {p.gamins!.partis.slice(-4).map((x) => `${x.nom} (${x.date.slice(0, 4)})`).join(', ')}.</p>}
        {p.gamins?.minibus ? <p className="v2-muted">Le minibus est garé derrière. Neuf places, une odeur de crampons.</p> : <button className="v2-ghost" onClick={() => act(acheterMinibus(p))}>{insecable(`Acheter un minibus d’occasion, ${euros(PRIX_MINIBUS)}`)}</button>}
      </Card>
      <Card title="Les écoles du club">
        <ul className="v2-ecoles">
          <li><div><strong>L’éveil, dès 3 ans</strong><small>{ec?.eveil ? `${ec.eveil.enfants} petits, le samedi à 9 h` : 'Des cerceaux, des plots, le samedi matin'}</small></div>
            {ec?.eveil ? <button className="v2-ghost" disabled={!seanceEveilPossible(p)} onClick={() => allerA({ quoi: 'eveil' })}>{seanceEveilPossible(p) ? 'Y aller' : 'Samedi'}</button> : <button className="v2-ghost" onClick={() => act(ouvrirEveil(p))}>Ouvrir, {euros(PRIX_EVEIL)}</button>}</li>
          <li><div><strong>L’école des filles</strong><small>{ec?.filles ? `${ec.filles.joueuses} joueuses, le mercredi${ec.filles.record ? `. Votre record : ${ec.filles.record} jongles` : ''}` : 'Le terrain à elles, le mercredi à 14 h'}</small></div>
            {ec?.filles ? <button className="v2-ghost" disabled={!mercrediFilles(p)} onClick={() => allerA({ quoi: 'filles' })}>{mercrediFilles(p) ? 'Y aller' : 'Mercredi'}</button> : <button className="v2-ghost" onClick={() => act(ouvrirFilles(p))}>Ouvrir, {euros(PRIX_FILLES)}</button>}</li>
          <li><div><strong>L’école des gardiens</strong><small>{ec?.gants ? `${ec.gants.eleves} élèves, ${ec.gants.niveau >= 75 ? 'on vient de loin pour voir ça' : ec.gants.niveau >= 50 ? 'ils sortent dans les pieds' : 'ils ferment encore les yeux'}` : 'Un ancien, un tapis et beaucoup de boue'}</small></div>
            {ec?.gants ? <button className="v2-ghost" disabled={!mercrediGants(p)} onClick={() => allerA({ quoi: 'gants' })}>{mercrediGants(p) ? 'Y aller' : 'Mercredi'}</button> : <button className="v2-ghost" onClick={() => act(ouvrirGants(p))}>Ouvrir, {euros(PRIX_GANTS)}</button>}</li>
          <li><div><strong>L’album d’autocollants</strong><small>{albumPossible(p) ? 'C’est la saison pour l’imprimer' : ec?.album ? `${18 - manquantesAlbum(ec.album).length} cases remplies sur 18` : 'S’imprime en octobre ou en novembre'}</small></div>
            <button className="v2-ghost" disabled={!albumPossible(p) && !ec?.album} onClick={() => allerA({ quoi: 'album' })}>{albumPossible(p) ? 'Le préparer' : ec?.album?.pochettes ? 'Ouvrir une pochette' : 'Feuilleter'}</button></li>
        </ul>
      </Card>
      <Card title="En dehors du terrain">
        <ul className="v2-ecoles">
          <li><div><strong>Le tournoi de Pâques</strong><small>{invitationPaques(p) ? 'Une invitation est arrivée' : voyage ? insecable(resteAReunir(p) ? `${DESTINATIONS[voyage.ou].nom}, il manque ${euros(resteAReunir(p))}` : `${DESTINATIONS[voyage.ou].nom}, tout est payé`) : je?.coupes?.length ? `La dernière fois : ${je.coupes.at(-1)!.rang === 1 ? 'premiers' : `${je.coupes.at(-1)!.rang}es`} sur 16` : 'Les invitations arrivent en janvier'}</small></div>
            {departTournoi(p) ? <button className="v2-ghost" onClick={() => allerA({ quoi: 'tournoi' })}>Partir</button> : voyage ? <button className="v2-ghost" disabled={!lavagePossible(p)} onClick={() => allerA({ quoi: 'lavage' })}>{lavagePossible(p) ? 'Laver des voitures' : 'Lavage samedi'}</button> : <button className="v2-ghost" disabled={!invitationPaques(p)} onClick={() => allerA({ quoi: 'voyage' })}>Répondre</button>}
            {voyage && !voyage.tombola && !departTournoi(p) && <button className="v2-ghost large" onClick={() => act(lancerTombola(p))}>{insecable(`Lancer une tombola, environ ${euros(tombolaPaques(p))}`)}</button>}</li>
          <li><div><strong>L’école des devoirs</strong><small>{je?.devoirs ? `${je.devoirs.enfants} enfants le jeudi, avec ${je.devoirs.qui}` : 'Un local, des lampes, un bénévole patient'}</small></div>
            {devoirsOuvrable(p) ? <button className="v2-ghost" onClick={() => act(ouvrirDevoirs(p))}>{insecable(`Ouvrir, ${euros(PRIX_DEVOIRS)}`)}</button> : <button className="v2-ghost" disabled={!jeudiDevoirs(p)} onClick={() => allerA({ quoi: 'devoirs' })}>{jeudiDevoirs(p) ? 'Y aller' : 'Jeudi'}</button>}
            {je?.devoirs && je.devoirs.subside !== p.pyramid.year && <button className="v2-ghost large" onClick={() => act(subsideDevoirs(p))}>Demander un coup de main à la commune</button>}</li>
          <li><div><strong>La charte des parents</strong><small>{incident ? `${incident.nom} a dépassé les bornes` : je?.parents ? (je.parents.calme >= 65 ? 'On entend les oiseaux le samedi' : je.parents.calme >= 45 ? 'Elle tient, clouée près de la barrière' : 'Le vent l’emporte, les cris aussi') : 'Trois phrases près de la barrière'}</small></div>
            <button className="v2-ghost" disabled={!!je?.parents && !incident} onClick={() => allerA({ quoi: 'parents' })}>{incident ? 'Trancher' : je?.parents ? 'Signée' : 'L’écrire'}</button></li>
          <li><div><strong>Le sport-études</strong><small>{je?.etudes ? `${ECOLES_SECONDAIRES[je.etudes.ecole].nom}, ${je.etudes.eleves} élèves, ${je.etudes.note >= 2.4 ? 'un bel horaire' : 'un horaire serré'}` : empechementEtudes(p) ?? 'S’entraîner pendant les heures d’école'}</small></div>
            <button className="v2-ghost" disabled={!etudesNegociables(p)} onClick={() => allerA({ quoi: 'etudes' })}>{je?.etudes ? (etudesNegociables(p) ? 'Renouveler' : 'Signé') : 'Voir le directeur'}</button></li>
        </ul>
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
