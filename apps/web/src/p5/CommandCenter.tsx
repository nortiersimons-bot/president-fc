/**
 * Phase 5 · Centre de commandement (accueil). Deux directions artistiques sur les mêmes données :
 * A « Soir de match » (codes de la diffusion TV) et B « Salle du conseil » (jeu de stratégie, plan du club).
 * Tout ce qui est affiché vient de l'état réel de la partie ; rien n'est inventé pour la mise en scène.
 */
import { Suspense, lazy, useMemo, useState, type ReactNode } from 'react';
import {
  DAY_PART_LABEL,
  boardOf,
  bookingsOf,
  clubValuation,
  competitionName,
  imageOf,
  isDerby,
  isOwnerMode,
  meetingRequests,
  myFixtures,
  myLeagueCompetitionId,
  myLeaguePosition,
  myNextFixture,
  pendingDilemmas,
  slotsLeft,
  standingsFor,
  weeklySlots,
  type Career,
  type Fixture,
  type PostMatchOption,
  agentViews,
  currentMeeting,
  type AgentKind,
  presidentDossiers, ambitionOfPerson, ambitionView, firstSteps, dismissFirstSteps } from '@president-fc/engine';
import { SimDossierSheet } from './SimDossier.tsx';
import { CampusScene } from '../scene/CampusScene.tsx';
import { DayStrip } from '../scene/DayStrip.tsx';
import { OfficeScene } from '../scene/OfficeScene.tsx';
import type { OfficeBriefingLine, OfficeVisitor } from '@president-fc/engine';
/** Prototype de mesure (ADR scène) : chargé seulement avec ?scene=phaser. */
const PhaserCampus = lazy(() => import('../scene/PhaserCampus.tsx'));
const usePhaser = typeof location !== 'undefined' && new URLSearchParams(location.search).get('scene') === 'phaser';
import { BuildingSceneSheet, ConversationSheet, PlayerConversationSheet } from '../scene/SceneSheets.tsx';
import type { BuildingId, StaffRole } from '@president-fc/engine';
import { JournalPanel } from './Journal.tsx';
import { Badge, Count, Form, Icon, Sparkline, cashSeries, compactEuros, lastResults } from '../ui.tsx';
import { longDate, ordinal, shortDate } from '../format.ts';
import { PostMatchReaction } from '../postMatchScreens.tsx';
import { Avatar, faceOf } from './Avatar.tsx';
import type { PlaceId, SectionId } from './places.tsx';
import type { UiMode } from './flag.ts';

type Level = 'ok' | 'watch' | 'alert';
type Advance = { kind: 'day' } | { kind: 'next-match' } | { kind: 'date'; date: string };

const DAY = 86_400_000;
const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY);
const inDays = (n: number) => (n <= 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `J-${n}`);
const weekday = (d: string) => new Intl.DateTimeFormat('fr-BE', { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`)).replace('.', '');

interface Signal { id: string; label: string; value: string; sub: string; level: Level; place: PlaceId; section: SectionId; meter?: number; spark?: number[] }

function useSignals(career: Career): Signal[] {
  const { world, clubId } = career;
  const f = world.finance[clubId]!;
  const series = useMemo(() => cashSeries(career, 60), [career, world.currentDate]);
  const delta30 = series.length > 30 ? series[series.length - 1]! - series[series.length - 31]! : 0;
  const board = boardOf(career);
  const position = myLeaguePosition(career);
  const table = standingsFor(career.season, myLeagueCompetitionId(career));
  const played = table.find((r) => r.clubId === clubId)?.played ?? 0;
  const objective = board.objective.position;
  const squad = Object.values(world.players).filter((p) => p.clubId === clubId);
  const morale = squad.length ? Math.round(squad.reduce((s, p) => s + p.morale, 0) / squad.length) : 0;
  const injured = squad.filter((p) => p.injuryDays > 0).length;
  const img = imageOf(career);
  const sponsors = Math.round(img.sponsors);
  const supporters = Math.round((img.groups.ultras + img.groups.official + img.groups.subscribers) / 3);
  const owner = isOwnerMode(career);
  const val = owner ? clubValuation(career) : null;
  const lvl = (v: number, ok: number, watch: number): Level => (v >= ok ? 'ok' : v >= watch ? 'watch' : 'alert');
  return [
    {
      id: 'sport', label: 'Sport', place: 'monde', section: 'standings',
      value: played ? ordinal(position) : '–', sub: `objectif ${ordinal(objective)} max`,
      level: !played ? 'ok' : position <= objective ? 'ok' : position <= objective + 2 ? 'watch' : 'alert',
    },
    {
      id: 'cash', label: 'Trésorerie', place: 'finances', section: 'finances',
      value: compactEuros(f.cash / 100), sub: `${delta30 >= 0 ? '+' : ''}${compactEuros(delta30)} sur 30 j`,
      level: f.cash < 0 ? 'alert' : delta30 < 0 ? 'watch' : 'ok', spark: series.slice(-31),
    },
    owner && val
      ? { id: 'gov', label: 'Valeur du club', place: 'propriete', section: 'owner', value: compactEuros(val.equity.mid), sub: `fourchette ${compactEuros(val.equity.low)} à ${compactEuros(val.equity.high)}`, level: val.equity.mid > 0 ? 'ok' : 'alert' }
      : { id: 'gov', label: 'Confiance de l’actionnaire', place: 'propriete', section: 'owner', value: `${board.confidence}`, sub: '/100', level: lvl(board.confidence, 70, 45), meter: board.confidence },
    { id: 'room', label: 'Vestiaire', place: 'sport', section: 'squad', value: `${morale}`, sub: `moral moyen${injured ? ` · ${injured} blessé${injured > 1 ? 's' : ''}` : ''}`, level: lvl(morale, 60, 45), meter: morale },
    { id: 'fans', label: 'Supporters', place: 'vie', section: 'image', value: `${supporters}`, sub: `public ${Math.round(img.public)} · ultras ${Math.round(img.groups.ultras)}`, level: lvl(Math.min(supporters, img.groups.ultras + 10), 55, 40), meter: supporters },
    { id: 'partners', label: 'Partenaires', place: 'vie', section: 'image', value: `${sponsors}`, sub: 'image auprès des sponsors', level: lvl(sponsors, 55, 40), meter: sponsors },
  ];
}

interface Dossier { id: string; tag: string; hot?: boolean; title: string; who: string; due?: string; open: () => void }

function NextMatchStakes({ career, fx }: { career: Career; fx: Fixture }) {
  const { world, clubId } = career;
  const home = fx.homeId === clubId;
  const opp = world.clubs[home ? fx.awayId : fx.homeId]!;
  const table = standingsFor(career.season, myLeagueCompetitionId(career));
  const comp = career.season.competitions.find((c) => c.id === fx.competitionId);
  const isLeague = comp?.kind === 'league';
  const me = table.find((r) => r.clubId === clubId);
  const them = table.find((r) => r.clubId === opp.id);
  const obj = boardOf(career).objective.position;
  const atObj = table[obj - 1];
  const stakes: string[] = [];
  if (isDerby(clubId, opp.id)) stakes.push('Derby');
  if (!isLeague) stakes.push(competitionName(career, fx.competitionId));
  if (isLeague && me && them && me.played) stakes.push(`Adversaire ${ordinal(table.indexOf(them) + 1)} (${them.points} pts)`);
  if (isLeague && me && atObj && me.played && atObj.clubId !== clubId) {
    const gap = me.points - atObj.points;
    stakes.push(gap >= 0 ? `Objectif tenu (+${gap} pts sur la ${ordinal(obj)} place)` : `${-gap} pt${gap < -1 ? 's' : ''} de retard sur l’objectif`);
  }
  return (
    <ul className="p5-stakes">
      {stakes.map((s) => <li key={s}>{s}</li>)}
      <li><Form results={lastResults(career, clubId)} small /> <span className="muted-c">nous</span></li>
      <li><Form results={lastResults(career, opp.id)} small /> <span className="muted-c">{opp.shortName}</span></li>
    </ul>
  );
}

function Fixture2({ career, fx, big }: { career: Career; fx: Fixture; big?: boolean }) {
  const { world, currentDate } = { world: career.world, currentDate: career.world.currentDate };
  const h = world.clubs[fx.homeId]!, a = world.clubs[fx.awayId]!;
  const n = daysBetween(currentDate, fx.date);
  return (
    <div className={`p5-fixture ${big ? 'big' : ''}`} data-testid="p5-next-match">
      <span className="p5-fx-comp">{competitionName(career, fx.competitionId)}</span>
      <div className="p5-fx-row">
        <span className="p5-fx-team"><Badge club={h} size={big ? 44 : 30} /><b>{h.shortName}</b></span>
        <span className="p5-fx-mid"><strong>{inDays(n)}</strong><small>{weekday(fx.date)} {shortDate(fx.date)}</small></span>
        <span className="p5-fx-team"><Badge club={a} size={big ? 44 : 30} /><b>{a.shortName}</b></span>
      </div>
    </div>
  );
}


export function StadiumScene({ colors }: { colors: [string, string] }) {
  // A · Silhouette de tribunes et de pylônes d'éclairage, aux couleurs du club (illustration originale).
  return (
    <svg className="p5-scene" viewBox="0 0 400 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="p5sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={colors[0]} stopOpacity="0.55" /><stop offset="1" stopColor={colors[0]} stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="400" height="120" fill="url(#p5sky)" />
      {[40, 360].map((x) => (
        <g key={x} className="p5-pylon"><path d={`M${x} 120V30`} /><rect x={x - 14} y={20} width="28" height="12" rx="2" /><g className="p5-beam"><path d={`M${x - 12} 32 ${x - 70} 120h40Z`} /><path d={`M${x + 12} 32 ${x + 70} 120h-40Z`} /></g></g>
      ))}
      <path d="M0 120V82q100-26 200-26t200 26v38Z" className="p5-stand" />
      <path d="M30 120V94q85-20 170-20t170 20v26Z" className="p5-stand-2" style={{ fill: colors[0] }} />
      <path d="M0 120h400v-8H0Z" className="p5-pitchline" />
    </svg>
  );
}

export function CommandCenter(props: {
  career: Career;
  mode: Exclude<UiMode, 'classic'>;
  onAdvance: (m: Advance) => void;
  onGo: (place: PlaceId, section?: SectionId) => void;
  onOpenProposal: (id: string) => void;
  onOpenMatch: (fixtureId: string) => void;
  onOpenStaff: (id: string) => void;
  onOpenPlayer: (id: string) => void;
  onOpenAgent: (id: AgentKind) => void;
  onOpenBoardroom: () => void;
  onReact: (fixtureId: string, optionId: PostMatchOption['id']) => string | undefined;
  /** Rendu détaillé des dilemmes et des propositions (composant existant). */
  decisions: ReactNode;
  /** Exécute une action sur la partie, puis rafraîchit et sauvegarde. */
  onAct: (fn: (c: Career) => string) => void;
}) {
  const { career, mode, onGo } = props;
  const { world, clubId } = career;
  const club = world.clubs[clubId]!;
  const div = world.divisions.find((d) => d.id === club.divisionId)!;
  const signals = useSignals(career);
  const next = career.phase === 'season' ? myNextFixture(career) : undefined;
  const today = world.currentDate;
  const [picker, setPicker] = useState(false);
  const [date, setDate] = useState('');
  const [simOpen, setSimOpen] = useState<number | null>(null);
  // Lot C : on arrive dans le bureau ; le campus est un lieu parmi d'autres, vu par la fenêtre.
  const [view, setView] = useState<'bureau' | 'campus'>('bureau');
  const [scene, setScene] = useState<{ kind: 'person'; role: StaffRole } | { kind: 'building'; id: BuildingId } | { kind: 'player'; id: string } | null>(null);

  // Dossiers : ce qui attend réellement une décision du président.
  const proposals = career.proposals.filter((p) => p.status === 'pending');
  const dilemmas = pendingDilemmas(career);
  const requests = career.phase === 'season' ? meetingRequests(career).filter((r) => r.status === 'pending') : [];
  const meeting = currentMeeting(career);
  const simDossiers = presidentDossiers(career);
  const dossiers: Dossier[] = [
    ...simDossiers.map((d) => ({ id: `sim-${d.id}`, tag: 'Dossier', hot: true, title: d.title, who: `${d.actors.length} avis divergent${d.actors.length > 1 ? 's' : ''} · sinon ${d.actors.find((a) => a.role)?.who ? 'tranché par le responsable' : 'le staff tranche'}`, due: d.deadline, open: () => setSimOpen(d.id) })),
    ...(meeting ? [{ id: meeting.id, tag: 'Direction', hot: meeting.status === 'open', title: `Réunion de direction : ${meeting.items.length} sujet${meeting.items.length > 1 ? 's' : ''}`, who: meeting.status === 'open' ? 'convoquée par le DG' : 'en cours', due: meeting.deadline, open: props.onOpenBoardroom }] : []),
    ...proposals.map((p) => ({ id: p.id, tag: p.kind === 'player-shortlist' ? 'Recrutement' : p.reserved ? 'Domaine réservé' : 'Dossier', hot: true, title: p.title, who: p.fromRole ? `préparé par ${p.fromRole}` : 'à votre initiative', open: () => props.onOpenProposal(p.id) })),
    ...requests.slice(0, 4).map((r) => ({ id: r.id, tag: 'Rendez-vous', title: r.title, who: r.from, ...(r.deadline ? { due: r.deadline } : {}), open: () => onGo('bureau', 'agenda') })),
  ];
  const hidden = Math.max(0, requests.length - 4);


  // Ensuite : les 14 prochains jours (matchs, rendez-vous pris, échéances de décisions).
  const horizon = addDays(today, 14);
  const items: { date: string; label: string; kind: 'match' | 'meet' | 'due'; open?: () => void }[] = [];
  for (const f of myFixtures(career).filter((x) => !x.result && x.date >= today && x.date <= horizon)) {
    const home = f.homeId === clubId;
    items.push({ date: f.date, kind: 'match', label: `${home ? 'Dom.' : 'Ext.'} ${world.clubs[home ? f.awayId : f.homeId]!.name}` });
  }
  for (const b of bookingsOf(career).filter((x) => x.date >= today && x.date <= horizon)) items.push({ date: b.date, kind: 'meet', label: `${b.label} (${DAY_PART_LABEL[b.part]})`, open: () => onGo('bureau', 'agenda') });
  for (const d of dilemmas) items.push({ date: d.expires, kind: 'due', label: `Limite : ${d.title}` });
  for (const d of simDossiers) items.push({ date: d.deadline, kind: 'due', label: `Échéance : ${d.title}`, open: () => setSimOpen(d.id) });
  items.sort((a, b) => a.date.localeCompare(b.date));

  const left = slotsLeft(career), slots = weeklySlots(career);
  const weekLater = addDays(today, 7);
  const position = myLeaguePosition(career);
  const played = standingsFor(career.season, myLeagueCompetitionId(career)).find((r) => r.clubId === clubId)?.played ?? 0;

  const openVisitor = (v: OfficeVisitor) => {
    if (v.kind === 'meeting') props.onOpenBoardroom();
    else if (v.kind === 'player' && v.playerId) setScene({ kind: 'player', id: v.playerId });
    else if (v.role) setScene({ kind: 'person', role: v.role });
  };
  const openBriefing = (b: OfficeBriefingLine) => {
    if (b.target === 'dossier' && b.dossierId !== undefined) return setSimOpen(b.dossierId);
    const map: Record<string, [PlaceId, SectionId]> = {
      standings: ['monde', 'standings'], 'club:finances': ['finances', 'finances'], 'club:owner': ['propriete', 'owner'], 'club:territory': ['vie', 'territory'],
      'club:squad': ['sport', 'squad'], 'club:image': ['vie', 'image'], 'club:press': ['vie', 'press'], 'club:wealth': ['propriete', 'wealth'],
    };
    const to = b.target ? map[b.target] : undefined;
    if (to) onGo(to[0], to[1]);
  };

  const hero = (
    <section className="p5-hero b" data-testid="p5-hero">
      <div className="p5-hero-id">
        <Badge club={club} size={52} />
        <div>
          <span className="p5-kicker">{club.city} · {club.stadiumName ?? 'stade du club'} · {club.stadiumCapacity.toLocaleString('fr-BE')} places</span>
          <h1 className="p5-club-name">{club.name}</h1>
          <span className="p5-kicker">{longDate(today)} · {div.name}{played ? ` · ${ordinal(position)}` : ''}</span>
        </div>
      </div>
    </section>
  );

  return (
    <div className={`p5-cc da-${mode}`} data-testid="home">
      {hero}
      {career.phase === 'season' && <DayStrip career={career} onAct={props.onAct} onNextDay={() => props.onAdvance({ kind: 'day' })} />}
      <div className="of-tabs" role="tablist" aria-label="Lieu affiché">
        <button role="tab" aria-selected={view === 'bureau'} className={view === 'bureau' ? 'on' : ''} onClick={() => setView('bureau')} data-testid="tab-bureau">Bureau</button>
        <button role="tab" aria-selected={view === 'campus'} className={view === 'campus' ? 'on' : ''} onClick={() => setView('campus')} data-testid="tab-campus">Campus</button>
      </div>
      {view === 'bureau' ? (
        <OfficeScene
          career={career}
          colors={(club.colors ?? ['#1f6f43', '#ffffff']) as [string, string]}
          onVisitor={openVisitor}
          onPile={() => document.getElementById('p5-desk-h')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          onCampus={() => setView('campus')}
          onBoardroom={props.onOpenBoardroom}
          onScreen={() => onGo('monde', 'calendar')}
          onBriefing={openBriefing}
        />
      ) : (
        <>
      {usePhaser ? (
        <Suspense fallback={<section className="cs" data-testid="campus-loading">Chargement du campus…</section>}>
          <PhaserCampus career={career} onBuilding={(id) => setScene({ kind: 'building', id })} onPerson={(role) => setScene({ kind: 'person', role })} />
        </Suspense>
      ) : <CampusScene career={career} onBuilding={(id) => setScene({ kind: 'building', id })} onPerson={(role) => setScene({ kind: 'person', role })} onPlayer={(id) => setScene({ kind: 'player', id })} />}
        </>
      )}

      <section className="p5-now" aria-label="Maintenant">
        <div className="p5-now-k">
          <span className="p5-label">Maintenant</span>
          <strong>{dossiers.length + dilemmas.length === 0 ? 'Rien n’attend votre signature' : `${dossiers.length + hidden + dilemmas.length} dossier${dossiers.length + hidden + dilemmas.length > 1 ? 's' : ''} sur votre bureau`}</strong>
          <span className="small muted-c">Agenda : {left}/{slots} créneau{slots > 1 ? 'x' : ''} libre{left > 1 ? 's' : ''} cette semaine</span>
        </div>
        {career.phase === 'season' && (
          <div className="p5-advance" data-testid="p5-advance">
            <button className="secondary" onClick={() => props.onAdvance({ kind: 'day' })}><Icon name="step" size={16} />Jour</button>
            <button className="secondary" onClick={() => props.onAdvance({ kind: 'date', date: weekLater })}><Icon name="week" size={16} />Semaine</button>
            <button className="primary" onClick={() => props.onAdvance({ kind: 'next-match' })}><Icon name="play" size={16} />Jusqu’au match</button>
            {picker ? (
              <span className="p5-date">
                <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} aria-label="Date cible" />
                <button className="secondary" disabled={!date || date <= today} onClick={() => props.onAdvance({ kind: 'date', date })}>Aller</button>
              </span>
            ) : <button className="link small" onClick={() => setPicker(true)}>Choisir une date…</button>}
          </div>
        )}
        {career.phase === 'season-end' && <button className="primary" onClick={() => onGo('bureau', 'home')}>Le bilan de la saison vous attend</button>}
      </section>

      <div className="p5-col c1">
      <FirstStepsCard career={career} onGo={onGo} onAct={props.onAct} />
      <section className="p5-desk" aria-labelledby="p5-desk-h">
        <h2 id="p5-desk-h" className="p5-h"><Icon name="briefcase" size={16} />Sur votre bureau</h2>
        <PostMatchReaction career={career} onReact={props.onReact} />
        {dossiers.length + dilemmas.length === 0 ? <p className="small muted-c">Aucun dossier en attente. Le staff gère les affaires courantes dans le cadre de ses mandats.</p> : (
          <ul className="p5-dossiers">
            {dossiers.map((d) => (
              <li key={d.id}>
                <button onClick={d.open} className={d.hot ? 'hot' : ''}>
                  <span className="p5-d-t"><span className="p5-tag">{d.tag}</span><strong>{d.title}</strong><small>{d.who}</small></span>
                  {d.due && <span className={`p5-due ${daysBetween(today, d.due) <= 1 ? 'soon' : ''}`}>{inDays(daysBetween(today, d.due))}</span>}
                  <Icon name="chevron" size={16} />
                </button>
              </li>
            ))}
            {hidden > 0 && <li><button onClick={() => onGo('bureau', 'agenda')}><span className="p5-d-t"><span className="p5-tag">Agenda</span><strong>{hidden} autre{hidden > 1 ? 's' : ''} demande{hidden > 1 ? 's' : ''} de rendez-vous</strong></span><Icon name="chevron" size={16} /></button></li>}
          </ul>
        )}
        <div id="p5-decisions">{props.decisions}</div>
      </section>

      </div>
      <div className="p5-col c2">
      <section className="p5-signals" aria-labelledby="p5-sig-h">
        <h2 id="p5-sig-h" className="p5-h"><Icon name="chart" size={16} />État du club</h2>
        <div className="p5-sig-grid">
          {signals.map((s) => (
            <button key={s.id} className={`p5-sig lv-${s.level}`} onClick={() => onGo(s.place, s.section)} data-signal={s.id}>
              <span className="p5-sig-k">{s.label}</span>
              <span className="p5-sig-v">{s.value}{s.meter !== undefined && <small>/100</small>}</span>
              {s.spark ? <Sparkline values={s.spark} width={120} height={22} /> : s.meter !== undefined ? <span className="p5-bar"><i style={{ width: `${Math.max(2, Math.min(100, s.meter))}%` }} /></span> : null}
              <span className="p5-sig-s">{s.sub}</span>
              <span className="sr-only">{s.level === 'ok' ? 'bon' : s.level === 'watch' ? 'à surveiller' : 'alerte'}</span>
            </button>
          ))}
        </div>
      </section>

      {next && (
        <section className="p5-match" aria-labelledby="p5-match-h">
          <h2 id="p5-match-h" className="p5-h"><Icon name="ball" size={16} />Prochain match</h2>
          <Fixture2 career={career} fx={next} />
          <NextMatchStakes career={career} fx={next} />
        </section>
      )}

      <section className="p5-people" aria-labelledby="p5-people-h">
        <h2 id="p5-people-h" className="p5-h"><Icon name="users" size={16} />Votre entourage</h2>
        <ul className="p5-people-list">
          {agentViews(career).map((a) => (
            <li key={a.id}>
              <button onClick={() => props.onOpenAgent(a.id)} data-agent={a.id}>
                <Avatar kind={a.kind} colors={club.colors} mood={a.trust} label={a.name} {...faceOf(career, a.refId)} />
                <span><strong>{a.name}</strong><small>{a.role}</small><small className="p5-rel">confiance {a.trust}/100</small>{a.refId && ambitionOfPerson(career, a.refId) && <small className="p5-wants" data-testid="agent-wants">veut : {ambitionView(career, ambitionOfPerson(career, a.refId)!).wants.toLowerCase()} · {ambitionView(career, ambitionOfPerson(career, a.refId)!).stepLabel.toLowerCase()}</small>}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      </div>
      <div className="p5-col c3">
      <JournalPanel career={career} onOpenDossier={setSimOpen} onAct={props.onAct} limit={4} />
      <section className="p5-next" aria-labelledby="p5-next-h">
        <h2 id="p5-next-h" className="p5-h"><Icon name="calendar" size={16} />Les 14 prochains jours</h2>
        {items.length === 0 ? <p className="small muted-c">Rien de prévu.</p> : (
          <ol className="p5-timeline">
            {items.map((it, i) => (
              <li key={i} className={`k-${it.kind}`}>
                <span className="p5-tl-d"><b>{weekday(it.date)}</b> {shortDate(it.date)}</span>
                {it.open ? <button className="linkish" onClick={it.open}>{it.label}</button> : <span>{it.label}</span>}
              </li>
            ))}
          </ol>
        )}
        <button className="link small" onClick={() => onGo('monde', 'calendar')}>Tout le calendrier</button>
      </section>
      </div>
      {scene?.kind === 'person' && simOpen === null && <ConversationSheet career={career} role={scene.role} onClose={() => setScene(null)} onAct={props.onAct} onOpenDossier={setSimOpen} onPerson={(role) => setScene({ kind: 'person', role })} />}
      {scene?.kind === 'player' && simOpen === null && <PlayerConversationSheet career={career} playerId={scene.id} onClose={() => setScene(null)} onOpenDossier={setSimOpen} onPerson={(role) => setScene({ kind: 'person', role })} />}
      {scene?.kind === 'building' && simOpen === null && <BuildingSceneSheet career={career} id={scene.id} onClose={() => setScene(null)} onPerson={(role) => setScene({ kind: 'person', role })} onOpenDossier={setSimOpen} onMore={() => { setScene(null); onGo('vie', 'campus'); }} />}
      {simOpen !== null && <SimDossierSheet career={career} id={simOpen} onClose={() => setSimOpen(null)} onAct={(fn) => { props.onAct(fn); }} />}
    </div>
  );
}


/** Lot H : premiers pas d'une nouvelle partie, cochés d'après ce que le moteur a enregistré. */
function FirstStepsCard({ career, onGo, onAct }: { career: Career; onGo: (place: PlaceId, section?: SectionId) => void; onAct: (fn: (c: Career) => string) => void }) {
  const v = firstSteps(career);
  if (!v) return null;
  return (
    <section className="p5-first" aria-labelledby="p5-first-h" data-testid="first-steps">
      <h2 id="p5-first-h" className="p5-h"><Icon name="step" size={16} />Premiers pas <small>{v.done}/{v.total}</small></h2>
      {v.finished ? <p className="small">Vous avez fait le tour de la boucle : la journée, les gens, l’agenda, les décisions, le match. La suite vous appartient.</p> : <p className="small muted-c">Cinq gestes pour prendre vos marques. Ils se cochent quand vous les faites vraiment.</p>}
      <ol className="p5-first-list">
        {v.steps.map((st) => (
          <li key={st.id} className={st.done ? 'done' : ''} data-step={st.id}>
            <span className="p5-first-mark" aria-hidden="true">{st.done ? '✓' : '○'}</span>
            <span className="p5-first-t"><strong>{st.label}</strong>{!st.done && <small>{st.how}</small>}<span className="sr-only">{st.done ? ' (fait)' : ' (à faire)'}</span></span>
            {!st.done && <button className="secondary small" onClick={() => onGo(st.go.place as PlaceId, st.go.section as SectionId)}>Y aller</button>}
          </li>
        ))}
      </ol>
      <button className="link small" onClick={() => onAct(dismissFirstSteps)}>{v.finished ? 'Fermer' : 'Masquer ces conseils'}</button>
    </section>
  );
}
