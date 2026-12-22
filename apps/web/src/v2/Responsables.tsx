/** Responsables du club : pôles, délégation, enveloppes, nominations, rapport du lundi. */
import { Visage } from './Visage.tsx';
import {
  assurerResponsables, CARACTERES_RESP, chercherResponsable, DELEGATIONS, familleDe, feliciter, nommer, POLES, motsPole, POLES_ORDRE, polesOuverts, refuserDemande,
  reglerBudget, reglerDelegation, remercier, responsableDe, validerDemande, type Delegation, type FamillePole, type Partie, type Pole, type Responsable,
} from '@president-fc/engine';
import { Card, Pli } from './ui.tsx';
import { euros, Jauge } from './ClubVie.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

export function RapportLundi({ p, onChange }: Props) {
  const r = p.responsables;
  if (!r || (!r.rapport?.lignes.length && !r.demandes.length)) return null;
  const graves = (r.rapport?.lignes ?? []).filter((l) => l.grave);
  const faits = (r.rapport?.lignes ?? []).filter((l) => !l.grave);
  return (
    <section className="v2-situation v2-rapport" aria-label="Rapport des responsables">
      <small>Rapport des responsables{r.rapport ? ` · lundi ${r.rapport.date.slice(8)}/${r.rapport.date.slice(5, 7)}` : ''}</small>
      {!!r.rapport?.lignes.length && (
        <>
          {graves.length > 0 && <ul className="v2-ca">{graves.map((l, i) => <li key={i}><strong className="v2-neg">{motsPole(p, l.pole).nom}</strong><small>{l.texte}</small></li>)}</ul>}
          {faits.length > 0 && (
            <details>
              <summary>Fait cette semaine : {[...new Set(faits.map((l) => motsPole(p, l.pole).nom.toLowerCase()))].join(', ')}</summary>
              <ul className="v2-ca">{faits.map((l, i) => <li key={i}><strong>{motsPole(p, l.pole).nom}</strong><small>{l.texte}</small></li>)}</ul>
            </details>
          )}
        </>
      )}
      {r.demandes.length > 0 && (
        <>
          <h3 className="v2-sub">À valider</h3>
          <ul className="v2-ca">
            {r.demandes.slice(0, 2).map((d) => (
              <li key={d.id}>
                <strong>{d.texte}</strong>
                {d.cout > 0 && <small className="v2-muted">{euros(d.cout)}</small>}
                <div className="v2-actions">
                  <button className="v2-ghost" onClick={() => onChange(validerDemande(p, d.id).texte)}>{d.action === 'conflit' ? 'Oui' : 'Valider'}</button>
                  <button className="v2-ghost" onClick={() => onChange(refuserDemande(p, d.id).texte)}>{d.action === 'conflit' ? 'Non, je ne tranche pas' : 'Refuser'}</button>
                </div>
              </li>
            ))}
          </ul>
          {r.demandes.length > 2 && <p className="v2-muted">{r.demandes.length - 2 === 1 ? 'Une autre demande attend' : `${r.demandes.length - 2} autres demandes attendent`} après celles-ci.</p>}
        </>
      )}
    </section>
  );
}

function Fiche({ p, m, onChange }: Props & { m: Responsable }) {
  return (
    <>
      <p className="v2-avec-visage">
        <Visage p={p} id={m.comite ?? m.id} nom={m.nom} moral={m.motivation} />
        <span><strong>{m.nom}</strong>{m.comite ? ' · membre du comité' : ''}<br />
        <small className="v2-muted">
          {m.statut}{m.mensuel ? ` · ${euros(m.mensuel)} par mois` : ''} · {m.heures} h par semaine · compétence {m.competence}/10 · {CARACTERES_RESP[m.caractere].nom.toLowerCase()} : {CARACTERES_RESP[m.caractere].texte.toLowerCase()}
        </small></span>
      </p>
      <Jauge value={m.motivation} label="Motivation" />
      {m.depart && <p className="v2-neg">Part le {m.depart.split('-').reverse().join('/')} si rien ne change. Félicitez-le pour le retenir, ou nommez un successeur ci-dessous.</p>}
      <div className="v2-actions">
        <button className="v2-ghost" onClick={() => onChange(feliciter(p, m.id).texte)}>Féliciter</button>
        <button className="v2-ghost" onClick={() => onChange(remercier(p, m.id).texte)}>Le remercier</button>
      </div>
    </>
  );
}

export function ResponsablesVue({ p, onChange, famille = 'club' }: Props & { famille?: FamillePole }) {
  const r = assurerResponsables(p);
  const ouverts = polesOuverts(p).filter((x) => familleDe(x) === famille);
  const fermes = POLES_ORDRE.filter((x) => familleDe(x) === famille && !ouverts.includes(x));
  return (
    <>
      <Card title={famille === 'sportif' ? 'Le staff sportif' : 'Déléguer'}>
        {famille === 'sportif' && <p className="v2-muted">Comme les responsables du club : chacun a sa compétence, son caractère et son enveloppe. Leur effet sur l’équipe joue tant qu’ils sont en poste.</p>}
        <p className="v2-muted">
          Pour chaque pôle : vous décidez tout, le responsable propose et vous validez le lundi, ou il gère seul dans son enveloppe de la saison.
          Au-delà de l’enveloppe, il vous demande.
        </p>
      </Card>
      {ouverts.map((pole) => {
        const m = responsableDe(p, pole);
        const e = r.poles[pole];
        const cands = r.candidats.filter((c) => c.pole === pole);
        return (
          <Pli key={pole} title={motsPole(p, pole).titre} ouvert={!m || !!m.depart || cands.length > 0} resume={<>{m ? m.nom : 'Poste vacant'} · {DELEGATIONS[e.delegation].toLowerCase()}{m?.depart ? ' · veut partir' : ''}</>}>
            <p className="v2-muted">{motsPole(p, pole).taches}</p>
            {POLES[pole].effet && <p className="v2-small">Effet : {POLES[pole].effet}</p>}
            {pole === 'prets' && (r.pretes?.length ?? 0) > 0 && (
              <p className="v2-small">En prêt : {r.pretes!.map((x) => { const j = p.players[x.playerId]; return `${j ? `${j.firstName} ${j.lastName}` : '?'} (${p.pyramid.clubs[x.club]?.short ?? '?'})`; }).join(', ')}.</p>
            )}
            {m ? <Fiche p={p} m={m} onChange={onChange} /> : <p><strong className="v2-neg">Poste vacant.</strong> {pole === 'buvette' ? 'Le stock de la buvette ne se refait plus tout seul.' : famille === 'sportif' ? 'Personne à ce poste : pas d’effet sur l’équipe.' : 'C’est à vous de tout faire.'}</p>}
            <div className="v2-seg v2-deleg" role="radiogroup" aria-label={`Délégation : ${motsPole(p, pole).nom}`}>
              {(Object.keys(DELEGATIONS) as Delegation[]).map((d) => (
                <button key={d} role="radio" aria-checked={e.delegation === d} className={e.delegation === d ? 'on' : ''} onClick={() => { reglerDelegation(p, pole, d); onChange(); }}>{DELEGATIONS[d]}</button>
              ))}
            </div>
            <div className="v2-actions v2-budget">
              <span>Enveloppe : <strong>{euros(e.budget)}</strong> · engagé {euros(e.depense)}</span>
              <button className="v2-ghost" aria-label={`Réduire l’enveloppe ${motsPole(p, pole).nom}`} onClick={() => { reglerBudget(p, pole, e.budget - Math.max(50, e.budget * 0.1)); onChange(); }}>−</button>
              <button className="v2-ghost" aria-label={`Augmenter l’enveloppe ${motsPole(p, pole).nom}`} onClick={() => { reglerBudget(p, pole, e.budget + Math.max(50, e.budget * 0.1)); onChange(); }}>+</button>
            </div>
            {cands.length > 0 ? (
              <ul className="v2-ca">
                {cands.map((c) => (
                  <li key={c.id}>
                    <span className="v2-avec-visage"><Visage p={p} id={c.id} nom={c.nom} taille={32} /><strong>{c.nom} · compétence {c.competence}/10</strong></span>
                    <small className="v2-muted">{c.pourquoi} {c.heures} h par semaine · {CARACTERES_RESP[c.caractere].nom.toLowerCase()}{c.mensuel ? ` · ${euros(c.mensuel)} par mois` : ' · bénévole'}</small>
                    <button className="v2-ghost" onClick={() => onChange(nommer(p, c.id).texte)}>Nommer</button>
                  </li>
                ))}
              </ul>
            ) : (
              <button className="v2-ghost" onClick={() => onChange(chercherResponsable(p, pole).texte)}>{m ? 'Chercher quelqu’un d’autre' : 'Chercher un responsable'}</button>
            )}
          </Pli>
        );
      })}
      {fermes.length > 0 && (
        <Card title="Plus tard">
          <p className="v2-muted">En montant, de nouveaux {famille === 'sportif' ? 'postes' : 'pôles'} s’ouvrent : {fermes.map((x) => motsPole(p, x).nom.toLowerCase()).join(', ')}.</p>
        </Card>
      )}
    </>
  );
}
