/** Tout s'éteint en plein match : le tableau électrique, l'électricien de garde, ou le match remis. */
import { useEffect, useRef, useState } from 'react';
import { ATTENTE_MAX, basculer, changerFusible, charge, coutElectricien, dureeElectricien, MATS, ouvrirTableau, rearmer, selonClub, tableauRepare, type IdCircuit, type IssuePanne, type MatchJoue, type Partie, type Tableau } from '@president-fc/engine';
import { moiDe } from '../moi.ts';
import { clameur, occasion, sifflet } from '../son.ts';
import { euros } from '../ClubVie.tsx';
import { Icone, Scene } from './Relief.tsx';
import type { MondeTableau } from './tableau.ts';

export function PanneEcran({ p, m, minute, onFin }: { p: Partie; m: MatchJoue; minute: number; onFin: (x: IssuePanne | 'remis') => void }) {
  const [phase, setPhase] = useState<'noir' | 'tableau' | 'attente' | 'fini' | 'remis'>('noir'), [t, setT] = useState<Tableau>(() => ouvrirTableau(p, m)), [sauts, setSauts] = useState(0), [mot, setMot] = useState(''), issue = useRef<IssuePanne | null>(null), bouton = useRef<HTMLButtonElement>(null);
  const club = p.pyramid.clubs[p.clubId]!, duree = dureeElectricien(p, m), etat = { couleurs: [...club.colors] as [string, string], moi: moiDe(p), noms: t.circuits.map((c) => c.nom) }, repare = tableauRepare(t);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [phase]);
  const remis = (texte: string) => { sifflet(3); setMot(texte); setPhase('remis'); };
  const agir = (f: (x: Tableau) => void) => {
    if (phase !== 'tableau') return;
    const x: Tableau = { ...t, circuits: t.circuits.map((c) => ({ ...c })) }, avant = x.saute; f(x);
    if ((!avant && x.saute) || (avant && x.saute && /étincelle|ressaute/.test(x.mot) && x.temps >= t.temps + 5)) { setSauts((n) => n + 1); occasion(); }
    setT(x);
    if (x.temps > ATTENTE_MAX) { remis('Quarante-cinq minutes sont passées. L’arbitre regarde sa montre, secoue la tête et renvoie tout le monde.'); return; }
    if (tableauRepare(x)) { clameur(true); issue.current = { type: 'tableau', temps: x.temps, coupes: x.circuits.filter((c) => !c.on).map((c) => c.id) }; }
  };
  const appeler = () => { setPhase('attente'); };
  useEffect(() => {
    if (phase !== 'attente') return;
    const h = setTimeout(() => { if (duree > ATTENTE_MAX) remis('L’électricien arrive trop tard : l’arbitre a déjà renvoyé tout le monde.'); else { issue.current = { type: 'electricien', temps: duree }; clameur(true); setMot(`L’électricien a trouvé en ${duree} minutes. La lumière revient, mât après mât.`); setPhase('fini'); } }, 2600);
    return () => clearTimeout(h);
  }, [phase]);
  const clair = () => phase === 'fini' || repare;
  const levier = (id: IdCircuit) => { const c = t.circuits.find((x) => x.id === id)!; return (
    <div key={id} className={`levier ${c.on ? 'on' : ''} ${c.vu ? 'grille' : ''}`}>
      <button role="switch" aria-checked={c.on} onClick={() => agir((x) => basculer(x, id))} disabled={repare}><i aria-hidden="true" />{c.nom}<small>{c.amperes} A</small></button>
      {c.vu && <button className="fusible" onClick={() => agir((x) => changerFusible(x, id))}>Changer le fusible</button>}
    </div>
  ); };
  const vue = phase === 'tableau' && !repare ? 'coffret' : clair() ? 'dehors' : 'salle';
  const n = charge(t);
  const corps = (
    <>
      <div className="mots-haut"><div><strong>{phase === 'tableau' || phase === 'attente' ? 'L’arbitre attend' : `${minute}e minute`}</strong>{phase === 'tableau' && <span className="mt-temps" role="timer" aria-label={`${Math.round(t.temps)} minutes sur ${ATTENTE_MAX}`}><i style={{ width: `${Math.min(100, (t.temps / ATTENTE_MAX) * 100)}%` }} /></span>}</div></div>
      <div className="mots-bas panne">
        {phase === 'noir' && <>
          <div className="mt-bilan"><h3>Plus de lumière !</h3></div><p>Les quatre mâts se sont éteints d’un coup. Des téléphones s’allument dans la tribune.</p>
          <div className="mots-fiche"><div className="panne-choix">
            <button ref={bouton} className="go" onClick={() => setPhase('tableau')}><Icone n="lampe" /><span>Aller au tableau<small>Vous et une lampe de poche</small></span></button>
            <button onClick={appeler}><Icone n="pied" /><span>Appeler l’électricien<small>{euros(coutElectricien(p))}, s’il arrive à temps</small></span></button>
            <button onClick={() => remis('Vous serrez la main de l’arbitre. On ne joue pas dans le noir.')}><Icone n="sifflet" /><span>Remettre le match<small>À rejouer en entier, un soir de semaine</small></span></button>
          </div></div>
        </>}
        {phase === 'tableau' && <>
          <p role="status" aria-live="polite" className="panne-mot">{t.mot}</p>
          {repare ? <button className="v2-primary" onClick={() => onFin(issue.current!)}>Reprendre le match</button> : <>
            <div className="panne-charge" role="img" aria-label={`${n} ampères demandés, ${t.limite} possibles`}><i className={n > t.limite ? 'trop' : ''} style={{ width: `${Math.min(100, (n / 80) * 100)}%` }} /><b style={{ left: `${(t.limite / 80) * 100}%` }} /><span>{n} A demandés · {t.limite} A possibles</span></div>
            <div className="leviers">{t.circuits.map((c) => levier(c.id))}</div>
            <button className="v2-primary" disabled={!t.saute} onClick={() => agir(rearmer)}>{t.saute ? 'Relever le disjoncteur général' : 'Le courant est là'}</button>
          </>}
        </>}
        {phase === 'attente' && <p role="status">{selonClub(p, 'Il était à table. Il arrive.', 'L’équipe d’astreinte est en route.')} Les joueurs trottinent pour ne pas refroidir.</p>}
        {(phase === 'fini' || phase === 'remis') && <><p role="status" className="panne-mot">{mot}</p><button ref={bouton} className="v2-primary" onClick={() => onFin(phase === 'remis' ? 'remis' : issue.current!)}>{phase === 'remis' ? 'Rentrer au club' : 'Reprendre le match'}</button></>}
      </div>
    </>
  );
  return (
    <div className="relief-balade mots tirs" role="dialog" aria-modal="true" aria-label="Panne d’éclairage">
      <Scene<MondeTableau> famille="tableau" cle={JSON.stringify(etat)} creer={(u) => u.creerTableau(etat)} regler={(w) => w.montrer({ leviers: t.circuits.map((c) => c.on), mats: MATS.map((id) => phase === 'fini' || (!t.saute && t.circuits.some((c) => c.id === id && c.on && !c.grille))), saute: !clair() && t.saute, etincelle: sauts })} vue={(w) => w.vues[vue]!} cleVue={vue} label="Le tableau électrique et le terrain dans le noir" className="relief-plein" repli={<div className="relief relief-plein">{corps}</div>} marge={() => (innerWidth < 900 ? [0, phase === 'tableau' && !repare ? 400 : 260] : [0, 0])}>{corps}</Scene>
    </div>
  );
}
