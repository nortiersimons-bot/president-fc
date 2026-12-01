/**
 * Transformation v2 · lot F : le plan de licence au bureau du directeur financier.
 *
 * Deux colonnes qu'on ne confond plus : la trésorerie (dettes échues, contrôlées le 2 mars, le 24 avril et en recours
 * le 22 mai) et les fonds propres (contrôlés à la clôture du 30 juin). Pour chacune : le montant à trouver et la date.
 * Puis les options, avec ce qu'elles règlent et leurs conséquences côté club et côté propriétaire, l'avis du DAF,
 * ses hypothèses, et la seconde analyse d'un réviseur. Tout vient de licencePlan.ts (moteur) ; chaque bouton est une
 * décision explicite, comptabilisée des deux côtés.
 */
import { useState } from 'react';
import { applyLicenceOption, cents, formatEuros, licencePlan, requestSecondOpinion, type Career, type LicencePlan, type PlanOption } from '@president-fc/engine';
import { shortDate } from '../format.ts';

const eur = (x: number) => formatEuros(cents(Math.round(x)));
const RISK: Record<LicencePlan['risk'], string> = { aucun: 'Aucun risque', surveillance: 'Sous surveillance', points: 'Points en jeu', refus: 'Licence en danger' };
const AMOUNT: PlanOption['id'][] = ['capital', 'pret', 'garantie', 'actionnaire'];

function OptionCard({ o, recommended, ended, run }: { o: PlanOption; recommended: boolean; ended: boolean; run: (fn: (c: Career) => string) => void }) {
  const [euros, setEuros] = useState(Math.round(o.amount / 100));
  const withAmount = AMOUNT.includes(o.id) && o.amount > 0;
  return (
    <article className={`ld-opt ${recommended ? 'rec' : ''} ${o.available ? '' : 'off'}`} data-testid="licence-option" data-option={o.id}>
      <header>
        <b>{o.label}</b>
        {withAmount && <span className="ld-amt">{eur(o.amount)}</span>}
        {recommended && <span className="ld-rec">Recommandé par le DAF</span>}
      </header>
      <p className="ld-covers">
        <span className={o.covers.tresorerie ? 'yes' : 'no'}>{o.covers.tresorerie ? '✓' : '✗'} Trésorerie</span>
        <span className={o.covers.fondsPropres ? 'yes' : 'no'}>{o.covers.fondsPropres ? '✓' : '✗'} Fonds propres</span>
      </p>
      <dl>
        <dt>Le club</dt><dd>{o.clubSide}</dd>
        <dt>Vous</dt><dd>{o.ownerSide}</dd>
      </dl>
      <p className="ld-cons">{o.consequence}</p>
      {!o.available && o.why && <p className="ld-why">{o.why}</p>}
      <div className="ld-act">
        {withAmount && (
          <label><span>Montant (€)</span>
            <input type="number" inputMode="numeric" min={0} step={50000} value={euros} onChange={(e) => setEuros(Number(e.target.value))} disabled={!o.available || ended} />
          </label>
        )}
        <button className={recommended ? 'primary' : 'secondary'} disabled={!o.available || ended || (withAmount && !(euros > 0))} data-testid="licence-apply"
          onClick={() => run((c) => applyLicenceOption(c, o.id, withAmount ? euros : undefined))}>Décider</button>
      </div>
    </article>
  );
}

export function LicenceDesk({ career, run }: { career: Career; run: (fn: (c: Career) => string) => void }) {
  const p = licencePlan(career);
  if (!p.applies) return null;
  const ended = career.phase === 'ended';
  const y = career.season.year + 1;
  const next = p.steps.find((s) => !s.past);
  return (
    <section className={`ld risk-${p.risk}`} data-testid="licence-desk" data-risk={p.risk}>
      <header className="ld-head">
        <div>
          <span className="p5-kicker">Licence {y}-{String(y + 1).slice(2)} · plan du directeur financier</span>
          <h2>{RISK[p.risk]}</h2>
          <p data-testid="licence-verdict">{p.verdict}</p>
        </div>
      </header>
      <div className="ld-cols">
        <div className="ld-col" data-testid="licence-cash">
          <h3>Trésorerie <small>les dettes échues</small></h3>
          <dl>
            <dt>En caisse</dt><dd className={p.cash < 0 ? 'neg' : ''}>{eur(p.cash)}</dd>
            <dt>Découvert toléré par la banque</dt><dd>{eur(-p.tolerance)}</dd>
            <dt>Dettes échues aujourd’hui</dt><dd className={p.overdue > 0 ? 'neg' : ''}>{eur(p.overdue)}</dd>
            {p.debtCheck && <><dt>Prévues au {shortDate(p.debtCheck.date)} ({p.debtCheck.label.toLowerCase()})</dt><dd className={p.debtCheck.projectedOverdue > 0 ? 'neg' : ''}>{eur(p.debtCheck.projectedOverdue)}</dd></>}
          </dl>
          <p className="ld-need">{p.cashNeed > 0 && p.debtCheck ? <>À trouver : <b>{eur(p.cashNeed)}</b> avant le {shortDate(p.debtCheck.date)}</> : 'Rien à trouver pour la trésorerie.'}</p>
        </div>
        <div className="ld-col" data-testid="licence-equity">
          <h3>Fonds propres <small>le bilan au 30 juin</small></h3>
          <dl>
            <dt>Aujourd’hui</dt><dd className={p.equity < 0 ? 'neg' : ''}>{eur(p.equity)}</dd>
            <dt>Exigés au {shortDate(p.close)}</dt><dd>{p.required < 0 ? `au moins ${eur(p.required)}` : 'positifs'}</dd>
            <dt>Estimés au {shortDate(p.close)} si rien ne change</dt><dd className={p.equityNeed > 0 ? 'neg' : ''}>{eur(p.projectedEquity)}</dd>
          </dl>
          <p className="ld-need">{p.equityNeed > 0 ? <>À trouver : <b>{eur(p.equityNeed)}</b> avant le {shortDate(p.close)}</> : 'Rien à trouver pour les fonds propres.'}</p>
        </div>
      </div>
      <p className="ld-diff small">Un prêt ou une ligne de crédit remplit la caisse, mais pas les fonds propres : c’est une dette. Seuls un apport en capital, un bénéfice ou une plus-value les font monter.</p>
      <ol className="ld-steps" aria-label="Calendrier de la licence">
        {p.steps.map((s) => (
          <li key={s.date} className={`${s.past ? 'past' : ''} ${s === next ? 'next' : ''} ${s.checks}`}>
            <b>{shortDate(s.date)}</b><span>{s.label}</span><small>{s.consequence}</small>
          </li>
        ))}
      </ol>
      {p.options.length > 0 && (
        <div className="ld-opts">
          <h3>Options</h3>
          {p.options.map((o) => <OptionCard key={o.id} o={o} recommended={o.id === p.daf.recommends} ended={ended} run={run} />)}
        </div>
      )}
      {p.owner && (p.cashNeed > 0 || p.equityNeed > 0) && (
        <p className="ld-owner small" data-testid="licence-owner">Vos moyens, séparés de ceux du club : {eur(p.owner.cash)} de liquidités, {eur(p.owner.liquid)} de placements vendables vite, {eur(p.owner.borrow)} d’emprunt possible, garantie bancaire jusqu’à {eur(p.owner.guarantee)}. Réserve personnelle conseillée : {eur(p.owner.reserve)}. Rien n’est pris sans votre décision.</p>
      )}
      <div className="ld-daf" data-testid="licence-daf">
        <h3>Le scénario de {p.daf.name}</h3>
        <ul>{p.daf.hypotheses.map((h) => <li key={h}>{h}</li>)}</ul>
        {p.second ? (
          <p className={`ld-second ${p.second.agrees ? 'ok' : 'diff'}`} data-testid="licence-second"><b>Seconde analyse ({shortDate(p.second.date)}) :</b> {p.second.text}</p>
        ) : (p.risk !== 'aucun' && (
          <button className="secondary" data-testid="licence-second-ask" disabled={ended} onClick={() => run((c) => requestSecondOpinion(c))}>Demander une seconde analyse à un réviseur (un rendez-vous)</button>
        ))}
      </div>
    </section>
  );
}
