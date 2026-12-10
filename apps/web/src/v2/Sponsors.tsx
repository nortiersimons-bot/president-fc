/** Sponsors : emplacements à vendre, offre en cours, négociation, contrats. */
import { useState } from 'react';
import {
  assurerVie, demarcherSponsor, emplacementsLibres, EMPLACEMENTS, negocierSponsor, panneauxMax, repondreSponsor,
  type Emplacement, type Partie, type Resultat,
} from '@president-fc/engine';
import { Card } from './ui.tsx';
import { euros, Pas } from './ClubVie.tsx';

export function SponsorsVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const v = assurerVie(p);
  const act = (r: Resultat) => onChange(r.texte);
  const libres = emplacementsLibres(p);
  const [cible, setCible] = useState<Emplacement>(libres[0] ?? 'panneau');
  const o = v.offre;
  const [demande, setDemande] = useState(0);
  const total = v.sponsors.reduce((a, s) => a + s.montant, 0);
  const panneaux = v.sponsors.filter((s) => (s.emplacement ?? 'panneau') === 'panneau').length;
  return (
    <Card title={`Sponsors · ${euros(total)} par saison`}>
      {o && (
        <div className="v2-offre">
          <p><strong>{o.nom}</strong> propose <strong>{euros(o.montant)}</strong> par saison pour : {EMPLACEMENTS[o.emplacement ?? 'panneau'].nom.toLowerCase()}.</p>
          <Pas label="Votre demande" aide="Demander plus, c’est risquer qu’il s’en aille." valeur={demande > o.montant ? demande : Math.round((o.montant * 1.2) / 10) * 10} unite="€" pas={10}
            onSet={(x) => setDemande(Math.max(o.montant, x))} />
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => { const d = demande > o.montant ? demande : Math.round((o.montant * 1.2) / 10) * 10; setDemande(0); act(negocierSponsor(p, d)); }}>Demander plus</button>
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
      <ul className="v2-ca">
        {v.sponsors.map((s) => (
          <li key={s.id}>
            <strong>{s.nom} · {euros(s.montant)}</strong>
            <small className="v2-muted">{EMPLACEMENTS[s.emplacement ?? 'panneau'].nom}{s.jusqua && s.jusqua > p.pyramid.year ? ` · contrat jusqu’en ${s.jusqua + 1}` : ' · à renouveler en fin de saison'}</small>
          </li>
        ))}
      </ul>
      <p className="v2-muted">Panneaux : {panneaux} sur {panneauxMax(p)}. Un emplacement plus visible rapporte plus, mais il est plus dur à vendre.</p>
      {libres.length > 0 ? (
        <div className="v2-actions">
          <select className="v2-ghost" value={libres.includes(cible) ? cible : libres[0]} onChange={(e) => setCible(e.target.value as Emplacement)} aria-label="Emplacement à vendre">
            {libres.map((e) => <option key={e} value={e}>{EMPLACEMENTS[e].nom}</option>)}
          </select>
          <button className="v2-ghost" onClick={() => act(demarcherSponsor(p, libres.includes(cible) ? cible : libres[0]))}>Faire le tour des commerçants</button>
        </div>
      ) : <p className="v2-muted">Tout est vendu.</p>}
    </Card>
  );
}
