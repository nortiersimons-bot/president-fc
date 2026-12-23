/** Avant un match à domicile chez les amateurs : le président passe saluer l'arbitre. */
import { useEffect, useRef, useState } from 'react';
import { ACCUEILS_ARBITRE, STYLES_ARBITRE, arbitreASaluer, arbitreDuMatch, bonjourArbitre, feuilleAControler, prochainRendezVous, motsStyle, assurerStade, rapportArbitre, saluerArbitre, type AccueilArbitre, type Partie } from '@president-fc/engine';
import { autrui, moiDe } from '../moi.ts';
import { Visage } from '../Visage.tsx';
import { FeuillePanneau } from './Feuille.tsx';
import { Scene } from './Relief.tsx';
import type { MondeSoiree } from './soirees.ts';

const ORDRE = Object.keys(ACCUEILS_ARBITRE) as AccueilArbitre[];
export function ArbitreEcran({ p, onChange, onFin }: { p: Partie; onChange: (t?: string) => void; onFin: () => void }) {
  const [a] = useState(() => arbitreASaluer(p)), [doute] = useState(() => !!feuilleAControler(p)), [feuilles, setFeuilles] = useState(() => !a && doute), [bonjour] = useState(() => (a ? bonjourArbitre(p, a) : '')), [r, setR] = useState<{ n: number; texte: string; mieux: boolean } | null>(null), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!a && !doute) onFin(); }, [a]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [r]);
  const [n] = useState(() => prochainRendezVous(p)), lui = a ?? (n ? arbitreDuMatch(p, { homeId: n.homeId, awayId: n.awayId, date: p.date }) : null);
  if (!lui || (!a && !doute)) return null;
  const etat = { couleurs: [...p.pyramid.clubs[p.clubId]!.colors] as [string, string], moi: moiDe(p), lui: autrui(p, lui.id, lui.nom, 'staff', { type: 'joueur', haut: '#1a1c1f', bas: '#1a1c1f' }), soigne: assurerStade(p).installations.vestiaires.etat >= 60 };
  const dire = (c: AccueilArbitre) => { if (!a) return; const avant = rapportArbitre(p, a), texte = saluerArbitre(p, c); if (!texte) { onFin(); return; } const mieux = rapportArbitre(p, a) > avant; setR({ n: c === 'cafe' ? 0 : c === 'main' ? 1 : mieux ? 2 : 3, texte, mieux }); onChange(); };
  const corps = (
    <>
      <div className="relief-hud"><div><small>Vestiaire de l’arbitre</small><strong>{feuilles ? 'Les feuilles de match' : 'Avant le match'}</strong></div>{(!r || feuilles) && <button className="sortir" onClick={onFin}>Plus tard</button>}</div>
      {feuilles ? <FeuillePanneau p={p} onChange={onChange} onFin={onFin} /> : a && (
      <div className="relief-panneau relief-parole" role="group" aria-label={`Avec ${a.nom}`}>
        <div className="tete"><Visage p={p} id={a.id} nom={a.nom} genre="staff" taille={54} /><div><h3>{a.nom}</h3><p>{STYLES_ARBITRE[a.style].nom}. {motsStyle(p, a)}</p></div></div>
        <p className="dit" role="status">{r?.texte ?? bonjour}</p>
        <div className="choix">{r ? doute ? <button ref={bouton} className="go" onClick={() => setFeuilles(true)}>Contrôler les feuilles</button> : <button ref={bouton} className="go" onClick={onFin}>Laisser {a.nom.split(' ')[0]} se préparer</button> : ORDRE.map((c) => <button key={c} onClick={() => dire(c)}><strong>{ACCUEILS_ARBITRE[c]}</strong></button>)}</div>
      </div>
      )}
    </>
  );
  return (
    <div className="relief-balade" role="dialog" aria-modal="true" aria-label="Saluer l’arbitre" onKeyDown={(k) => { if (k.key === 'Escape') onFin(); }}>
      <Scene<MondeSoiree> famille="arbitre" cle={JSON.stringify(etat)} creer={(u) => u.creerArbitre(etat)} regler={(w) => w.jouer(feuilles ? null : r?.n ?? null)} vue={(w) => w.vues[r && !feuilles ? 'reponse' : 'salle']!} cleVue={r && !feuilles ? 'reponse' : 'salle'} label="Le vestiaire de l’arbitre" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={() => (innerWidth < 900 ? [0, feuilles ? 470 : 320] : [320, 0])}>{corps}</Scene>
    </div>
  );
}
