/** Staff : qui encadre l'équipe, ce que ça coûte, recherche et engagement. */
import { Visage } from './Visage.tsx';
import { useState } from 'react';
import {
  arreterMental, engagerMental, mentalPossible, prixMental, seanceMentalePossible, assurerEncadrement, demandeProlongation, finEngagement, finsDeContratStaff, prolongerStaff, chercherStaff, ecarterStaff, engager, finCandidatStaff, NOMS_POSTES, POSTES_STAFF, renvoyer, type Partie, type Poste, type Resultat,
} from '@president-fc/engine';
import { allerA } from './nav.ts';
import { Card, Ecarter, FinDeListe, Stars } from './ui.tsx';
import { euros } from './ClubVie.tsx';

const styleJeu = (x: number) => (x > 0.2 ? 'joue l’attaque' : x < -0.2 ? 'joue la prudence' : 'jeu équilibré');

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
  const finissent = new Set(finsDeContratStaff(p).map((m) => m.id));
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
                {m && <p className={finissent.has(m.id) ? 'v2-warn' : 'v2-muted'}>Engagé jusqu’en juin {finEngagement(p, m).slice(0, 4)}{poste === 'entraineur' ? ` · ${styleJeu(m.style)}` : ''}.</p>}
                {!m && poste === 'entraineur' && <p className="v2-warn">Intérim : sans nom de votre part après quatre semaines, le comité choisit.</p>}
                <div className="v2-actions">
                  <button className="v2-ghost" onClick={() => act(chercherStaff(p, poste))}>{m ? 'Chercher mieux' : 'Chercher quelqu’un'}</button>
                  {m && finissent.has(m.id) && <button className="v2-ghost" onClick={() => act(prolongerStaff(p, m.id))}>Prolonger de deux ans{m.mensuel ? ` (${euros(demandeProlongation(p, m))} par mois)` : ''}</button>}
                  {m && <button className="v2-ghost" onClick={() => act(renvoyer(p, m.id))}>Se séparer</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      {mentalPossible(p) && (
        <Card title="Préparateur mental">
          <p className="v2-muted">{p.racines?.mental ? `${p.racines.mental.nom} reçoit un joueur par semaine, dans une pièce sans téléphone.` : 'Quelqu’un à qui dire ce qu’on n’ose pas dire au vestiaire.'}</p>
          <div className="v2-actions">{p.racines?.mental ? <><button className="v2-primary" disabled={!seanceMentalePossible(p)} onClick={() => allerA({ quoi: 'mental' })}>{seanceMentalePossible(p) ? 'Assister à une séance' : 'Prochaine séance la semaine prochaine'}</button><button className="v2-ghost" onClick={() => { arreterMental(p); onChange('Il a rangé sa plante verte.'); }}>Se séparer</button></> : <button className="v2-primary" onClick={() => act(engagerMental(p))}>L’engager, {euros(prixMental(p))} par mois</button>}</div>
        </Card>
      )}
      {[...new Set(e.candidats.map((c) => c.poste))].map((poste) => (
        <Card key={poste} title={`Candidats · ${NOMS_POSTES[poste]}`}>
          <ul className="v2-cands">
            {e.candidats.filter((c) => c.poste === poste).map((c) => {
              const offre = offres[c.id] ?? c.exigence;
              return (
                <li key={c.id}>
                  <div className="hd"><Visage p={p} id={c.id} nom={c.nom} taille={36} /><strong>{c.nom}</strong><Ecarter nom={c.nom} onClick={() => act(ecarterStaff(p, c.id))} /><small>{c.exigence ? `demande ${euros(c.exigence)} par mois` : 'accepte d’être bénévole'}</small></div>
                  <div className="v2-cand-row"><Stars value={3 + (c.competence - force) * 0.6} />{poste === 'entraineur' && <small>{styleJeu(c.style)}</small>}</div>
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
                  <FinDeListe date={finCandidatStaff(c)} />
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}
