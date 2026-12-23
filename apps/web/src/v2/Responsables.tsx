/** Responsables du club : pôles, délégation, enveloppes, nominations, rapport du lundi. */
import { useState } from 'react';
import { Visage } from './Visage.tsx';
import {
  assurerResponsables, ecarterResponsable, finCandidatResponsable, CONSIGNES, consigneDe, coutFormation, depanneur, estPro, formerResponsable, incidentEnAttente, reagirIncident, reglerConsigne, reglerPlafond, budgetConseille, CARACTERES_RESP, chercherResponsable, DELEGATIONS, familleDe, feliciter, journalPole, nommer, POLES, motsPole, POLES_ORDRE, polesOuverts, refuserDemande,
  reglerBudget, reglerDelegation, remercier, responsableDe, situationPole, validerDemande,
  type Delegation, type Demande, type FamillePole, type LigneRapport, type Partie, type Pole, type Responsable,
} from '@president-fc/engine';
import { Card, dateCourte, Ecarter, FinDeListe, Pli } from './ui.tsx';
import { euros, Jauge, Pas } from './ClubVie.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

/** Une ligne de compte rendu : fait, essayé sans succès ou problème, avec la dépense et la date si elle est donnée. */
function LigneFaite({ l, nom, date }: { l: LigneRapport; nom?: string; date?: string }) {
  return (
    <li className={l.grave ? 'grave' : l.rate ? 'rate' : 'fait'}>
      {nom && <strong className={l.grave ? 'v2-neg' : ''}>{nom}</strong>}
      <small>{l.rate ? 'Essayé sans succès : ' : ''}{l.texte}</small>
      {(date || (l.cout ?? 0) > 0) && <small className="v2-muted">{[date && dateCourte(date), (l.cout ?? 0) > 0 && `${euros(l.cout!)} dépensés`].filter(Boolean).join(' · ')}</small>}
    </li>
  );
}

/** Une erreur grave : le président réagit, et les autres regardent comment. */
export function IncidentResponsable({ p, onChange }: Props) {
  const i = incidentEnAttente(p);
  if (!i) return null;
  const agir = (c: 'recadrer' | 'couvrir' | 'reparer') => onChange(reagirIncident(p, c).texte);
  return (
    <section className="v2-situation" aria-label="Erreur d’un responsable">
      <small>{motsPole(p, i.pole).titre} · erreur</small>
      <p className="v2-avec-visage"><Visage p={p} id={i.auteur.comite ?? i.auteur.id} nom={i.auteur.nom} moral={i.auteur.motivation} /><span><strong>{i.auteur.nom}</strong><br />{i.texte}</span></p>
      <div className="v2-choix">
        <button className="v2-ghost" onClick={() => agir('recadrer')}><strong>Le recadrer</strong><small>Il fera plus attention pendant trois mois, mais il perd en motivation{i.auteur.caractere === 'susceptible' ? ' (il est susceptible)' : ''}.</small></button>
        <button className="v2-ghost" onClick={() => agir('couvrir')}><strong>Le couvrir</strong><small>Il vous en est reconnaissant. Les autres responsables apprécient moins.</small></button>
        {i.reparation !== undefined && <button className="v2-ghost" onClick={() => agir('reparer')}><strong>Réparer les dégâts</strong><small>{euros(i.reparation)}, et l’affaire est oubliée.</small></button>}
      </div>
    </section>
  );
}

/** Jusqu'où le directeur sportif peut signer sans vous demander. */
function Plafonds({ p, onChange }: Props) {
  const l = p.responsables!.poles.ds.plafond, pro = estPro(p);
  const pas = pro ? 25_000 : 250, pasSalaire = 500;
  const regler = (indemnite: number, salaire: number) => { reglerPlafond(p, { indemnite, salaire }); onChange(); };
  if (!l) return <div className="v2-actions"><p className="v2-muted">Aucune limite fixée : il demande votre accord pour chaque signature.</p><button className="v2-ghost" onClick={() => regler(pro ? 50_000 : 0, pro ? 5_000 : 0)}>Le laisser signer sous une limite</button></div>;
  return (
    <>
      <Pas label="Indemnité maximale" aide="Par joueur" valeur={l.indemnite} unite="€" pas={pas} onSet={(n) => regler(n, l.salaire)} />
      {pro && <Pas label="Salaire maximal" aide="Par mois" valeur={l.salaire} unite="€" pas={pasSalaire} onSet={(n) => regler(l.indemnite, n)} />}
      <button className="v2-ghost" onClick={() => { reglerPlafond(p, null); onChange(); }}>Redemander mon accord à chaque fois</button>
    </>
  );
}

function DemandeLigne({ p, d, onChange }: Props & { d: Demande }) {
  const conflit = d.action === 'conflit';
  const note = [d.cout > 0 && euros(d.cout), d.depuis && d.depuis !== p.date && `demandé depuis le ${dateCourte(d.depuis)}`].filter(Boolean).join(' · ');
  return (
    <li>
      <strong>{d.texte}</strong>
      {note && <small className="v2-muted">{note}</small>}
      <div className="v2-actions">
        <button className="v2-ghost" onClick={() => onChange(validerDemande(p, d.id).texte)}>{conflit ? 'Oui' : 'Valider'}</button>
        <button className="v2-ghost" onClick={() => onChange(refuserDemande(p, d.id).texte)}>{conflit ? 'Non, je ne tranche pas' : 'Refuser'}</button>
      </div>
    </li>
  );
}

/** Ce que les responsables attendent de vous. */
export function DemandesResponsables({ p, onChange }: Props) {
  const [tout, setTout] = useState(false);
  const ds = p.responsables?.demandes ?? [];
  if (!ds.length) return null;
  const vues = tout ? ds : ds.slice(0, 2);
  // Un conflit ou une signature se tranche à la main, jamais en lot ; une rallonge n’est pas une dépense.
  const lot = ds.filter((d) => !['conflit', 'signerJoueur', 'budget'].includes(d.action));
  const total = lot.reduce((s, d) => s + d.cout, 0);
  const valider = () => {
    const res = lot.map((d) => validerDemande(p, d.id));
    const ko = res.filter((x) => !x.ok);
    onChange(ko.length ? `${res.length - ko.length} sur ${res.length} en ordre. ${ko[0]!.texte}` : `${res.length} demandes validées.`);
  };
  return (
    <section className="v2-situation v2-rapport" aria-label="Demandes des responsables">
      <small>Vos responsables attendent votre accord</small>
      <ul className="v2-ca">{vues.map((d) => <DemandeLigne key={d.id} p={p} d={d} onChange={onChange} />)}</ul>
      {ds.length > 1 && <div className="v2-actions">
        {lot.length > 1 && <button className="v2-ghost" onClick={valider}>Valider les {lot.length} demandes{total > 0 ? ` (${euros(total)})` : ''}</button>}
        {!tout && ds.length > 2 && <button className="v2-link" onClick={() => setTout(true)}>{ds.length === 3 ? 'Voir l’autre demande' : `Voir les ${ds.length - 2} autres demandes`}</button>}
      </div>}
    </section>
  );
}

/** Ce que les responsables ont fait depuis la dernière avance. */
export function RapportLundi({ p, go }: { p: Partie; go: () => void }) {
  const r = p.responsables?.rapport;
  if (!r?.lignes.length) return null;
  const graves = r.lignes.filter((l) => l.grave);
  const reste = r.lignes.filter((l) => !l.grave);
  const faits = reste.filter((l) => !l.rate).length, rates = reste.length - faits;
  const cout = reste.reduce((s, l) => s + (l.cout ?? 0), 0);
  const resume = [faits > 0 && `${faits} tâche${faits > 1 ? 's' : ''} faite${faits > 1 ? 's' : ''}`, rates > 0 && `${rates} sans succès`, cout > 0 && euros(cout)].filter(Boolean).join(' · ');
  return (
    <Card title="Vos responsables" action={<button className="v2-link" onClick={go}>Gérer</button>}>
      {graves.length > 0 && <ul className="v2-ca">{graves.map((l, i) => <LigneFaite key={i} l={l} nom={motsPole(p, l.pole).nom} />)}</ul>}
      {reste.length > 0 && (
        <details className="v2-faits">
          <summary>{resume}</summary>
          <ul className="v2-ca">{reste.map((l, i) => <LigneFaite key={i} l={l} nom={motsPole(p, l.pole).nom} />)}</ul>
        </details>
      )}
    </Card>
  );
}

/** Où en est un pôle : la situation, ce qui attend votre accord, ce qui a été fait. */
function Suivi({ p, pole, onChange }: Props & { pole: Pole }) {
  const ds = (p.responsables?.demandes ?? []).filter((d) => d.pole === pole);
  const faits = journalPole(p, pole, 5);
  return (
    <>
      <p className="v2-situation-pole">{situationPole(p, pole)}</p>
      {ds.length > 0 && <><h3 className="v2-sub">Attend votre accord</h3><ul className="v2-ca">{ds.map((d) => <DemandeLigne key={d.id} p={p} d={d} onChange={onChange} />)}</ul></>}
      {responsableDe(p, pole) && (
        faits.length > 0
          ? <details className="v2-faits"><summary>Dernière action : {dateCourte(faits[0]!.date)}</summary><ul className="v2-ca">{faits.map((l, i) => <LigneFaite key={i} l={l} date={l.date} />)}</ul></details>
          : <p className="v2-muted">Rien à son actif pour l’instant.</p>
      )}
    </>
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
      {m.finFormation && <p className="v2-small">En formation jusqu’au {dateCourte(m.finFormation)} : compétence {m.competence + 1}/10 à son retour.</p>}
      {m.depart && <p className="v2-neg">Part le {m.depart.split('-').reverse().join('/')} si rien ne change. Félicitez-le pour le retenir, ou nommez un successeur ci-dessous.</p>}
      <div className="v2-actions">
        <button className="v2-ghost" onClick={() => onChange(feliciter(p, m.id).texte)}>Féliciter</button>
        {!m.finFormation && m.competence < 10 && m.forme !== p.pyramid.year && <button className="v2-ghost" onClick={() => onChange(formerResponsable(p, m.id).texte)}>Le former ({euros(coutFormation(p))})</button>}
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
          Chaque lundi, vos responsables font le tour de leurs tâches. « Je décide » : ils ne font rien sans vous. « Il propose » : vous validez ;
          sans réponse après une semaine, il fait ce qui est gratuit et courant et continue ainsi jusqu’à votre réponse ; les lettres vous sont toujours soumises d’abord, et ce qui coûte attend. « Il gère seul » : il agit et vous rend compte.
          {p.bacASable ? ' En bac à sable, l’enveloppe est un simple repère : elle ne bloque rien.' : ' Au-delà de son enveloppe de la saison, il vous demande.'}
        </p>
      </Card>
      {ouverts.map((pole) => {
        const m = responsableDe(p, pole);
        const e = r.poles[pole];
        const aide = depanneur(p, pole);
        const conseil = budgetConseille(p, pole);
        const attend = r.demandes.filter((d) => d.pole === pole).length;
        const cands = r.candidats.filter((c) => c.pole === pole);
        return (
          <Pli key={pole} title={motsPole(p, pole).titre} ouvert={!m || !!m.depart || cands.length > 0} resume={<>{m ? m.nom : 'Poste vacant'} · {DELEGATIONS[e.delegation].toLowerCase()}{m?.depart ? ' · veut partir' : ''}{attend ? ` · ${attend} demande${attend > 1 ? 's' : ''}` : ''}</>}>
            <p className="v2-muted">{motsPole(p, pole).taches}</p>
            <Suivi p={p} pole={pole} onChange={onChange} />
            {POLES[pole].effet && <p className="v2-small">Effet : {POLES[pole].effet}</p>}
            {pole === 'prets' && (r.pretes?.length ?? 0) > 0 && (
              <p className="v2-small">En prêt : {r.pretes!.map((x) => { const j = p.players[x.playerId]; return `${j ? `${j.firstName} ${j.lastName}` : '?'} (${p.pyramid.clubs[x.club]?.short ?? '?'})`; }).join(', ')}.</p>
            )}
            {m ? <Fiche p={p} m={m} onChange={onChange} /> : <p><strong className="v2-neg">Poste vacant.</strong> {famille === 'sportif' ? 'Personne à ce poste : pas d’effet sur l’équipe.' : aide ? `${aide.nom}, du comité, assure le minimum en attendant. Moins bien, et pas éternellement.` : 'C’est à vous de tout faire.'}</p>}
            <div className="v2-seg v2-deleg" role="radiogroup" aria-label={`Délégation : ${motsPole(p, pole).nom}`}>
              {(Object.keys(DELEGATIONS) as Delegation[]).map((d) => (
                <button key={d} role="radio" aria-checked={e.delegation === d} className={e.delegation === d ? 'on' : ''} onClick={() => { reglerDelegation(p, pole, d); onChange(); }}>{DELEGATIONS[d]}</button>
              ))}
            </div>
            {(m || aide) && e.delegation !== 'moi' && (
              <label className="v2-consigne">Votre consigne
                <select className="v2-input" value={consigneDe(p, pole)} onChange={(ev) => { reglerConsigne(p, pole, ev.target.value); onChange(); }}>
                  {CONSIGNES[pole].map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
                <small className="v2-muted">{CONSIGNES[pole].find((c) => c.id === consigneDe(p, pole))!.texte}</small>
              </label>
            )}
            {pole === 'ds' && m && e.delegation === 'seul' && <Plafonds p={p} onChange={onChange} />}
            <div className="v2-actions v2-budget">
              <span>Enveloppe : <strong>{euros(e.budget)}</strong> · engagé {euros(e.depense)}</span>
              <button className="v2-ghost" aria-label={`Réduire l’enveloppe ${motsPole(p, pole).nom}`} onClick={() => { reglerBudget(p, pole, e.budget - Math.max(50, e.budget * 0.1)); onChange(); }}>−</button>
              <button className="v2-ghost" aria-label={`Augmenter l’enveloppe ${motsPole(p, pole).nom}`} onClick={() => { reglerBudget(p, pole, e.budget + Math.max(50, e.budget * 0.1)); onChange(); }}>+</button>
              {conseil > e.budget * 1.05 && <button className="v2-ghost" onClick={() => { reglerBudget(p, pole, conseil); onChange(); }}>Passer à {euros(conseil)} (conseillé)</button>}
            </div>
            {cands.length > 0 ? (
              <ul className="v2-ca">
                {cands.map((c) => {
                  const fin = finCandidatResponsable(p, c);
                  return (
                  <li key={c.id}>
                    <span className="v2-avec-visage"><Visage p={p} id={c.id} nom={c.nom} taille={32} /><strong>{c.nom} · compétence {c.competence}/10</strong><Ecarter nom={c.nom} onClick={() => onChange(ecarterResponsable(p, c.id).texte)} /></span>
                    <small className="v2-muted">{c.pourquoi} {c.heures} h par semaine · {CARACTERES_RESP[c.caractere].nom.toLowerCase()}{c.mensuel ? ` · ${euros(c.mensuel)} par mois` : ' · bénévole'}</small>
                    <button className="v2-ghost" onClick={() => onChange(nommer(p, c.id).texte)}>Nommer</button>
                    {fin && <FinDeListe date={fin} />}
                  </li>
                  );
                })}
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
