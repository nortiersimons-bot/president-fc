/** Sponsors : emplacements à vendre, offre en cours, négociation, contrats. */
import { NatureVue } from './Quotidien.tsx';
import { NegoCarte } from './Nego.tsx';
import { useState } from 'react';
import {
  assurerVie, demarcherSponsor, emplacementsLibres, nomEmplacement, enPro, ouvrirNegoSponsor, panneauxMax, repondreSponsor,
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
  const total = v.sponsors.reduce((a, s) => a + s.montant, 0);
  const panneaux = v.sponsors.filter((s) => (s.emplacement ?? 'panneau') === 'panneau').length;
  return (
    <>
    {relief && <PartenairesRelief p={p} onChange={onChange} />}
    <Card title={`Sponsors · ${euros(total)} par saison`}>
      {o && (
        <div className="v2-offre">
          <p><strong>{o.nom}</strong> propose <strong>{euros(o.montant)}</strong> par saison pour : {nomEmplacement(p, o.emplacement ?? 'panneau').toLowerCase()}.</p>
          {ouvrirNegoSponsor(p) && <NegoCarte p={p} cle={ouvrirNegoSponsor(p)!.cle} onChange={onChange} aide="Demandez plus si vous pensez qu’il peut suivre. « Accepter » fixe le montant, puis signez pour une à trois saisons." />}
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => act(repondreSponsor(p, false))}>Refuser</button>
          </div>
          <div className="v2-actions">
            {[1, 2, 3].map((d) => (
              <button key={d} className={d === 1 ? 'v2-primary' : 'v2-ghost'} onClick={() => act(repondreSponsor(p, true, d))}>
                Signer {d} saison{d > 1 ? 's' : ''}{d > 1 ? ` (${euros(Math.round((o.montant * (d === 2 ? 0.95 : 0.9)) / 10) * 10)})` : ''}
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
            <small className="v2-muted">{nomEmplacement(p, s.emplacement ?? 'panneau')}{s.jusqua && s.jusqua > p.pyramid.year ? ` · contrat jusqu’en ${s.jusqua + 1}` : ' · à renouveler en fin de saison'}</small>
          </li>
        ))}
      </ul>
      </details>}
      <p className="v2-muted">Panneaux : {panneaux} sur {panneauxMax(p)}. Un emplacement plus visible rapporte plus, mais il est plus dur à vendre.</p>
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
