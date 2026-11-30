/**
 * Phase 5 · Lieu « Stade et vie du club » : le stade un jour de match (tribunes remplies d'après la dernière affluence,
 * abonnés, billets, places vides), affluences des derniers matchs à domicile, humeur des tribunes et deux rendez-vous
 * du président (1 créneau chacun). Lecture de stadiumLife.ts (moteur), actions de l'agenda existant.
 */
import { useState } from 'react';
import { ACTIVITIES, activityAvailable, activityEffect, doActivity, formatEuros, GROUP_LABEL, stadiumLife, stadiumSectors, type Career, type HomeGate } from '@president-fc/engine';
import { compactEuros } from '../ui.tsx';
import { shortDate } from '../format.ts';

/** Tribunes : quatre côtés, remplis dans l'ordre abonnés → billets → vide. */
function Bowl({ gate, capacity }: { gate: HomeGate | undefined; capacity: number }) {
  const hold = gate ? gate.holders / capacity : 0, tick = gate ? gate.tickets / capacity : 0;
  const side = (x0: number, y0: number, horizontal: boolean, n: number, rows: number, key: string) => {
    const out = [];
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const k = ((i * 7 + r * 13) % n) / n; // mélange pour ne pas remplir un côté d'un seul bloc
      const cls = k < hold ? 'h' : k < hold + tick ? 't' : 'e';
      out.push(<rect key={`${key}${r}-${i}`} x={horizontal ? x0 + i * 4 : x0 + r * 4} y={horizontal ? y0 + r * 4 : y0 + i * 4} width={3} height={3} rx={0.8} className={`sl-seat ${cls}`} />);
    }
    return out;
  };
  return (
    <svg className="sl-bowl" viewBox="0 0 300 190" role="img" aria-label={gate ? `${gate.attendance} spectateurs sur ${capacity} places : ${gate.holders} abonnés, ${gate.tickets} billets, ${gate.empty} places vides` : `${capacity} places`}>
      <rect x={58} y={46} width={184} height={98} rx={4} className="sl-pitch" />
      <line x1={150} x2={150} y1={46} y2={144} className="sl-line" />
      <circle cx={150} cy={95} r={14} className="sl-line" fill="none" />
      <rect x={58} y={76} width={18} height={38} className="sl-line" fill="none" />
      <rect x={224} y={76} width={18} height={38} className="sl-line" fill="none" />
      {side(30, 14, true, 60, 6, 'n')}
      {side(30, 154, true, 60, 6, 's')}
      {side(28, 35, false, 30, 6, 'w')}
      {side(250, 35, false, 30, 6, 'e')}
    </svg>
  );
}

function Gates({ gates, capacity }: { gates: HomeGate[]; capacity: number }) {
  const [hover, setHover] = useState<number | null>(null);
  if (!gates.length) return <p className="sl-empty">Pas encore de match à domicile cette saison.</p>;
  const W = 420, H = 150, top = 12, bottom = 30;
  const max = Math.max(capacity, ...gates.map((g) => g.attendance + g.turnedAway));
  const y = (v: number) => top + (1 - v / max) * (H - top - bottom);
  const bw = W / gates.length;
  const g = (hover !== null ? gates[hover] : undefined) ?? gates.at(-1)!;
  return (
    <figure className="sl-gates">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Affluence des derniers matchs à domicile : ${gates.map((x) => `${x.opponent} ${x.attendance}`).join(', ')}`}>
        <line x1={0} x2={W} y1={y(capacity)} y2={y(capacity)} className="sl-cap" />
        {gates.map((x, i) => {
          const bx = i * bw + bw * 0.2, w = bw * 0.6;
          return (
            <g key={x.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)}>
              <rect x={i * bw} y={0} width={bw} height={H} fill="transparent" />
              <rect x={bx} y={y(x.holders)} width={w} height={Math.max(0, y(0) - y(x.holders))} className="sl-g h" />
              <rect x={bx} y={y(x.attendance)} width={w} height={Math.max(0, y(x.holders) - y(x.attendance) - 1.5)} className="sl-g t" />
              {x.turnedAway > 0 && <rect x={bx} y={y(x.attendance + x.turnedAway)} width={w} height={Math.max(1, y(x.attendance) - y(x.attendance + x.turnedAway) - 1.5)} className="sl-g away" rx={2} />}
              <text x={i * bw + bw / 2} y={H - 16} textAnchor="middle" className="sl-axis">{x.short}</text>
              <text x={i * bw + bw / 2} y={H - 4} textAnchor="middle" className="sl-axis">{Math.round(x.fill * 100)} %</text>
            </g>
          );
        })}
      </svg>
      <figcaption>
        <span className="sl-key h" /> abonnés <span className="sl-key t" /> billets <span className="sl-key away" /> refoulés · trait : capacité.
        <br /><b>{shortDate(g.date)} contre {g.opponent}</b> ({g.result}) : {g.attendance.toLocaleString('fr-BE')} spectateurs{g.turnedAway ? `, ${g.turnedAway.toLocaleString('fr-BE')} refoulés` : ''}, recette {formatEuros(g.revenue)}.
      </figcaption>
    </figure>
  );
}

const mood = (v: number) => (v >= 70 ? 'Enthousiastes' : v >= 55 ? 'Satisfaits' : v >= 40 ? 'Méfiants' : 'En colère');

export function StadiumLife({ career, run }: { career: Career; run: (fn: (c: Career) => string) => void }) {
  const s = stadiumLife(career);
  const last = s.gates.at(-1);
  return (
    <section className="sl" data-testid="stadium-life">
      <div className="sl-hero">
        <div className="sl-hero-bowl">
          <Bowl gate={last} capacity={s.capacity} />
          <p className="sl-cap-line"><b>{s.name}</b> · {s.capacity.toLocaleString('fr-BE')} places{last ? ` · dernier match : ${last.attendance.toLocaleString('fr-BE')} (${Math.round(last.fill * 100)} %)` : ''}</p>
        </div>
        <div className="sl-kpis">
          <div><small>Affluence moyenne</small><strong>{s.avgAttendance ? s.avgAttendance.toLocaleString('fr-BE') : '–'}</strong><span>{s.gates.length ? `${Math.round(s.avgFill * 100)} % de remplissage` : 'aucun match'}</span></div>
          <div><small>Abonnés</small><strong>{s.holders.toLocaleString('fr-BE')}</strong><span>{s.waitlist ? `${s.waitlist.toLocaleString('fr-BE')} en liste d’attente` : 'pas de liste d’attente'}</span></div>
          <div><small>Billet</small><strong>{compactEuros(s.prices.matchday / 100)}</strong><span>abonnement {compactEuros(s.prices.seasonTicket / 100)}</span></div>
          {s.next && <div><small>Prochain match ici</small><strong className="sl-next">{s.next.opponent}</strong><span>{shortDate(s.next.date)}</span></div>}
        </div>
      </div>

      <div className="sl-grid">
        <div>
          <h3>Derniers matchs à domicile</h3>
          <Gates gates={s.gates} capacity={s.capacity} />
        </div>
        <div data-testid="stadium-sectors">
          <h3>Tribune par tribune</h3>
          <ul className="sl-sectors">
            {stadiumSectors(career).map((x) => (
              <li key={x.id}>
                <span><b>{x.label}</b><small>{x.who}</small></span>
                <i><b style={{ width: `${Math.round(x.fill * 100)}%` }} /></i>
                <small>{x.present.toLocaleString('fr-BE')} / {x.capacity.toLocaleString('fr-BE')}</small>
                <small>{x.id === 'visiteurs' ? '' : `ambiance : ${mood(x.mood).toLowerCase()}`}{x.incidents ? ` · ${x.incidents} incident${x.incidents > 1 ? 's' : ''} cette saison` : ''}</small>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Humeur des tribunes</h3>
          <ul className="sl-groups">
            {s.groups.map((g) => (
              <li key={g.id}><span>{GROUP_LABEL[g.id]}</span><i><b style={{ width: `${g.value}%` }} className={g.value < 40 ? 'bad' : g.value < 55 ? 'warn' : ''} /></i><small>{mood(g.value)}</small></li>
            ))}
            <li><span>Image auprès du public</span><i><b style={{ width: `${s.gauges.public}%` }} className={s.gauges.public < 40 ? 'bad' : s.gauges.public < 55 ? 'warn' : ''} /></i><small>{Math.round(s.gauges.public)}/100</small></li>
          </ul>
          <div className="sl-acts">
            {(['supporters', 'partenaires'] as const).map((id) => {
              const why = activityAvailable(career, id);
              return (
                <button key={id} disabled={why !== null} onClick={() => run((c) => doActivity(c, id))}>
                  {ACTIVITIES[id].label}<small>1 créneau · {why ?? activityEffect(career, id)}</small>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
