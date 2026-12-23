/** La semaine d'un joueur dans sa fiche : ses journées de travail qu'on rachète une par une, et l'équipe qu'on lui confie. */
import { useState } from 'react';
import { avisBanc, coutSemiPro, entraineurJoueur, joursAuClub, metierDe, nommerEntraineurJoueur, peutEntrainer, prixJournee, reglerSemiPro, semiProPossible, type Partie } from '@president-fc/engine';
import { euros } from './ClubVie.tsx';
import { Icone } from './relief/Relief.tsx';

const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven'];
export function SemaineJoueur({ p, id, onChange }: { p: Partie; id: string; onChange: () => void }) {
  const n = joursAuClub(p, id), [vu, setVu] = useState(n), [mot, setMot] = useState(''), semi = semiProPossible(p) && !p.metiers?.emplois[id], banc = peutEntrainer(p, id), x = prixJournee(p), dit = (t: string) => { setMot(t); onChange(); };
  if (entraineurJoueur(p) === id) return <p role="status">Entraîneur-joueur : il fait l’équipe, et il s’est mis dedans.</p>; if (!semi && !banc) return null;
  return (
    <>
      {semi && (
        <>
          <h3>Sa semaine</h3>
          <div className="v2-journees" role="group" aria-label="Journées au club">{JOURS.map((j, i) => { const club = i >= 5 - vu, k = 5 - i; return <button key={j} className={club ? 'club' : ''} aria-pressed={club} disabled={k > 3} aria-label={`${j} : ${club ? 'au club' : 'au travail'}`} onClick={() => { setMot(''); setVu(club ? k - 1 : k); }}><b>{j}</b><Icone n={club ? 'ballon' : 'usine'} /><small>{club ? 'Au club' : 'Travail'}</small></button>; })}</div>
          <p className="v2-muted" role="status">{mot || (vu ? `${euros(x.salaire * vu)} de salaire et ${euros(x.charges * vu)} de charges par mois.` : `Il travaille toute la semaine comme ${metierDe(p, id)}. Touchez un jour pour le racheter.`)}</p>
          {vu !== n && <div className="v2-actions"><button className="v2-primary" onClick={() => { const r = reglerSemiPro(p, id, vu); if (!r.ok) setVu(n); dit(r.texte); }}>{vu === 0 ? 'Mettre fin à sa mi-temps' : n === 0 ? 'Lui proposer ce contrat' : 'Changer sa semaine'}</button></div>}
          {!mot && coutSemiPro(p) > 0 && <p className="v2-muted">Tous vos joueurs à mi-temps coûtent {euros(coutSemiPro(p))} par mois.</p>}
        </>
      )}
      {banc && <><h3>Sur le banc</h3><p className="v2-muted">{mot && !semi ? mot : avisBanc(p, id)}</p><div className="v2-actions"><button className="v2-ghost" onClick={() => dit(nommerEntraineurJoueur(p, id).texte)}>En faire l’entraîneur-joueur</button></div></>}
    </>
  );
}
