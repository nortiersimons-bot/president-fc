/** Football professionnel : contrats, salaires, droits TV, offres pour nos joueurs, licence, presse. */
import { SalonCarte } from './relief/Sorties.tsx';
import {
  liensDe, assurerPro, contratDe, deposerDossier, dossierDepose, droitsTV, estPro, masseSalariale, negociation, netVente, niveau, ouvrirNegoContrat, repondreOffre,
 valeurJoueur, type Partie,
} from '@president-fc/engine';
import { useState } from 'react';
import { agrandirBusiness, assurerActionnaire, assurerBusiness, assurerVie, bornesBusiness, campagneBusiness, MARGE_BUDGET, perteEnCours, demanderCapital, recetteBusiness, reglerBusiness } from '@president-fc/engine';
import { Card, Pli } from './ui.tsx';
import { euros } from './ClubVie.tsx';
import { NegoCarte } from './Nego.tsx';

type Props = { p: Partie; onChange: (t?: string) => void };

export function ProVue({ p, onChange }: Props) {
  const pr = assurerPro(p);
  const l = niveau(p);
  const md = p.date.slice(5);
  const periodeDossier = md >= '01-01' && md <= '02-16';
  const effectif = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  const finAnnee = `${p.pyramid.year + 1}-06-30`;
  const sousContrat = estPro(p) ? effectif.filter((j) => contratDe(p, j.id)) : [];
  const finissent = sousContrat.filter((j) => contratDe(p, j.id)!.fin <= finAnnee);
  const autres = sousContrat.filter((j) => contratDe(p, j.id)!.fin > finAnnee);
  return (
    <>
      {estPro(p) && pr.offres.length > 0 && (
            <Card title="Offres pour vos joueurs">
              <ul className="v2-ca">
                {pr.offres.map((o) => {
                  const j = p.players[o.playerId];
                  if (!j) return null;
                  return (
                    <li key={o.id}>
                      <strong>{j.firstName} {j.lastName} : {euros(o.montant)}</strong>
                      <small className="v2-muted">{o.club} · il vous restera {euros(netVente(p, o.montant))} · valeur estimée {euros(valeurJoueur(p, j))} · réponse avant le {o.jusqua.split('-').reverse().join('/')}</small>
                      {liensDe(p, o.playerId).amis.length > 0 && <small className="v2-muted">Son départ toucherait {liensDe(p, o.playerId).amis.slice(0, 2).map((x) => p.players[x]!.lastName).join(' et ')}, {liensDe(p, o.playerId).amis.length > 1 ? 'ses amis' : 'son ami'} au club.</small>}
                      <div className="v2-actions">
                        <button className="v2-ghost" onClick={() => onChange(repondreOffre(p, o.id, true).texte)}>Vendre</button>
                        <button className="v2-ghost" onClick={() => onChange(repondreOffre(p, o.id, false).texte)}>Refuser</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
      {l <= 3 && <Pli title="Licence professionnelle" ouvert={periodeDossier && !dossierDepose(p)} resume={pr.refusee === p.pyramid.year ? 'Refusée pour l’instant' : dossierDepose(p) ? 'Dossier déposé' : 'Dossier à déposer du 1er janvier au 16 février'}>
        <p className="v2-muted">
          Dossier à déposer entre le 1er janvier et le 16 février. Au 2 mars, une caisse dans le rouge coûte 3 points. Le 24 avril,
          la licence est refusée si les comptes sont toujours négatifs. Dernier recours le 22 mai : sans caisse remise à flot, le club quitte
          le football professionnel.
        </p>
        <p><strong>{dossierDepose(p) ? 'Dossier de cette saison déposé.' : 'Dossier pas encore déposé.'}</strong>{pr.refusee === p.pyramid.year ? ' Licence refusée pour l’instant.' : ''}</p>
        {!dossierDepose(p) && (
          <button className="v2-ghost" disabled={!periodeDossier} onClick={() => onChange(deposerDossier(p).texte)}>
            {periodeDossier ? `Déposer le dossier (audit ${euros(l === 1 ? 25_000 : 12_000)})` : 'Dépôt du 1er janvier au 16 février'}
          </button>
        )}
      </Pli>}
      <ActionnaireCarte p={p} onChange={onChange} />
      <SalonCarte p={p} />
      {estPro(p) && <BusinessCarte p={p} onChange={onChange} />}
      {estPro(p) && (
        <>
          <Card title="Masse salariale et droits TV">
            <ul className="v2-ca">
              <li><strong>Salaires des joueurs : {euros(masseSalariale(p))} par mois</strong></li>
              <li><strong>Droits TV attendus : {euros(droitsTV(p))} sur la saison</strong><small className="v2-muted">Versés chaque mois ; ils montent avec le classement.</small></li>
            </ul>
          </Card>
          <Card title="Contrats">
            <p className="v2-muted">En fin de contrat, le joueur part libre le 30 juin. On ne prolonge qu’un joueur dont le contrat finit dans l’année ; l’agent touche sa commission.</p>
            {finissent.length === 0 ? <p>Aucun contrat ne finit cette saison.</p> : (
              <ul className="v2-ca v2-contrats">
                {finissent.map((j) => (
                  <li key={j.id}>
                    <strong className="v2-neg">{j.firstName} {j.lastName}</strong>
                    <small className="v2-muted">{euros(contratDe(p, j.id)!.salaire)} par mois · finit en juin</small>
                    {!negociation(p, `contrat:${j.id}`) && <button className="v2-ghost" onClick={() => onChange(ouvrirNegoContrat(p, j.id).texte)}>Négocier une prolongation</button>}
                    <NegoCarte p={p} cle={`contrat:${j.id}`} onChange={onChange} aide="Salaire, durée et prime comptent ensemble." />
                  </li>
                ))}
              </ul>
            )}
            <details>
              <summary>Les {autres.length} autres contrats</summary>
              <ul className="v2-list v2-contrats-longs">
                {autres.map((j) => { const c = contratDe(p, j.id)!; return <li key={j.id}><span>{j.firstName} {j.lastName}</span><span>{euros(c.salaire)} · {c.fin.slice(0, 4)}</span></li>; })}
              </ul>
            </details>
          </Card>
        </>
      )}
    </>
  );
}

function BusinessCarte({ p, onChange }: Props) {
  const b = assurerBusiness(p);
  const [siege, setSiege] = useState(b?.prixSiege ?? 0);
  const [loge, setLoge] = useState(b?.prixLoge ?? 0);
  if (!b) return null;
  const bornes = bornesBusiness(p);
  return (
    <Pli title="Sièges business et loges" resume={`${b.siegesVendus} sièges et ${b.logesVendues} loges · ${euros(recetteBusiness(p))}`}>
      <div className="v2-kpis">
        <div><small>Sièges vendus</small><strong>{b.siegesVendus} / {b.sieges}</strong></div>
        <div><small>Loges louées</small><strong>{b.logesVendues} / {b.loges}</strong></div>
        <div><small>Recette de la saison</small><strong>{euros(recetteBusiness(p))}</strong></div>
      </div>
      <p className="v2-muted">Les entreprises signent l’été pour toute la saison. Trop cher, elles vont ailleurs ; un bon classement les attire.{campagneBusiness(p) ? ' La campagne est ouverte : un nouveau prix s’applique tout de suite.' : ' Un prix changé maintenant servira l’été prochain.'}</p>
      <label className="v2-field">Siège business (la saison) : {euros(siege)}
        <input type="range" min={bornes.siege[0]} max={bornes.siege[1]} step={50} value={siege} onChange={(e) => setSiege(Number(e.target.value))} />
      </label>
      <label className="v2-field">Loge (la saison) : {euros(loge)}
        <input type="range" min={bornes.loge[0]} max={bornes.loge[1]} step={500} value={loge} onChange={(e) => setLoge(Number(e.target.value))} />
      </label>
      <div className="v2-actions">
        <button className="v2-ghost" onClick={() => onChange(reglerBusiness(p, siege, loge).texte)}>Appliquer ces prix</button>
        <button className="v2-ghost" disabled={!!b.chantier} onClick={() => onChange(agrandirBusiness(p).texte)}>{b.chantier ? `Agrandissement en cours` : 'Agrandir l’espace business'}</button>
      </div>
    </Pli>
  );
}

function ActionnaireCarte({ p, onChange }: Props) {
  const a = assurerActionnaire(p);
  if (!a) return null;
  const total = [...Object.values(a.apports), ...Object.values(assurerVie(p).apports ?? {})].reduce((x, y) => x + y, 0);
  const humeur = a.enVente ? 'cherche un repreneur' : a.patience >= 60 ? 'confiant' : a.patience >= 30 ? 'attentif' : 'à bout de patience';
  return (
    <Pli title="Actionnaire" resume={`${a.nom[0]!.toUpperCase()}${a.nom.slice(1)}, ${humeur}`}>
      <p>Le club appartient à {a.nom}. {a.enVente ? 'Il' : 'Il est'} <strong>{humeur}</strong>.</p>
      {total > 0 && !p.bacASable && <p className="v2-muted">Apports déjà faits : {euros(total)}.</p>}
      <p className="v2-muted">{a.enVente ? 'Il ne remet plus d’argent. Un repreneur devrait se présenter d’ici quelques mois : il paierait les dettes et repartirait avec vous sur de nouvelles bases.' : 'Il comble les trous de trésorerie, mais chaque apport use sa patience. Le classement et des comptes en ordre la font remonter.'}</p>
      {!!a.budget?.montant && !a.enVente && !p.bacASable && <p>Budget convenu cette saison : <strong>{euros(a.budget.montant)}</strong>, déjà versé. Pertes à ce jour, hors travaux : <strong className={perteEnCours(p) > a.budget.montant * MARGE_BUDGET ? 'v2-warn' : ''}>{euros(perteEnCours(p))}</strong>.</p>}
      <button className="v2-ghost" disabled={a.demande === p.pyramid.year || !!a.enVente} onClick={() => onChange(demanderCapital(p).texte)}>
        {a.demande === p.pyramid.year ? 'Déjà sollicité cette saison' : 'Demander une augmentation de capital'}
      </button>
    </Pli>
  );
}
