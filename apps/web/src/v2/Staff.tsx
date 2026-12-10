/** Staff : qui encadre l'équipe, ce que ça coûte, recherche et engagement. */
import { Visage } from './Visage.tsx';
import { useState } from 'react';
import {
  assurerEncadrement, chercherStaff, engager, NOMS_POSTES, POSTES_STAFF, renvoyer, type Partie, type Poste, type Resultat,
} from '@president-fc/engine';
import { Card, Stars } from './ui.tsx';
import { euros } from './ClubVie.tsx';

const ROLE: Record<Poste, string> = {
  entraineur: 'Prépare et dirige les matchs : tactique et gestion du groupe.',
  adjoint: 'Rend les entraînements plus efficaces.',
  gardiens: 'Fait progresser les gardiens.',
  kine: 'Soigne plus vite et évite des blessures.',
};

export function StaffVue({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const e = assurerEncadrement(p);
  const act = (r: Resultat) => onChange(r.texte);
  const [offres, setOffres] = useState<Record<string, number>>({});
  const force = p.pyramid.clubs[p.clubId]!.strength;
  const total = e.membres.reduce((a, m) => a + m.mensuel, 0);
  return (
    <>
      <Card title={`Staff · ${euros(total)} par mois`}>
        <ul className="v2-cands">
          {POSTES_STAFF.map((poste) => {
            const m = e.membres.find((x) => x.poste === poste);
            return (
              <li key={poste}>
                <div className="hd">{m && <Visage p={p} id={m.id} nom={m.nom} taille={36} />}<strong>{NOMS_POSTES[poste]}</strong><small>{m ? m.nom : 'poste vacant'}</small></div>
                <p className="v2-muted">{ROLE[poste]}</p>
                {m && <div className="v2-cand-row"><Stars value={3 + (m.competence - force) * 0.6} /><small>{m.mensuel ? `${euros(m.mensuel)} par mois` : 'bénévole'}</small></div>}
                <div className="v2-actions">
                  <button className="v2-ghost" onClick={() => act(chercherStaff(p, poste))}>{m ? 'Chercher mieux' : 'Chercher quelqu’un'}</button>
                  {m && <button className="v2-ghost" onClick={() => act(renvoyer(p, m.id))}>Se séparer</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      {[...new Set(e.candidats.map((c) => c.poste))].map((poste) => (
        <Card key={poste} title={`Candidats · ${NOMS_POSTES[poste]}`}>
          <ul className="v2-cands">
            {e.candidats.filter((c) => c.poste === poste).map((c) => {
              const offre = offres[c.id] ?? c.exigence;
              return (
                <li key={c.id}>
                  <div className="hd"><Visage p={p} id={c.id} nom={c.nom} taille={36} /><strong>{c.nom}</strong><small>{c.exigence ? `demande ${euros(c.exigence)} par mois` : 'accepte d’être bénévole'}</small></div>
                  <div className="v2-cand-row"><Stars value={3 + (c.competence - force) * 0.6} /></div>
                  <div className="v2-actions">
                    {c.exigence > 0 && (
                      <label className="v2-ghost">
                        Offre
                        <input type="number" min={0} step={10} value={offre} aria-label={`Offre mensuelle pour ${c.nom}`} style={{ width: '6rem' }}
                          onChange={(ev) => setOffres({ ...offres, [c.id]: Math.max(0, Number(ev.target.value)) })} /> €
                      </label>
                    )}
                    <button className="v2-ghost" onClick={() => act(engager(p, c.id, offre))}>Engager</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}
