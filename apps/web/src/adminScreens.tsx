import { DEPARTMENTS, HEADCOUNT_SOURCE, NOTICE_WEEKS, adminOf, adminTotals, deptRatio, severanceEuros, cents, formatEuros, type Career, type Department } from '@president-fc/engine';
import { InfoTip } from './ui.tsx';

const eur = (euros: number) => formatEuros(cents(Math.round(euros) * 100));

/** Personnel administratif : effectif réel par service, embauches et départs. */
export function AdminCard({ career, onSet }: { career: Career; onSet: (d: Department, n: number) => void }) {
  const a = adminOf(career);
  const t = adminTotals(career);
  const ended = career.phase === 'ended';
  return (
    <section className="card" data-testid="admin-staff">
      <h2>Personnel du club</h2>
      <p className="small">{t.current} employés hors joueurs et responsables ({a.basis}). Coût moyen : {eur(a.costPerFte)} par mois et par personne, soit <strong>{eur(t.monthlyEuros)}</strong> par mois.</p>
      <ul className="ledger small">
        {(Object.keys(DEPARTMENTS) as Department[]).map((d) => {
          const r = deptRatio(career, d);
          return (
            <li key={d}>
              <span>{DEPARTMENTS[d].label}<br /><span className="muted">{a.current[d]} (départ : {a.baseline[d]}){r !== 1 ? `, ${r > 1 ? '+' : ''}${Math.round((r - 1) * 100)} %` : ''} · effet : {DEPARTMENTS[d].effect}</span></span>
              <span className="stepper">
                <button className="secondary small-btn" aria-label={`Un départ, ${DEPARTMENTS[d].label}`} disabled={ended || a.current[d] === 0} onClick={() => onSet(d, a.current[d] - 1)}>−</button>
                <button className="secondary small-btn" aria-label={`Une embauche, ${DEPARTMENTS[d].label}`} disabled={ended || a.current[d] >= a.baseline[d] * 3} onClick={() => onSet(d, a.current[d] + 1)}>+</button>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="muted small">
        Une embauche coûte {eur(a.costPerFte)} par mois ; un départ coûte {eur(severanceEuros(career, 1))} d’indemnité de préavis ({NOTICE_WEEKS} semaines, statut unique, ancienneté moyenne supposée de 5 ans).
        <InfoTip>Effectif : {HEADCOUNT_SOURCE}. Coût : rémunérations publiées (code 62) moins joueurs et responsables du staff. Préavis : loi du 26/12/2013 sur le statut unique. Répartition entre services et effets : règles du jeu.</InfoTip>
      </p>
    </section>
  );
}
