/** La séance photo : on touche deux personnes pour les échanger, on choisit la pose, et clic. */
import { useEffect, useRef, useState } from 'react';
import { gensPhoto, membre, placementPhoto, portraitOf, POSES, prendrePhoto, type Partie, type PosePhoto } from '@president-fc/engine';
import { animationsReduites } from '../reglages.ts';
import { moiDe, traitsDe } from '../moi.ts';
import { Visage } from '../Visage.tsx';
import { PhotoDessin } from './Bureau.tsx';
import { graineDe } from './etat.ts';
import type { MondePhoto } from './photo.ts';
import { Scene } from './Relief.tsx';

export function PhotoEcran({ p, onChange, onFin }: { p: Partie; onChange: () => void; onFin: () => void }) {
  const [depart] = useState(() => placementPhoto(p)), [ordre, setOrdre] = useState(depart), [sel, setSel] = useState<string | null>(null), [pose, setPose] = useState<PosePhoto>('serieux'), [etape, setEtape] = useState<'pose' | 'clic' | 'fini'>('pose'), [texte, setTexte] = useState('');
  const monde = useRef<MondePhoto | null>(null), boite = useRef<HTMLDivElement>(null), selRef = useRef(sel); selRef.current = sel;
  useEffect(() => { boite.current?.focus({ preventScroll: true }); }, []);
  const c = p.pyramid.clubs[p.clubId]!, couleurs = [...c.colors] as [string, string];
  const [gens] = useState(() => depart.map((id) => {
    const g = gensPhoto(p, id)!;
    if (id === 'president') return { id, nom: g.nom, role: g.role, ...moiDe(p) };
    const t = portraitOf(`${p.seed}:${id}`, { kind: g.role === 'staff' ? 'staff' : 'player' });
    return { id, nom: g.nom, role: g.role, traits: traitsDe(t), habit: g.role === 'staff' ? { type: 'training' as const, haut: '#2b3a4a', bas: '#1d2833' } : { type: 'joueur' as const, haut: g.role === 'gardien' ? '#e0b23a' : couleurs[0], bas: g.role === 'gardien' ? '#22282b' : couleurs[1] } };
  }));
  const nom = (id: string) => gens.find((x) => x.id === id)!.nom, court = (id: string) => (id === 'president' ? 'Vous' : nom(id).split(' ').slice(1).join(' ') || nom(id));
  const toucher = (id: string) => { const s = selRef.current; if (etape !== 'pose') return; if (!s) setSel(id); else if (s === id) setSel(null); else { setOrdre((l) => l.map((x) => (x === s ? id : x === id ? s : x))); setSel(null); } };
  const toucherRef = useRef(toucher); toucherRef.current = toucher;
  const etat = { graine: graineDe(p.clubId + p.pyramid.year), couleurs, gens: gens.map(({ id, traits, habit }) => ({ id, traits, habit })) };
  const clic = () => {
    setSel(null); setEtape('clic'); monde.current?.clic();
    setTimeout(() => { const r = prendrePhoto(p, ordre, pose); setTexte(r.texte); setEtape('fini'); onChange(); }, animationsReduites() ? 0 : 900);
  };
  const prise = p.photos?.at(-1);
  return (
    <div className="relief-balade" ref={boite} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Photo d’équipe" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondePhoto>
        famille="photo" cle={JSON.stringify(etat)} creer={(u) => u.creerPhoto(etat)} vif regler={(m) => { monde.current = m; m.ranger(ordre); m.poser(pose); m.choisir(sel); }}
        vue={(m) => m.vues[etape === 'pose' ? 'salle' : 'declic']!} cleVue={etape === 'pose' ? 'salle' : 'declic'} label="L’équipe devant le but" className="relief-plein" repli={null} marge={() => [0, etape === 'pose' ? 120 : 0]}
        viser={(m, r) => { const id = m.viser(r); if (id) toucherRef.current(id); }}
        reperes={sel ? [{ id: 'sel', ton: 'nom', on: true, at: (m) => m.tete(sel), contenu: court(sel) }] : []}
      >
        {etape !== 'fini' && <div className="relief-hud"><div><small>{sel ? 'Touchez qui prend sa place' : 'Touchez deux personnes pour les échanger'}</small><strong>Photo {p.pyramid.year}-{p.pyramid.year + 1}</strong></div><button className="sortir" onClick={onFin}>Plus tard</button></div>}
        {etape === 'pose' && (
          <div className="photo-bas">
            <div className="relief-gens photo-gens">{ordre.map((id) => <button key={id} aria-pressed={sel === id} aria-label={`${nom(id)} : ${sel && sel !== id ? 'échanger' : 'choisir'}`} onClick={() => toucher(id)}>{id === 'president' ? null : <Visage p={p} id={id} nom={nom(id)} genre={id === membre(p, 'entraineur')?.id ? 'staff' : 'player'} taille={36} />}<span><strong>{court(id)}</strong></span></button>)}</div>
            <div className="photo-poses" role="radiogroup" aria-label="La pose">{(Object.keys(POSES) as PosePhoto[]).map((k) => <button key={k} role="radio" aria-checked={pose === k} onClick={() => setPose(k)}>{POSES[k]}</button>)}</div>
            <button className="v2-primary" onClick={clic}>Prendre la photo</button>
          </div>
        )}
        {etape === 'fini' && prise && <div className="photo-tirage"><PhotoDessin f={prise} /><p role="status">{texte}</p><small>Elle est accrochée dans votre bureau et à la buvette.</small><button className="v2-primary" onClick={onFin}>Retour au club</button></div>}
      </Scene>
    </div>
  );
}
