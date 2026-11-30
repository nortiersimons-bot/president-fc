/**
 * Phase 5 · Centre de commandement (accueil). Deux directions artistiques sur les mêmes données :
 * A « Soir de match » (codes de la diffusion TV) et B « Salle du conseil » (jeu de stratégie, plan du club).
 * Tout ce qui est affiché vient de l'état réel de la partie ; rien n'est inventé pour la mise en scène.
 */
import { useMemo, useState, type ReactNode } from 'react';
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
  playerAbility,
  slotsLeft,
  staffOf,
  standingsFor,
  weeklySlots,
  type Career,
  type Fixture,
  type PostMatchOption,
  type StaffRole,
} from '@president-fc/engine';
import { Badge, Count, Form, Icon, Sparkline, cashSeries, compactEuros, lastResults } from '../ui.tsx';
import { POSITION_SHORT, longDate, ordinal, shortDate } from '../format.ts';
import { PostMatchReaction } from '../postMatchScreens.tsx';
import { Avatar } from './Avatar.tsx';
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

/** B · Plan du club : chaque bâtiment est un lieu, avec l'état de son signal. Sert de navigation. */
function ClubMap({ signals, onGo, colors }: { signals: Signal[]; onGo: (p: PlaceId, s?: SectionId) => void; colors: [string, string] }) {
  const lv = (ids: string[]): Level => {
    const ls = signals.filter((s) => ids.includes(s.id)).map((s) => s.level);
    return ls.includes('alert') ? 'alert' : ls.includes('watch') ? 'watch' : 'ok';
  };
  const B = ({ x, y, w, d, h, label, place, ids, roof }: { x: number; y: number; w: number; d: number; h: number; label: string; place: PlaceId; ids: string[]; roof?: string }) => {
    // Bloc isométrique : face gauche, face droite, toit.
    const cx = 0.866;
    const p = (px: number, py: number) => `${px},${py}`;
    const top = [p(x, y - h), p(x + w * cx, y - h - w / 2), p(x + w * cx + d * cx, y - h - w / 2 + d / 2), p(x + d * cx, y - h + d / 2)].join(' ');
    const left = [p(x, y - h), p(x + d * cx, y - h + d / 2), p(x + d * cx, y + d / 2), p(x, y)].join(' ');
    const right = [p(x + d * cx, y - h + d / 2), p(x + w * cx + d * cx, y - h - w / 2 + d / 2), p(x + w * cx + d * cx, y - w / 2 + d / 2), p(x + d * cx, y + d / 2)].join(' ');
    const l = lv(ids);
    const tx = x + (w * cx + d * cx) / 2, ty = y - h - w / 4 + d / 4;
    return (
      <g className={`p5-bld lv-${l}`} role="button" tabIndex={0} aria-label={`${label} : ${l === 'ok' ? 'rien à signaler' : l === 'watch' ? 'à surveiller' : 'alerte'}`}
        onClick={() => onGo(place)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onGo(place); } }}>
        <polygon points={left} className="f-l" />
        <polygon points={right} className="f-r" />
        <polygon points={top} className="f-t" style={roof ? { fill: roof } : undefined} />
        <circle cx={tx} cy={ty - 14} r="5" className="p5-bld-dot" />
        <text x={tx} y={ty - 24} textAnchor="middle" className="p5-bld-label">{label}</text>
      </g>
    );
  };
  return (
    <svg className="p5-map" viewBox="34 46 296 150" role="group" aria-label="Plan du club : touchez un bâtiment pour y entrer">
      <polygon points="20,120 180,28 340,120 180,212" className="p5-ground" />
      {/* Terrain d'entraînement : pelouse rayée */}
      <polygon points="40,128 92,98 132,121 80,151" className="p5-turf" />
      <B x={150} y={128} w={70} d={56} h={26} label="Stade" place="vie" ids={['fans', 'partners']} roof={colors[0]} />
      <B x={56} y={104} w={40} d={30} h={16} label="Sport" place="sport" ids={['room']} />
      <B x={244} y={150} w={34} d={30} h={34} label="Direction" place="propriete" ids={['gov']} />
      <B x={196} y={176} w={30} d={24} h={18} label="Finances" place="finances" ids={['cash']} />
      <B x={102} y={160} w={30} d={22} h={14} label="Recrutement" place="mercato" ids={[]} />
    </svg>
  );
}

function StadiumScene({ colors }: { colors: [string, string] }) {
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
  onReact: (fixtureId: string, optionId: PostMatchOption['id']) => string | undefined;
  /** Rendu détaillé des dilemmes et des propositions (composant existant). */
  decisions: ReactNode;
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

  // Dossiers : ce qui attend réellement une décision du président.
  const proposals = career.proposals.filter((p) => p.status === 'pending');
  const dilemmas = pendingDilemmas(career);
  const requests = career.phase === 'season' ? meetingRequests(career).filter((r) => r.status === 'pending') : [];
  const dossiers: Dossier[] = [
    ...proposals.map((p) => ({ id: p.id, tag: p.reserved ? 'Domaine réservé' : 'Dossier', hot: true, title: p.title, who: p.fromRole ? `préparé par ${p.fromRole}` : 'à votre initiative', open: () => props.onOpenProposal(p.id) })),
    ...requests.slice(0, 4).map((r) => ({ id: r.id, tag: 'Rendez-vous', title: r.title, who: r.from, ...(r.deadline ? { due: r.deadline } : {}), open: () => onGo('bureau', 'agenda') })),
  ];
  const hidden = Math.max(0, requests.length - 4);

  // Personnages : le noyau qui entoure le président.
  const roles: [StaffRole, string][] = [['DS', 'Directeur sportif'], ['COACH', 'Entraîneur'], ['DAF', 'Directeur financier'], ['COM', 'Directeur commercial']];
  const staff = roles.map(([r, label]) => ({ s: staffOf(career, r), label })).filter((x) => x.s);
  const squad = Object.values(world.players).filter((p) => p.clubId === clubId);
  const star = [...squad].sort((a, b) => playerAbility(b) - playerAbility(a))[0];
  const board = boardOf(career);

  // Ensuite : les 14 prochains jours (matchs, rendez-vous pris, échéances de décisions).
  const horizon = addDays(today, 14);
  const items: { date: string; label: string; kind: 'match' | 'meet' | 'due'; open?: () => void }[] = [];
  for (const f of myFixtures(career).filter((x) => !x.result && x.date >= today && x.date <= horizon)) {
    const home = f.homeId === clubId;
    items.push({ date: f.date, kind: 'match', label: `${home ? 'Dom.' : 'Ext.'} ${world.clubs[home ? f.awayId : f.homeId]!.name}` });
  }
  for (const b of bookingsOf(career).filter((x) => x.date >= today && x.date <= horizon)) items.push({ date: b.date, kind: 'meet', label: `${b.label} (${DAY_PART_LABEL[b.part]})`, open: () => onGo('bureau', 'agenda') });
  for (const d of dilemmas) items.push({ date: d.expires, kind: 'due', label: `Limite : ${d.title}` });
  items.sort((a, b) => a.date.localeCompare(b.date));

  const left = slotsLeft(career), slots = weeklySlots(career);
  const weekLater = addDays(today, 7);
  const position = myLeaguePosition(career);
  const played = standingsFor(career.season, myLeagueCompetitionId(career)).find((r) => r.clubId === clubId)?.played ?? 0;

  const hero = mode === 'a' ? (
    <section className="p5-hero a" data-testid="p5-hero">
      <StadiumScene colors={club.colors} />
      <div className="p5-hero-id">
        <Badge club={club} size={64} />
        <div>
          <span className="p5-kicker">{div.name} · {club.city}</span>
          <h1 className="p5-club-name">{club.name}</h1>
          <span className="p5-kicker">{longDate(today)}</span>
        </div>
        <div className="p5-hero-pos" aria-label={`Classement : ${played ? ordinal(position) : 'pas encore joué'}`}>
          <strong>{played ? position : '–'}</strong><small>{played ? (position === 1 ? 'er' : 'e') : ''}/{div.clubIds.length}</small>
        </div>
      </div>
      {next && <Fixture2 career={career} fx={next} big />}
    </section>
  ) : (
    <section className="p5-hero b" data-testid="p5-hero">
      <div className="p5-hero-id">
        <Badge club={club} size={52} />
        <div>
          <span className="p5-kicker">{club.city} · {club.stadiumName ?? 'stade du club'} · {club.stadiumCapacity.toLocaleString('fr-BE')} places</span>
          <h1 className="p5-club-name">{club.name}</h1>
          <span className="p5-kicker">{longDate(today)} · {div.name}{played ? ` · ${ordinal(position)}` : ''}</span>
        </div>
      </div>
      <ClubMap signals={signals} onGo={onGo} colors={club.colors} />
    </section>
  );

  return (
    <div className={`p5-cc da-${mode}`} data-testid="home">
      {hero}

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

      {next && mode === 'b' && (
        <section className="p5-match" aria-labelledby="p5-match-h">
          <h2 id="p5-match-h" className="p5-h"><Icon name="ball" size={16} />Prochain match</h2>
          <Fixture2 career={career} fx={next} />
          <NextMatchStakes career={career} fx={next} />
        </section>
      )}
      {next && mode === 'a' && (
        <section className="p5-match" aria-labelledby="p5-match-h">
          <h2 id="p5-match-h" className="p5-h"><Icon name="ball" size={16} />Enjeux du prochain match</h2>
          <NextMatchStakes career={career} fx={next} />
        </section>
      )}

      <section className="p5-people" aria-labelledby="p5-people-h">
        <h2 id="p5-people-h" className="p5-h"><Icon name="users" size={16} />Votre entourage</h2>
        <ul className="p5-people-list">
          {staff.map(({ s, label }) => (
            <li key={s!.id}>
              <button onClick={() => props.onOpenStaff(s!.id)}>
                <Avatar kind="staff" colors={club.colors} mood={Math.round(s!.relation)} label={`${s!.firstName} ${s!.lastName}`} />
                <span><strong>{s!.firstName[0]}. {s!.lastName}</strong><small>{label}</small><small className="p5-rel">relation {Math.round(s!.relation)}/100</small></span>
              </button>
            </li>
          ))}
          {!isOwnerMode(career) && (
            <li>
              <button onClick={() => onGo('propriete', 'owner')}>
                <Avatar kind="owner" colors={club.colors} mood={board.confidence} label="Actionnaire de référence" />
                <span><strong>L’actionnaire</strong><small>de référence</small><small className="p5-rel">confiance {board.confidence}/100</small></span>
              </button>
            </li>
          )}
          {star && (
            <li>
              <button onClick={() => props.onOpenPlayer(star.id)}>
                <Avatar kind="player" colors={club.colors} mood={Math.round(star.morale)} label={`${star.firstName} ${star.lastName}`} />
                <span><strong>{star.firstName[0]}. {star.lastName}</strong><small>meilleur joueur · {POSITION_SHORT[star.position]}</small><small className="p5-rel">moral {Math.round(star.morale)}/100</small></span>
              </button>
            </li>
          )}
        </ul>
      </section>

      </div>
      <div className="p5-col c3">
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
    </div>
  );
}

