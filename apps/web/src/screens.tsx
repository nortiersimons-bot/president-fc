import { useMemo, useState, type ReactNode } from 'react';
import { EuropeView } from './europeScreens.tsx';
import { ContinentalView } from './continentalScreens.tsx';
import { PositionChart } from './charts.tsx';
import {
  isWindowOpen,
  ageAt,
  boardOf,
  competitionName,
  expectationLabel,
  expectedPosition,
  myFixtures,
  myLeagueCompetitionId,
  myLeaguePosition,
  myNextFixture,
  playerAbility,
  perceivedAbility,
  realFriendliesOf,
  roundTies,
  standingsFor,
  tieWinner,
  type Career,
  type CupState,
  type Fixture,
  type Position,
  type SeasonSummary,
  playoffState,
  halfStandings,
  packFormat,
  type PackFormat,
  loanedOut,
  minutesSince,
} from '@president-fc/engine';
import { Badge, Count, Form, INBOX_ICON, Icon, Meter, Section, Sparkline, cashSeries, compactEuros, lastResults, Fine } from './ui.tsx';
import { POSITION_LABEL, POSITION_SHORT, longDate, monthLabel, ordinal, seasonLabel, shortDate, thousands } from './format.ts';

type Open = (fixtureId: string) => void;

function outcomeClass(career: Career, f: Fixture): string {
  if (!f.result) return '';
  const home = f.homeId === career.clubId;
  const gf = home ? f.result.homeGoals : f.result.awayGoals;
  const ga = home ? f.result.awayGoals : f.result.homeGoals;
  if (gf === ga && f.result.penalties) {
    const pf = home ? f.result.penalties.home : f.result.penalties.away;
    const pa = home ? f.result.penalties.away : f.result.penalties.home;
    return pf > pa ? 'win' : 'loss';
  }
  return gf > ga ? 'win' : gf < ga ? 'loss' : 'draw';
}

function scoreText(f: Fixture): string {
  if (!f.result) return '–';
  let s = `${f.result.homeGoals}-${f.result.awayGoals}`;
  if (f.result.penalties) s += ` (tab ${f.result.penalties.home}-${f.result.penalties.away})`;
  else if (f.result.extraTime) s += ' a.p.';
  return s;
}

/* ---------- Accueil ---------- */

export function HomeScreen(props: {
  career: Career;
  onAdvance: (mode: { kind: 'day' } | { kind: 'next-match' } | { kind: 'date'; date: string }) => void;
  onOpenMatch: Open;
  onGoto: (tab: Tab) => void;
  onOpenProposal: (id: string) => void;
  /** Phase 4 : l'accueil suit l'ordre décisions bloquantes → alertes → prochain match → indicateurs. */
  decisions?: ReactNode;
  alerts?: ReactNode;
  agenda?: ReactNode;
}) {
  const { career, onAdvance, onOpenMatch, onGoto } = props;
  const { world, clubId } = career;
  const club = world.clubs[clubId]!;
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const next = myNextFixture(career);
  const last = [...myFixtures(career)].reverse().find((f) => f.result);
  const table = standingsFor(career.season, myLeagueCompetitionId(career));
  const myRow = table.find((r) => r.clubId === clubId)!;
  const position = myLeaguePosition(career);
  const expected = expectedPosition(world, clubId);
  const board = boardOf(career);
  const f = world.finance[clubId]!;
  const series = useMemo(() => cashSeries(career, 60), [career, world.currentDate]);
  const delta30 = series.length > 30 ? series[series.length - 1]! - series[series.length - 31]! : 0;
  const [date, setDate] = useState('');
  const [picker, setPicker] = useState(false);
  const upcoming = myFixtures(career).filter((x) => !x.result && x.date >= world.currentDate && x.id !== (career.phase === 'season' ? next?.id : undefined)).slice(0, 5);
  const myIndex = table.findIndex((r) => r.clubId === clubId);
  const from = Math.max(0, Math.min(myIndex - 2, table.length - 5));
  const around = table.slice(from, from + 5);
  const weekLater = new Date(Date.parse(`${world.currentDate}T12:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10);
  const objOk = myRow.played ? position <= board.objective.position : true;

  return (
    <div className="home-grid" data-testid="home">
      <div className="home-col home-main">
          {career.phase === 'season-end' && (
            <section className="panel alert-panel">
              <header className="panel-head"><span><Icon name="trophy" size={15} />Saison terminée</span></header>
              <p className="small">Le bilan attend votre validation avant l’intersaison.</p>
              <button className="primary" onClick={() => onGoto('bilan')}>Voir le bilan de la saison</button>
            </section>
          )}
        {props.decisions}
          {career.phase === 'season' && (
            <Section icon="clock" title="Faire avancer le temps" className="advance-panel">
              <div className="advance3">
                <button className="secondary" onClick={() => onAdvance({ kind: 'day' })}><Icon name="step" size={16} />Jour suivant</button>
                <button className="secondary" onClick={() => onAdvance({ kind: 'date', date: weekLater })}><Icon name="week" size={16} />Une semaine</button>
                <button className="primary" onClick={() => onAdvance({ kind: 'next-match' })}><Icon name="play" size={16} />Jusqu’au prochain match</button>
              </div>
              {picker ? (
                <div className="date-row">
                  <input type="date" value={date} min={world.currentDate} onChange={(e) => setDate(e.target.value)} aria-label="Date cible" />
                  <button className="secondary" disabled={!date || date <= world.currentDate} onClick={() => onAdvance({ kind: 'date', date })}>Avancer jusqu’à cette date</button>
                </div>
              ) : <button className="link small" onClick={() => setPicker(true)}>Choisir une date…</button>}
            </Section>
          )}
        {props.alerts}
        {props.agenda}
      </div>
      <div className="home-col home-side">
          {next && career.phase === 'season' && <NextMatchPanel career={career} fixture={next} />}
          <div className="dash">
            <button className="tile" onClick={() => onGoto('standings')}>
              <span className="tile-k">Classement</span>
              <span className="tile-v">{myRow.played ? ordinal(position) : '–'}<small>/{div.clubIds.length}</small></span>
              <span className={`tile-s ${objOk ? 'pos' : 'neg'}`}>objectif {ordinal(board.objective.position)} max</span>
            </button>
            <div className="tile">
              <span className="tile-k">{myRow.points} pts · {myRow.wins}-{myRow.draws}-{myRow.losses}</span>
              <span className="tile-v sm"><Form results={lastResults(career, clubId)} /></span>
              <span className="tile-s">forme, 5 derniers</span>
            </div>
            <button className="tile" onClick={() => onGoto('club')}>
              <span className="tile-k">Trésorerie</span>
              <span className={`tile-v ${f.cash < 0 ? 'neg' : ''}`}><Count value={f.cash / 100} format={compactEuros} /></span>
              <span className="tile-spark"><Sparkline values={series.slice(-31)} width={140} height={26} /></span>
              <span className={`tile-s ${delta30 >= 0 ? 'pos' : 'neg'}`}>{delta30 >= 0 ? '+' : ''}{compactEuros(delta30)} sur 30 jours</span>
            </button>
            <div className="tile">
              <span className="tile-k">Confiance de l’actionnaire</span>
              <span className="tile-v"><Count value={board.confidence} format={(n) => String(n)} /><small>/100</small></span>
              <Meter value={board.confidence} />
              <span className="tile-s">{board.confidence >= 70 ? 'soutien solide' : board.confidence >= 45 ? 'sous surveillance' : 'votre poste est menacé'}</span>
            </div>
          </div>
          <div className="two-col">
            <Section icon="calendar" title="Matchs suivants" right={<button className="link small" onClick={() => onGoto('calendar')}>Tout</button>}>
              {upcoming.length === 0 ? <p className="hint">Aucun match à venir.</p> : (
                <ul className="agenda">
                  {upcoming.map((x) => {
                    const home = x.homeId === clubId;
                    const opp = world.clubs[home ? x.awayId : x.homeId]!;
                    const comp = career.season.competitions.find((c) => c.id === x.competitionId)!;
                    return (
                      <li key={x.id}>
                        <span className="ag-date">{shortDate(x.date)}</span>
                        <Badge club={opp} size={20} />
                        <span className="ag-opp">{opp.name}</span>
                        <span className={`tag ${comp.kind !== 'league' ? 'cup' : ''}`}>{home ? 'DOM' : 'EXT'}{comp.kind !== 'league' ? ' · coupe' : ''}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>

            <Section icon="table" title={div.name} right={<button className="link small" onClick={() => onGoto('standings')}>Classement</button>}>
              <table className="mini-table">
                <tbody>
                  {around.map((r) => {
                    const i = table.indexOf(r) + 1;
                    const c = world.clubs[r.clubId]!;
                    return (
                      <tr key={r.clubId} className={r.clubId === clubId ? 'mine' : ''}>
                        <td className="num">{i}</td>
                        <td><Badge club={c} size={18} /></td>
                        <td className="club">{c.name}</td>
                        <td className="num muted-c">{r.goalsFor - r.goalsAgainst > 0 ? '+' : ''}{r.goalsFor - r.goalsAgainst}</td>
                        <td className="num"><strong>{r.points}</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="hint">Attente des supporters : {expectationLabel(expected, div.clubIds.length, div.level).toLowerCase()} ({ordinal(expected)} par la réputation).</p>
            </Section>
          </div>

          {last && (
            <Section icon="ball" title="Dernier résultat">
              <button className={`result-row ${outcomeClass(career, last)}`} onClick={() => onOpenMatch(last.id)}>
                <Badge club={world.clubs[last.homeId]!} size={24} />
                <span className="rr-team">{world.clubs[last.homeId]!.name}</span>
                <strong className="rr-score">{scoreText(last)}</strong>
                <span className="rr-team right">{world.clubs[last.awayId]!.name}</span>
                <Badge club={world.clubs[last.awayId]!} size={24} />
              </button>
              <p className="hint">{shortDate(last.date)}{last.attendance ? ` · ${thousands(last.attendance)} spectateurs` : ''}</p>
            </Section>
          )}

          <Section icon="mail" title="Messagerie" right={<button className="link small" onClick={() => onGoto('inbox')}>Tous les messages</button>}>
            <ul className="feed">
              {career.inbox.slice(0, 5).map((m) => (
                <li key={m.id} className={m.read ? 'read' : ''}>
                  <Icon name={INBOX_ICON[m.kind] ?? 'info'} size={16} />
                  <span className="feed-t">{m.title}</span>
                  <span className="feed-d">{shortDate(m.date)}</span>
                </li>
              ))}
            </ul>
          </Section>
      </div>
    </div>
  );
}

function NextMatchPanel({ career, fixture }: { career: Career; fixture: Fixture }) {
  const { world, clubId } = career;
  const home = fixture.homeId === clubId;
  const opp = world.clubs[home ? fixture.awayId : fixture.homeId]!;
  const me = world.clubs[clubId]!;
  const comp = career.season.competitions.find((c) => c.id === fixture.competitionId)!;
  const round = comp.kind === 'cup' ? career.season.cup.rounds[fixture.round - 1]! : comp.kind === 'playoff' ? playoffState(career.season, comp.id)!.rounds[fixture.round - 1]! : null;
  const days = Math.round((Date.parse(fixture.date) - Date.parse(world.currentDate)) / 86_400_000);
  const table = comp.kind === 'league' ? standingsFor(career.season, comp.id) : null;
  const rank = (id: string) => (table ? table.findIndex((r) => r.clubId === id) + 1 : 0);
  const side = (c: typeof me) => (
    <div className="nm-side">
      <Badge club={c} size={44} />
      <strong>{c.name}</strong>
      {table ? <span className="small muted-c">{ordinal(rank(c.id))}</span> : <span className="small muted-c">{world.divisions.find((d) => d.id === c.divisionId)!.name}</span>}
      <Form results={lastResults(career, c.id)} small />
    </div>
  );
  const h = home ? me : opp;
  const a = home ? opp : me;
  return (
    <Section icon="ball" title="Prochain match" right={<span className="tag">{days === 0 ? 'aujourd’hui' : days === 1 ? 'demain' : `J-${days}`}</span>}>
      <div className="nm">
        {side(h)}
        <div className="nm-mid"><span className="vs">VS</span><span className="small muted-c">{round?.neutral ? 'neutre' : home ? 'domicile' : 'extérieur'}</span></div>
        {side(a)}
      </div>
      <p className="hint center">
        {comp.kind !== 'league' ? `${comp.name} · ${round!.name}${fixture.id.endsWith('-L1') ? ' (aller)' : fixture.id.endsWith('-L2') ? ' (retour)' : ''}` : `${comp.name} · journée ${fixture.round}`} · {longDate(fixture.date)}
      </p>
    </Section>
  );
}

/* ---------- Messages ---------- */

type InboxCat = 'all' | 'unread' | 'action' | 'sport' | 'club' | 'news';
const INBOX_CATS: [InboxCat, string][] = [['all', 'Tous'], ['unread', 'Non lus'], ['action', 'À traiter'], ['sport', 'Sport'], ['club', 'Club'], ['news', 'Actualités']];
const CAT_OF: Record<string, InboxCat> = {
  decision: 'action', result: 'sport', 'cup-draw': 'sport', 'cup-out': 'sport', injury: 'sport', suspension: 'sport', 'season-end': 'sport',
  staff: 'club', report: 'club', finance: 'club', welcome: 'club', info: 'club', news: 'news', transfer: 'news',
};
const inCat = (m: Career['inbox'][number], c: InboxCat) =>
  c === 'all' || (c === 'unread' ? !m.read : c === 'action' ? !!(m.blocking || m.proposalId || m.dilemmaId) || CAT_OF[m.kind] === 'action' : CAT_OF[m.kind] === c);

export function InboxScreen({ career, onOpenMatch, onRead, onOpenProposal }: { career: Career; onOpenMatch: Open; onRead: (id: string | 'all') => void; onOpenProposal: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [cat, setCat] = useState<InboxCat>('all');
  const unread = career.inbox.filter((m) => !m.read).length;
  const list = career.inbox.filter((m) => inCat(m, cat));
  return (
    <section className="card" data-testid="inbox">
      <div className="page-head">
        <div>
          <h2>Messages</h2>
          <p>{unread ? `${unread} non lu${unread > 1 ? 's' : ''} sur ${career.inbox.length}` : `${career.inbox.length} messages, tous lus`}</p>
        </div>
        {unread > 0 && <button className="link" onClick={() => onRead('all')}>Tout marquer comme lu</button>}
      </div>
      <div className="segmented" role="tablist" aria-label="Catégories de messages">
        {INBOX_CATS.map(([id, label]) => {
          const n = career.inbox.filter((m) => inCat(m, id) && !m.read).length;
          return <button key={id} role="tab" aria-selected={cat === id} className={cat === id ? 'on' : ''} onClick={() => setCat(id)}>{label}{id !== 'all' && n > 0 ? ` (${n})` : ''}</button>;
        })}
      </div>
      {list.length === 0 && <p className="empty small">Aucun message dans cette catégorie.</p>}
      <ul className="inbox">
        {list.map((m) => (
          <li key={m.id} className={m.read ? 'read' : 'unread'}>
            <button
              className="inbox-item"
              aria-expanded={open === m.id}
              onClick={() => {
                setOpen(open === m.id ? null : m.id);
                if (!m.read) onRead(m.id);
              }}
            >
              <span className="inbox-meta">
                <Icon name={INBOX_ICON[m.kind] ?? 'info'} size={15} />
                <span className="muted small">{shortDate(m.date)}</span>
                {!m.read && <span className="pill info">nouveau</span>}
                {m.blocking && <span className="pill warn">bloque le temps</span>}
              </span>
              <span>{m.title}</span>
            </button>
            {open === m.id && (
              <div className="inbox-body">
                <p>{m.body}</p>
                {m.fixtureId && <button className="link" onClick={() => onOpenMatch(m.fixtureId!)}>Voir le rapport du match</button>}
                {m.proposalId && <button className="link" onClick={() => onOpenProposal(m.proposalId!)}>Ouvrir le dossier</button>}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Calendrier ---------- */

function MonthGrid({ career, month, fixtures, onOpenMatch }: { career: Career; month: string; fixtures: Fixture[]; onOpenMatch: Open }) {
  const { world, clubId } = career;
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // lundi en premier
  const byDay = new Map<number, Fixture[]>();
  for (const f of fixtures) if (f.date.startsWith(month)) {
    const d = Number(f.date.slice(8, 10));
    byDay.set(d, [...(byDay.get(d) ?? []), f]);
  }
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return (
    <div className="mgrid" data-testid="month-grid">
      {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} className="mg-head">{d}</span>)}
      {cells.map((d, i) => {
        if (d === null) return <span key={i} className="mg-cell empty" />;
        const iso = `${month}-${String(d).padStart(2, '0')}`;
        const list = byDay.get(d) ?? [];
        const f = list[0];
        const isToday = iso === world.currentDate;
        const past = iso < world.currentDate;
        const win = isWindowOpen(iso) ? ' window' : '';
        if (!f) return <span key={i} className={`mg-cell ${isToday ? 'today' : ''} ${past ? 'past' : ''}${win}`}><span className="mg-d">{d}</span></span>;
        const home = f.homeId === clubId;
        const opp = world.clubs[home ? f.awayId : f.homeId]!;
        const isCup = f.competitionId === career.season.cup.id;
        const isLeague = f.competitionId === myLeagueCompetitionId(career);
        return (
          <button key={i} className={`mg-cell match ${outcomeClass(career, f)} ${isToday ? 'today' : ''} ${home ? 'home' : 'away'}${win}`} onClick={() => f.result && onOpenMatch(f.id)} title={`${opp.name} (${home ? 'domicile' : 'extérieur'})`}>
            <span className="mg-d">{d}</span>
            <Badge club={opp} size={20} />
            <span className="mg-sub">{f.result ? scoreText(f).split(' ')[0] : isCup ? 'Coupe' : isLeague ? (home ? 'Dom.' : 'Ext.') : 'Europe'}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CalendarScreen({ career, onOpenMatch }: { career: Career; onOpenMatch: Open }) {
  const { world, clubId } = career;
  const fixtures = myFixtures(career);
  const byMonth = new Map<string, Fixture[]>();
  for (const f of fixtures) {
    const k = f.date.slice(0, 7);
    byMonth.set(k, [...(byMonth.get(k) ?? []), f]);
  }
  const months = [...byMonth.keys()].sort();
  const current = world.currentDate.slice(0, 7);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [month, setMonth] = useState(() => (months.includes(current) ? current : months.find((k) => k >= current) ?? months[0] ?? current));
  const idx = months.indexOf(month);
  const cupDrawPending = career.season.cup.winnerId === null && !fixtures.some((f) => f.competitionId === career.season.cup.id && !f.result);
  const row = (f: Fixture) => {
    const home = f.homeId === clubId;
    const opp = world.clubs[home ? f.awayId : f.homeId]!;
    const isCup = f.competitionId === career.season.cup.id;
    const isToday = f.date === world.currentDate;
    return (
      <button key={f.id} className={`fixture ${outcomeClass(career, f)} ${isToday ? 'today' : ''}`} onClick={() => f.result && onOpenMatch(f.id)}>
        <span className="fx-date">{shortDate(f.date)}</span>
        <span className="fx-teams">
          <span className={`tag ${isCup ? 'cup' : ''}`}>{isCup ? 'Coupe' : f.competitionId === myLeagueCompetitionId(career) ? `J${f.round}` : 'Europe'}</span> {opp.name} <span className="muted">({home ? 'D' : 'E'})</span>
        </span>
        <strong>{scoreText(f)}</strong>
      </button>
    );
  };
  const friendlies = realFriendliesOf(clubId, career.season.year);
  const played = fixtures.filter((f) => f.result);
  const tally = { win: 0, draw: 0, loss: 0 } as Record<string, number>;
  for (const f of played) tally[outcomeClass(career, f)] = (tally[outcomeClass(career, f)] ?? 0) + 1;
  return (
    <section className="card">
      <div className="row-between">
        <h2>Calendrier {seasonLabel(career.season.year)}</h2>
        <div className="segmented small-seg">
          <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')}>Mois</button>
          <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>Liste</button>
        </div>
      </div>
      <p className="muted small">{fixtures.length} matchs au programme, {played.length} joués : {tally.win ?? 0} V, {tally.draw ?? 0} N, {tally.loss ?? 0} D.</p>
      {view === 'grid' ? (
        <>
          <div className="mg-nav">
            <button className="ghost" disabled={idx <= 0} onClick={() => setMonth(months[idx - 1]!)} aria-label="Mois précédent">‹</button>
            <strong>{monthLabel(`${month}-01`)}</strong>
            <button className="ghost" disabled={idx < 0 || idx >= months.length - 1} onClick={() => setMonth(months[idx + 1]!)} aria-label="Mois suivant">›</button>
          </div>
          <MonthGrid career={career} month={month} fixtures={fixtures} onOpenMatch={onOpenMatch} />
          <p className="cal-legend" data-testid="cal-legend">
            <span><i className="lg lg-win" />victoire</span><span><i className="lg lg-draw" />nul</span><span><i className="lg lg-loss" />défaite</span>
            <span><i className="lg" />domicile</span><span><i className="lg lg-away" />extérieur</span><span><i className="lg lg-window" />mercato ouvert</span><span><i className="lg lg-today" />aujourd’hui</span>
          </p>
          {(byMonth.get(month) ?? []).map(row)}
        </>
      ) : (
        [...byMonth.entries()].map(([m, list]) => (
          <div key={m}>
            <h3>{monthLabel(`${m}-01`)}</h3>
            {list.map(row)}
          </div>
        ))
      )}
      {friendlies.length > 0 && (
        <div data-testid="friendlies">
          <h3>Amicaux de préparation</h3>
          <ul className="ledger small">
            {friendlies.map((f) => <li key={f.date}><span>{shortDate(f.date)} · {f.home ? 'contre' : 'chez'} {f.opponent} ({f.venue})</span><strong>non simulé</strong></li>)}
          </ul>
          <Fine>Programme annoncé par le club. Pas de résultat ni de recette inventés.</Fine>
        </div>
      )}
      {cupDrawPending && <p className="muted small">Le prochain tour de coupe sera tiré au sort dès que le tour en cours sera terminé.</p>}
      <Fine>Pastille : adversaire. Vert : victoire, gris : nul, rouge : défaite. D : à domicile, E : à l’extérieur. Touchez un match joué pour voir son rapport.</Fine>
    </section>
  );
}

/* ---------- Classements ---------- */

export function StandingsScreen({ career, onOpenMatch }: { career: Career; onOpenMatch: Open }) {
  const leagues = career.season.competitions.filter((c) => c.kind === 'league');
  const myComp = myLeagueCompetitionId(career);
  const [tab, setTab] = useState<string>(myComp);
  const { season } = career;
  const fmt = packFormat(career.world);
  const halves = season.halves && season.knockouts ? season.halves : null;
  const bar = season.barrages;
  return (
    <>
      <div className="segmented">
        {leagues.map((c) => (
          <button key={c.id} className={tab === c.id ? 'on' : ''} onClick={() => setTab(c.id)}>{halves ? 'Annuel' : c.divisionId}</button>
        ))}
        {halves?.map((h, i) => <button key={h.name} className={tab === `half-${i}` ? 'on' : ''} onClick={() => setTab(`half-${i}`)}>{h.name}</button>)}
        {season.cup.rounds.length > 0 && <button className={tab === 'cup' ? 'on' : ''} onClick={() => setTab('cup')}>Coupe</button>}
        {season.playoff && <button className={tab === 'po' ? 'on' : ''} onClick={() => setTab('po')}>Barrages</button>}
        {bar && <button className={tab === 'bar' ? 'on' : ''} onClick={() => setTab('bar')}>Barrages</button>}
        {season.europe && <button className={tab === 'europe' ? 'on' : ''} onClick={() => setTab('europe')}>Europe</button>}
        {(season.continental || season.continental2 || career.world.intercontinental) && <button data-testid="tab-continental" className={tab === 'cont' ? 'on' : ''} onClick={() => setTab('cont')}>Continent</button>}
      </div>
      {tab === 'europe' && season.europe && <EuropeView career={career} />}
      {tab === 'cont' && (season.continental || season.continental2 || career.world.intercontinental) && <ContinentalView career={career} />}
      {tab === 'cup' && <CupView career={career} cup={season.cup} onOpenMatch={onOpenMatch} note={cupNote(career)} />}
      {tab === 'po' && season.playoff && <CupView career={career} cup={season.playoff} onOpenMatch={onOpenMatch} note="Les quatre meilleurs clubs éligibles derrière le champion (2e à 5e hors U23) : demi-finales et finale en aller-retour, le mieux classé reçoit au retour. Le vainqueur monte en Jupiler Pro League." />}
      {tab === 'bar' && bar && fmt && <CupView career={career} cup={bar} onOpenMatch={onOpenMatch} note={barrageNote(career, fmt)} />}
      {halves && tab.startsWith('half-') && (() => {
        const i = Number(tab.slice(5));
        return (
          <>
            <LeagueTable career={career} competitionId={myComp} half={i} />
            <CupView career={career} cup={season.knockouts![i]!} onOpenMatch={onOpenMatch} note={knockoutNote(fmt)} />
          </>
        );
      })()}
      {leagues.some((c) => c.id === tab) && <LeagueTable career={career} competitionId={tab} />}
    </>
  );
}

function cupNote(career: Career): string {
  const cup = career.season.cup;
  if (!packFormat(career.world)) return 'Matchs secs avec prolongation et tirs au but. Demi-finales en aller-retour, sans règle des buts à l’extérieur. Finale sur terrain neutre. Les équipes U23 ne participent pas.';
  const allNeutral = cup.rounds.every((r) => r.neutral);
  const noEt = cup.rounds.filter((r) => r.noExtraTime).length;
  const venue = allNeutral ? 'Tous les matchs sur terrain neutre.' : 'Matchs secs chez le premier club tiré, finale sur terrain neutre.';
  const tie = noEt === cup.rounds.length ? 'Égalité : tirs au but directement, finale comprise.' : noEt > 0 ? 'Égalité : tirs au but directement, prolongation seulement en finale.' : 'Égalité : prolongation puis tirs au but.';
  return `Clubs de l’élite et de deuxième division, tirage intégral. ${venue} ${tie}`;
}

function knockoutNote(fmt: PackFormat | null): string {
  const s = fmt?.split;
  if (!s) return '';
  if (s.rounds[0]!.legs === 2) return `Les ${s.qualifiers} premiers de la phase : aller-retour, le mieux classé reçoit au retour. Égalité au cumul : le mieux classé passe, sauf en finale (prolongation puis tirs au but). Les affiches sont refaites après chaque tour.`;
  return `Les ${s.qualifiers} premiers de la phase : match unique, le mieux classé reçoit en huitièmes et en quarts ; demi-finales et finale sur terrain neutre. Égalité : tirs au but (prolongation en finale).`;
}

function barrageNote(career: Career, fmt: PackFormat): string {
  const lower = career.world.divisions.find((d) => d.level === 2)?.name ?? 'division inférieure';
  const b = fmt.barrages ?? [];
  const pairs = b.map((x) => `le ${x.position}e contre le ${x.lowerRank}e de ${lower}`).join(', ');
  const tie = b[0]?.awayGoals ? 'buts à l’extérieur, puis tirs au but' : 'prolongation, puis tirs au but';
  return `Aller-retour : ${pairs}, retour chez le club de l’élite. Égalité au cumul : ${tie}. Le vainqueur joue en ${career.world.divisions.find((d) => d.level === 1)!.name} la saison suivante.`;
}

function LeagueTable({ career, competitionId, half }: { career: Career; competitionId: string; half?: number }) {
  const comp = career.season.competitions.find((c) => c.id === competitionId)!;
  const isHalf = half !== undefined && !!career.season.halves;
  const rows = isHalf ? halfStandings(career.season, competitionId, half) : standingsFor(career.season, competitionId);
  const div = career.world.divisions.find((d) => d.id === comp.divisionId)!;
  const fmt = packFormat(career.world);
  const hasUpper = !fmt && career.world.divisions.some((d) => d.level === div.level - 1);
  const hasLower = !isHalf && career.world.divisions.some((d) => d.level === div.level + 1);
  const eligible = rows.map((r) => r.clubId).filter((id) => !career.world.clubs[id]!.reserveOf);
  // Zones : relégation directe, barrages (packs), qualifiés de la phase finale (Apertura, Clausura).
  const down = fmt ? fmt.directDown : comp.rules.relegatedCount;
  const barragePos = new Set((fmt?.barrages ?? []).map((b) => b.position));
  const qualifiers = isHalf ? fmt?.split?.qualifiers ?? 0 : 0;
  const mark = (id: string, i: number) => {
    if (i < qualifiers) return 'po';
    if (!isHalf && barragePos.has(i + 1)) return 'po';
    if (!hasUpper) return '';
    const k = eligible.indexOf(id);
    return k === 0 ? 'up' : k >= 1 && k <= 4 ? 'po' : '';
  };
  const title = isHalf ? `${comp.name} · ${career.season.halves![half]!.name}` : career.season.halves ? `${comp.name} · tableau annuel` : comp.name;
  return (
    <section className="card">
      <h2>{title} {seasonLabel(career.season.year)}</h2>
      {!isHalf && <PositionChart career={career} competitionId={competitionId} />}
      <table className="standings">
        <thead>
          <tr><th>#</th><th className="club">Club</th><th>J</th><th className="wide">V</th><th className="wide">N</th><th className="wide">D</th><th className="wide">Buts</th><th>Diff.</th><th>Pts</th><th className="form-col">Forme</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.clubId} className={`${hasLower && down > 0 && i >= rows.length - down ? 'down' : ''} ${mark(r.clubId, i)} ${r.clubId === career.clubId ? 'mine' : ''}`}>
              <td>{i + 1}</td>
              <td className="club"><span className="club-cell"><Badge club={career.world.clubs[r.clubId]!} size={18} /><span>{career.world.clubs[r.clubId]!.name}</span></span></td>
              <td>{r.played}</td><td className="wide">{r.wins}</td><td className="wide">{r.draws}</td><td className="wide">{r.losses}</td><td className="wide">{r.goalsFor}:{r.goalsAgainst}</td>
              <td>{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
              <td><strong>{r.points}</strong></td>
              <td className="form-col"><Form results={lastResults(career, r.clubId)} small /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {(hasUpper || hasLower || qualifiers > 0 || barragePos.size > 0) && (
        <p className="zone-legend" data-testid="zone-legend">
          {hasUpper && <span><i style={{ background: 'var(--ok)' }} />montée directe</span>}
          {hasUpper && <span><i style={{ background: 'var(--warn)' }} />barrages de montée</span>}
          {qualifiers > 0 && <span><i style={{ background: 'var(--warn)' }} />phase finale</span>}
          {!isHalf && barragePos.size > 0 && <span><i style={{ background: 'var(--warn)' }} />barrage</span>}
          {hasLower && down > 0 && <span><i style={{ background: 'var(--danger)' }} />relégation ({down})</span>}
          <span><i style={{ background: 'var(--club)' }} />votre club</span>
        </p>
      )}
      <Fine>
        {hasUpper && `Le premier club éligible monte, les quatre suivants jouent les barrages${eligible.length < rows.length ? ' ; les équipes U23 ne peuvent pas monter' : ''}. `}
        {isHalf && `Classement des seules journées de la phase. Les ${qualifiers} premiers jouent la phase finale pour le titre. `}
        {!isHalf && fmt?.promedios && 'Le dernier du tableau annuel descend, ainsi que le dernier de la moyenne de points sur trois saisons (l’avant-dernier annuel si c’est le même club). '}
        {!isHalf && fmt && !fmt.promedios && down > 0 && `Les ${down} derniers descendent${barragePos.size ? ` ; ${[...barragePos].map((p) => `le ${p}e`).join(' et ')} jouent un barrage` : ''}. `}
        {!isHalf && fmt && down === 0 && !fmt.promedios && 'Pas de relégation. '}
        {!fmt && hasLower && `Les ${comp.rules.relegatedCount} derniers descendent. `}
        Départage : victoires, différence de buts, buts marqués, buts à l’extérieur.
      </Fine>
    </section>
  );
}

function CupView({ career, cup, onOpenMatch, note }: { career: Career; cup: CupState; onOpenMatch: Open; note: string }) {
  const { world } = career;
  const rounds = cup.rounds.map((def, i) => ({ def, ties: i <= cup.drawnRound ? roundTies(career.season.fixtures, cup, i) : [] }));
  return (
    <section className="card">
      <h2>{cup.name} {seasonLabel(career.season.year)}</h2>
      {cup.winnerId && <p className="highlight-text">🏆 Vainqueur : {world.clubs[cup.winnerId]!.name}</p>}
      {[...rounds].reverse().map(({ def, ties }) => (
        <div key={def.name}>
          <h3>{def.name} <span className="muted small">{def.dates.map((d) => shortDate(d)).join(' et ')}</span></h3>
          {ties.length === 0 && <p className="muted small">{cup.id.startsWith('PO-') || cup.id.startsWith('BAR-') ? 'Après la dernière journée du championnat.' : cup.id.startsWith('KO-') ? 'Après la dernière journée de la phase.' : 'Tirage au sort à venir.'}</p>}
          {ties.map((legs) => {
            const first = legs[0]!;
            const winner = tieWinner(legs);
            const mine = legs.some((f) => f.homeId === career.clubId || f.awayId === career.clubId);
            return (
              <div key={first.id} className={`tie ${mine ? 'mine' : ''}`}>
                {legs.map((f) => (
                  <button key={f.id} className="fixture" onClick={() => f.result && onOpenMatch(f.id)}>
                    <span className={`fx-teams ${winner === f.homeId ? 'winner' : ''}`}>{world.clubs[f.homeId]!.name}</span>
                    <strong>{scoreText(f)}</strong>
                    <span className={`fx-teams right ${winner === f.awayId ? 'winner' : ''}`}>{world.clubs[f.awayId]!.name}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      ))}
      <p className="muted small">{note}</p>
    </section>
  );
}

/* ---------- Effectif ---------- */

const POSITION_ORDER: Position[] = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'W', 'ST'];
const LINE_OF: Record<Position, 'G' | 'D' | 'M' | 'A'> = { GK: 'G', CB: 'D', FB: 'D', DM: 'M', CM: 'M', AM: 'M', W: 'A', ST: 'A' };

type Line = 'all' | 'G' | 'D' | 'M' | 'A';
const LINES: [Line, string][] = [['all', 'Tous'], ['G', 'Gardiens'], ['D', 'Défense'], ['M', 'Milieu'], ['A', 'Attaque']];
type SortKey = 'pos' | 'name' | 'age' | 'note' | 'apps' | 'goals' | 'end' | 'wage' | 'morale';
const SORTS: [SortKey, string, string, boolean][] = [
  ['pos', 'Poste', 'Poste', false], ['name', 'Joueur', 'Nom', false], ['age', 'Âge', 'Âge', false], ['note', 'Note', 'Note du staff sur 100', false],
  ['apps', 'MJ', 'Matchs joués', false], ['goals', 'B', 'Buts', false], ['end', 'Fin', 'Fin de contrat', true], ['wage', 'Salaire', 'Salaire brut mensuel', true], ['morale', 'Moral', 'Moral sur 100', true],
];

export function ClubScreen({ career, onOpenPlayer }: { career: Career; onOpenPlayer: (id: string) => void }) {
  const { world, clubId } = career;
  const club = world.clubs[clubId]!;
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const players = club.playerIds
    .map((id) => world.players[id]!)
    .sort((a, b) => POSITION_ORDER.indexOf(a.position) - POSITION_ORDER.indexOf(b.position) || perceivedAbility(career, b) - perceivedAbility(career, a));
  const stats = useMemo(() => {
    const m = new Map<string, { apps: number; goals: number; assists: number }>();
    for (const f of myFixtures(career)) {
      for (const l of f.result?.players ?? []) {
        const s = m.get(l.playerId) ?? { apps: 0, goals: 0, assists: 0 };
        s.apps++;
        s.goals += l.goals;
        s.assists += l.assists;
        m.set(l.playerId, s);
      }
    }
    return m;
  }, [career, career.world.currentDate]);
  const [line, setLine] = useState<Line>('all');
  const [endingOnly, setEndingOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('pos');
  const [dir, setDir] = useState<1 | -1>(1);
  const seasonEnd = `${career.season.year + 1}-06-30`;
  const ending = players.filter((p) => p.contract && p.contract.end <= seasonEnd).length;
  const key = (p: (typeof players)[number]): number | string => {
    switch (sort) {
      case 'pos': return POSITION_ORDER.indexOf(p.position) * 1000 - perceivedAbility(career, p);
      case 'name': return p.lastName;
      case 'age': return -Date.parse(p.birthDate);
      case 'note': return perceivedAbility(career, p);
      case 'apps': return stats.get(p.id)?.apps ?? 0;
      case 'goals': return stats.get(p.id)?.goals ?? 0;
      case 'end': return p.contract?.end ?? '9999';
      case 'wage': return p.contract?.wageMonthly ?? 0;
      case 'morale': return p.morale;
    }
  };
  const shown = players
    .filter((p) => line === 'all' || LINE_OF[p.position] === line)
    .filter((p) => !endingOnly || (p.contract && p.contract.end <= seasonEnd))
    .sort((a, b) => { const x = key(a), y = key(b); return (typeof x === 'string' ? x.localeCompare(y as string) : x - (y as number)) * dir; });
  return (
    <>
      <section className="card">
        <h2>{club.name}</h2>
        <p className="muted small">{club.city} · {club.stadiumName ? `${club.stadiumName} · ` : ''}{div.name}</p>
        {career.scenario && <p className="small"><span className="scenario">{career.scenario.label}</span> : {career.scenario.challenge}</p>}
        <div className="kpis">
          <div><strong>{club.reputation}</strong><span>réputation /100</span></div>
          <div><strong>{thousands(club.stadiumCapacity)}</strong><span>places{club.estimated?.includes('capacity') ? ' (estimation)' : ''}</span></div>
          <div><strong>{players.length}</strong><span>joueurs</span></div>
        </div>
        <Fine>La composition et les matchs relèvent de l’entraîneur. Le président agit sur l’effectif par le mercato, les contrats et le staff. Touchez un joueur pour voir son contrat.</Fine>
      </section>
      <section className="card" data-testid="squad">
        <h2>Effectif</h2>
        <div className="filter-bar">
          <div className="segmented wrap" role="radiogroup" aria-label="Filtrer par ligne">
            {LINES.map(([id, label]) => <button key={id} role="radio" aria-checked={line === id} className={line === id ? 'on' : ''} onClick={() => setLine(id)}>{label}</button>)}
          </div>
          <label className="check small"><input type="checkbox" checked={endingOnly} onChange={(e) => setEndingOnly(e.target.checked)} /> Fin de contrat avant le {shortDate(seasonEnd)} ({ending})</label>
        </div>
        <table className="squad">
          <thead><tr>
            {SORTS.map(([id, label, title, wide]) => (
              <th key={id} className={`${id === 'name' ? 'club' : ''}${wide ? ' wide-col' : ''}`} aria-sort={sort === id ? (dir > 0 ? 'ascending' : 'descending') : undefined} title={title}>
                <button onClick={() => { if (sort === id) setDir(-dir as 1 | -1); else { setSort(id); setDir(id === 'name' || id === 'pos' || id === 'end' ? 1 : -1); } }}>{label}{sort === id ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button>
              </th>
            ))}
            <th><span className="sr-only">État</span></th>
          </tr></thead>
          <tbody>
            {shown.map((p) => {
              const s = stats.get(p.id);
              return (
                <tr key={p.id} className="tap" tabIndex={0} onClick={() => onOpenPlayer(p.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpenPlayer(p.id); } }} aria-label={`${p.firstName} ${p.lastName}, ouvrir la fiche`}>
                  <td title={POSITION_LABEL[p.position]}><span className={`pos-chip pos-${p.position}`}>{POSITION_SHORT[p.position]}</span></td>
                  <td className="club">{p.firstName.charAt(0)}. {p.lastName}{p.transferListed ? <span className="sub">sur la liste des transferts</span> : null}</td>
                  <td>{ageAt(p.birthDate, world.currentDate)}</td>
                  <td className="note-cell"><span className="note"><Meter value={perceivedAbility(career, p) * 5} /><b>{Math.round(perceivedAbility(career, p) * 5)}</b></span></td>
                  <td>{s?.apps ?? 0}</td>
                  <td>{s?.goals ?? 0}</td>
                  <td className="wide-col">{p.contract ? p.contract.end.slice(0, 4) : '–'}</td>
                  <td className="wide-col">{p.contract ? compactEuros(p.contract.wageMonthly / 100) : '–'}</td>
                  <td className={`wide-col ${p.morale < 40 ? 'neg' : ''}`}>{Math.round(p.morale)}</td>
                  <td className="status">
                    {p.injuryDays > 0 && <span title={`Blessé, ${p.injuryDays} jours`}>🩹{p.injuryDays}j</span>}
                    {p.suspensionMatches > 0 && <span title="Suspendu en championnat">🟥{p.suspensionMatches}</span>}
                    {p.cupSuspensionMatches > 0 && <span title="Suspendu en coupe">🟥C{p.cupSuspensionMatches}</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="empty small">Aucun joueur ne correspond à ce filtre.</p>}
        <Fine>Note : niveau au poste évalué par le staff, sur 100. MJ : matchs joués cette saison. B : buts. Sur tablette et ordinateur : fin de contrat (année), salaire brut par mois et moral sur 100.</Fine>
      </section>
      {loanedOut(career).length > 0 && (
        <section className="card" data-testid="loans">
          <h2>Joueurs prêtés</h2>
          <ul className="rc-loans">
            {loanedOut(career).map((p) => {
              const m = minutesSince(career, p, p.loan!.start);
              return (
                <li key={p.id} className="row-between small">
                  <span>{p.firstName} {p.lastName} · {world.clubs[p.clubId ?? '']?.name ?? '—'}</span>
                  <span>{m.possible ? Math.round((m.minutes / m.possible) * 100) : 0} % des minutes · retour le {shortDate(p.loan!.until)}</span>
                </li>
              );
            })}
          </ul>
          <Fine>Le club garde le contrat et rembourse chaque mois sa part du salaire. Le club d’accueil peut lever l’option d’achat en fin de saison.</Fine>
        </section>
      )}
      {career.history.length > 0 && (
        <section className="card">
          <h2>Historique</h2>
          <table className="standings">
            <thead><tr><th>Saison</th><th className="club">Division</th><th>Rang</th><th>Pts</th></tr></thead>
            <tbody>
              {career.history.map((h) => {
                const entry = Object.entries(h.tables).map(([d, rows]) => ({ d, row: rows.find((r) => r.clubId === clubId) })).find((x) => x.row);
                return (
                  <tr key={h.year}>
                    <td>{seasonLabel(h.year)}</td>
                    <td className="club">{entry?.d ?? '–'}{h.cupWinnerId === clubId ? ' 🏆' : ''}{(h.titles ?? []).filter((t) => t.clubId === clubId).map((t) => ` 🏆 ${t.name}`).join('')}</td>
                    <td>{entry?.row ? ordinal(entry.row.position) : '–'}</td>
                    <td>{entry?.row?.points ?? '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

/* ---------- Bilan de saison ---------- */

export function SeasonEndScreen({ career, onClose, lastSummary }: { career: Career; onClose: () => void; lastSummary: SeasonSummary | null }) {
  const { world, clubId } = career;
  if (career.phase !== 'season-end') {
    if (!lastSummary) return <section className="card"><p>Le bilan sera disponible à la fin de la saison.</p></section>;
    const moved = [...lastSummary.promoted, ...lastSummary.relegated];
    return (
      <section className="card">
        <h2>Intersaison {seasonLabel(lastSummary.year)}</h2>
        {(lastSummary.titles ?? []).length > 0 && (
          <>
            <h3>Titres</h3>
            <ul>{lastSummary.titles!.map((t) => <li key={t.name}>{t.name} : {world.clubs[t.clubId]?.name ?? '–'}</li>)}</ul>
          </>
        )}
        {(lastSummary.barrages ?? []).length > 0 && (
          <>
            <h3>Barrages</h3>
            <ul>{lastSummary.barrages!.map((b) => <li key={b.upper}>{world.clubs[b.upper]?.name} – {world.clubs[b.lower]?.name} : {world.clubs[b.winner]?.name} {b.winner === b.upper ? 'se maintient' : 'monte'}</li>)}</ul>
          </>
        )}
        <h3>Montées</h3>
        <ul>{lastSummary.promoted.map((m) => <li key={m.clubId}>{world.clubs[m.clubId]!.name} : {m.from} → {m.to}</li>)}</ul>
        <h3>Descentes</h3>
        <ul>{lastSummary.relegated.map((m) => <li key={m.clubId}>{world.clubs[m.clubId]!.name} : {m.from} → {m.to}</li>)}</ul>
        <p className="muted small">{lastSummary.retiredCount} retraites, {lastSummary.youthCount} jeunes intégrés dans les effectifs du pays. {moved.length} clubs ont changé de division.</p>
      </section>
    );
  }
  const myComp = myLeagueCompetitionId(career);
  const comp = career.season.competitions.find((c) => c.id === myComp)!;
  const rows = standingsFor(career.season, myComp);
  const pos = rows.findIndex((r) => r.clubId === clubId) + 1;
  const row = rows[pos - 1]!;
  const expected = expectedPosition(world, clubId);
  const leagues = career.season.competitions.filter((c) => c.kind === 'league');
  const cup = career.season.cup;
  const myCup = myFixtures(career).filter((f) => f.competitionId === cup.id);
  const lastCup = myCup.at(-1);
  const cupRun = cup.winnerId === clubId ? 'Vainqueur 🏆' : lastCup ? `Éliminé en ${cup.rounds[lastCup.round - 1]!.name.toLowerCase()}` : 'Non engagé';
  const scorers = new Map<string, number>();
  for (const f of myFixtures(career)) for (const l of f.result?.players ?? []) if (l.goals && world.clubs[clubId]!.playerIds.includes(l.playerId)) scorers.set(l.playerId, (scorers.get(l.playerId) ?? 0) + l.goals);
  const top = [...scorers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const verdict = pos < expected ? 'Au-dessus des attentes' : pos === expected ? 'Conforme aux attentes' : pos - expected <= 2 ? 'Légèrement en dessous des attentes' : 'En dessous des attentes';
  return (
    <>
      <section className="card highlight">
        <h2>Bilan {seasonLabel(career.season.year)}</h2>
        <div className="kpis">
          <div><strong>{ordinal(pos)}</strong><span>{comp.name}</span></div>
          <div><strong>{row.points}</strong><span>points</span></div>
          <div><strong>{row.goalsFor}-{row.goalsAgainst}</strong><span>buts</span></div>
        </div>
        <p>{verdict} (classement attendu : {ordinal(expected)}).</p>
        {cup.rounds.length > 0 && <p>Coupe : {cupRun}.</p>}
        {top.length > 0 && <p>Meilleurs buteurs : {top.map(([id, g]) => `${world.players[id]!.lastName} (${g})`).join(', ')}.</p>}
      </section>
      <section className="card">
        <h2>Palmarès de la saison</h2>
        {leagues.map((c) => {
          const t = standingsFor(career.season, c.id);
          return <p key={c.id}>{c.name}{career.season.halves ? ' (tableau annuel)' : ''} : {world.clubs[t[0]!.clubId]!.name} ({t[0]!.points} pts)</p>;
        })}
        {(career.season.knockouts ?? []).filter((k) => k.winnerId).map((k) => <p key={k.id}>{career.season.halves?.[k.half]?.name ?? k.name} : {world.clubs[k.winnerId!]!.name} 🏆</p>)}
        {cup.winnerId && <p>{cup.name} : {world.clubs[cup.winnerId]!.name}</p>}
      </section>
      <section className="card">
        <p>Valider le bilan lance l’intersaison : montées et descentes, évolution et retraites des joueurs, arrivée des jeunes, puis le calendrier {seasonLabel(career.season.year + 1)}.</p>
        <button className="primary" onClick={onClose}>Valider et passer à la saison suivante</button>
      </section>
    </>
  );
}

export type Tab = 'home' | 'inbox' | 'calendar' | 'standings' | 'club' | 'bilan';

export { competitionName };
