/** Fiche joueur : caractéristiques, saison en chiffres, rôle, contrat, état et souhait. */
import { Visage } from './Visage.tsx';
import { ficheJoueur, type Partie } from '@president-fc/engine';
import { POSTES } from './ui.tsx';

export function FicheJoueurSheet({ p, id, onClose }: { p: Partie; id: string; onClose: () => void }) {
  const f = ficheJoueur(p, id);
  if (!f) return null;
  const s = f.saison;
  return (
    <div className="v2-modal" role="dialog" aria-modal="true" aria-label={`Fiche de ${f.nom}`} onClick={onClose}>
      <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="v2-tete"><Visage p={p} id={id} nom={f.nom} age={f.age} genre="player" moral={f.moral} taille={64} /><h2>{f.nom}</h2></div>
        <p className="v2-muted">{POSTES[f.poste]} · {f.age} ans · {f.role}</p>
        <div className="v2-carac">
          {f.caracteristiques.map((c) => (
            <div key={c.nom}>
              <span>{c.nom}</span>
              <i aria-hidden="true"><b style={{ width: `${(c.valeur / 20) * 100}%` }} /></i>
              <strong>{c.valeur}</strong>
            </div>
          ))}
        </div>
        <h3>Cette saison</h3>
        <div className="v2-kpis v2-kpis-4">
          <div><small>Matchs</small><strong>{s.matchs}</strong></div>
          <div><small>Titulaire</small><strong>{s.titulaire}</strong></div>
          <div><small>Buts</small><strong>{s.buts}</strong></div>
          <div><small>Passes déc.</small><strong>{s.passes}</strong></div>
        </div>
        <p className="v2-muted">{s.minutes} minutes · note moyenne {s.note ?? 'pas encore de match'} · {s.jaunes} carton{s.jaunes > 1 ? 's' : ''} jaune{s.jaunes > 1 ? 's' : ''}{s.rouges ? `, ${s.rouges} rouge${s.rouges > 1 ? 's' : ''}` : ''}</p>
        <h3>État</h3>
        <ul className="v2-list">
          <li>Forme : {f.forme >= 2 ? 'en forme' : f.forme <= -2 ? 'méforme' : 'normale'} · moral {f.moral}/100 · fatigue {f.fatigue}/100</li>
          <li>Progression depuis le début de saison : {f.progression === null ? 'arrivé en cours de saison' : f.progression > 0 ? `+${f.progression}` : f.progression < 0 ? `${f.progression}` : 'stable'}</li>
          <li>{f.contrat}</li>
          <li>{f.souhait}</li>
        </ul>
        <button className="v2-ghost" onClick={onClose}>Fermer</button>
      </div>
    </div>
  );
}
