/** Guidage des trois premières semaines, en tête de l'accueil : une découverte à la fois. */
import { guideDuJour, guideVu, masquerGuide, type Partie } from '@president-fc/engine';
import { demanderOnglet } from './nav.ts';

type Menu = 'accueil' | 'effectif' | 'competition' | 'club' | 'president';

export function GuideAccueil({ p, go, onChange }: { p: Partie; go: (m: Menu) => void; onChange: (t?: string) => void }) {
  const g = guideDuJour(p);
  if (!g) return null;
  const faites = g.etapes.filter((e) => e.fait).length;
  return (
    <section className="v2-guide" aria-label="Premiers pas">
      <div className="v2-guide-tete">
        <small>Premiers pas · semaine {g.semaine} sur 3</small>
        <button className="v2-link" onClick={() => { masquerGuide(p); onChange('Guide masqué. Vous pouvez le rouvrir dans Président.'); }}>Je connais déjà le jeu</button>
      </div>
      <ol>
        {g.etapes.map((e) => (
          <li key={e.id} className={e.fait ? 'ok' : ''}>
            <strong>{e.fait ? '✓ ' : ''}{e.titre}</strong>
            {!e.fait && <p>{e.texte}</p>}
            {!e.fait && (e.menu
              ? <button className="v2-ghost" onClick={() => { guideVu(p, e.id); demanderOnglet(e.onglet); go(e.menu!); onChange(); }}>Y aller</button>
              : ['accueil', 'courrier', 'delegation', 'rapport'].includes(e.id) && <button className="v2-ghost" onClick={() => { guideVu(p, e.id); onChange(); }}>Compris</button>)}
          </li>
        ))}
      </ol>
      <small className="v2-muted">{faites} sur {g.etapes.length} cette semaine</small>
    </section>
  );
}
