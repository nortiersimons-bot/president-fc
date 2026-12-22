/** Une discussion en plusieurs tours (joueur, sponsor, commune), face à face. */
import { useState } from 'react';
import { accepterPosition, CARACTERES_NEGO, estPrenomFeminin, negociation, proposerMontant, quitterNego, type Partie } from '@president-fc/engine';
import { Visage } from './Visage.tsx';
import { graineDe } from './relief/etat.ts';
import './relief/relief.css';

const BASE = import.meta.env.BASE_URL;

export function NegoCarte({ p, cle, onChange, aide }: { p: Partie; cle: string; onChange: (t?: string) => void; aide?: string }) {
  const n = negociation(p, cle);
  const [montant, setMontant] = useState<number | null>(null);
  if (!n) return null;
  const payer = n.sens === 'payer';
  // Proposition par défaut : couper la poire en deux entre sa position et un point de départ prudent.
  const defaut = Math.round((payer ? n.position * 0.6 : n.position * 1.3) / 10) * 10;
  // Le curseur va d'une offre très basse à un peu au-delà de sa position (ou l'inverse quand c'est nous qui demandons).
  const pas = n.position >= 200_000 ? 5_000 : n.position >= 20_000 ? 500 : n.position >= 2_000 ? 50 : 10;
  const borne = (x: number) => Math.max(0, Math.round(x / pas) * pas);
  const min = payer ? borne(n.position * 0.3) : borne(n.position * 0.8), max = Math.max(min + pas, payer ? borne(n.position * 1.05) : borne(n.position * 2));
  const m = Math.min(max, Math.max(min, montant ?? defaut));
  const total = Math.max(CARACTERES_NEGO[n.style].patience, n.patience);
  const humeur = n.patience <= 1 ? 'fache' : n.patience < total ? 'inquiet' : 'content';
  const joueur = cle.startsWith('joueur:');
  // Les visages peints pour les hommes d'affaires ; un portrait du jeu pour les joueurs et les interlocutrices.
  const peint = !joueur && !estPrenomFeminin(n.nom);
  const variantes = ['visage-h-01', 'visage-h-02', 'visage-h-03'], tete = variantes[graineDe(cle) % 3]!;
  const image = tete === 'visage-h-01' && humeur !== 'content' ? `${tete}-${humeur}` : tete === 'visage-h-01' ? 'visage-h-01-content' : tete;
  const dit = [...n.lignes].reverse().find((l) => l.qui === 'eux')?.texte;
  const agir = (r: { texte: string }) => { setMontant(null); onChange(r.texte); };
  return (
    <div className="relief-nego" aria-label={`Discussion avec ${n.nom}`}>
      <div className="scene" style={{ backgroundImage: `url(${BASE}art/${joueur ? 'bureau-journee-paysage' : 'bureau-soir-paysage'}.webp)` }}>
        <div className="visage" key={image}>
          {peint ? <img src={`${BASE}art/${image}.webp`} alt="" /> : <Visage p={p} id={joueur ? cle.slice(7) : n.nom} nom={n.nom} genre={joueur ? 'player' : 'partner'} moral={humeur === 'fache' ? 15 : humeur === 'inquiet' ? 45 : 80} taille={190} />}
        </div>
      </div>
      {dit && <p className="dit" aria-live="polite">{dit}</p>}
      <div className="corps">
        <div className="qui">
          <div><strong>{n.nom}</strong><small>{CARACTERES_NEGO[n.style].nom}</small></div>
          <div><small>{n.patience <= 1 ? 'À bout de patience' : 'Patience'}</small><div className="patience" style={{ '--c': n.patience <= 1 ? '#ff7d6b' : n.patience < total ? '#ffc72c' : '#7fd67a' } as React.CSSProperties} aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className={i < n.patience ? 'on' : ''} />)}</div></div>
        </div>
        {aide && <p className="v2-small">{aide}</p>}
        <label className="montant">
          <span>{payer ? 'Votre offre' : 'Votre demande'}<output>{m.toLocaleString('fr-BE')} €</output></span>
          <input type="range" min={min} max={max} step={pas} value={m} aria-label={`${payer ? 'Votre offre' : 'Votre demande'} en euros`} aria-valuetext={`${m.toLocaleString('fr-BE')} euros`} onChange={(e) => setMontant(Number(e.target.value))} />
          <span className="bornes"><span>{min.toLocaleString('fr-BE')} €</span><span>Sa position : {n.position.toLocaleString('fr-BE')} €</span></span>
        </label>
        <div className="v2-actions">
          <button className="v2-primary" onClick={() => agir(proposerMontant(p, cle, m))}>Proposer</button>
          <button className="v2-ghost" onClick={() => agir(proposerMontant(p, cle, m, true))}>Dernière offre</button>
          <button className="v2-ghost" onClick={() => agir(accepterPosition(p, cle))}>Accepter {n.position.toLocaleString('fr-BE')} €</button>
          <button className="v2-ghost" onClick={() => agir(quitterNego(p, cle))}>Quitter la table</button>
        </div>
        {n.lignes.length > 1 && <details><summary>Toute la discussion</summary><ul className="v2-nego-fil">{n.lignes.slice(-8).map((l, i) => <li key={i} className={l.qui}>{l.texte}</li>)}</ul></details>}
      </div>
    </div>
  );
}
