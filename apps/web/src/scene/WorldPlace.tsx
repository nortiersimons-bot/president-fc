/**
 * Transformation v2 · lot G : le lieu « Monde du football ».
 *
 * - La salle des rivaux : un fanion par club de la division, dans l'ordre du classement, aux couleurs du club. Un
 *   fanion ouvre la fiche du rival : propriétaire, entraîneur, modèle, moyens, trajectoire, ce qui a bougé.
 * - L'histoire : trajectoire des clubs de la division saison par saison, champions, coupe, montées, descentes.
 * - Les anciens joueurs : où ils sont, ce qu'ils jouent, jusqu'où on les suit.
 * - Ce que le jeu simule : pays jouable, divisions simulées, ce qui l'est de façon agrégée.
 * Tout vient du moteur (worldView.ts).
 */
import { useState } from 'react';
import { alumniView, divisionHistory, rivalBoard, worldScope, type Career, type RivalCard } from '@president-fc/engine';
import { useNarrow } from './CampusScene.tsx';

/** Encre lisible sur un fond : noir ou blanc, celle qui contraste le plus (WCAG). */
const ink = (bg: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(bg.trim());
  if (!m) return '#fff';
  const n = parseInt(m[1]!, 16);
  const ch = (v: number) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? '#111' : '#fff';
};
const main = (cols: [string, string]) => (cols[0].toLowerCase() === '#ffffff' ? cols[1] : cols[0]);
const ord = (n: number) => (n === 1 ? '1er' : `${n}e`);
const dmy = (iso: string) => iso.split('-').reverse().join('/');

/* ------------------------------------------------------------------ */
/* Salle des rivaux                                                    */
/* ------------------------------------------------------------------ */

function Pennant({ r, on, pick }: { r: RivalCard; on: boolean; pick: () => void }) {
  const [a, b] = r.colors;
  const bg = main(r.colors);
  const stripe = bg === a ? b : a;
  const flags = [r.takeover && 'racheté', !r.me && r.coach?.recent && 'nouvel entraîneur', r.derby && 'derby'].filter(Boolean) as string[];
  return (
    <li>
      <button className={`wr-pennant ${on ? 'on' : ''} ${r.me ? 'me' : ''}`} onClick={pick} aria-pressed={on} data-testid="rival-pennant" data-club={r.clubId}
        style={{ background: `linear-gradient(180deg, ${stripe} 0 7px, ${bg} 7px)`, color: ink(bg) }}
        aria-label={`${r.position ? `${ord(r.position)}, ` : ''}${r.name}${r.me ? ' (votre club)' : ''}${flags.length ? ` : ${flags.join(', ')}` : ''}. Ouvrir la fiche.`}>
        <span className="wr-pos">{r.position ?? '–'}</span>
        <strong>{r.short}</strong>
        {flags.length > 0 && <span className="wr-flags" aria-hidden="true">{r.takeover ? '€' : ''}{flags.includes('nouvel entraîneur') ? '↻' : ''}{r.derby ? '⚔' : ''}</span>}
      </button>
    </li>
  );
}

function Sparkline({ r, size }: { r: RivalCard; size: number }) {
  const pts = r.trajectory;
  if (pts.length < 1) return null;
  const W = 240, H = 64, pad = 20;
  const rank = (p: (typeof pts)[number]) => p.position + (p.level - 1) * size;
  const max = Math.max(size * 2, ...pts.map(rank));
  const x = (i: number) => (pts.length === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (pts.length - 1));
  const y = (v: number) => pad + ((v - 1) * (H - 2 * pad)) / Math.max(1, max - 1);
  return (
    <svg className="wr-spark" viewBox={`0 0 ${W} ${H + 14}`} role="img" aria-label={`Trajectoire : ${pts.map((p) => `${p.year}-${String(p.year + 1).slice(2)} ${ord(p.position)} en ${p.division}${p.current ? ' (en cours)' : ''}`).join(' ; ')}`}>
      <line x1={pad} x2={W - pad} y1={y(size + 0.5)} y2={y(size + 0.5)} className="wr-spark-div" />
      <polyline points={pts.map((p, i) => `${x(i)},${y(rank(p))}`).join(' ')} className="wr-spark-line" />
      {pts.map((p, i) => (
        <g key={p.year}>
          <circle cx={x(i)} cy={y(rank(p))} r={p.current ? 4 : 3} className={p.current ? 'cur' : ''} />
          <text x={x(i)} y={y(rank(p)) - 6} textAnchor="middle">{p.position}</text>
          <text x={x(i)} y={H + 10} textAnchor="middle" className="yr">{String(p.year).slice(2)}-{String(p.year + 1).slice(2)}</text>
        </g>
      ))}
    </svg>
  );
}

function RivalFile({ r, size }: { r: RivalCard; size: number }) {
  return (
    <article className="wr-file" data-testid="rival-file" data-club={r.clubId} style={{ borderTopColor: main(r.colors) }}>
      <header>
        <span className="p5-kicker">{r.me ? 'Votre club' : r.derby ? 'Rival historique' : 'Club de la division'} · {r.city}</span>
        <h3>{r.name}</h3>
        {r.position && <p className="small">{ord(r.position)} avec {r.points} points en {r.played} matchs</p>}
      </header>
      <dl className="wr-facts">
        <dt>Propriétaire</dt><dd data-testid="rival-owner">{r.owner}{r.ownerSince ? ` · depuis ${/^\d{4}-\d\d-\d\d$/.test(r.ownerSince) ? dmy(r.ownerSince) : r.ownerSince}` : ''}</dd>
        <dt>Entraîneur</dt><dd data-testid="rival-coach">{r.coach ? `${r.coach.name}${r.coach.since ? `, en poste depuis le ${dmy(r.coach.since)}` : ''}` : 'Poste vacant'}</dd>
        <dt>Modèle</dt><dd>{r.model}, {r.risk}{r.modelSince ? ` · depuis le ${dmy(r.modelSince.date)} : ${r.modelSince.reason}` : ''}</dd>
        <dt>Moyens</dt><dd data-testid="rival-means">{ord(r.wageRank)} masse salariale et {ord(r.squadRank)} effectif sur {r.clubs}</dd>
        {r.stars.length > 0 && <><dt>Joueurs clés</dt><dd>{r.stars.join(', ')}</dd></>}
      </dl>
      <div className="wr-meter" aria-hidden="true">
        <span>Salaires</span><i style={{ width: `${((r.clubs - r.wageRank + 1) / r.clubs) * 100}%` }} />
        <span>Effectif</span><i style={{ width: `${((r.clubs - r.squadRank + 1) / r.clubs) * 100}%` }} />
      </div>
      <h4>Trajectoire</h4>
      <Sparkline r={r} size={size} />
      <h4>Ce qui a bougé</h4>
      {r.moves.length ? (
        <ol className="wr-moves small" data-testid="rival-moves">
          {r.moves.map((m, i) => <li key={i} className={m.mine ? 'mine' : ''}><span className="muted-c">{dmy(m.date)}</span> {m.text}</li>)}
        </ol>
      ) : <p className="small muted-c">{r.me ? 'Les décisions de votre club sont dans le journal.' : 'Rien de marquant depuis le début de la partie.'}</p>}
    </article>
  );
}

export function RivalsRoom({ career }: { career: Career }) {
  const board = rivalBoard(career);
  const [sel, setSel] = useState<string>(() => board.find((r) => r.derby)?.clubId ?? board.find((r) => !r.me)?.clubId ?? career.clubId);
  const r = board.find((x) => x.clubId === sel) ?? board[0];
  const div = career.world.divisions.find((d) => d.id === career.world.clubs[career.clubId]!.divisionId)?.name ?? '';
  const bought = board.filter((x) => x.takeover).length;
  const coaches = board.filter((x) => !x.me && x.coach?.recent).length;
  return (
    <section className="wr" data-testid="rivals-room">
      <header className="wr-head">
        <span className="p5-kicker">Salle des rivaux · {div}</span>
        <h2>{board.length} clubs, dans l’ordre du classement</h2>
        <p className="small">{bought ? `${bought} club${bought > 1 ? 's' : ''} racheté${bought > 1 ? 's' : ''} récemment` : 'Aucun rachat récent'} · {coaches ? `${coaches} entraîneur${coaches > 1 ? 's' : ''} arrivé${coaches > 1 ? 's' : ''} depuis six mois` : 'aucun nouvel entraîneur depuis six mois'}. Touchez un fanion pour ouvrir la fiche.</p>
      </header>
      <div className="wr-wire" aria-hidden="true" />
      <ul className="wr-pennants">
        {board.map((x) => <Pennant key={x.clubId} r={x} on={x.clubId === r?.clubId} pick={() => setSel(x.clubId)} />)}
      </ul>
      <p className="wr-legend small" aria-hidden="true">€ racheté · ↻ nouvel entraîneur · ⚔ derby</p>
      {r && <RivalFile r={r} size={board.length} />}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Histoire                                                            */
/* ------------------------------------------------------------------ */

export function DivisionHistory({ career }: { career: Career }) {
  const narrow = useNarrow();
  const board = rivalBoard(career);
  const seasons = divisionHistory(career);
  const size = board.length;
  const years = [...new Set(board.flatMap((r) => r.trajectory.map((t) => t.year)))].sort((a, b) => a - b);
  const W = narrow ? 340 : 720, H = narrow ? 300 : 280, padL = 34, padR = narrow ? 60 : 110, padT = 14, padB = 26;
  const rankOf = (t: RivalCard['trajectory'][number]) => t.position + (t.level - 1) * size;
  const maxRank = size * 2;
  const x = (y: number) => (years.length === 1 ? padL + (W - padL - padR) / 2 : padL + ((years.indexOf(y)) * (W - padL - padR)) / (years.length - 1));
  const y = (v: number) => padT + ((v - 1) * (H - padT - padB)) / (maxRank - 1);
  const mine = career.clubId;
  return (
    <section className="wh" data-testid="division-history">
      <header className="wh-head">
        <span className="p5-kicker">Histoire de la division</span>
        <h2>{seasons.length ? `${seasons.length} saison${seasons.length > 1 ? 's' : ''} terminée${seasons.length > 1 ? 's' : ''} depuis votre arrivée` : 'Première saison en cours'}</h2>
      </header>
      {years.length > 0 && (
        <svg className="wh-bump" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Place de chaque club de la division à la fin de chaque saison ; la ligne du milieu sépare les deux divisions.">
          <line x1={padL} x2={W - padR} y1={y(size + 0.5)} y2={y(size + 0.5)} className="wh-div" />
          <text x={4} y={y(1) + 4} className="wh-lbl">1re</text>
          <text x={4} y={y(size + 1) + 4} className="wh-lbl">2e div.</text>
          {years.map((yr) => <text key={yr} x={x(yr)} y={H - 6} textAnchor="middle" className="wh-lbl">{String(yr).slice(2)}-{String(yr + 1).slice(2)}{yr === career.season.year ? '*' : ''}</text>)}
          {board.map((r) => {
            const pts = r.trajectory.map((t) => [x(t.year), y(rankOf(t))] as const);
            const col = main(r.colors);
            const last = pts.at(-1);
            return (
              <g key={r.clubId} className={r.clubId === mine ? 'me' : ''}>
                <polyline points={pts.map((p) => p.join(',')).join(' ')} stroke={col} />
                {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={r.clubId === mine ? 4 : 2.5} fill={col} />)}
                {last && (r.clubId === mine || r.derby || r.trajectory.at(-1)?.position === 1 || !narrow) && <text x={last[0] + 6} y={last[1] + 3} className="wh-name">{r.short}</text>}
              </g>
            );
          })}
        </svg>
      )}
      <p className="small muted-c">* saison en cours. En gras, votre club{narrow ? ' ; noms affichés : votre club, le premier et vos rivaux historiques' : ''}. Les clubs montés de deuxième division partent du bas du graphique.</p>
      <ol className="wh-seasons">
        {seasons.map((s) => (
          <li key={s.year} data-testid="history-season">
            <b>{s.label}</b>
            <span>Champion : {s.champion}{s.cup ? ` · Coupe : ${s.cup}` : ''}</span>
            {s.mine && <span>Votre club : {ord(s.mine.position)} en {s.mine.division}{s.europe.length ? ` · Europe : ${s.europe.join(', ')}` : ''}</span>}
            {s.promoted.length > 0 && <span className="small">Montés : {s.promoted.join(', ')}</span>}
            {s.relegated.length > 0 && <span className="small">Descendus : {s.relegated.join(', ')}</span>}
          </li>
        ))}
      </ol>
      <WorldScopeCard career={career} />
    </section>
  );
}

function WorldScopeCard({ career }: { career: Career }) {
  const s = worldScope(career);
  return (
    <details className="ws" data-testid="world-scope">
      <summary>Ce que le jeu simule</summary>
      <p className="small"><b>{s.country}</b>, match par match : {s.simulated.map((d) => `${d.name} (${d.clubs} clubs)`).join(', ')}.{s.reservoir.length ? ` ${s.reservoir.map((d) => d.name).join(', ')} : clubs présents pour les montées, sans matchs joués.` : ''}</p>
      <ul className="small">{s.aggregated.map((t) => <li key={t}>{t}</li>)}</ul>
      {s.simplified.length > 0 && <><p className="small"><b>Format simplifié</b></p><ul className="small">{s.simplified.map((t) => <li key={t}>{t}</li>)}</ul></>}
      <p className="small muted-c">Autres pays jouables dans une nouvelle partie : {s.otherPlayable.join(', ')}. Les {s.directoryOnly} autres associations nationales ne sont qu’un répertoire : ni clubs, ni championnat.</p>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Anciens joueurs                                                     */
/* ------------------------------------------------------------------ */

export function AlumniBoard({ career }: { career: Career }) {
  const list = alumniView(career);
  const followed = list.filter((a) => a.followed).length;
  return (
    <section className="wa" data-testid="alumni-board">
      <header className="wa-head">
        <span className="p5-kicker">Anciens joueurs</span>
        <h2>{list.length ? `${list.length} joueur${list.length > 1 ? 's' : ''} parti${list.length > 1 ? 's' : ''} depuis votre arrivée` : 'Aucun départ depuis votre arrivée'}</h2>
        {list.length > 0 && <p className="small">{followed} joue{followed > 1 ? 'nt' : ''} encore dans le pays ; les autres sont partis à l’étranger, sans club ou ont arrêté.</p>}
      </header>
      <ul className="wa-list">
        {list.map((a) => (
          <li key={a.id} className={a.followed ? 'on' : ''} data-testid="alumnus" data-how={a.how}>
            <div className="wa-id">
              <strong>{a.name}</strong>
              <span className="small muted-c">{a.positionLabel}, {a.age} ans · parti le {dmy(a.left)}{a.how === 'transfert' ? ` pour ${a.to}` : ''}</span>
            </div>
            <p className="wa-now">{a.now}</p>
            {a.season && <p className="small">Cette saison : {a.season.apps} match{a.season.apps > 1 ? 's' : ''}, {a.season.minutes} minutes sur {a.season.possible}</p>}
            {a.past.length > 0 && (
              <ol className="wa-past small">
                {a.past.map((l) => <li key={l.season}><b>{l.season}-{String(l.season + 1).slice(2)}</b> {l.clubName} · {l.apps ?? 0} matchs, {l.minutes} min</li>)}
              </ol>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
