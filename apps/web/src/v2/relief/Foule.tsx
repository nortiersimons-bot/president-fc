/** Avant un grand match : on règle les portes, les caisses et le parking, puis on regarde la foule arriver. */
import { useEffect, useRef, useState } from 'react';
import { ACCUEIL_HABITUEL, arriveeFoule, caissesOuvertes, coutAccueil, grandMatchDuJour, motsParking, preparerAccueil, selonClub, type ChoixAccueil, type InstantFoule, type ParkingAccueil, type Partie } from '@president-fc/engine';
import { euros } from '../ClubVie.tsx';
import { animationsReduites } from '../reglages.ts';
import type { MondeClub } from './club.ts';
import { empreinte, etatClub } from './etat.ts';
import { Scene } from './Relief.tsx';

const HEURES: [ChoixAccueil['ouverture'], string][] = [[60, '1 h avant'], [90, '1 h 30 avant'], [120, '2 h avant']];

export function AccueilEcran({ p, onChange, onFin }: { p: Partie; onChange: (t?: string) => void; onFin: () => void }) {
  const [g] = useState(() => grandMatchDuJour(p)), [c, setC] = useState<ChoixAccueil>(ACCUEIL_HABITUEL), [film, setFilm] = useState<InstantFoule[] | null>(null), [i, setI] = useState(0), [refus, setRefus] = useState('');
  const monde = useRef<MondeClub | null>(null), bouton = useRef<HTMLButtonElement>(null), e = etatClub(p);
  useEffect(() => { if (!g) onFin(); return () => monde.current?.arrivee(null); }, []);
  const debut = film ? film.findIndex((x) => x.t === 0) : 0, fini = !!film && i >= debut;
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [fini]);
  useEffect(() => {
    if (!film) return;
    if (animationsReduites()) { setI(debut); return; }
    // Une heure et demie de foule en une vingtaine de secondes.
    const pas = setInterval(() => setI((n) => { if (n >= debut) { clearInterval(pas); return debut; } return n + 1; }), 20000 / Math.max(60, debut));
    return () => clearInterval(pas);
  }, [film]);
  if (!g) return null;
  const cout = coutAccueil(p, g, c), x = film?.[i] ?? null, nb = (v: number) => Math.round(v * g.attendus).toLocaleString('fr-BE'), adv = p.pyramid.clubs[g.adversaire]!.short, parkings = motsParking(p);
  const ouvrir = () => { const l = arriveeFoule(g, c), r = preparerAccueil(p, c); if (!r.ok) { setRefus(r.texte); return; } setFilm(l); onChange(); };
  const option = <T,>(actuel: T, v: T, texte: string, choisir: () => void) => <button key={texte} role="radio" aria-checked={actuel === v} onClick={() => { choisir(); setRefus(''); }}>{texte}</button>;
  return (
    <div className="relief-balade mots foule" role="dialog" aria-modal="true" aria-label="L’accueil du public" onKeyDown={(k) => { if (k.key === 'Escape' && !film) onFin(); }}>
      <Scene<MondeClub>
        famille="club" cle={empreinte(e)} creer={(u) => u.creerClub(e)} vue={(m) => m.vues.arrivee!} cleVue="arrivee" label="L’entrée du stade" className="relief-plein" repli={null} marge={() => (innerWidth < 900 ? [0, film ? 170 : 330] : [-380, 0])}
        regler={(m) => { monde.current = m; m.regler(e); m.arrivee({ voitures: x?.voitures ?? 0, venus: x?.venus ?? 0, dedans: x?.dedans ?? 0, caisses: caissesOuvertes(g, c.plus), plein: Math.min(1, .35 + e.remplissage) }); }}
      />
      <div className="mots-haut"><div><strong>{g.derby ? `Derby contre ${adv}` : `Contre ${adv}`}</strong>{x && <b role="timer">{fini ? 'Coup d’envoi' : `${-x.t} min`}</b>}</div>{!film && <button onClick={onFin}>Fermer</button>}</div>
      <div className="mots-bas">
        {!film || !x ? (
          <>
            <h3>{g.attendus.toLocaleString('fr-BE')} personnes attendues, contre {g.habitude.toLocaleString('fr-BE')} d’habitude</h3>
            <div className="choix">
              <div className="rang" role="radiogroup" aria-label="Ouverture des portes"><span>Ouverture des portes</span><div>{HEURES.map(([v, t]) => option(c.ouverture, v, t, () => setC({ ...c, ouverture: v })))}</div></div>
              <div className="rang" role="radiogroup" aria-label={selonClub(p, 'Caisses', 'Portes ouvertes')}><span>{selonClub(p, 'Caisses', 'Portes ouvertes')}</span><div>{[0, 1, 2, 3].map((n) => option(c.plus, n, String(caissesOuvertes(g, n)), () => setC({ ...c, plus: n })))}</div></div>
              <div className="rang" role="radiogroup" aria-label="Parking"><span>Parking</span><div>{(Object.keys(parkings) as ParkingAccueil[]).map((k) => option(c.parking, k, parkings[k], () => setC({ ...c, parking: k })))}</div></div>
            </div>
            {refus && <p role="alert">{refus}</p>}
            <div className="prix"><span>Coût</span><span>{cout ? euros(cout) : 'Rien de plus'}</span></div>
            <button className="v2-primary" onClick={ouvrir}>Ouvrir les portes</button>
          </>
        ) : (
          <>
            {fini && <h3 aria-live="polite">{x.dedans > .97 ? 'Tout le monde est à sa place !' : x.dedans > .85 ? 'Presque tout le monde est entré.' : 'Il y a encore du monde dehors…'}</h3>}
            <dl><div><dt>Voitures</dt><dd>{nb(Math.min(1, x.voitures) * .3)}</dd></div><div className={x.file > .12 ? 'long' : ''}><dt>Dans la file</dt><dd>{nb(x.file)}</dd></div><div><dt>Entrés</dt><dd>{nb(x.dedans)}</dd></div></dl>
            {fini ? <button ref={bouton} className="v2-primary" onClick={onFin}>C’est l’heure du match</button> : <button className="passer" onClick={() => setI(debut)}>Passer</button>}
          </>
        )}
      </div>
    </div>
  );
}
