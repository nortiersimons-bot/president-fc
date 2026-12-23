/** La semaine d'un joueur dans sa fiche : ses journées de travail qu'on rachète une par une, et l'équipe qu'on lui confie. */
import { useState } from 'react';
import { coacheDe, equipesACoacher, estDuCru, integration, reprendreEnfants, avisBanc, coutSemiPro, entraineurJoueur, joursAuClub, metierDe, nommerEntraineurJoueur, peutEntrainer, prixJournee, reglerSemiPro, semiProPossible, type Partie } from '@president-fc/engine';
import { euros } from './ClubVie.tsx';
import { allerA } from './nav.ts';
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

/** D'où il vient, comment il s'installe, et les enfants qu'on lui confie. */
export function RacinesJoueur({ p, id, onClose, onChange }: { p: Partie; id: string; onClose: () => void; onChange: () => void }) {
  const c = coacheDe(p, id), v = integration(p, id), cru = estDuCru(p, id), enfants = equipesACoacher(p).length > 0; if (!c && v === null && !cru && !enfants) return null;
  return (
    <>
      {cru && <p className="v2-cru"><Icone n="maison" />Il a grandi dans le coin. Les gens lui pardonnent beaucoup.</p>}
      {v !== null && <><h3>Son installation</h3><i className="v2-objectif" aria-label={`Installation, ${Math.round(v * 100)} %`}><b style={{ width: `${v * 100}%` }} /></i><p className="v2-muted">{v >= 1 ? 'Il est chez lui.' : v > 0.55 ? 'Il commande sa frite sans montrer du doigt.' : 'Il rit avec une seconde de retard, mais il rit.'}</p></>}
      {enfants && <div className="v2-actions"><button className="v2-ghost" onClick={() => { onClose(); allerA({ quoi: 'mercredi', id }); }}>{c ? `Il entraîne les ${c.cat}` : 'Lui confier des enfants'}</button>{c && <button className="v2-ghost" onClick={() => { reprendreEnfants(p, id); onChange(); }}>Lui rendre ses mercredis</button>}</div>}
    </>
  );
}
