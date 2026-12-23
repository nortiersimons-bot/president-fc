/** La loupe : on tape un nom ou un mot, on touche, et on y est. */
import { useEffect, useRef, useState } from 'react';
import { alertes, annuaire, chercherPartout, THEMES_ENVIE, decisionsOuvertes, type Partie, type Trouve } from '@president-fc/engine';
import { animationsReduites } from './reglages.ts';
import { Icone } from './relief/Relief.tsx';
import { Crest } from './ui.tsx';
import { Visage } from './Visage.tsx';

/** Une fois l'écran affiché : ouvrir le pli qui cache la cible, l'amener au milieu et l'éclairer un instant. */
export function montrer(cible: string | undefined): void {
  if (!cible) return;
  const vise = cible.toLowerCase(), debut = Date.now();
  const essai = () => {
    const l = [...document.querySelectorAll<HTMLElement>('.v2-main :is(h2, h3, label, strong, small, td, li, span, summary, button)')].filter((x) => x.textContent?.toLowerCase().includes(vise) && !x.closest('.relief-reperes'));
    // Le plus petit élément qui porte ces mots, puis la ligne ou la carte autour.
    const e = l.find((x) => !l.some((y) => y !== x && x.contains(y)));
    if (!e) { if (Date.now() - debut < 3500) setTimeout(essai, 120); return; }
    for (let d = e.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
    const bloc = e.closest<HTMLElement>('li, tr, .v2-pli') ?? e.closest<HTMLElement>('.v2-card') ?? e;
    bloc.scrollIntoView({ block: 'center', behavior: animationsReduites() ? 'auto' : 'smooth' });
    bloc.classList.add('v2-trouve'); setTimeout(() => bloc.classList.remove('v2-trouve'), 2600);
  };
  setTimeout(essai, 80);
}

const ICONES: Record<string, string> = { stade: 'chantier', buvette: 'biere', caisse: 'billet', carte: 'carte', supporters: 'public', village: 'coeur', partenaires: 'billet', jeunes: 'ballon', vestiaire: 'maillot', joueurs: 'maillot', recrutement: 'maillot', comite: 'bureau', coupes: 'coupe', histoire: 'coupe', vous: 'bureau' };

export function Loupe({ p, onAller, onFermer }: { p: Partie; onAller: (t: Trouve) => void; onFermer: () => void }) {
  const [mot, setMot] = useState(''), champ = useRef<HTMLInputElement>(null), l = chercherPartout(p, mot), vide = mot.trim().length < 2;
  useEffect(() => { champ.current?.focus(); }, []);
  const n = decisionsOuvertes(p).length;
  /** Rien de tapé : ce qui demande un coup d'œil aujourd'hui. */
  const idees: Trouve[] = vide ? [
    ...(n ? [{ id: 'decisions', sorte: 'lieu' as const, nom: n > 1 ? `${n} décisions vous attendent` : 'Une décision vous attend', detail: 'Accueil', menu: 'accueil' as const, cible: 'À décider maintenant' }] : []),
    ...alertes(p).slice(0, 5).map((a, i): Trouve => ({ id: `a${i}`, sorte: 'lieu', nom: a.texte, detail: 'À voir', menu: a.menu, ...(a.onglet ? { onglet: a.onglet } : {}) })),
  ] : [];
  const lignes = vide ? idees : l;
  return (
    <div className="v2-modal loupe" role="dialog" aria-modal="true" aria-label="Chercher" onClick={onFermer} onKeyDown={(e) => { if (e.key === 'Escape') onFermer(); }}>
      <div className="v2-sheet" onClick={(e) => e.stopPropagation()}>
        <form className="champ" onSubmit={(e) => { e.preventDefault(); if (l[0]) onAller(l[0]); }}>
          <input ref={champ} type="text" inputMode="search" enterKeyHint="go" autoComplete="off" autoCorrect="off" value={mot} onChange={(e) => setMot(e.target.value)} placeholder="Un nom, un club, un mot" aria-label="Un nom, un club, un mot" />
          <button type="button" aria-label={mot ? 'Effacer' : 'Fermer'} onClick={() => { if (mot) { setMot(''); champ.current?.focus(); } else onFermer(); }}>✕</button>
        </form>
        {vide && idees.length > 0 && <h2>Aujourd’hui</h2>}
        <ul aria-live="polite">
          {lignes.map((t) => {
            const c = t.club ? p.pyramid.clubs[t.club] : undefined;
            return (
              <li key={t.id}><button onClick={() => onAller(t)}>
                <span className="i">{c ? <Crest colors={c.colors} name={c.short} size={34} /> : t.visage ? <Visage p={p} id={t.visage} nom={t.nom} genre={t.genre ?? 'staff'} taille={40} /> : <Icone n={(t as { icone?: string }).icone ?? t.lieu ?? (t.sorte === 'match' ? 'ballon' : ICONES[t.onglet ?? ''] ?? 'lettre')} />}</span>
                <span className="t"><strong>{t.nom}</strong><small>{t.detail}</small></span>
              </button></li>
            );
          })}
        </ul>
        {vide && <h2>Tout ce qu’on peut faire</h2>}
        {vide && THEMES_ENVIE.map((envie) => (
          <details key={envie} className="v2-pli loupe-envie"><summary>{envie}</summary><ul>
            {annuaire(p).filter((t) => t.envie === envie).map((t) => <li key={t.id}><button onClick={() => onAller(t)}><span className="i"><Icone n={t.icone} /></span><span className="t"><strong>{t.nom}</strong><small>{t.detail}</small></span></button></li>)}
          </ul></details>
        ))}
        {!vide && !l.length && <p className="v2-muted">Rien à ce nom. Essayez un joueur, un club, « bière », « dette »…</p>}
      </div>
    </div>
  );
}
