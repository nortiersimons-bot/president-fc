/** Sponsors : emplacements à vendre, offre en cours, négociation, contrats. */
import { vibrer } from './vibration.ts';
import { NatureVue } from './Quotidien.tsx';
import { NegoCarte } from './Nego.tsx';
import { useState } from 'react';
import {
  assurerVie, choisirOffre, demarcherSponsor, montantSigne, offresSponsors, partSaison, RECONDUCTION, emplacementsLibres, nomEmplacement, enPro, ouvrirNegoSponsor, panneauxMax, repondreSponsor,
  type Emplacement, type Partie, type Resultat,
} from '@president-fc/engine';
import { Card } from './ui.tsx';
import { PartenairesRelief } from './relief/Salles.tsx';
import { reliefPossible } from './relief/Relief.tsx';
import { euros } from './ClubVie.tsx';

export function SponsorsVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const v = assurerVie(p);
  const relief = reliefPossible();
  const act = (r: Resultat) => onChange(r.texte);
  const libres = emplacementsLibres(p);
  const [cible, setCible] = useState<Emplacement>(libres[0] ?? 'panneau');
  const o = v.offre;
  const autres = offresSponsors(p).filter((x) => x !== o);
  const total = v.sponsors.filter((s) => !s.debut).reduce((a, s) => a + s.montant, 0);
  const part = partSaison(p.date);
  const ancien = o?.renouvelle ? v.sponsors.find((s) => s.id === o.renouvelle) : undefined;
  const quand = !o ? '' : ancien || part === 0 ? 'Le contrat commencera en juillet.' : part < 1 ? `Pour cette saison déjà entamée, il paiera ${euros(Math.round((montantSigne(o, 1) * part) / 10) * 10)} ; le prix plein à partir de juillet si vous signez plus long.` : '';
  const panneaux = v.sponsors.filter((s) => (s.emplacement ?? 'panneau') === 'panneau').length;
  return (
    <>
    {relief && <PartenairesRelief p={p} onChange={onChange} />}
    <Card title={`Sponsors · ${euros(total)} par saison`}>
      {o && (
        <div className="v2-offre">
          {autres.length > 0 && (
            <div className="v2-actions" role="group" aria-label="Autres offres en attente">
              {autres.map((x) => <button key={x.nom} className="v2-ghost" onClick={() => { choisirOffre(p, x.nom); onChange(); }}>Voir aussi {x.nom} : {euros(x.montant)}</button>)}
            </div>
          )}
          {ancien && <p>Le contrat de <strong>{o.nom}</strong> finit en juin ({euros(ancien.montant)} aujourd’hui). Sans réponse avant le {o.expire.split('-').reverse().slice(0, 2).join('/')}, il se prolonge d’un an à {euros(Math.round((ancien.montant * RECONDUCTION) / 10) * 10)}.</p>}
          <p><strong>{o.nom}</strong> propose <strong>{euros(o.montant)}</strong> par saison pour : {nomEmplacement(p, o.emplacement ?? 'panneau').toLowerCase()}. {quand}</p>
          {ouvrirNegoSponsor(p) && <NegoCarte p={p} cle={ouvrirNegoSponsor(p)!.cle} onChange={onChange} aide="Demandez plus si vous pensez qu’il peut suivre. « Accepter » fixe le montant, puis signez pour une à trois saisons." />}
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => act(repondreSponsor(p, false))}>{ancien ? 'Ne pas renouveler' : 'Refuser'}</button>
          </div>
          <div className="v2-actions">
            {[1, 2, 3].map((d) => (
              <button key={d} className={d === 1 ? 'v2-primary' : 'v2-ghost'} onClick={() => { const r = repondreSponsor(p, true, d); if (r.ok) vibrer('signature'); act(r); }}>
                Signer {d} saison{d > 1 ? 's' : ''}{d > 1 ? ` (${euros(montantSigne(o, d))})` : ''}
              </button>
            ))}
          </div>
        </div>
      )}
      {v.sponsors.length > 0 && <details open={!relief && v.sponsors.length <= 4}>
      <summary>{v.sponsors.length} contrat{v.sponsors.length > 1 ? 's' : ''} en cours</summary>
      <ul className="v2-ca">
        {[...v.sponsors].sort((a, b) => b.montant - a.montant).map((s) => (
          <li key={s.id}>
            <strong>{s.nom} · {s.nature ? 'en nature' : euros(s.montant)}</strong>
            <small className="v2-muted">{nomEmplacement(p, s.emplacement ?? 'panneau')}{s.debut ? ` · commence en juillet ${s.debut}` : s.part ? ' · s’arrête en juin' : s.prochain ? ` · ${euros(s.prochain)} dès juillet, jusqu’en ${s.jusqua! + 1}` : s.jusqua && s.jusqua > p.pyramid.year ? ` · contrat jusqu’en ${s.jusqua + 1}` : ' · à renouveler en fin de saison'}</small>
          </li>
        ))}
      </ul>
      </details>}
      <p className="v2-muted">Panneaux : {panneaux} sur {panneauxMax(p)}. Un emplacement plus visible rapporte plus, mais il est plus dur à vendre. Un contrat signé en cours de saison paie les mois qui restent. En mai, les gros sponsors en fin de contrat viennent renégocier ; les panneaux se renouvellent seuls.</p>
      {libres.length > 0 ? (
        <div className="v2-actions">
          <select className="v2-ghost" value={libres.includes(cible) ? cible : libres[0]} onChange={(e) => setCible(e.target.value as Emplacement)} aria-label="Emplacement à vendre">
            {libres.map((e) => <option key={e} value={e}>{nomEmplacement(p, e)}</option>)}
          </select>
          <button className="v2-ghost" onClick={() => act(demarcherSponsor(p, libres.includes(cible) ? cible : libres[0]))}>{enPro(p) ? 'Rencontrer des entreprises' : 'Faire le tour des commerçants'}</button>
        </div>
      ) : <p className="v2-muted">Tout est vendu.</p>}
    </Card>
    <NatureVue p={p} onChange={onChange} />
    </>
  );
}
