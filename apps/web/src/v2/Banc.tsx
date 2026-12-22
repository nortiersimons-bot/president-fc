/** Le banc pendant le direct (gestion totale) : consigne de jeu et remplacements. */
import { useState } from 'react';
import { bancEnDirect, CONSIGNES_JEU, matchReadiness, minuteOrdre, type ConsigneJeu, type MatchJoue, type OrdreJeu, type Partie } from '@president-fc/engine';
import { POSTES_COURTS } from './ui.tsx';

export function consigneEnCours(ordres: readonly OrdreJeu[]): ConsigneJeu {
  const o = [...ordres].reverse().find((x) => x.type === 'consigne');
  return o?.type === 'consigne' ? o.consigne : 'normal';
}

export function Banc({ p, m, minute, ordres, onOrdre, onFermer }: { p: Partie; m: MatchJoue; minute: number; ordres: OrdreJeu[]; onOrdre: (o: OrdreJeu) => void; onFermer: () => void }) {
  const quand = minuteOrdre(minute);
  // Les changements déjà demandés pour la prochaine tranche comptent aussi.
  const b = bancEnDirect(p, m, quand);
  const [sort, setSort] = useState('');
  const [entre, setEntre] = useState('');
  const encours = consigneEnCours(ordres);
  const nom = (id: string) => { const j = p.players[id]!; return `${POSTES_COURTS[j.position]} ${j.firstName[0]}. ${j.lastName}`; };
  const gardien = p.players[sort]?.position === 'GK';
  const entrants = b.banc.filter((id) => !sort || (p.players[id]!.position === 'GK') === gardien)
    .sort((x, y) => matchReadiness(p.players[y]!, p.players[y]!.position) - matchReadiness(p.players[x]!, p.players[x]!.position));
  const changer = () => { onOrdre({ minute: quand, type: 'remplacement', sort, entre }); setSort(''); setEntre(''); };
  return (
    <div className="v2-mitemps v2-banc" role="group" aria-label="Banc">
      <strong>ConsigneJeu de jeu</strong>
      <div className="v2-choice">
        {(Object.keys(CONSIGNES_JEU) as ConsigneJeu[]).map((c) => (
          <button key={c} aria-pressed={encours === c} className={encours === c ? 'on' : ''} onClick={() => { if (c !== encours) onOrdre({ minute: quand, type: 'consigne', consigne: c }); }}><strong>{CONSIGNES_JEU[c].nom}</strong><small>{CONSIGNES_JEU[c].texte}</small></button>
        ))}
      </div>
      <strong>Remplacement · {b.restants} restant{b.restants > 1 ? 's' : ''}</strong>
      <div className="v2-banc-choix">
        <label>Sort<select value={sort} onChange={(e) => { setSort(e.target.value); setEntre(''); }}><option value="">Choisir</option>{b.terrain.map((id) => <option key={id} value={id}>{nom(id)}</option>)}</select></label>
        <label>Entre<select value={entre} onChange={(e) => setEntre(e.target.value)}><option value="">Choisir</option>{entrants.map((id) => <option key={id} value={id}>{nom(id)}</option>)}</select></label>
      </div>
      <small>Vos ordres prennent effet à la {quand}e minute. Dès votre premier changement, l’entraîneur vous laisse gérer les suivants.</small>
      <div className="v2-actions">
        <button className="v2-ghost" disabled={!sort || !entre || !b.restants} onClick={changer}>Faire le changement</button>
        <button className="v2-primary" onClick={onFermer}>Reprendre le match</button>
      </div>
    </div>
  );
}
