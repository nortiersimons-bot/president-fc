/**
 * Phase 5 · Lieu Propriété : le président-propriétaire face à son argent. Patrimoine net et sa composition, part de la
 * fortune engagée dans le club (actions, prêts, garanties), table des actionnaires et niveau de contrôle, argent
 * versé au club et reçu de lui. Lecture de owner.ts (moteur) ; les décisions restent dans l'écran Propriété.
 */
import { CONTROL_TEXT, controlLevel, ownerBalance, ownerState, stakePct, wealth, type Career } from '@president-fc/engine';
import { compactEuros } from '../ui.tsx';

const CONTROL_LABEL = { statuts: 'Contrôle total', majorite: 'Majorité', minorite: 'Minorité' } as const;
const PARTS = [
  { key: 'liquid', label: 'Liquidités et placements', cls: 'p1' },
  { key: 'illiquid', label: 'Biens peu liquides', cls: 'p2' },
  { key: 'stake', label: 'Actions du club', cls: 'p3' },
  { key: 'loans', label: 'Prêts au club', cls: 'p4' },
] as const;

export function OwnerDesk({ career }: { career: Career }) {
  const o = ownerState(career);
  const w = wealth(career);
  const ob = ownerBalance(career);
  const parts = ob.parts;
  const gross = ob.gross;
  const share = ob.share;
  const riskShare = ob.riskShare;
  const level = controlLevel(o);
  const total = o.holders.reduce((s, h) => s + h.shares, 0) || 1;
  const holders = [...o.holders].sort((a, b) => (a.kind === 'proprietaire' ? -1 : b.kind === 'proprietaire' ? 1 : b.shares - a.shares));
  const putIn = ob.putIn, gotBack = ob.gotBack;
  const runway = Number.isFinite(w.runwayMonths) ? Math.floor(w.runwayMonths) : null;
  const e = (v: number) => compactEuros(v / 100);
  return (
    <section className="od" data-testid="owner-desk">
      <div className="od-top">
        <div><small>Patrimoine net</small><strong className={w.net < 0 ? 'neg' : ''}>{e(w.net)}</strong><span>{w.debts > 0 ? `après ${e(w.debts)} de dettes` : 'aucune dette personnelle'}</span></div>
        <div><small>Placé dans le club</small><strong className={share > 0.6 ? 'warn' : ''}>{Math.round(share * 100)} %</strong><span>de vos actifs bruts (actions {e(w.clubStake)}, prêts {e(w.clubLoans)})</span></div>
        <div><small>Garanties données</small><strong className={w.guarantees > 0 ? 'warn' : ''}>{e(w.guarantees)}</strong><span>{w.guarantees > 0 ? `risque si le club ne paie plus${riskShare !== null ? `, ${Math.round(riskShare * 100)} % de votre patrimoine net` : ''}` : 'aucune : pas de risque sur vos biens'}</span></div>
        <div><small>Liquidités</small><strong className={runway !== null && runway < 6 ? 'neg' : ''}>{runway === null ? '∞' : runway > 120 ? '10 ans +' : `${runway} mois`}</strong><span>de train de vie couverts</span></div>
        <div><small>Votre participation</small><strong>{Math.round(stakePct(o) * 100)} %</strong><span>{CONTROL_LABEL[level]}</span></div>
      </div>

      <div className="od-grid">
        <figure className="od-card">
          <h3>Composition du patrimoine</h3>
          <div className="od-bar" role="img" aria-label={PARTS.map((p) => `${p.label} ${e(parts[p.key])}`).join(', ')}>
            {PARTS.map((p) => parts[p.key] > 0 && <span key={p.key} className={p.cls} style={{ width: `${(parts[p.key] / Math.max(1, gross)) * 100}%` }} title={`${p.label} : ${e(parts[p.key])}`} />)}
          </div>
          {w.debts > 0 && <div className="od-bar debt" style={{ width: `${Math.min(100, (w.debts / Math.max(1, gross)) * 100)}%` }} title={`Dettes : ${e(w.debts)}`} />}
          <ul className="od-legend">
            {PARTS.map((p) => <li key={p.key}><i className={p.cls} />{p.label}<b>{e(parts[p.key])}</b></li>)}
            {w.debts > 0 && <li><i className="debt" />Dettes personnelles<b>−{e(w.debts)}</b></li>}
            {w.guarantees > 0 && <li><i className="risk" />Garanties (risque, pas un actif)<b>{e(w.guarantees)}</b></li>}
          </ul>
        </figure>

        <figure className="od-card">
          <h3>Actionnaires</h3>
          <div className="od-bar" role="img" aria-label={holders.map((h) => `${h.label} ${Math.round((h.shares / total) * 100)} %`).join(', ')}>
            {holders.map((h, i) => <span key={h.id} className={h.kind === 'proprietaire' ? 'me' : `h${i % 3}`} style={{ width: `${(h.shares / total) * 100}%` }} title={`${h.label} : ${Math.round((h.shares / total) * 100)} %`} />)}
          </div>
          <div className="od-marks" aria-hidden="true"><span style={{ left: '50%' }}>50 %</span><span style={{ left: '75%' }}>75 %</span></div>
          <ul className="od-legend">
            {holders.map((h, i) => <li key={h.id}><i className={h.kind === 'proprietaire' ? 'me' : `h${i % 3}`} />{h.kind === 'proprietaire' ? 'Vous' : h.label}<b>{((h.shares / total) * 100).toFixed(1)} %</b></li>)}
          </ul>
          <p className="od-note">{CONTROL_TEXT[level]}</p>
        </figure>

        <figure className="od-card">
          <h3>Vous et le club</h3>
          <dl className="od-flows">
            <div><dt>Versé au club</dt><dd>{e(putIn)}</dd></div>
            <div><dt>Reçu du club</dt><dd>{e(gotBack)}</dd></div>
            <div className="sum"><dt>Solde</dt><dd className={gotBack - putIn < 0 ? 'neg' : ''}>{gotBack - putIn >= 0 ? '+' : ''}{e(gotBack - putIn)}</dd></div>
          </dl>
          <p className="od-note">Apports, prêts, remboursements et dividendes depuis votre arrivée. La valeur de vos actions ({e(w.clubStake)}) n’est réalisée qu’à la vente.</p>
        </figure>
      </div>
    </section>
  );
}
