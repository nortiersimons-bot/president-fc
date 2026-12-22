/** Commune et terrain : bail, drainage, énergie, cohabitation, élections communales, fusion. */
import {
  assurerCommune, enPro, assurerVie, COUT_EMPHYTEOSE, coutDrainage, coutMesure, dateElection, demanderEmphyteose, drainer, economieAnnuelle, investirEnergie,
  MESURES, MESURES_ENERGIE, repondreCohabitation, repondreFusion, soutenirCandidat, type Partie, type Resultat,
} from '@president-fc/engine';
import { Card } from './ui.tsx';
import { euros } from './ClubVie.tsx';

const date = (d: string) => d.split('-').reverse().join('/');

export function CommuneVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const c = assurerCommune(p);
  const v = assurerVie(p);
  const act = (r: Resultat) => onChange(r.texte);
  const e = c.election;
  const dr = coutDrainage(p);
  const synth = (p.stade?.installations.terrain.niveau ?? 0) >= 2;
  return (
    <>
      {c.fusion && !c.fusion.acceptee && (
        <Card title={`Proposition de fusion · ${c.fusion.nom}`}>
          <p>Le club voisin n’a plus assez de bras. Une fusion apporterait des joueurs, des bénévoles et des supporters, mais les anciens des deux clubs devront apprendre à vivre ensemble. Son équipe quitterait le championnat, et un autre club prendrait sa place. Réponse avant le {date(c.fusion.expire)}.</p>
          <div className="v2-actions">
            <button className="v2-primary" onClick={() => act(repondreFusion(p, true))}>Accepter la fusion</button>
            <button className="v2-ghost" onClick={() => act(repondreFusion(p, false))}>Décliner</button>
          </div>
        </Card>
      )}
      {c.demandeCohabitation && (
        <Card title="Partager le terrain ?">
          <p>La commune demande d’accueillir {c.demandeCohabitation.qui} sur le terrain cette saison, contre {euros(c.demandeCohabitation.loyer)} par mois.</p>
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => act(repondreCohabitation(p, true))}>Accepter</button>
            <button className="v2-ghost" onClick={() => act(repondreCohabitation(p, false))}>Refuser</button>
          </div>
        </Card>
      )}
      {e && e.resultat == null && (
        <Card title={`Élections communales du ${date(dateElection(e.annee))}`}>
          <ul className="v2-cands">
            {e.candidats.map((x, i) => (
              <li key={i}>
                <div className="hd"><strong>{x.nom}</strong><small>{x.sortant ? 'échevin sortant' : 'challenger'}</small></div>
                <p className="v2-muted">Promet {x.promesse}.</p>
                {e.soutien == null && <div className="v2-actions"><button className="v2-ghost" onClick={() => act(soutenirCandidat(p, i))}>Le soutenir</button></div>}
                {e.soutien === i && <p>Le club le soutient.</p>}
              </li>
            ))}
          </ul>
          {e.soutien == null ? <button className="v2-ghost" onClick={() => act(soutenirCandidat(p, -1))}>Rester neutre</button> : e.soutien < 0 && <p className="v2-muted">Le club reste neutre.</p>}
        </Card>
      )}
      {e && e.resultat != null && (
        <Card title="Promesse de l’échevin des sports">
          <p>{e.candidats[e.resultat]!.nom} avait promis {e.candidats[e.resultat]!.promesse}.</p>
          <p className="v2-muted">{e.tenue === undefined ? `La réponse viendra au printemps ${e.annee + 1}.${e.soutien === e.resultat ? ' Vous l’avez soutenu : cela pèse.' : ''}` : e.tenue ? 'Promesse tenue.' : 'Promesse oubliée.'}</p>
        </Card>
      )}
      <Card title={enPro(p) ? 'Le site du stade' : 'Le terrain'}>
        <p>Relation avec la commune : {Math.round(v.commune.relation)}/100.</p>
        {c.bail.type === 'emphyteose'
          ? <p>Bail emphytéotique jusqu’en {c.bail.fin} : le club peut porter seul ses dossiers de subsides.</p>
          : <>
              <p className="v2-muted">{enPro(p) ? 'Le club occupe le site de la ville' : 'Le club occupe le terrain communal'} par une simple convention. Sans bail emphytéotique, il ne peut pas porter seul un dossier de subside quand la commune ne suit pas.</p>
              <button className="v2-ghost" onClick={() => act(demanderEmphyteose(p))}>Demander un bail de 30 ans ({euros(COUT_EMPHYTEOSE)} de notaire)</button>
            </>}
        {c.annexeVendue && <p>Le terrain annexe est vendu : tout le monde s’entraîne sur le terrain principal, qui s’use plus vite.</p>}
        {c.cohabitation && <p>Partagé cette saison avec {c.cohabitation.qui} ({euros(c.cohabitation.loyer)} par mois).</p>}
        {!synth && (c.drainage
          ? <p>Terrain drainé en {c.drainage} : beaucoup moins de matchs remis l’hiver.</p>
          : <div className="v2-actions"><button className="v2-ghost" onClick={() => act(drainer(p))}>Drainer le terrain ({euros(dr.cout - dr.subside)}{dr.subside ? ' après subside' : ''})</button></div>)}
      </Card>
      {!enPro(p) && <Card title="Économies d’énergie">
        <ul className="v2-cands">
          {MESURES_ENERGIE.map((m) => {
            const f = MESURES[m];
            return (
              <li key={m} className={c.energie[m] ? 'off' : ''}>
                <div className="hd"><strong>{f.nom}</strong><small>environ {euros(economieAnnuelle(p, m))} par an</small></div>
                <p className="v2-muted">{f.texte}</p>
                {c.energie[m] ? <p>Installé.</p> : <div className="v2-actions"><button className="v2-ghost" onClick={() => act(investirEnergie(p, m))}>Installer ({euros(coutMesure(p, m))})</button></div>}
              </li>
            );
          })}
        </ul>
      </Card>}
    </>
  );
}
