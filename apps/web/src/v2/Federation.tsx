/** Obligations fédérales et administratives : arbitres, diplômes, fair-play, amendes, comptes, cotisations impayées, label de l'école. */
import {
  arbitresRequis, assurerEncadrement, assurerFederation, deposerComptes, duClub, diplomeDe, diplomeOk, diplomeRequis, formerEntraineur, formerFormateur,
  labelEcole, recruterArbitre, traiterImpayes, type Partie, type Resultat, saisonsAuClub,
} from '@president-fc/engine';
import { Card, dateCourte } from './ui.tsx';
import { euros } from './ClubVie.tsx';

export function FederationVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const f = assurerFederation(p);
  const act = (r: Resultat) => onChange(r.texte);
  const t1 = assurerEncadrement(p).membres.find((m) => m.poste === 'entraineur');
  const req = arbitresRequis(p);
  const etoiles = labelEcole(p);
  const eq = p.jeunes?.equipes.length ?? 0;
  const parMatch = f.matchsComptes ? (f.fairplay / f.matchsComptes).toFixed(1) : '–';
  const totalAmendes = f.amendes.filter((a) => a.date >= `${p.pyramid.year}-07-01`).reduce((s, a) => s + a.montant, 0);
  return (
    <>
      <Card title="Obligations envers la fédération">
        <ul className="v2-ca">
          <li className={f.arbitres >= req ? 'v2-fait' : ''}>
            <strong>Arbitres du club : {f.arbitres} sur {req} demandés</strong>
            <small className="v2-muted">Il en manque à la fin de la saison : amende par arbitre manquant.</small>
            {f.arbitres < req && <button className="v2-mini" onClick={() => act(recruterArbitre(p))}>Former un arbitre</button>}
          </li>
          <li className={diplomeOk(p) ? 'v2-fait' : ''}>
            <strong>Diplôme de l’entraîneur : {t1 ? diplomeDe(t1.competence) : 'pas d’entraîneur'} (exigé : {diplomeRequis(p)})</strong>
            <small className="v2-muted">{diplomeOk(p) ? 'En règle.' : 'Sans le bon diplôme, amende chaque mois.'}</small>
            {t1 && diplomeDe(t1.competence) !== 'UEFA Pro' && <button className="v2-mini" onClick={() => act(formerEntraineur(p))}>Financer le diplôme suivant</button>}
          </li>
          <li className={f.comptesDeposes === p.pyramid.year - 1 || !saisonsAuClub(p).length ? 'v2-fait' : ''}>
            <strong>Comptes {duClub(p)}</strong>
            <small className="v2-muted">{!saisonsAuClub(p).length ? 'Première saison : rien à déposer.' : f.comptesDeposes === p.pyramid.year - 1 ? 'Déposés.' : 'À déposer avant le 31 décembre, sinon amende.'}</small>
            {saisonsAuClub(p).length > 0 && f.comptesDeposes !== p.pyramid.year - 1 && <button className="v2-mini" onClick={() => act(deposerComptes(p))}>Déposer les comptes</button>}
          </li>
        </ul>
      </Card>
      <Card title="Discipline et fair-play">
        <p>Points fair-play cette saison : <strong>{f.fairplay}</strong> ({parMatch} par match). Moins de 1,6 par match : prime de la fédération en fin de saison.</p>
        <p className="v2-muted">Amendes de la saison : {euros(totalAmendes)}.</p>
        {f.amendes.length > 0 && <ul className="v2-news">{[...f.amendes].reverse().slice(0, 6).map((a, i) => <li key={i}><time>{dateCourte(a.date)}</time>{a.motif} : {euros(a.montant)}</li>)}</ul>}
      </Card>
      {eq > 0 && (
        <Card title={`Label de l’école des jeunes · ${'★'.repeat(etoiles)}${'☆'.repeat(3 - etoiles)}`}>
          <p>{f.formateursDiplomes} formateur{f.formateursDiplomes > 1 ? 's' : ''} diplômé{f.formateursDiplomes > 1 ? 's' : ''} sur {eq} équipes. Les étoiles apportent un subside chaque saison.</p>
          <p className="v2-muted">1 étoile : 4 équipes et 2 diplômés. 2 étoiles : 6 équipes, 4 diplômés et une bonne qualité. 3 étoiles : 8 équipes, 6 diplômés et une très bonne qualité.</p>
          {f.formateursDiplomes < eq && <button className="v2-ghost" onClick={() => act(formerFormateur(p))}>Financer le diplôme d’un formateur (180 €)</button>}
        </Card>
      )}
      {f.impayes > 0 && (
        <Card title={`Cotisations impayées · ${euros(f.impayes)}`}>
          <p className="v2-muted">Des membres n’ont pas encore payé leur cotisation.</p>
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => act(traiterImpayes(p, 'relancer'))}>Relancer gentiment</button>
            <button className="v2-ghost" onClick={() => act(traiterImpayes(p, 'suspendre'))}>Suspendre les mauvais payeurs</button>
            <button className="v2-ghost" onClick={() => act(traiterImpayes(p, 'eponge'))}>Passer l’éponge</button>
          </div>
        </Card>
      )}
    </>
  );
}
