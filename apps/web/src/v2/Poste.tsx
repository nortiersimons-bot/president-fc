/** Le terrain dans la fiche : où il joue, où il pourrait jouer, et ce qu'il y vaudrait. */
import { useState } from 'react';
import { apprendrePoste, apprentissage, arreterPoste, fragiliteConnue, niveauAu, postesPossibles, ZONES, type Partie, type Position } from '@president-fc/engine';
import { POSTES, POSTES_COURTS } from './ui.tsx';

const OU: Record<Position, [number, number][]> = { GK: [[50, 92]], CB: [[36, 76], [64, 76]], FB: [[13, 70], [87, 70]], DM: [[50, 60]], CM: [[33, 48], [67, 48]], AM: [[50, 34]], W: [[14, 26], [86, 26]], ST: [[50, 13]] };
export function TerrainPostes({ p, id, onChange }: { p: Partie; id: string; onChange: () => void }) {
  const [sel, setSel] = useState<Position | null>(null), [mot, setMot] = useState(''), j = p.players[id]!, a = apprentissage(p, id), libres = postesPossibles(j), z = fragiliteConnue(p, id); if (j.position === 'GK' || !libres.length) return z ? <p className="v2-warn">{ZONES[z].nom} fragile : à ménager.</p> : null;
  const ici = niveauAu(j, j.position), ecart = sel ? niveauAu(j, sel) - ici : 0, connu = sel ? j.secondaryPositions.includes(sel) : false;
  return (
    <>
      <h3>Sur le terrain</h3>
      {z && <p className="v2-warn">{ZONES[z].nom} fragile : à ménager.</p>}
      <div className="v2-postes" role="group" aria-label="Changer de poste">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect x="1" y="1" width="98" height="98" /><line x1="1" y1="50" x2="99" y2="50" /><ellipse cx="50" cy="50" rx="13" ry="10" /><rect x="24" y="1" width="52" height="15" /><rect x="24" y="84" width="52" height="15" /></svg>
        {(Object.keys(OU) as Position[]).filter((x) => x === j.position || libres.includes(x)).flatMap((x) => OU[x].map(([l, t], i) => <button key={x + i} style={{ left: `${l}%`, top: `${t}%` }} className={x === j.position ? 'ici' : x === a?.vers ? 'apprend' : ''} aria-pressed={sel === x} disabled={x === j.position} aria-label={x === j.position ? `${POSTES[x]}, son poste` : POSTES[x]} tabIndex={i ? -1 : 0} onClick={() => { setSel(x); setMot(''); }}>{POSTES_COURTS[x]}</button>))}
      </div>
      {mot ? <p role="status">{mot}</p> : a && !sel ? <p role="status">Il apprend à jouer {POSTES[a.vers]!.toLowerCase()}. {a.progres < 0.35 ? 'Pour l’instant, il se trompe souvent.' : a.progres < 0.75 ? 'Il commence à trouver ses marques.' : 'Encore quelques semaines.'}</p> : sel ? <p role="status">{POSTES[sel]} : {ecart > 0.4 ? 'il y serait meilleur' : ecart > -0.5 ? 'il y vaudrait la même chose' : ecart > -1.5 ? 'il y perdrait un peu' : 'il y perdrait beaucoup'}. {connu ? 'Il connaît déjà.' : 'Il lui faudra trois à cinq mois, avec des ratés.'}</p> : <p className="v2-muted">Touchez un autre poste pour l’y imaginer.</p>}
      {a && <i className="v2-objectif" aria-label={`Apprentissage, ${Math.round(a.progres * 100)} %`}><b style={{ width: `${a.progres * 100}%` }} /></i>}
      <div className="v2-actions">{sel && !mot && a?.vers !== sel && <button className="v2-primary" onClick={() => { setMot(apprendrePoste(p, id, sel).texte); setSel(null); onChange(); }}>{connu ? 'En faire son poste' : 'Lui apprendre ce poste'}</button>}{a && <button className="v2-ghost" onClick={() => { arreterPoste(p, id); setMot('Il retourne à sa place, soulagé ou déçu.'); onChange(); }}>Arrêter l’apprentissage</button>}</div>
    </>
  );
}
