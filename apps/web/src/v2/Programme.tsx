/** Le programme : tout ce que l'on peut faire aujourd'hui, même ce qui n'a pas trouvé de place sur le stade. */
import { useState } from 'react';
import type { Partie } from '@president-fc/engine';
import { animationsReduites } from './reglages.ts';
import { journee, surLeStade, type ActiviteDuJour } from './relief/activites.ts';
import { versDecor } from './relief/Ecrans.tsx';
import { Icone, reliefPossible } from './relief/Relief.tsx';

type Menu = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';
const GROUPES: [string, (x: ActiviteDuJour) => boolean][] = [['À ne pas laisser traîner', (x) => x.ton === 'alerte'], ['Aujourd’hui', (x) => x.ton === 'or'], ['Quand vous voulez', (x) => !x.ton]];

export function Programme({ p, go, onSeance, onPhoto, onChercher }: { p: Partie; go: (m: Menu) => void; onSeance: () => void; onPhoto: () => void; onChercher: () => void }) {
  const [ouvert, setOuvert] = useState(false);
  const { liste, neuves, match } = journee(p, {
    go, seance: onSeance, photo: onPhoto, decor: () => { versDecor(); go('club'); },
    decisions: () => document.querySelector('.v2-zone-decider')?.scrollIntoView({ behavior: animationsReduites() ? 'auto' : 'smooth', block: 'start' }),
  });
  const l = liste.filter((x) => x.onClick), dehors = new Set(reliefPossible() ? surLeStade(liste, match ? 7 : 6).map((x) => x.id) : []);
  if (!l.length) return null;
  const caches = l.filter((x) => !dehors.has(x.id)), aller = (x: ActiviteDuJour) => { setOuvert(false); x.onClick!(); };
  return (
    <section className="v2-programme" aria-label="Au programme aujourd’hui">
      {caches.slice(0, 3).map((x) => <button key={x.id} className={x.ton ?? ''} aria-label={x.label} onClick={() => aller(x)}><Icone n={x.icone} /><span>{x.court}</span></button>)}
      <button className="tout" aria-haspopup="dialog" onClick={() => setOuvert(true)}><strong>{l.length}</strong><span>Tout voir</span></button>
      {ouvert && (
        <div className="v2-modal" role="dialog" aria-modal="true" aria-label="Au programme aujourd’hui" onClick={() => setOuvert(false)} onKeyDown={(e) => { if (e.key === 'Escape') setOuvert(false); }}>
          <div className="v2-sheet v2-programme-liste" ref={(el) => el?.focus({ preventScroll: true })} tabIndex={-1} onClick={(e) => e.stopPropagation()}>
            <h2>Au programme aujourd’hui</h2>
            {GROUPES.map(([nom, garde]) => {
              const g = l.filter(garde); if (!g.length) return null;
              return (
                <div key={nom}><h3>{nom}</h3><ul>{g.map((x) => <li key={x.id}><button className={x.ton ?? ''} onClick={() => aller(x)}><Icone n={x.icone} /><span>{x.label}</span>{neuves.has(x.id) && <b className="neuf">Nouveau</b>}</button></li>)}</ul></div>
              );
            })}
            <div className="v2-actions"><button className="v2-ghost" onClick={() => { setOuvert(false); onChercher(); }}>Tout ce qu’on peut faire au club</button><button className="v2-primary" onClick={() => setOuvert(false)}>Fermer</button></div>
          </div>
        </div>
      )}
    </section>
  );
}
