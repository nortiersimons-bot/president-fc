import { useState } from 'react';
import {
  COMMUNE_SHARE,
  PERMIT_ODDS,
  PHASE_LABEL,
  SYNTHETIC_RULE,
  cents,
  estimateCost,
  formatEuros,
  loanRate,
  realStadiumInfo,
  worksMonthsFor,
  type Career,
  type ProjectRequest,
  type StadiumProjectKind,
} from '@president-fc/engine';
import { thousands } from './format.ts';

const eur = (euros: number) => formatEuros(cents(Math.round(euros * 100)));
const dmy = (d: string) => d.split('-').reverse().join('/');

export function StadiumScreen({ career, onLaunch, onAbandon }: {
  career: Career;
  onLaunch: (req: ProjectRequest) => void;
  onAbandon: (id: string) => void;
}) {
  const club = career.world.clubs[career.clubId]!;
  const f = career.world.finance[career.clubId]!;
  const info = realStadiumInfo(career.clubId);
  const projects = f.stadium?.projects ?? [];
  const running = projects.some((p) => p.phase === 'permit' || p.phase === 'appeal' || p.phase === 'works');
  const [kind, setKind] = useState<StadiumProjectKind>('stand');
  const [seats, setSeats] = useState(2_000);
  const [loan, setLoan] = useState(40);
  const [commune, setCommune] = useState(true);
  const effSeats = kind === 'new' ? Math.max(seats, club.stadiumCapacity + 1_000) : seats;
  const cost = estimateCost(kind, effSeats);
  const months = worksMonthsFor(kind, effSeats);
  return (
    <>
      <section className="card" data-testid="stadium">
        <h2>{club.stadiumName ?? 'Stade'}</h2>
        <p className="small">{thousands(club.stadiumCapacity)} places{club.estimated?.includes('capacity') ? ' (estimation)' : ''}{info?.opened ? ` · ouvert en ${info.opened}` : ''}{info?.lastWorks ? ` · travaux : ${info.lastWorks}` : ''}.</p>
        <p className="small">Propriétaire : {info?.owner ?? 'non trouvé dans les sources'}{info?.use ? ` · ${info.use}` : ''}.</p>
        <p className="small">Pelouse : {info?.pitch ? `${info.pitch} (${info.pitchSource})` : 'type non trouvé dans les sources'}.</p>
        <p className="muted small">{SYNTHETIC_RULE}</p>
        {info?.projects.map((p) => (
          <div key={p.label} className="small" style={{ marginTop: 8 }}>
            <strong>Projet réel : {p.label}</strong>
            <div>{p.status}</div>
            <div className="muted">Source : {p.source}</div>
          </div>
        ))}
        {info && info.sources.filter((x) => !info.projects.some((p) => p.source === x)).length ? <p className="muted small">Sources : {info.sources.filter((x) => !info.projects.some((p) => p.source === x)).join(' ; ')}.</p> : null}
      </section>

      {projects.length > 0 && (
        <section className="card">
          <h2>Chantiers</h2>
          <ul className="list">
            {projects.map((p) => (
              <li key={p.id}>
                <div><strong>{p.label}</strong> · {PHASE_LABEL[p.phase]}</div>
                <div className="small">Coût {eur(p.costEuros)}{p.communeEuros ? ` (dont ${eur(p.communeEuros)} pour la commune)` : ''}{p.loanEuros ? ` · emprunt ${eur(p.loanEuros)}` : ''} · payé {eur(p.paidEuros)}</div>
                {p.opening && <div className="small">Ouverture {p.phase === 'done' ? 'le' : 'prévue le'} {dmy(p.opening)} : {thousands(p.newCapacity)} places.</div>}
                {(p.phase === 'permit' || p.phase === 'appeal') && <div className="small">Prochaine décision vers le {dmy(p.nextDate)}.</div>}
                {p.source && <div className="muted small">Source : {p.source}</div>}
                <ul className="small">{p.log.slice(-4).map((e, i) => <li key={i}>{dmy(e.date)} : {e.text}</li>)}</ul>
                {(p.phase === 'permit' || p.phase === 'appeal') && !p.real && <button className="secondary" onClick={() => onAbandon(p.id)}>Abandonner le projet</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>Nouveau projet</h2>
        {running ? <p className="small">Un projet est déjà en cours : un seul chantier à la fois.</p> : (
          <>
            <div className="segmented">
              <button className={kind === 'stand' ? 'on' : ''} onClick={() => { setKind('stand'); setSeats(2_000); }}>Agrandir (tribune)</button>
              <button className={kind === 'new' ? 'on' : ''} onClick={() => { setKind('new'); setSeats(Math.max(8_000, Math.ceil((club.stadiumCapacity + 5_000) / 1_000) * 1_000)); }}>Nouveau stade</button>
            </div>
            <label className="field"><span>{kind === 'stand' ? `Places ajoutées : ${thousands(seats)}` : `Capacité du nouveau stade : ${thousands(effSeats)}`}</span>
              <input type="range" min={kind === 'stand' ? 500 : 8_000} max={kind === 'stand' ? 9_000 : 50_000} step={kind === 'stand' ? 100 : 500} value={seats} onChange={(e) => setSeats(Number(e.target.value))} />
            </label>
            <label className="field"><span>Part financée par emprunt bancaire : {loan} % (20 ans, {(loanRate(f) * 100).toLocaleString('fr-BE')} %)</span>
              <input type="range" min={0} max={70} step={5} value={loan} onChange={(e) => setLoan(Number(e.target.value))} />
            </label>
            <label className="toggle">
              <input type="checkbox" checked={commune} onChange={(e) => setCommune(e.target.checked)} />
              <span>Demander à la commune de financer les abords (environ {COMMUNE_SHARE.pct} %)</span>
            </label>
            <p className="small">Coût estimé : <strong>{eur(cost.euros)}</strong> ({thousands(cost.perSeat)} € par place). Permis : environ un an. Travaux : {months} mois{kind === 'stand' ? ', avec environ 15 % des places fermées' : ', le club joue dans son stade actuel en attendant'}.</p>
            <p className="muted small">Coûts : {cost.method}. Commune : {COMMUNE_SHARE.source}. {PERMIT_ODDS.method}</p>
            <button className="block" onClick={() => onLaunch({ kind, seats: effSeats, loanShare: loan / 100, askCommune: commune })}>Lancer le projet</button>
          </>
        )}
      </section>
    </>
  );
}
