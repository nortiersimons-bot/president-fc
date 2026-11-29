import { useMemo, useState } from 'react';
import { EuropeView } from './europeScreens.tsx';
import {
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
  roundTies,
  standingsFor,
  tieWinner,
  type Career,
  type CupState,
  type Fixture,
  type Position,
  type SeasonSummary,
} from '@president-fc/engine';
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
}) {
  const { career, onAdvance, onOpenMatch, onGoto, onOpenProposal } = props;
  const pending = career.proposals.filter((p) => p.status === 'pending');
  const { world, clubId } = career;
  const club = world.clubs[clubId]!;
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const next = myNextFixture(career);
  const last = [...myFixtures(career)].reverse().find((f) => f.result);
  const table = standingsFor(career.season, myLeagueCompetitionId(career));
  const myRow = table.find((r) => r.clubId === clubId)!;
  const position = myLeaguePosition(career);
  const expected = expectedPosition(world, clubId);
  const unread = career.inbox.filter((m) => !m.read);
  const [date, setDate] = useState('');

  return (
    <>
      {career.phase === 'season-end' && (
        <section className="card highlight">
          <h2>La saison est terminée</h2>
          <p>Le bilan attend votre validation avant l’intersaison.</p>
          <button className="primary" onClick={() => onGoto('bilan')}>Voir le bilan de la saison</button>
        </section>
      )}

      {pending.length > 0 && (
        <section className="card highlight">
          <p className="label">Décisions en attente ({pending.length})</p>
          {pending.map((p) => (
            <button key={p.id} className="option" onClick={() => onOpenProposal(p.id)}>
              <strong>{p.title}</strong>
              <span className="small">{p.reserved ? 'Domaine réservé' : p.withinMandate ? 'Dans le mandat' : 'Hors mandat'} · touchez pour ouvrir le dossier</span>
            </button>
          ))}
          <p className="muted small">Le temps ne peut pas avancer tant que ces dossiers ne sont pas tranchés.</p>
        </section>
      )}

      {next && career.phase === 'season' && (
        <section className="card">
          <p className="label">Prochain match</p>
          <NextMatch career={career} fixture={next} />
        </section>
      )}

      <section className="card">
        <p className="label">{div.name}</p>
        <div className="kpis">
          <div><strong>{myRow.played ? ordinal(position) : '–'}</strong><span>classement</span></div>
          <div><strong>{myRow.points}</strong><span>points</span></div>
          <div><strong>{myRow.wins}-{myRow.draws}-{myRow.losses}</strong><span>V-N-D</span></div>
        </div>
        <p className="muted small">Attente des supporters : {expectationLabel(expected, div.clubIds.length, div.level).toLowerCase()} (club classé {ordinal(expected)} sur {div.clubIds.length} par sa réputation).</p>
        <p className="small">Objectif de {boardOf(career).ownerLabel} : {boardOf(career).objective.label.toLowerCase()} ({ordinal(boardOf(career).objective.position)} au plus). Confiance : <strong>{boardOf(career).confidence}/100</strong>.</p>
      </section>

      {career.phase === 'season' && (
        <section className="card">
          <p className="label">Faire avancer le temps</p>
          <div className="advance">
            <button className="primary" onClick={() => onAdvance({ kind: 'next-match' })}>Jusqu’au prochain match</button>
            <button className="secondary" onClick={() => onAdvance({ kind: 'day' })}>Jour suivant</button>
          </div>
          <div className="date-row">
            <input type="date" value={date} min={world.currentDate} onChange={(e) => setDate(e.target.value)} aria-label="Date cible" />
            <button className="secondary" disabled={!date || date <= world.currentDate} onClick={() => onAdvance({ kind: 'date', date })}>Avancer jusqu’à cette date</button>
          </div>
          <p className="muted small">Le temps s’arrête toujours si une décision vous attend.</p>
        </section>
      )}

      {last && (
        <section className="card">
          <p className="label">Dernier résultat</p>
          <button className={`fixture ${outcomeClass(career, last)}`} onClick={() => onOpenMatch(last.id)}>
            <span className="fx-date">{shortDate(last.date)}</span>
            <span className="fx-teams">{world.clubs[last.homeId]!.name} – {world.clubs[last.awayId]!.name}</span>
            <strong>{scoreText(last)}</strong>
          </button>
        </section>
      )}

      <section className="card">
        <p className="label">Boîte de réception {unread.length > 0 && <span className="badge">{unread.length}</span>}</p>
        {career.inbox.slice(0, 3).map((m) => (
          <p key={m.id} className={m.read ? 'muted' : ''}>{m.title}</p>
        ))}
        <button className="link" onClick={() => onGoto('inbox')}>Tous les messages</button>
      </section>
    </>
  );
}

function NextMatch({ career, fixture }: { career: Career; fixture: Fixture }) {
  const { world, clubId } = career;
  const home = fixture.homeId === clubId;
  const opp = world.clubs[home ? fixture.awayId : fixture.homeId]!;
  const comp = career.season.competitions.find((c) => c.id === fixture.competitionId)!;
  const isCup = comp.kind !== 'league';
  const round = comp.kind === 'cup' ? career.season.cup.rounds[fixture.round - 1]! : comp.kind === 'playoff' ? career.season.playoff!.rounds[fixture.round - 1]! : null;
  const days = Math.round((Date.parse(fixture.date) - Date.parse(world.currentDate)) / 86_400_000);
  let oppInfo = '';
  if (!isCup) {
    const pos = standingsFor(career.season, comp.id).findIndex((r) => r.clubId === opp.id) + 1;
    oppInfo = `${ordinal(pos)} au classement`;
  } else oppInfo = world.divisions.find((d) => d.id === opp.divisionId)!.name;
  return (
    <div className="next">
      <h2>{opp.name}</h2>
      <p>{round?.neutral ? 'Terrain neutre' : home ? 'À domicile' : 'À l’extérieur'} · {oppInfo}</p>
      <p className="muted small">
        {isCup ? `${comp.name} · ${round!.name}${fixture.id.endsWith('-L1') ? ' (aller)' : fixture.id.endsWith('-L2') ? ' (retour)' : ''}` : `${comp.name} · journée ${fixture.round}`}
        {' · '}{longDate(fixture.date)}{days === 0 ? ' (aujourd’hui)' : days === 1 ? ' (demain)' : ` (dans ${days} jours)`}
      </p>
    </div>
  );
}

/* ---------- Messages ---------- */

export function InboxScreen({ career, onOpenMatch, onRead, onOpenProposal }: { career: Career; onOpenMatch: Open; onRead: (id: string | 'all') => void; onOpenProposal: (id: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="card">
      <div className="row-between">
        <h2>Boîte de réception</h2>
        <button className="link" onClick={() => onRead('all')}>Tout marquer comme lu</button>
      </div>
      <ul className="inbox">
        {career.inbox.map((m) => (
          <li key={m.id} className={m.read ? 'read' : ''}>
            <button
              className="inbox-item"
              onClick={() => {
                setOpen(open === m.id ? null : m.id);
                if (!m.read) onRead(m.id);
              }}
            >
              <span className="muted small">{shortDate(m.date)}</span>
              <span>{m.blocking ? '⚠️ ' : ''}{m.title}</span>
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

export function CalendarScreen({ career, onOpenMatch }: { career: Career; onOpenMatch: Open }) {
  const { world, clubId } = career;
  const fixtures = myFixtures(career);
  const byMonth = new Map<string, Fixture[]>();
  for (const f of fixtures) {
    const k = f.date.slice(0, 7);
    byMonth.set(k, [...(byMonth.get(k) ?? []), f]);
  }
  const cupDrawPending = career.season.cup.winnerId === null && !fixtures.some((f) => f.competitionId === career.season.cup.id && !f.result);
  return (
    <section className="card">
      <h2>Calendrier {seasonLabel(career.season.year)}</h2>
      {[...byMonth.entries()].map(([month, list]) => (
        <div key={month}>
          <h3>{monthLabel(`${month}-01`)}</h3>
          {list.map((f) => {
            const home = f.homeId === clubId;
            const opp = world.clubs[home ? f.awayId : f.homeId]!;
            const isCup = f.competitionId === career.season.cup.id;
            const isToday = f.date === world.currentDate;
            return (
              <button key={f.id} className={`fixture ${outcomeClass(career, f)} ${isToday ? 'today' : ''}`} onClick={() => f.result && onOpenMatch(f.id)}>
                <span className="fx-date">{shortDate(f.date)}</span>
                <span className="fx-teams">
                  <span className={`tag ${isCup ? 'cup' : ''}`}>{isCup ? 'Coupe' : `J${f.round}`}</span> {opp.name} <span className="muted">({home ? 'D' : 'E'})</span>
                </span>
                <strong>{scoreText(f)}</strong>
              </button>
            );
          })}
        </div>
      ))}
      {cupDrawPending && <p className="muted small">Le prochain tour de coupe sera tiré au sort dès que le tour en cours sera terminé.</p>}
      <p className="muted small">D : à domicile, E : à l’extérieur. Touchez un match joué pour voir son rapport.</p>
    </section>
  );
}

/* ---------- Classements ---------- */

export function StandingsScreen({ career, onOpenMatch }: { career: Career; onOpenMatch: Open }) {
  const leagues = career.season.competitions.filter((c) => c.kind === 'league');
  const myComp = myLeagueCompetitionId(career);
  const [tab, setTab] = useState<string>(myComp);
  return (
    <>
      <div className="segmented">
        {leagues.map((c) => (
          <button key={c.id} className={tab === c.id ? 'on' : ''} onClick={() => setTab(c.id)}>{c.divisionId}</button>
        ))}
        <button className={tab === 'cup' ? 'on' : ''} onClick={() => setTab('cup')}>Coupe</button>
        {career.season.playoff && <button className={tab === 'po' ? 'on' : ''} onClick={() => setTab('po')}>Barrages</button>}
        {career.season.europe && <button className={tab === 'europe' ? 'on' : ''} onClick={() => setTab('europe')}>Europe</button>}
      </div>
      {tab === 'europe' && career.season.europe && <EuropeView career={career} />}
      {tab === 'cup' && <CupView career={career} cup={career.season.cup} onOpenMatch={onOpenMatch} note="Matchs secs avec prolongation et tirs au but. Demi-finales en aller-retour, sans règle des buts à l’extérieur. Finale sur terrain neutre. Les équipes U23 ne participent pas." />}
      {tab === 'po' && career.season.playoff && <CupView career={career} cup={career.season.playoff} onOpenMatch={onOpenMatch} note="Les quatre meilleurs clubs éligibles derrière le champion (2e à 5e hors U23) : demi-finales et finale en aller-retour, le mieux classé reçoit au retour. Le vainqueur monte en Jupiler Pro League." />}
      {tab !== 'cup' && tab !== 'po' && tab !== 'europe' && <LeagueTable career={career} competitionId={tab} />}
    </>
  );
}

function LeagueTable({ career, competitionId }: { career: Career; competitionId: string }) {
  const comp = career.season.competitions.find((c) => c.id === competitionId)!;
  const rows = standingsFor(career.season, competitionId);
  const div = career.world.divisions.find((d) => d.id === comp.divisionId)!;
  const hasUpper = career.world.divisions.some((d) => d.level === div.level - 1);
  const hasLower = career.world.divisions.some((d) => d.level === div.level + 1);
  const eligible = rows.map((r) => r.clubId).filter((id) => !career.world.clubs[id]!.reserveOf);
  const mark = (id: string) => {
    if (!hasUpper) return '';
    const k = eligible.indexOf(id);
    return k === 0 ? 'up' : k >= 1 && k <= 4 ? 'po' : '';
  };
  return (
    <section className="card">
      <h2>{comp.name} {seasonLabel(career.season.year)}</h2>
      <table className="standings">
        <thead>
          <tr><th>#</th><th className="club">Club</th><th>J</th><th>V</th><th>N</th><th>D</th><th>Diff.</th><th>Pts</th></tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.clubId} className={`${hasLower && i >= rows.length - comp.rules.relegatedCount ? 'down' : ''} ${mark(r.clubId)} ${r.clubId === career.clubId ? 'mine' : ''}`}>
              <td>{i + 1}</td>
              <td className="club">{career.world.clubs[r.clubId]!.name}</td>
              <td>{r.played}</td><td>{r.wins}</td><td>{r.draws}</td><td>{r.losses}</td>
              <td>{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
              <td><strong>{r.points}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        {hasUpper && 'Le premier club éligible monte, les quatre suivants jouent les barrages ; les équipes U23 ne peuvent pas monter. '}
        {hasLower && `Les ${comp.rules.relegatedCount} derniers descendent. `}
        Départage : victoires, différence de buts, buts marqués, buts à l’extérieur.
      </p>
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
          {ties.length === 0 && <p className="muted small">{cup.id.startsWith('PO-') ? 'Après la dernière journée du championnat.' : 'Tirage au sort à venir.'}</p>}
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

export function ClubScreen({ career, onOpenPlayer }: { career: Career; onOpenPlayer: (id: string) => void }) {
  const { world, clubId } = career;
  const club = world.clubs[clubId]!;
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const players = club.playerIds
    .map((id) => world.players[id]!)
    .sort((a, b) => POSITION_ORDER.indexOf(a.position) - POSITION_ORDER.indexOf(b.position) || playerAbility(b) - playerAbility(a));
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
  return (
    <>
      <section className="card">
        <h2>{club.name}</h2>
        <p className="muted small">{club.city} · {club.stadiumName ? `${club.stadiumName} · ` : ''}{div.name}</p>
        {career.scenario && <p className="small"><span className="scenario">{career.scenario.label}</span> : {career.scenario.challenge}</p>}
        {career.scenario?.source && <p className="muted small">Source : {career.scenario.source}.</p>}
        <div className="kpis">
          <div><strong>{club.reputation}</strong><span>réputation /100</span></div>
          <div><strong>{thousands(club.stadiumCapacity)}</strong><span>places{club.estimated?.includes('capacity') ? ' (estimation)' : ''}</span></div>
          <div><strong>{players.length}</strong><span>joueurs</span></div>
        </div>
        <p className="muted small">La composition et les matchs relèvent de l’entraîneur. Le président agit sur l’effectif par le mercato, les contrats et le staff. Touchez un joueur pour voir son contrat.</p>
      </section>
      <section className="card">
        <h2>Effectif</h2>
        <table className="squad">
          <thead><tr><th>Poste</th><th className="club">Joueur</th><th>Âge</th><th title="Niveau sur 20">Niv.</th><th>MJ</th><th>B</th><th></th></tr></thead>
          <tbody>
            {players.map((p) => {
              const s = stats.get(p.id);
              return (
                <tr key={p.id} className="tap" onClick={() => onOpenPlayer(p.id)}>
                  <td title={POSITION_LABEL[p.position]}>{POSITION_SHORT[p.position]}</td>
                  <td className="club">{p.firstName.charAt(0)}. {p.lastName}</td>
                  <td>{ageAt(p.birthDate, world.currentDate)}</td>
                  <td>{playerAbility(p).toFixed(1)}</td>
                  <td>{s?.apps ?? 0}</td>
                  <td>{s?.goals ?? 0}</td>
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
        <p className="muted small">Niv. : niveau au poste, sur 20. MJ : matchs joués cette saison. B : buts.</p>
      </section>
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
                    <td className="club">{entry?.d ?? '–'}{h.cupWinnerId === clubId ? ' 🏆' : ''}</td>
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
        <p>Coupe : {cupRun}.</p>
        {top.length > 0 && <p>Meilleurs buteurs : {top.map(([id, g]) => `${world.players[id]!.lastName} (${g})`).join(', ')}.</p>}
      </section>
      <section className="card">
        <h2>Palmarès de la saison</h2>
        {leagues.map((c) => {
          const t = standingsFor(career.season, c.id);
          return <p key={c.id}>{c.name} : {world.clubs[t[0]!.clubId]!.name} ({t[0]!.points} pts)</p>;
        })}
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
