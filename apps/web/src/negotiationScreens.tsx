import { useEffect, useState } from 'react';
import { MAX_ROUNDS, moodLabel, negotiationOf, offerToAgent, offerToClub, offerValue, startNegotiation, startRenewal, leaveNegotiation, formatEuros, cents, type Career, u, step } from '@president-fc/engine';

const eur = (e: number) => formatEuros(cents(Math.round(e) * 100));

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format: (v: number) => string }) {
  return (
    <label className="field slider">
      <span className="slider-top"><span>{label}</span><strong>{format(value)}</strong></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** Table de négociation : club vendeur, puis agent du joueur. */
export function NegotiationPanel({ career, playerId, run, mode = 'transfer' }: { career: Career; playerId: string; run: (fn: (c: Career) => string) => void; mode?: 'transfer' | 'renewal' }) {
  const n0 = negotiationOf(career);
  const n = n0 && n0.playerId === playerId ? n0 : null;
  const [fee, setFee] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [sellOn, setSellOn] = useState(0);
  const [wage, setWage] = useState(0);
  const [signing, setSigning] = useState(0);
  const [commission, setCommission] = useState(0);
  const [years, setYears] = useState(3);
  const stage = n?.stage;
  // Curseurs placés un peu sous la demande de l'interlocuteur à chaque nouvelle étape.
  useEffect(() => {
    if (!n) return;
    if (n.stage === 'club') { setFee(Math.round((n.clubAsk * 0.8) / 10_000) * 10_000); setBonus(0); setSellOn(0); }
    if (n.stage === 'agent') { setWage(Math.round((n.wageAsk * 0.9) / 500) * 500); setSigning(0); setCommission(Math.round((n.commissionAsk * 0.8) / 10_000) * 10_000); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, n?.playerId]);

  if (!n && mode === 'renewal') {
    return (
      <div className="offer">
        <h3>Prolonger</h3>
        <p className="small">La discussion se fait avec l’agent du joueur : salaire, prime de prolongation, commission et durée. {MAX_ROUNDS} tours au plus.</p>
        <button className="primary block" onClick={() => run((c) => { startRenewal(c, playerId); return 'L’agent du joueur vous écoute.'; })}>Ouvrir la discussion</button>
      </div>
    );
  }
  if (!n) {
    return (
      <div className="offer">
        <p className="small">Deux tables : d’abord le club (indemnité, bonus, pourcentage à la revente), puis l’agent du joueur (salaire, prime, commission). {MAX_ROUNDS} tours au plus à chaque table.</p>
        <button className="primary block" onClick={() => run((c) => { startNegotiation(c, playerId); return 'Vous vous asseyez à la table.'; })}>Ouvrir la négociation</button>
      </div>
    );
  }
  const value = offerValue(n, fee, bonus, sellOn);
  const maxFee = Math.max(n.clubAsk * 1.3, u(100_000));
  return (
    <div className="nego" data-testid="negotiation">
      <div className="nego-head">
        <span className="todo-tag">{n.stage === 'club' ? 'Table 1 · le club' : n.stage === 'agent' ? (n.kind === 'renewal' ? 'Prolongation · l’agent' : 'Table 2 · l’agent') : n.stage === 'signed' ? 'Signé' : 'Rompu'}</span>
        {(n.stage === 'club' || n.stage === 'agent') && <span className="small">Tour {Math.min(n.round + 1, MAX_ROUNDS)}/{MAX_ROUNDS}</span>}
      </div>
      {(n.stage === 'club' || n.stage === 'agent') && (
        <div className="mood">
          <span className="small">Humeur en face : <strong>{moodLabel(n.mood)}</strong></span>
          <div className="meter"><span style={{ width: `${Math.max(3, n.mood)}%`, background: n.mood >= 45 ? 'var(--ok-text)' : n.mood >= 20 ? 'var(--brand-text)' : 'var(--danger-text)' }} /></div>
        </div>
      )}
      <div className="chat">
        {n.history.map((l, i) => <div key={i} className={`bubble ${l.who}`}>{l.text}</div>)}
      </div>
      {n.stage === 'club' && (
        <>
          <Slider label="Indemnité" value={fee} min={0} max={maxFee} step={step(10_000)} onChange={setFee} format={eur} />
          <Slider label="Bonus (si objectifs)" value={bonus} min={0} max={Math.max(n.clubAsk * 0.5, u(50_000))} step={step(10_000)} onChange={setBonus} format={eur} />
          <Slider label="Pourcentage à la revente" value={sellOn} min={0} max={30} step={5} onChange={setSellOn} format={(v) => `${v} %`} />
          <p className="small">Le club demande <strong>{eur(n.clubAsk)}</strong>. Votre offre vaut environ <strong>{eur(value)}</strong> à ses yeux (un bonus compte pour moitié).</p>
          <button className="primary block" onClick={() => run((c) => offerToClub(c, fee, bonus, sellOn))}>Envoyer l’offre au club</button>
        </>
      )}
      {n.stage === 'agent' && (
        <>
          <Slider label="Salaire mensuel brut" value={wage} min={0} max={Math.max(n.wageAsk * 1.5, u(5_000))} step={step(500)} onChange={setWage} format={eur} />
          <Slider label={n.kind === 'renewal' ? 'Prime de prolongation' : 'Prime à la signature'} value={signing} min={0} max={Math.max(n.wageAsk * 24, u(100_000))} step={step(10_000)} onChange={setSigning} format={eur} />
          <Slider label="Commission de l’agent" value={commission} min={0} max={Math.max(n.commissionAsk * 1.5, u(50_000))} step={step(10_000)} onChange={setCommission} format={eur} />
          <Slider label={n.kind === 'renewal' ? 'Saisons ajoutées' : 'Durée du contrat'} value={years} min={1} max={5} step={1} onChange={setYears} format={(v) => `${v} saison${v > 1 ? 's' : ''}`} />
          <p className="small">L’agent demande <strong>{eur(n.wageAsk)}</strong> par mois et <strong>{eur(n.commissionAsk)}</strong> de commission. Une prime à la signature compense une partie du salaire.</p>
          <button className="primary block" onClick={() => run((c) => offerToAgent(c, wage, signing, commission, years))}>Envoyer l’offre à l’agent</button>
        </>
      )}
      {(n.stage === 'club' || n.stage === 'agent') && <button className="link small" onClick={() => run((c) => leaveNegotiation(c))}>Quitter la table</button>}
      {(n.stage === 'signed' || n.stage === 'broken') && <button className="secondary block" onClick={() => run((c) => leaveNegotiation(c) && '')}>Fermer le dossier</button>}
    </div>
  );
}
