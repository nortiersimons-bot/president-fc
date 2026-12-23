/** Le contrôle des feuilles : la feuille d'un côté, la licence de l'autre, et le doigt du président sur ce qui cloche. */
import { vibrer } from '../vibration.ts';
import { useEffect, useRef, useState } from 'react';
import { feuilleAControler, feuillesDuJour, montrerErreur, signerFeuilles, trancherErreur, type Cote, type Partie } from '@president-fc/engine';
import { Visage } from '../Visage.tsx';

/** Le panneau posé dans le vestiaire de l'arbitre : il garde la même pièce autour de lui. */
export function FeuillePanneau({ p, onChange, onFin }: { p: Partie; onChange: (t?: string) => void; onFin: () => void }) {
  const [f] = useState(() => (feuilleAControler(p) ? feuillesDuJour(p) : null)), [qui] = useState(() => feuilleAControler(p));
  const [cote, setCote] = useState<Cote>('nous'), [id, setId] = useState<string | null>(null), [mot, setMot] = useState<string | null>(null), [fin, setFin] = useState<string | null>(null), [trouve, setTrouve] = useState<string | null>(null), bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!f) onFin(); }, [f]);
  useEffect(() => { bouton.current?.focus({ preventScroll: true }); }, [fin, trouve]);
  if (!f || !qui) return null;
  const l = f[cote], x = l.find((y) => y.id === id), eux = p.pyramid.clubs[qui.adversaire]!.short, nous = p.pyramid.clubs[p.clubId]!.short;
  const montrer = () => { if (!x) return; const r = montrerErreur(p, cote, x.id); if (!r) { onFin(); return; } onChange(); if (!r.juste) { setMot(r.texte); setId(null); } else if (r.cote === 'nous') setFin(r.texte); else setTrouve(r.texte); };
  if (fin || trouve) return (
    <div className="relief-panneau relief-parole" role="group" aria-label="Le contrôle des feuilles">
      <p className="dit" role="status">{fin ?? trouve}</p>
      <div className="choix">{fin ? <button ref={bouton} className="go" onClick={onFin}>Rendre les feuilles</button> : <><button ref={bouton} onClick={() => { setFin(trancherErreur(p, true)); onChange(); }}><strong>Le dire à leur délégué</strong><small>Il corrige, on joue</small></button><button onClick={() => { setFin(trancherErreur(p, false)); onChange(); }}><strong>Se taire et réclamer si on ne gagne pas</strong><small>Le match peut basculer, l’amitié aussi</small></button></>}</div>
    </div>
  );
  return (
    <div className="relief-panneau relief-parole feuille" role="group" aria-label="Le contrôle des feuilles">
      <p className="feuille-mot" role="status">{mot ?? (qui.delegue ? 'Le délégué a un doute. Comparez chaque ligne à sa licence.' : 'Pas de délégué aujourd’hui : c’est à vous de comparer.')}</p>
      <div className="feuille-cotes" role="radiogroup" aria-label="Quelle feuille">{(['nous', 'eux'] as const).map((c) => <button key={c} role="radio" aria-checked={cote === c} className={cote === c ? 'on' : ''} onClick={() => { setCote(c); setId(null); }}>{c === 'nous' ? nous : eux}</button>)}</div>
      <ol className="feuille-papier">{l.map((y) => <li key={y.id}><button className={id === y.id ? 'on' : ''} aria-pressed={id === y.id} onClick={() => { setMot(null); setId(id === y.id ? null : y.id); }}><b>{y.numero}</b><span>{y.nom}</span><time>{y.naissance}</time></button></li>)}</ol>
      {x ? (
        <div className={`licence ${x.licence.suspendu ? 'suspendu' : ''}`} aria-live="polite">
          <Visage p={p} id={x.id} nom={x.nom} genre="player" taille={52} />
          <dl><div><dt>Licence de</dt><dd>{x.licence.nom}</dd></div><div><dt>Né le</dt><dd>{x.licence.naissance}</dd></div><div><dt>Valable jusqu’au</dt><dd>{x.licence.jusqua}</dd></div></dl>
          {x.licence.suspendu && <strong className="tampon">Suspendu</strong>}
          <button onClick={montrer}>Ça ne va pas</button>
        </div>
      ) : <div className="choix"><button className="go" onClick={() => { vibrer('signature'); setFin(signerFeuilles(p)); onChange(); }}>Tout est en ordre : signer</button></div>}
    </div>
  );
}
