/** Fiche joueur : caractéristiques, saison en chiffres, rôle, contrat, état et souhait. */
import { Visage } from './Visage.tsx';
import { empechementBureau, EXERCICES, ficheJoueur, liensDe, travailDe, type Partie } from '@president-fc/engine';
import { allerA } from './nav.ts';
import { POSTES } from './ui.tsx';
import { TerrainPostes } from './Poste.tsx';
import { RacinesJoueur, SemaineJoueur } from './Semaine.tsx';
import { AffairesJoueur } from './Ventes.tsx';

export function FicheJoueurSheet({ p, id, onClose, onChange }: { p: Partie; id: string; onClose: () => void; onChange: (t?: string) => void }) {
  const f = ficheJoueur(p, id);
  if (!f) return null;
  const s = f.saison, ici = (p.squads[p.clubId] ?? []).includes(id), t = travailDe(p, id), vu = ici ? empechementBureau(p, id) : null, l = ici ? liensDe(p, id) : null, noms = (x: string[]) => x.slice(0, 3).map((y) => p.players[y]!.lastName).join(', ');
  return (
    <div className="v2-modal" role="dialog" aria-modal="true" aria-label={`Fiche de ${f.nom}`} onClick={onClose}>
      <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="v2-tete"><Visage p={p} id={id} nom={f.nom} age={f.age} genre="player" moral={f.moral} taille={64} /><h2>{f.nom}</h2></div>
        <p className="v2-muted">{POSTES[f.poste]} · {f.age} ans · {f.role}</p>
        {ici && <div className="v2-actions"><button className="v2-ghost" disabled={!!vu} onClick={() => { onClose(); allerA({ quoi: 'convoquer', id }); }}>Le convoquer au bureau</button><button className="v2-ghost" onClick={() => { onClose(); allerA({ quoi: 'travail', id }); }}>{t ? `Travail en plus : ${EXERCICES[t.ex].nom.toLowerCase()}` : 'Travail en plus'}</button></div>}
        {vu && <p className="v2-muted">{vu} Laissez-lui un peu de temps.</p>}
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
        {f.dernieresNotes.length > 0 && (
          <p className="v2-muted">Dernières notes : {f.dernieresNotes.map((n, i) => <b key={i} className="v2-note-mini">{n.toFixed(1).replace('.', ',')}</b>)}</p>
        )}
        {ici && <AffairesJoueur p={p} id={id} onChange={() => onChange()} />}
        {ici && <RacinesJoueur p={p} id={id} onClose={onClose} onChange={() => onChange()} />}
        {ici && <SemaineJoueur p={p} id={id} onChange={() => onChange()} />}
        {ici && <TerrainPostes p={p} id={id} onChange={() => onChange()} />}
        <h3>Objectif de la saison</h3>
        <p>{f.objectif.texte}</p>
        <i className="v2-objectif" aria-label={`${f.objectif.fait} sur ${f.objectif.cible}`}><b style={{ width: `${Math.min(100, (f.objectif.fait / f.objectif.cible) * 100)}%` }} /></i>
        <p className="v2-muted">{f.objectif.fait} / {f.objectif.cible}{f.objectif.fait >= f.objectif.cible ? ' · objectif atteint' : ''}</p>
        <h3>État</h3>
        <ul className="v2-list">
          <li>Forme : {f.forme >= 2 ? 'en forme' : f.forme <= -2 ? 'méforme' : 'normale'} · moral {f.moral}/100 · fatigue {f.fatigue}/100</li>
          <li>Progression depuis le début de saison : {f.progression === null ? 'arrivé en cours de saison' : f.progression > 0 ? `+${f.progression}` : f.progression < 0 ? `${f.progression}` : 'stable'}</li>
          <li>{f.contrat}</li>
          <li>{f.souhait}</li>
          <li>{f.vie}</li>
          {l && l.amis.length > 0 && <li>Ses amis au club : {noms(l.amis)}</li>}
          {l && l.tensions.length > 0 && <li>Ne s’entend pas avec {noms(l.tensions)}</li>}
          {f.auClub && <li>Au club : {f.auClub.matchs} match{f.auClub.matchs > 1 ? 's' : ''}, {f.auClub.buts} but{f.auClub.buts > 1 ? 's' : ''}, {f.auClub.saisons} saison{f.auClub.saisons > 1 ? 's' : ''}</li>}
        </ul>
        <button className="v2-ghost" onClick={onClose}>Fermer</button>
      </div>
    </div>
  );
}
