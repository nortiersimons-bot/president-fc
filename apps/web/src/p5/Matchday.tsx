/**
 * Phase 5 · Jour de match (M3). Trois temps : l'affiche (enjeux calculés sans ce match), le direct accéléré
 * (événements réels du moteur, courbe de pression par tranche de 5 minutes) et le rapport des conséquences
 * (recette réelle du grand livre, affluence, classement avant et après, joueurs, réactions de l'entourage).
 * Le président reste en tribune : il ne touche à rien pendant le match.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  agentViews,
  boardOf,
  competitionName,
  fixtureLabel,
  isDerby,
  matchEve,
  myLeagueCompetitionId,
  standingsFor,
  stadiumScene,
  activityAvailable,
  doActivity,
  ACTIVITIES,
  type Career,
  type Fixture,
  type MatchEvent,
  type PostMatchOption,
} from '@president-fc/engine';
import { Badge, compactEuros } from '../ui.tsx';
import { longDate, ordinal } from '../format.ts';
import { PostMatchReaction } from '../postMatchScreens.tsx';
import { Avatar } from './Avatar.tsx';
import { StadiumScene } from './CommandCenter.tsx';
import { StadiumView } from '../scene/StadiumView.tsx';

type Phase = 'poster' | 'live' | 'report';
const SPEEDS = [
  { id: 'x1', label: '×1', ms: 650 },
  { id: 'x2', label: '×2', ms: 300 },
] as const;
type SpeedId = (typeof SPEEDS)[number]['id'];
const SPEED_KEY = 'pfc-direct-vitesse';
function savedSpeed(): SpeedId {
  try { const v = localStorage.getItem(SPEED_KEY); if (v === 'x1' || v === 'x2') return v; } catch { /* indisponible */ }
  return 'x1';
}
/** Couleur lisible sur fond sombre : la couleur principale, sinon la seconde si la principale est trop foncée. */
function vivid(colors: [string, string] | undefined, fallback: string): string {
  if (!colors) return fallback;
  const lum = (hex: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return 0.5;
    const n = parseInt(m[1]!, 16);
    return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  };
  return lum(colors[0]) >= 0.18 ? colors[0] : colors[1];
}
const reducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

/** Classement et forme tels qu'ils étaient avant ce match. */
function before(career: Career, fx: Fixture) {
  const s = career.season;
  const comp = s.competitions.find((c) => c.id === fx.competitionId);
  const leagueId = comp?.kind === 'league' ? comp.id : myLeagueCompetitionId(career);
  const without = { ...s, fixtures: s.fixtures.filter((f) => f.id !== fx.id) };
  let pre: ReturnType<typeof standingsFor> = [];
  let post: ReturnType<typeof standingsFor> = [];
  try { pre = standingsFor(without, leagueId); post = standingsFor(s, leagueId); } catch { /* pas de championnat */ }
  return { isLeague: comp?.kind === 'league', pre, post };
}

function useName(career: Career) {
  return (id: string | null | undefined) => {
    const p = id ? career.world.players[id] : undefined;
    return p ? `${p.firstName.charAt(0)}. ${p.lastName}` : 'Joueur parti';
  };
}

function Poster({ career, fx, onKick, onSkip }: { career: Career; fx: Fixture; onKick: () => void; onSkip: () => void }) {
  const { world, clubId } = career;
  const h = world.clubs[fx.homeId]!, a = world.clubs[fx.awayId]!;
  const me = world.clubs[clubId]!;
  const opp = fx.homeId === clubId ? a : h;
  const { isLeague, pre } = useMemo(() => before(career, fx), [career, fx]);
  const rank = (id: string) => pre.findIndex((r) => r.clubId === id) + 1;
  const row = (id: string) => pre.find((r) => r.clubId === id);
  const eve = useMemo(() => matchEve(career, fx), [career, fx]);
  const stakes: string[] = [];
  if (isDerby(clubId, opp.id)) stakes.push('Derby');
  if (!isLeague) stakes.push(competitionName(career, fx.competitionId));
  const mine = row(clubId), theirs = row(opp.id);
  if (isLeague && mine?.played) {
    stakes.push(`Nous : ${ordinal(rank(clubId))}, ${mine.points} pts`);
    if (theirs) stakes.push(`${opp.shortName} : ${ordinal(rank(opp.id))}, ${theirs.points} pts`);
    const obj = boardOf(career).objective.position;
    const target = pre[obj - 1];
    if (target && target.clubId !== clubId) {
      const gap = mine.points - target.points;
      stakes.push(gap >= 0 ? `Objectif ${ordinal(obj)} : +${gap} pts` : `Objectif ${ordinal(obj)} : ${-gap} pt${gap < -1 ? 's' : ''} de retard`);
    }
  }
  const venue = fx.neutral ? 'Terrain neutre' : h.stadiumName ?? `Stade de ${h.shortName}`;
  const cap = world.clubs[fx.homeId]!.stadiumCapacity;
  return (
    <div className="md-poster" data-testid="md-poster">
      <StadiumScene colors={[me.colors?.[0] ?? '#3fb950', me.colors?.[1] ?? '#ffffff']} />
      <div className="md-poster-in">
        <p className="md-kicker">{fixtureLabel(career, fx)}</p>
        <div className="md-teams">
          <span className="md-team"><Badge club={h} size={64} /><b>{h.name}</b></span>
          <span className="md-vs">contre</span>
          <span className="md-team"><Badge club={a} size={64} /><b>{a.name}</b></span>
        </div>
        <p className="md-venue">{venue}{fx.attendance ? ` · ${fx.attendance.toLocaleString('fr-BE')} spectateurs${cap ? ` pour ${cap.toLocaleString('fr-BE')} places` : ''}` : ''}</p>
        {stakes.length > 0 && <ul className="md-stakes">{stakes.map((s) => <li key={s}>{s}</li>)}</ul>}
        {fx.homeId === clubId && !fx.neutral && fx.attendance !== undefined && (
          <div className="md-stadium" data-testid="md-stadium"><StadiumView view={stadiumScene(career, fx.id)} colors={me.colors} awayColors={opp.colors} /></div>
        )}
        {(eve.absent.length > 0 || eve.bonus) && (
          <div className="md-eve" data-testid="md-eve">
            {eve.absent.length > 0 && <p><b>Absents</b> {eve.absent.map((x) => `${x.name} (${x.detail})`).join(' · ')}</p>}
            {eve.bonus && <p><b>Prime de victoire</b> {eve.bonus.promised ? `promise : ${compactEuros(eve.bonus.euros)} au total (${compactEuros(eve.bonus.perPlayer)} par joueur), payée seulement en cas de victoire` : 'demandée par le capitaine, refusée'}</p>}
          </div>
        )}
        <div className="md-actions">
          <button className="primary" onClick={onKick} data-testid="md-kickoff">Coup d’envoi</button>
          <button onClick={onSkip}>Résultat directement</button>
        </div>
      </div>
    </div>
  );
}

/** Courbe de pression : au-dessus de la ligne, le club à domicile pousse ; en dessous, le visiteur. */
function Pressure({ values, upTo, end, homeColor, awayColor }: { values: number[]; upTo: number; end: number; homeColor: string; awayColor: string }) {
  const W = 300, H = 64;
  const seg = end / values.length;
  const shown = values.filter((_, i) => i * seg < upTo);
  if (!shown.length) return <svg className="md-pressure" viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><line x1="0" x2={W} y1={H / 2} y2={H / 2} className="md-mid" /></svg>;
  const x = (i: number) => ((i + 0.5) * seg / end) * W;
  // Échelle relative au match : l'écart le plus net de la rencontre touche le bord.
  const span = Math.max(0.08, ...values.map((v) => Math.abs(v - 0.5)));
  const bars = shown.map((v, i) => {
    const d = (v - 0.5) / span; // -1 … 1
    const hgt = Math.abs(d) * (H / 2 - 2);
    return <rect key={i} x={x(i) - (W / values.length) * 0.4} width={(W / values.length) * 0.8} y={d >= 0 ? H / 2 - hgt : H / 2} height={Math.max(1, hgt)} style={{ fill: d >= 0 ? homeColor : awayColor }} />;
  });
  return (
    <svg className="md-pressure" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Pression par tranche de 5 minutes">
      {bars}
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} className="md-mid" />
      <line x1={(45 / end) * W} x2={(45 / end) * W} y1="0" y2={H} className="md-ht" />
    </svg>
  );
}

function feedText(career: Career, fx: Fixture, e: MatchEvent, name: (id: string | null) => string): string {
  const club = career.world.clubs[e.side === 'home' ? fx.homeId : fx.awayId]!.shortName;
  switch (e.type) {
    case 'goal': return `BUT pour ${club} ! ${name(e.playerId)}${e.assistId ? `, servi par ${name(e.assistId)}` : ''}.`;
    case 'shot': return e.onTarget ? `${name(e.playerId)} (${club}) cadre, le gardien s’interpose.` : `${name(e.playerId)} (${club}) tire à côté.`;
    case 'yellow': return `Carton jaune pour ${name(e.playerId)} (${club}).`;
    case 'red': return `Carton rouge pour ${name(e.playerId)} (${club})${e.secondYellow ? ', deuxième jaune' : ''}.`;
    case 'injury': return `${name(e.playerId)} (${club}) se blesse.`;
    case 'sub': return `Changement ${club} : ${name(e.onId)} remplace ${name(e.offId)}.`;
  }
}

/**
 * Mi-temps d'un match à domicile, le jour même : le président peut recevoir les partenaires en loge (rendez-vous de
 * l'agenda, 1 créneau). Il ne touche ni au onze ni à la tactique.
 */
function HalfTime({ career, fx, onAct }: { career: Career; fx: Fixture; onAct: (fn: (c: Career) => string) => void }) {
  const [done, setDone] = useState<string | null>(null);
  if (fx.homeId !== career.clubId || fx.neutral || fx.date !== career.world.currentDate) return null;
  const why = activityAvailable(career, 'partenaires');
  return (
    <div className="md-ht-act" data-testid="md-halftime">
      <span>Mi-temps, en tribune présidentielle.</span>
      {done ? <small>{done}</small> : (
        <button className="secondary" disabled={why !== null} onClick={() => { let msg = ''; onAct((c) => (msg = doActivity(c, 'partenaires'))); setDone(msg || 'Partenaires reçus en loge.'); }} data-testid="md-loge">
          {ACTIVITIES.partenaires.label}<small>{why ? ` · ${why}` : ' · 1 créneau · sponsors +2'}</small>
        </button>
      )}
    </div>
  );
}

function Live({ career, fx, onEnd, onAct }: { career: Career; fx: Fixture; onEnd: () => void; onAct?: ((fn: (c: Career) => string) => void) | undefined }) {
  const r = fx.result!;
  const { world, clubId } = career;
  const h = world.clubs[fx.homeId]!, a = world.clubs[fx.awayId]!;
  const name = useName(career);
  const end = r.extraTime ? 120 : 90;
  const [speed, setSpeed] = useState<SpeedId>(savedSpeed);
  const ms = SPEEDS.find((s) => s.id === speed)!.ms;
  const [minute, setMinute] = useState(0);
  useEffect(() => {
    if (minute >= end) { const t = setTimeout(onEnd, 900); return () => clearTimeout(t); }
    const t = setTimeout(() => setMinute((m) => Math.min(end, m + 1)), ms);
    return () => clearTimeout(t);
  }, [minute, end, ms, onEnd]);
  const pick = (id: SpeedId) => { setSpeed(id); try { localStorage.setItem(SPEED_KEY, id); } catch { /* indisponible */ } };
  const shown = r.events.map((e, i) => ({ e, i })).filter(({ e }) => e.minute <= minute && (e.type !== 'sub' || (e.side === 'home' ? fx.homeId : fx.awayId) === clubId));
  const hg = shown.filter(({ e }) => e.type === 'goal' && e.side === 'home').length;
  const ag = shown.filter(({ e }) => e.type === 'goal' && e.side === 'away').length;
  const flash = !reducedMotion() && shown.find(({ e }) => e.type === 'goal' && e.minute >= minute - 2);
  const feed = [...shown].reverse();
  const hc = vivid(h.colors, '#3fb950'), ac = vivid(a.colors, '#58a6ff');
  return (
    <div className="md-live" data-testid="md-live">
      <div className="md-plate">
        <span className="md-p-team" style={{ borderColor: hc }}><Badge club={h} size={28} /><b>{h.shortName}</b></span>
        <span className="md-p-score"><strong>{hg}</strong><i>–</i><strong>{ag}</strong></span>
        <span className="md-p-team away" style={{ borderColor: ac }}><b>{a.shortName}</b><Badge club={a} size={28} /></span>
        <span className="md-p-clock">{minute}’{minute >= end ? ' · fin' : minute === 45 ? ' · mi-temps' : ''}</span>
      </div>
      {flash && <div className="md-flash" key={flash.i} style={{ background: flash.e.side === 'home' ? hc : ac }}>BUT · {name(flash.e.type === 'goal' ? flash.e.playerId : null)}</div>}
      {r.pressure && r.pressure.length > 0 && (
        <figure className="md-press-wrap">
          <figcaption><span>{h.shortName} pousse</span><span>{a.shortName} pousse</span></figcaption>
          <Pressure values={r.pressure} upTo={minute} end={end} homeColor={hc} awayColor={ac} />
        </figure>
      )}
      <div className="md-speed" role="group" aria-label="Vitesse du direct">
        {SPEEDS.map((s) => <button key={s.id} className={speed === s.id ? 'on' : ''} aria-pressed={speed === s.id} onClick={() => pick(s.id)}>{s.label}</button>)}
        <button onClick={onEnd} data-testid="md-skip">Résultat</button>
      </div>
      {onAct && minute >= 45 && minute < end && <HalfTime career={career} fx={fx} onAct={onAct} />}
      <ul className="md-feed" aria-live="polite">
        {feed.map(({ e, i }) => (
          <li key={i} className={`t-${e.type} ${(e.side === 'home' ? fx.homeId : fx.awayId) === clubId ? 'mine' : ''}`}>
            <span className="md-min">{e.minute}’</span>{feedText(career, fx, e, name)}
          </li>
        ))}
        {minute >= 45 && <li className="t-info"><span className="md-min">45’</span>Mi-temps.</li>}
        <li className="t-info"><span className="md-min">1’</span>Coup d’envoi. Vous êtes en tribune présidentielle.</li>
      </ul>
    </div>
  );
}

/** Ce que l'entourage en dit : déduit du résultat et de la confiance actuelle de chacun. */
function voices(career: Career, outcome: 'W' | 'D' | 'L', bigLoss: boolean): { id: string; name: string; role: string; kind: 'staff' | 'owner' | 'player'; trust: number; text: string }[] {
  const pick = (w: string, d: string, l: string) => ({ W: w, D: d, L: l })[outcome];
  const out = [];
  for (const v of agentViews(career)) {
    let text: string | null = null;
    if (v.id === 'COACH') text = pick('Le plan a fonctionné, le groupe a répondu.', 'On prend le point, il y a du travail.', bigLoss ? 'Soirée à oublier, j’en prends ma part.' : 'On n’a pas été assez tranchants.');
    if (v.id === 'DS') text = pick('Bonne soirée pour nos recrues.', 'Il nous manque encore un profil.', v.trust < 45 ? 'Je vous avais prévenu sur l’effectif.' : 'On analyse et on corrige.');
    if (v.id === 'DAF') text = outcome === 'L' && bigLoss ? 'Attention à la billetterie si ça dure.' : null;
    if (v.id === 'shareholder') text = pick('Continuez comme ça.', 'Le résultat est moyen.', v.trust < 50 ? 'J’attends des explications au prochain conseil.' : 'Une défaite, pas une crise.');
    if (text) out.push({ id: v.id, name: v.name, role: v.role, kind: v.kind, trust: v.trust, text });
  }
  return out;
}

function Report({ career, fx, onReact }: { career: Career; fx: Fixture; onReact?: ((fixtureId: string, optionId: PostMatchOption['id']) => string | undefined) | undefined }) {
  const r = fx.result!;
  const { world, clubId } = career;
  const name = useName(career);
  const h = world.clubs[fx.homeId]!, a = world.clubs[fx.awayId]!;
  const side: 'home' | 'away' = fx.homeId === clubId ? 'home' : 'away';
  const opp = side === 'home' ? a : h;
  const gf = side === 'home' ? r.homeGoals : r.awayGoals, ga = side === 'home' ? r.awayGoals : r.homeGoals;
  const pens = r.penalties ? (side === 'home' ? r.penalties.home - r.penalties.away : r.penalties.away - r.penalties.home) : 0;
  const outcome: 'W' | 'D' | 'L' = gf > ga || pens > 0 ? 'W' : gf < ga || pens < 0 ? 'L' : 'D';
  const { isLeague, pre, post } = useMemo(() => before(career, fx), [career, fx]);
  const posBefore = pre.findIndex((x) => x.clubId === clubId) + 1;
  const posAfter = post.findIndex((x) => x.clubId === clubId) + 1;
  const ledger = (world.ledger[clubId] ?? []).filter((t) => t.date === fx.date && (t.category === 'ticketing' || t.category === 'matchday-extras') && t.label.includes(opp.name));
  const gate = ledger.filter((t) => t.category === 'ticketing').reduce((s, t) => s + t.cash, 0);
  const extras = ledger.filter((t) => t.category === 'matchday-extras').reduce((s, t) => s + t.cash, 0);
  const cap = world.clubs[fx.homeId]!.stadiumCapacity;
  const mine = r.players.filter((p) => p.side === side).sort((x, y) => y.rating - x.rating);
  const best = mine[0];
  const myEvents = r.events.filter((e) => e.side === side);
  const injuries = myEvents.filter((e): e is Extract<MatchEvent, { type: 'injury' }> => e.type === 'injury');
  const reds = myEvents.filter((e) => e.type === 'red');
  const yellows = myEvents.filter((e) => e.type === 'yellow').length;
  const st = r.stats;
  const bar = (x: number, y: number) => (x + y > 0 ? (x / (x + y)) * 100 : 50);
  const statRows: [string, number, number, string, string][] = [
    ['Tirs', st.home.shots, st.away.shots, `${st.home.shots}`, `${st.away.shots}`],
    ['Cadrés', st.home.shotsOnTarget, st.away.shotsOnTarget, `${st.home.shotsOnTarget}`, `${st.away.shotsOnTarget}`],
    ['Buts attendus', st.home.xg, st.away.xg, st.home.xg.toFixed(1), st.away.xg.toFixed(1)],
    ['Possession', st.home.possession, st.away.possession, `${st.home.possession} %`, `${st.away.possession} %`],
  ];
  const vs = voices(career, outcome, ga - gf >= 3);
  const colorsOf = (c: typeof h): [string, string] => c.colors ?? ['#3fb950', '#ffffff'];
  const consequences: { k: string; label: string; value: string; sub?: string | undefined; tone?: 'up' | 'down' | undefined }[] = [];
  if (isLeague && posAfter) consequences.push({ k: 'rank', label: 'Classement', value: ordinal(posAfter), sub: posBefore && posBefore !== posAfter ? `était ${ordinal(posBefore)}` : 'inchangé', tone: posBefore ? (posAfter < posBefore ? 'up' : posAfter > posBefore ? 'down' : undefined) : undefined });
  if (fx.attendance) consequences.push({ k: 'att', label: 'Affluence', value: fx.attendance.toLocaleString('fr-BE'), sub: cap && side === 'home' ? `${Math.round((fx.attendance / cap) * 100)} % du stade${fx.turnedAway ? `, ${fx.turnedAway.toLocaleString('fr-BE')} refusés` : ''}` : 'à l’extérieur' });
  if (gate > 0) consequences.push({ k: 'gate', label: 'Recette', value: compactEuros((gate + extras) / 100), sub: `billetterie ${compactEuros(gate / 100)} · buvettes et boutique ${compactEuros(extras / 100)}`, tone: 'up' });
  if (best) consequences.push({ k: 'best', label: 'Meilleur des nôtres', value: name(best.playerId), sub: `note ${best.rating.toFixed(1)}${best.goals ? ` · ${best.goals} but${best.goals > 1 ? 's' : ''}` : ''}` });
  if (injuries.length) consequences.push({ k: 'inj', label: 'Infirmerie', value: `${injuries.length} blessé${injuries.length > 1 ? 's' : ''}`, sub: injuries.map((e) => `${name(e.playerId)} (${e.days} j)`).join(', '), tone: 'down' });
  if (reds.length || yellows) consequences.push({ k: 'disc', label: 'Discipline', value: reds.length ? `${reds.length} rouge${reds.length > 1 ? 's' : ''}` : `${yellows} jaune${yellows > 1 ? 's' : ''}`, sub: reds.length ? 'suspension à prévoir' : undefined, tone: reds.length ? 'down' : undefined });
  return (
    <div className="md-report" data-testid="md-report">
      <div className={`md-final o-${outcome}`}>
        <p className="md-kicker">{fixtureLabel(career, fx)} · {longDate(fx.date)}</p>
        <div className="md-plate final">
          <span className="md-p-team"><Badge club={h} size={32} /><b>{h.shortName}</b></span>
          <span className="md-p-score"><strong>{r.homeGoals}</strong><i>–</i><strong>{r.awayGoals}</strong></span>
          <span className="md-p-team away"><b>{a.shortName}</b><Badge club={a} size={32} /></span>
          <span className="md-p-clock">{r.penalties ? `t.a.b. ${r.penalties.home}–${r.penalties.away}` : r.extraTime ? 'après prolongation' : 'terminé'}</span>
        </div>
        <ul className="md-scorers">
          {r.events.filter((e) => e.type === 'goal').map((e, i) => <li key={i} className={e.side}>{e.minute}’ {name((e as { playerId: string }).playerId)}</li>)}
        </ul>
      </div>
      {side === 'home' && !fx.neutral && fx.attendance !== undefined && (() => {
        const sv = stadiumScene(career, fx.id);
        return (
          <section className="md-sec" data-testid="md-stands">
            <h3>Dans les tribunes</h3>
            <StadiumView view={sv} colors={world.clubs[clubId]!.colors} awayColors={(side === 'home' ? a : h).colors} />
            {sv.incidents.length > 0 && (
              <ul className="md-incidents" data-testid="md-incidents">
                {sv.incidents.map((x) => <li key={x.title}><b>{x.title}</b> {x.detail}</li>)}
              </ul>
            )}
          </section>
        );
      })()}
      <section className="md-sec">
        <h3>Conséquences</h3>
        <div className="md-cons">
          {consequences.map((c) => (
            <div key={c.k} className={`md-con ${c.tone ?? ''}`} data-testid={`md-con-${c.k}`}>
              <span>{c.label}</span><strong>{c.value}</strong>{c.sub && <small>{c.sub}</small>}
            </div>
          ))}
        </div>
      </section>
      {vs.length > 0 && (
        <section className="md-sec">
          <h3>En sortant de la tribune</h3>
          <ul className="md-voices">
            {vs.map((v) => (
              <li key={v.id}>
                <Avatar kind={v.kind === 'player' ? 'player' : v.kind === 'owner' ? 'owner' : 'staff'} colors={colorsOf(world.clubs[clubId]!)} label={v.name} size={36} mood={v.trust} />
                <div><b>{v.name}</b> <small>{v.role}</small><p>« {v.text} »</p></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {onReact && <PostMatchReaction career={career} fixture={fx} onReact={onReact} />}
      <section className="md-sec">
        <h3>Statistiques</h3>
        <div className="md-stats">
          {statRows.map(([label, x, y, sx, sy]) => (
            <div key={label} className="md-stat">
              <span>{sx}</span><em>{label}</em><span>{sy}</span>
              <div className="md-bar"><i style={{ width: `${bar(x, y)}%`, background: vivid(h.colors, '#3fb950') }} /><i style={{ width: `${100 - bar(x, y)}%`, background: vivid(a.colors, '#58a6ff') }} /></div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function Matchday({ career, fixture, live, onClose, onReact, onAct }: { career: Career; fixture: Fixture; live: boolean; onClose: () => void; onReact?: (fixtureId: string, optionId: PostMatchOption['id']) => string | undefined; onAct?: (fn: (c: Career) => string) => void }) {
  const played = !!fixture.result;
  const [phase, setPhase] = useState<Phase>(live && played ? 'poster' : 'report');
  const toReport = useMemo(() => () => setPhase('report'), []);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet md-sheet" role="dialog" aria-label={phase === 'live' ? 'Match en direct' : phase === 'poster' ? 'Avant-match' : 'Rapport de match'} data-testid="matchday" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        {!played && <NotPlayed career={career} fx={fixture} />}
        {played && phase === 'poster' && <Poster career={career} fx={fixture} onKick={() => setPhase('live')} onSkip={toReport} />}
        {played && phase === 'live' && <Live career={career} fx={fixture} onEnd={toReport} onAct={onAct} />}
        {played && phase === 'report' && <Report career={career} fx={fixture} onReact={onReact} />}
      </div>
    </div>
  );
}

function NotPlayed({ career, fx }: { career: Career; fx: Fixture }) {
  const h = career.world.clubs[fx.homeId]!, a = career.world.clubs[fx.awayId]!;
  return (
    <div className="md-report">
      <p className="md-kicker">{fixtureLabel(career, fx)} · {longDate(fx.date)}</p>
      <div className="md-plate final">
        <span className="md-p-team"><Badge club={h} size={32} /><b>{h.shortName}</b></span>
        <span className="md-p-score"><i>à jouer</i></span>
        <span className="md-p-team away"><b>{a.shortName}</b><Badge club={a} size={32} /></span>
      </div>
    </div>
  );
}
