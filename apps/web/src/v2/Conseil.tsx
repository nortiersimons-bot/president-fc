/** Recrue proposée par l'entraîneur pendant la période des transferts. */
import { suivreConseil, type Partie } from '@president-fc/engine';

export function ConseilAccueil({ p, onChange }: { p: Partie; onChange: (t?: string) => void }) {
  const c = p.mercato?.conseil;
  if (!c) return null;
  return (
    <section className="v2-situation" aria-label="L’entraîneur propose">
      <small>L’entraîneur propose une recrue</small>
      <p>{c.texte}</p>
      <div className="v2-actions">
        <button className="v2-ghost" onClick={() => onChange(suivreConseil(p, true).texte)}>Le faire signer</button>
        <button className="v2-ghost" onClick={() => onChange(suivreConseil(p, false).texte)}>Non merci</button>
      </div>
    </section>
  );
}
