/**
 * Transformation immersive · le campus en scène (docs/transformation/experience.md, niveau 1 « Lieu »).
 *
 * Une illustration isométrique dessinée en SVG à partir de l'état du moteur (sceneView) : bâtiments selon leur
 * niveau, leur usure et leurs chantiers, lumière du jour, responsables à leur poste avec leur humeur, pastille quand
 * ils attendent une réponse. Toucher un bâtiment ou une personne ouvre le niveau 2 (fiche, conversation). Après un
 * geste, ce qui a changé dans la scène est signalé (contour qui pulse, ligne « Ce qui vient de changer »).
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { sceneView, type BuildingId, type Career, type SceneBuilding, type ScenePerson, type ScenePlayer, type SceneView, type StaffRole } from '@president-fc/engine';
import {
  CAMPUS_VIEWBOX, buildingAnchor, buildingSvg, campusGround, depthOf, duskVeil, figureSvg, iso, LOTS, moodOf, skyOf, type Mood,
} from './art.ts';

export const MOOD_LABEL: Record<Mood, string> = { content: 'de bonne humeur', neutre: 'neutre', inquiet: 'inquiet', contrarie: 'contrarié' };
const LIGHT_LABEL = { matin: 'matin', journee: 'journée', soir: 'soir de match' } as const;

/** Ce qui a changé entre deux vues : sert au signal visuel et à la phrase lue par les lecteurs d'écran. */
export interface SceneChange { kind: 'building' | 'person'; key: string; text: string }

function diff(a: SceneView, b: SceneView): SceneChange[] {
  const out: SceneChange[] = [];
  for (const nb of b.buildings) {
    const ob = a.buildings.find((x) => x.id === nb.id);
    if (!ob) continue;
    if (!ob.works && nb.works) out.push({ kind: 'building', key: nb.id, text: `Chantier lancé : ${nb.label.toLowerCase()}` });
    else if (ob.works && !nb.works) out.push({ kind: 'building', key: nb.id, text: `Chantier terminé : ${nb.label.toLowerCase()}` });
    if (nb.level !== ob.level) out.push({ kind: 'building', key: nb.id, text: `${nb.label} : niveau ${ob.level} → ${nb.level}` });
    if (ob.alert && !nb.alert) out.push({ kind: 'building', key: nb.id, text: `${nb.label} : plus d’alerte` });
    if (!ob.alert && nb.alert === 'dossier') out.push({ kind: 'building', key: nb.id, text: `${nb.label} : un dossier est ouvert` });
  }
  for (const np of b.people) {
    const op = a.people.find((x) => x.id === np.id);
    if (!op) { out.push({ kind: 'person', key: np.role, text: `${np.name} arrive (${np.roleLabel.toLowerCase()})` }); continue; }
    if (np.mood !== op.mood) out.push({ kind: 'person', key: np.role, text: `${np.name} : relation ${op.mood} → ${np.mood}` });
    if (op.waiting && !np.waiting) out.push({ kind: 'person', key: np.role, text: `${np.name} n’attend plus de réponse` });
  }
  for (const op of a.players) if (!b.players.some((x) => x.id === op.id)) out.push({ kind: 'person', key: op.id, text: `${op.name} n’attend plus de réponse` });
  for (const np of b.players) if (!a.players.some((x) => x.id === np.id)) out.push({ kind: 'person', key: np.id, text: `${np.name} vient vous voir` });
  return out;
}

/** Où se tient chaque personne : devant son bâtiment, côte à côte quand ils partagent un poste. */
function placePeople(people: ScenePerson[]): { p: ScenePerson; x: number; y: number }[] {
  const byPost = new Map<BuildingId, ScenePerson[]>();
  for (const p of people) byPost.set(p.at, [...(byPost.get(p.at) ?? []), p]);
  const out: { p: ScenePerson; x: number; y: number }[] = [];
  for (const [at, ps] of byPost) {
    const L = LOTS[at];
    ps.forEach((p, i) => {
      // Le long de la façade avant, sur l'allée.
      const [x, y] = iso(L.x + L.w * 0.55 + (i - (ps.length - 1) / 2) * PERSON_GAP, L.y + L.d + 8);
      out.push({ p, x, y });
    });
  }
  return out.sort((a, b) => a.y - b.y);
}

const FIG_SCALE = 0.42;
/** Écart entre deux personnes au même poste (unités monde) : leurs zones tactiles ne se chevauchent pas. */
export const PERSON_GAP = 22;

function BuildingHotspot({ b, flash, onOpen }: { b: SceneBuilding; flash: boolean; onOpen: () => void }) {
  const L = LOTS[b.id];
  const h = buildingAnchor(b.id).top;
  // Zone tactile : l'emprise au sol, prolongée vers le haut jusqu'au toit.
  const f = [iso(L.x, L.y), iso(L.x + L.w, L.y), iso(L.x + L.w, L.y + L.d), iso(L.x, L.y + L.d)];
  const top = Math.min(...f.map((p) => p[1]), h[1]) - 6;
  const pts = [[f[0]![0], top], [f[1]![0], top], f[1]!, f[2]!, f[3]!, f[0]!].map((p) => p.join(',')).join(' ');
  const label = `${b.label}, niveau ${b.level}, état ${b.state} sur 100${b.works ? `, chantier ${Math.round(b.works.progress * 100)} %` : ''}${b.alert === 'dossier' ? ', dossier ouvert' : b.alert === 'usure' ? ', usure avancée' : ''}`;
  return (
    <g className={`cs-hot${flash ? ' cs-flash' : ''}`} role="button" tabIndex={0} aria-label={label} data-building={b.id}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <polygon points={pts} className="cs-hit" />
      <polygon points={f.map((p) => p.join(',')).join(' ')} className="cs-ring" />
    </g>
  );
}

function AlertPin({ b }: { b: SceneBuilding }) {
  if (!b.alert && !b.works) return null;
  const [x, y] = buildingAnchor(b.id).top;
  if (b.works && !b.alert) {
    const pct = Math.round(b.works.progress * 100);
    return (
      <g className="cs-pin works" transform={`translate(${x},${y - 8})`} aria-hidden="true">
        <rect x={-15} y={-8} width={30} height={12} rx={6} />
        <text y={1.5} textAnchor="middle">{pct} %</text>
      </g>
    );
  }
  return (
    <g className={`cs-pin ${b.alert}`} transform={`translate(${x},${y - 10})`} aria-hidden="true">
      <path d="M0 9 L-5 2 A7 7 0 1 1 5 2 Z" />
      <text y={0.5} textAnchor="middle">{b.alert === 'dossier' ? '!' : '⚒'}</text>
    </g>
  );
}

function Person({ p, x, y, colors, flash, onOpen }: { p: ScenePerson; x: number; y: number; colors: [string, string]; flash: boolean; onOpen: () => void }) {
  const mood = moodOf(p.mood);
  const svg = useMemo(() => figureSvg(p.id, p.age, p.role, mood, colors), [p.id, p.age, p.role, mood, colors]);
  const w = 32 * FIG_SCALE, h = 72 * FIG_SCALE;
  return (
    <g className={`cs-person${flash ? ' cs-flash' : ''}${p.waiting ? ' waiting' : ''}`} transform={`translate(${x - w / 2},${y - h + 1})`} role="button" tabIndex={0}
      aria-label={`${p.name}, ${p.roleLabel}, ${MOOD_LABEL[mood]}${p.waiting ? `, attend une réponse : ${p.waiting}` : ''}`} data-person={p.role}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <rect x={-4} y={-12} width={w + 8} height={h + 16} className="cs-hit" />
      <ellipse cx={w / 2} cy={h - 1} rx={8} ry={3} className="cs-ring" />
      <g transform={`scale(${FIG_SCALE})`} dangerouslySetInnerHTML={{ __html: svg }} />
      <circle cx={w - 1} cy={2} r={2.6} className={`cs-mood m-${mood}`} />
      {p.waiting && (
        <g className="cs-bubble" transform={`translate(${w / 2},${-6})`}>
          <path d="M-6 -11 h12 a3 3 0 0 1 3 3 v5 a3 3 0 0 1 -3 3 h-4 l-2 3 l-2 -3 h-4 a3 3 0 0 1 -3 -3 v-5 a3 3 0 0 1 3 -3z" />
          <text y={-3.6} textAnchor="middle">…</text>
        </g>
      )}
    </g>
  );
}

/** Un joueur qui attend, debout au bord du terrain d'entraînement. */
function PlayerFigure({ p, x, y, colors, flash, onOpen }: { p: ScenePlayer; x: number; y: number; colors: [string, string]; flash: boolean; onOpen: () => void }) {
  const mood = moodOf(p.mood);
  const svg = useMemo(() => figureSvg(p.id, p.age, 'player', mood, colors), [p.id, p.age, mood, colors]);
  const w = 32 * FIG_SCALE, h = 72 * FIG_SCALE;
  return (
    <g className={`cs-person waiting${flash ? ' cs-flash' : ''}`} transform={`translate(${x - w / 2},${y - h + 1})`} role="button" tabIndex={0}
      aria-label={`${p.name}, joueur (${p.position.toLowerCase()}), ${MOOD_LABEL[mood]}, attend une réponse : ${p.waiting}`} data-player={p.id}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <rect x={-4} y={-12} width={w + 8} height={h + 16} className="cs-hit" />
      <ellipse cx={w / 2} cy={h - 1} rx={8} ry={3} className="cs-ring" />
      <g transform={`scale(${FIG_SCALE})`} dangerouslySetInnerHTML={{ __html: svg }} />
      <circle cx={w - 1} cy={2} r={2.6} className={`cs-mood m-${mood}`} />
      <g className="cs-bubble" transform={`translate(${w / 2},${-6})`}>
        <path d="M-6 -11 h12 a3 3 0 0 1 3 3 v5 a3 3 0 0 1 -3 3 h-4 l-2 3 l-2 -3 h-4 a3 3 0 0 1 -3 -3 v-5 a3 3 0 0 1 3 -3z" />
        <text y={-3.6} textAnchor="middle">…</text>
      </g>
    </g>
  );
}

export function CampusScene({ career, onBuilding, onPerson, onPlayer }: {
  career: Career;
  onBuilding: (id: BuildingId) => void;
  onPerson: (role: StaffRole) => void;
  onPlayer: (id: string) => void;
}) {
  const view = sceneView(career);
  const uid = useId().replace(/:/g, '');
  const sig = JSON.stringify([view.buildings.map((b) => [b.level, b.state, b.works?.kind, b.alert]), view.people.map((p) => [p.id, p.mood, p.waiting]), view.players.map((p) => [p.id, p.mood])]);
  const prev = useRef<SceneView | null>(null);
  const [changes, setChanges] = useState<SceneChange[]>([]);
  useEffect(() => {
    if (prev.current) {
      const d = diff(prev.current, view);
      if (d.length) setChanges(d);
    }
    prev.current = view;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  useEffect(() => {
    if (!changes.length) return;
    const t = setTimeout(() => setChanges([]), 6000);
    return () => clearTimeout(t);
  }, [changes]);

  const scroller = useRef<HTMLDivElement>(null);
  /** Sur un écran étroit, la scène défile : on amène sous les yeux ce qui compte (un changement, sinon une alerte). */
  const focusOn = (id: BuildingId | undefined, smooth: boolean) => {
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const x = id ? buildingAnchor(id).top[0] : CAMPUS_VIEWBOX.x + CAMPUS_VIEWBOX.w * 0.52;
    const left = ((x - CAMPUS_VIEWBOX.x) / CAMPUS_VIEWBOX.w) * el.scrollWidth - el.clientWidth / 2;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo?.({ left, behavior: smooth && !reduce ? 'smooth' : 'auto' });
  };
  useEffect(() => { focusOn(view.buildings.find((b) => b.alert === 'dossier')?.id ?? view.players[0]?.at, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const b = changes.find((c) => c.kind === 'building');
    if (b) focusOn(b.key as BuildingId, true);
  }, [changes]); // eslint-disable-line react-hooks/exhaustive-deps

  const [s1, s2] = skyOf(view.light);
  const ground = useMemo(() => campusGround(view.light), [view.light]);
  const art = useMemo(
    () => [...view.buildings].sort((a, b) => depthOf(a.id) - depthOf(b.id)).map((b) => buildingSvg({ id: b.id, level: b.level, state: b.state, works: b.works }, view.colors, view.light)).join('') + duskVeil(view.light),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sig, view.light, view.colors[0], view.colors[1]],
  );
  const flashB = new Set(changes.filter((c) => c.kind === 'building').map((c) => c.key));
  const flashP = new Set(changes.filter((c) => c.kind === 'person').map((c) => c.key));
  const people = placePeople(view.people);
  const waiting = view.people.filter((p) => p.waiting).length + view.players.length;
  const L = LOTS.entrainement;
  const players = view.players.map((p, i) => { const [x, y] = iso(L.x + 26 + i * PERSON_GAP, L.y + L.d - 34); return { p, x, y }; });
  const vb = CAMPUS_VIEWBOX;
  return (
    <section className={`cs light-${view.light}`} aria-labelledby={`${uid}-h`} data-testid="campus-scene">
      <header className="cs-head">
        <h2 id={`${uid}-h`}>Le campus <small>· {LIGHT_LABEL[view.light]}</small></h2>
        <span className="cs-sub">{waiting ? `${waiting} personne${waiting > 1 ? 's' : ''} vous attend${waiting > 1 ? 'ent' : ''}` : 'Personne ne vous attend'}</span>
      </header>
      <div className="cs-scroll" ref={scroller}>
        <svg className="cs-svg" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} role="group" aria-label={`Vue du campus de ${view.clubName}`}>
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s1} /><stop offset="1" stopColor={s2} /></linearGradient>
          </defs>
          <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={`url(#${uid}-sky)`} />
          <g aria-hidden="true" dangerouslySetInnerHTML={{ __html: ground + art }} />
          {view.buildings.map((b) => <BuildingHotspot key={b.id} b={b} flash={flashB.has(b.id)} onOpen={() => onBuilding(b.id)} />)}
          {view.buildings.map((b) => <AlertPin key={b.id} b={b} />)}
          {players.map(({ p, x, y }) => <PlayerFigure key={p.id} p={p} x={x} y={y} colors={view.colors} flash={flashP.has(p.id)} onOpen={() => onPlayer(p.id)} />)}
          {people.map(({ p, x, y }) => <Person key={p.id} p={p} x={x} y={y} colors={view.colors} flash={flashP.has(p.role)} onOpen={() => onPerson(p.role)} />)}
        </svg>
      </div>
      <p className="cs-changes" aria-live="polite" data-testid="scene-changes">
        {changes.length > 0 && <><b>Ce qui vient de changer</b> {changes.map((c) => c.text).join(' · ')}</>}
      </p>
      <ul className="cs-people" aria-label="Qui est là">
        {view.players.map((p) => (
          <li key={p.id}>
            <button onClick={() => onPlayer(p.id)} data-player-card={p.id} className={`waiting${flashP.has(p.id) ? ' cs-flash' : ''}`}>
              <svg viewBox="4 2 24 30" className="cs-face" aria-hidden="true" dangerouslySetInnerHTML={{ __html: figureSvg(p.id, p.age, 'player', moodOf(p.mood), view.colors) }} />
              <span>
                <strong>{p.name}</strong>
                <small>Joueur, {p.position.toLowerCase()}, {p.age} ans · moral {p.mood}</small>
                <em>Attend : {p.waiting}</em>
              </span>
            </button>
          </li>
        ))}
        {view.people.map((p) => (
          <li key={p.id}>
            <button onClick={() => onPerson(p.role)} data-person-card={p.role} className={`${p.waiting ? 'waiting' : ''}${flashP.has(p.role) ? ' cs-flash' : ''}`}>
              <svg viewBox="4 2 24 30" className="cs-face" aria-hidden="true" dangerouslySetInnerHTML={{ __html: figureSvg(p.id, p.age, p.role, moodOf(p.mood), view.colors) }} />
              <span>
                <strong>{p.name}</strong>
                <small>{p.roleLabel} · {MOOD_LABEL[moodOf(p.mood)]} ({p.mood})</small>
                {p.waiting && <em>Attend : {p.waiting}</em>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
