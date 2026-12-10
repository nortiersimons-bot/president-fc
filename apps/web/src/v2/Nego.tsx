/** Une discussion en plusieurs tours (joueur, sponsor, commune). */
import { useState } from 'react';
import { accepterPosition, CARACTERES_NEGO, negociation, proposerMontant, quitterNego, type Partie } from '@president-fc/engine';

export function NegoCarte({ p, cle, onChange, aide }: { p: Partie; cle: string; onChange: (t?: string) => void; aide?: string }) {
  const n = negociation(p, cle);
  const [montant, setMontant] = useState<number | null>(null);
  if (!n) return null;
  const payer = n.sens === 'payer';
  // Proposition par défaut : couper la poire en deux entre sa position et un point de départ prudent.
  const defaut = Math.round((payer ? n.position * 0.6 : n.position * 1.3) / 10) * 10;
  const m = montant ?? defaut;
  return (
    <div className="v2-nego" aria-label={`Discussion avec ${n.nom}`}>
      <p className="v2-muted">{n.nom} · {CARACTERES_NEGO[n.style].nom}{n.patience <= 1 ? ' · à bout de patience' : ''}</p>
      <ul className="v2-nego-fil">
        {n.lignes.slice(-6).map((l, i) => <li key={i} className={l.qui}>{l.texte}</li>)}
      </ul>
      {aide && <p className="v2-small">{aide}</p>}
      <label className="v2-field v2-nego-montant">
        <span>{payer ? 'Votre offre' : 'Votre demande'} (€)</span>
        <input type="number" inputMode="numeric" min={0} step={10} value={m} onChange={(e) => setMontant(Math.max(0, Number(e.target.value) || 0))} />
      </label>
      <div className="v2-actions">
        <button className="v2-ghost" onClick={() => { setMontant(null); onChange(proposerMontant(p, cle, m).texte); }}>Proposer</button>
        <button className="v2-ghost" onClick={() => { setMontant(null); onChange(proposerMontant(p, cle, m, true).texte); }}>Dernière offre</button>
        <button className="v2-primary" onClick={() => onChange(accepterPosition(p, cle).texte)}>Accepter {n.position.toLocaleString('fr-BE')} €</button>
        <button className="v2-ghost" onClick={() => onChange(quitterNego(p, cle).texte)}>Quitter la table</button>
      </div>
    </div>
  );
}
