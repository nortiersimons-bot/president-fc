import { useState } from 'react';
import {
  COMMUNE_SHARE,
  GAUGE_LABEL,
  GROUP_LABEL,
  IMAGE_METHOD,
  attendanceFactor,
  currentOccupancy,
  attendanceRanking,
  REAL_ATTENDANCE_SOURCE,
  type Occupancy,
  sponsorFactor,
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
import { InfoTip } from './ui.tsx';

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

      <OccupancyCard current={currentOccupancy(career)} history={f.stadium?.occupancyHistory ?? []} waitlist={f.seasonTicketWaitlist ?? 0} />
      <AttendanceRankingCard career={career} />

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

export function ImageScreen({ career }: { career: Career }) {
  const img = career.world.finance[career.clubId]!.image;
  if (!img) return <section className="card"><p>Image non disponible.</p></section>;
  const bar = (label: string, v: number) => (
    <div key={label} className="gauge">
      <div className="small"><span>{label}</span> <strong>{Math.round(v)}/100</strong></div>
      <div className="gauge-track"><div className="gauge-fill" style={{ width: `${v}%`, background: v < 30 ? 'var(--neg, #e5484d)' : v < 50 ? '#e5a100' : '#3fb950' }} /></div>
    </div>
  );
  return (
    <>
      <section className="card" data-testid="image">
        <h2>Image du club</h2>
        {(['public', 'sponsors', 'media'] as const).map((g) => bar(GAUGE_LABEL[g], img[g]))}
        <p className="muted small">Effets : le public pèse sur l’affluence ({Math.round((attendanceFactor(img) - 1) * 100)} % aujourd’hui), la jauge sponsors sur les offres des entreprises ({Math.round((sponsorFactor(img) - 1) * 100)} %).</p>
      </section>
      <section className="card">
        <h2>Supporters</h2>
        {(['ultras', 'official', 'subscribers'] as const).map((g) => bar(GROUP_LABEL[g], img.groups[g]))}
        <p className="muted small">{IMAGE_METHOD}</p>
      </section>
      <section className="card">
        <h2>Ce qui a fait bouger l’image</h2>
        {img.events.length === 0 ? <p className="small">Rien pour l’instant.</p> : (
          <ul className="ledger small">
            {img.events.slice(0, 12).map((e, i) => (
              <li key={i}><span>{dmy(e.date)} · {e.reason}</span><strong>{Object.entries(e.changes).filter(([k]) => k === 'public' || k === 'media' || k === 'sponsors').map(([k, v]) => `${k === 'public' ? 'Public' : k === 'media' ? 'Médias' : 'Sponsors'} ${v! > 0 ? '+' : ''}${Math.round(v! * 10) / 10}`).join(' · ') || 'Supporters'}</strong></li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function occupancyVerdict(o: Occupancy): string {
  if (!o.matches) return 'Aucun match joué à domicile cette saison : le remplissage apparaîtra après le premier.';
  const share = o.soldOut / o.matches;
  if (share >= 0.5 && o.turnedAwayAvg >= 300) return `Le stade est trop petit : guichets fermés ${o.soldOut} fois sur ${o.matches}, et en moyenne ${thousands(o.turnedAwayAvg)} personnes par match sans place. Agrandir rapporterait de la billetterie.`;
  if (o.soldOut > 0) return `Le stade est plein pour les grandes affiches (${o.soldOut} fois sur ${o.matches}), mais pas à chaque match. Un agrandissement ne se rentabiliserait que si la demande monte encore.`;
  if (o.fillPct >= 70) return 'Il reste des billets à chaque match : agrandir n’apporterait pas de recette tant que la demande ne monte pas.';
  return 'Le stade est loin d’être plein : la priorité est d’attirer du public (prix, résultats, image), pas d’ajouter des places.';
}

function OccupancyCard({ current, history, waitlist }: { current: Occupancy; history: Occupancy[]; waitlist: number }) {
  const row = (o: Occupancy) => (
    <li key={o.season}><span>{o.season} · {o.matches} matchs · {thousands(o.average)} de moyenne</span><strong>{o.fillPct.toLocaleString('fr-BE')} %</strong></li>
  );
  return (
    <section className="card" data-testid="occupancy">
      <h2>Remplissage</h2>
      {current.matches > 0 ? (
        <>
          <div className="gauge">
            <div className="small"><span>Taux de remplissage moyen</span> <strong>{current.fillPct.toLocaleString('fr-BE')} %</strong></div>
            <div className="gauge-track"><div className="gauge-fill" style={{ width: `${Math.min(100, current.fillPct)}%`, background: current.fillPct >= 95 ? '#3fb950' : current.fillPct >= 70 ? '#e5a100' : 'var(--neg, #e5484d)' }} /></div>
          </div>
          <p className="small">{thousands(current.average)} spectateurs en moyenne pour {thousands(current.capacity)} places, sur {current.matches} match{current.matches > 1 ? 's' : ''} à domicile (championnat et coupe). Guichets fermés : {current.soldOut} fois. Abonnés : {thousands(current.seasonTicketHolders)}.</p>
          {current.turnedAwayAvg > 0 && <p className="small">Demandes non servies : {thousands(current.turnedAwayAvg)} par match en moyenne, soit environ {eur(current.lostGateEuros)} de billetterie perdue cette saison (au prix d’une place).</p>}
        </>
      ) : null}
      <p className="small" data-testid="waitlist">Liste d’attente d’abonnés : <strong>{waitlist > 0 ? `${thousands(waitlist)} demandes` : 'aucune'}</strong>.{waitlist > 0 ? ' Les abonnements sont plafonnés à 85 % des places (parcage visiteurs et vente au match) : cette liste mesure la demande que le stade ne peut pas servir.' : ''}</p>
      <p className="small"><strong>{occupancyVerdict(current)}</strong></p>
      {history.length > 0 && <ul className="ledger small">{history.map(row)}</ul>}
      <p className="muted small">Calcul : spectateurs présents à chaque match à domicile, simulés par le jeu à partir de la demande (réputation, prix, adversaire, forme, image). Environ 15 % des abonnés ne viennent pas, et leurs places ne sont pas revendues : un stade peut afficher guichets fermés sans être rempli à 100 %. Les matchs européens ne sont pas comptés.</p>
    </section>
  );
}

/** Classement des affluences de la division, avec le repère réel 2026-27. */
function AttendanceRankingCard({ career }: { career: Career }) {
  const rows = attendanceRanking(career);
  return (
    <section className="card" data-testid="attendance-ranking">
      <h2>Affluences de la division</h2>
      <table className="standings">
        <thead><tr><th>#</th><th className="club">Club</th><th className="num">Moy.</th><th className="num">Réel</th><th className="num">%</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.clubId} className={r.clubId === career.clubId ? 'mine' : ''}>
              <td>{i + 1}</td>
              <td className="club">{career.world.clubs[r.clubId]!.name}</td>
              <td className="num">{r.matches ? thousands(r.average) : '–'}</td>
              <td className="num muted">{r.real ? thousands(r.real) : '–'}</td>
              <td className="num">{r.matches ? Math.round(r.fillPct) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        Moy. : affluence simulée cette saison (championnat, à domicile). Réel : moyenne publiée de la saison 2026-27 après 7 journées.
        <InfoTip>Source du repère réel : {REAL_ATTENDANCE_SOURCE}. Le public de chaque club de D1 est réglé sur ce chiffre au début de la partie ; ensuite il évolue avec les résultats, les prix, l’affiche et l’image du club. Pour la D2, aucune moyenne par club n’a été trouvée : le public suit le modèle, corrigé par les comptes publiés. Repère 2025-26 : Club Brugge 20 805, Dender 2 155 de moyenne (FootyStats).</InfoTip>
      </p>
    </section>
  );
}
