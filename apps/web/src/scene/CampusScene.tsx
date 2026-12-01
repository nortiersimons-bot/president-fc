/**
 * Transformation immersive · le campus en scène (docs/transformation/experience.md, niveau 1 « Lieu »).
 *
 * Une illustration isométrique dessinée en SVG à partir de l'état du moteur (sceneView) : bâtiments selon leur
 * niveau, leur usure et leurs chantiers, lumière du jour, responsables à leur poste avec leur humeur, pastille quand
 * ils attendent une réponse. Toucher un bâtiment ou une personne ouvre le niveau 2 (fiche, conversation). Après un
 * geste, ce qui a changé dans la scène est signalé (contour qui pulse, ligne « Ce qui vient de changer »).
 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { dayView, sceneView, type BuildingId, type Career, type SceneBuilding, type ScenePerson, type ScenePlayer, type SceneView, type StaffRole } from '@president-fc/engine';
import { buildingSvg, campusGround, depthOf, duskVeil, figureSvg, moodOf, skyOf, type Mood } from './art.ts';
import { artUrl, pickArt, useArtManifest } from './assets.ts';
import { artIsComplete, rasterGeometry, svgGeometry, type PlaceGeometry } from './geometry.ts';

export const MOOD_LABEL: Record<Mood, string> = { content: 'de bonne humeur', neutre: 'neutre', inquiet: 'inquiet', contrarie: 'contrarié' };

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
    if (np.relation !== op.relation) out.push({ kind: 'person', key: np.role, text: `${np.name} : relation ${op.relation} → ${np.relation}` });
    if (np.mood !== op.mood) out.push({ kind: 'person', key: np.role, text: `${np.name} : humeur ${op.mood} → ${np.mood}` });
    if (op.waiting && !np.waiting) out.push({ kind: 'person', key: np.role, text: `${np.name} n’attend plus de réponse` });
  }
  for (const op of a.players) if (!b.players.some((x) => x.id === op.id)) out.push({ kind: 'person', key: op.id, text: `${op.name} n’attend plus de réponse` });
  for (const np of b.players) if (!a.players.some((x) => x.id === np.id)) out.push({ kind: 'person', key: np.id, text: `${np.name} vient vous voir` });
  return out;
}

/** Où se tient chaque personne : devant son bâtiment, côte à côte quand ils partagent un poste. */
function placePeople(g: PlaceGeometry, people: ScenePerson[], gap = PERSON_GAP): { p: ScenePerson; x: number; y: number }[] {
  const byPost = new Map<BuildingId, ScenePerson[]>();
  for (const p of people) byPost.set(p.at, [...(byPost.get(p.at) ?? []), p]);
  const out: { p: ScenePerson; x: number; y: number }[] = [];
  for (const [at, ps] of byPost) {
    ps.forEach((p, i) => {
      // Le long de la façade avant, sur l'allée.
      const [x, y] = g.post(at, (i - (ps.length - 1) / 2) * gap);
      out.push({ p, x, y });
    });
  }
  return out.sort((a, b) => a.y - b.y);
}

const FIG_SCALE = 0.42;

/** Écarte des points (pieds des personnes) pour que leurs boîtes de largeur w et de hauteur h ne se recouvrent pas. */
function spreadApart(pts: { x: number; y: number }[], w: number, h: number, vb: { x: number; w: number }): void {
  for (let it = 0; it < 60; it++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i]!, b = pts[j]!;
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) >= w || Math.abs(dy) >= h) continue;
      const push = (w - Math.abs(dx)) / 2 + 0.01, sgn = dx >= 0 ? 1 : -1;
      a.x -= sgn * push; b.x += sgn * push; moved = true;
    }
    for (const q of pts) q.x = Math.min(vb.x + vb.w - w / 2, Math.max(vb.x + w / 2, q.x));
    if (!moved) break;
  }
}
/** Écart entre deux personnes au même poste (unités monde) : leurs zones tactiles ne se chevauchent pas. */
export const PERSON_GAP = 22;

function BuildingHotspot({ g, b, flash, onOpen, reach = 0, minHit = 0 }: { g: PlaceGeometry; b: SceneBuilding; flash: boolean; onOpen: () => void; reach?: number; minHit?: number }) {
  // Zone tactile : l'emprise au sol, prolongée vers le haut jusqu'au toit.
  const z = g.zone(b.id);
  const xs = z.map((p) => p[0]), ys = z.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // Un petit bâtiment sur un petit écran peut être caché par la personne debout devant lui : sa zone monte alors
  // au-dessus du toit pour garder au moins 44 px libres (reach = hauteur d'une personne plus 44 px).
  const cap = Math.max(0, reach - (y1 - y0));
  const cw = Math.max(x1 - x0, minHit), cx = (x0 + x1) / 2;
  const d = `M${z.map((p) => p.join(',')).join(' L')} Z` + (cap > 0 ? ` M${cx - cw / 2},${y0 - cap} h${cw} v${cap} h${-cw} Z` : '');
  const label = `${b.label}, niveau ${b.level}, état ${b.state} sur 100${b.works ? `, chantier ${Math.round(b.works.progress * 100)} %` : ''}${b.alert === 'dossier' ? ', dossier ouvert' : b.alert === 'usure' ? ', usure avancée' : ''}`;
  return (
    <g className={`cs-hot${flash ? ' cs-flash' : ''}`} role="button" tabIndex={0} aria-label={label} data-building={b.id}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <path d={d} className="cs-hit" />
      <polygon points={g.ring(b.id).map((p) => p.join(',')).join(' ')} className="cs-ring" />
    </g>
  );
}

function AlertPin({ g, b }: { g: PlaceGeometry; b: SceneBuilding }) {
  if (!b.alert && !b.works) return null;
  const [x, y] = g.top(b.id);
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

function Person({ p, x, y, colors, flash, onOpen, boost = 1, minHit = 0 }: { p: ScenePerson; x: number; y: number; colors: [string, string]; flash: boolean; onOpen: () => void; boost?: number; minHit?: number }) {
  const mood = moodOf(p.mood);
  const svg = useMemo(() => figureSvg(p.id, p.age, p.role, mood, colors), [p.id, p.age, p.role, mood, colors]);
  const k = FIG_SCALE * boost, w = 32 * k, h = 72 * k;
  const hw = Math.max(w + 8, minHit), hh = Math.max(h + 16, minHit);
  return (
    <g className={`cs-person${flash ? ' cs-flash' : ''}${p.waiting ? ' waiting' : ''}`} transform={`translate(${x - w / 2},${y - h + 1})`} role="button" tabIndex={0}
      aria-label={`${p.name}, ${p.roleLabel}, ${MOOD_LABEL[mood]}${p.waiting ? `, attend une réponse : ${p.waiting}` : ''}`} data-person={p.role}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <rect x={(w - hw) / 2} y={-4} width={hw} height={hh} className="cs-hit" />
      <ellipse cx={w / 2} cy={h - 1} rx={8} ry={3} className="cs-ring" />
      <g transform={`scale(${k})`} dangerouslySetInnerHTML={{ __html: svg }} />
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
function PlayerFigure({ p, x, y, colors, flash, onOpen, boost = 1, minHit = 0 }: { p: ScenePlayer; x: number; y: number; colors: [string, string]; flash: boolean; onOpen: () => void; boost?: number; minHit?: number }) {
  const mood = moodOf(p.mood);
  const svg = useMemo(() => figureSvg(p.id, p.age, 'player', mood, colors), [p.id, p.age, mood, colors]);
  const k = FIG_SCALE * boost, w = 32 * k, h = 72 * k;
  const hw = Math.max(w + 8, minHit), hh = Math.max(h + 16, minHit);
  return (
    <g className={`cs-person waiting${flash ? ' cs-flash' : ''}`} transform={`translate(${x - w / 2},${y - h + 1})`} role="button" tabIndex={0}
      aria-label={`${p.name}, joueur (${p.position.toLowerCase()}), ${MOOD_LABEL[mood]}, attend une réponse : ${p.waiting}`} data-player={p.id}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <rect x={(w - hw) / 2} y={-4} width={hw} height={hh} className="cs-hit" />
      <ellipse cx={w / 2} cy={h - 1} rx={8} ry={3} className="cs-ring" />
      <g transform={`scale(${k})`} dangerouslySetInnerHTML={{ __html: svg }} />
      <circle cx={w - 1} cy={2} r={2.6} className={`cs-mood m-${mood}`} />
      <g className="cs-bubble" transform={`translate(${w / 2},${-6})`}>
        <path d="M-6 -11 h12 a3 3 0 0 1 3 3 v5 a3 3 0 0 1 -3 3 h-4 l-2 3 l-2 -3 h-4 a3 3 0 0 1 -3 -3 v-5 a3 3 0 0 1 3 -3z" />
        <text y={-3.6} textAnchor="middle">…</text>
      </g>
    </g>
  );
}

/** Écran étroit (téléphone en portrait) : choisit l'illustration au format portrait quand elle existe. */
export function useNarrow(): boolean {
  const q = '(max-width: 600px)';
  const [n, setN] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return;
    const m = matchMedia(q), on = () => setN(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return n;
}

export function CampusScene({ career, onBuilding, onPerson, onPlayer }: {
  career: Career;
  onBuilding: (id: BuildingId) => void;
  onPerson: (role: StaffRole) => void;
  onPlayer: (id: string) => void;
}) {
  const view = sceneView(career);
  const uid = useId().replace(/:/g, '');
  const sig = JSON.stringify([view.buildings.map((b) => [b.level, b.state, b.works?.kind, b.alert]), view.people.map((p) => [p.id, p.mood, p.relation, p.waiting, p.present]), view.players.map((p) => [p.id, p.mood])]);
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

  /*
   * Caméra : vue d'ensemble par défaut (tout le campus tient dans la largeur, même à 320 px), zoom ×2 ou ×3 à la
   * demande, déplacement au doigt ou à la souris quand on est zoomé. Les zones tactiles gardent 44 px à l'écran.
   */
  // Illustration générée si elle existe pour ce moment et ce format d'écran, dessin SVG sinon.
  const manifest = useArtManifest();
  const matchEve = view.light === 'soir' && dayView(career).identity.kind === 'match';
  const narrow = useNarrow();
  const g = useMemo<PlaceGeometry>(() => {
    // L'image du soir a ses projecteurs allumés : réservée aux soirs de match à domicile ; sinon, la journée assombrie.
    const e = pickArt(manifest, 'campus', view.light === 'soir' && !matchEve ? 'journee' : view.light, narrow);
    return e && artIsComplete(e) ? rasterGeometry(e, artUrl(e.src)) : svgGeometry;
  }, [manifest, view.light, narrow, matchEve]);
  const vb0 = g.vb;
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState<[number, number]>([vb0.x + vb0.w / 2, vb0.y + vb0.h / 2]);
  // Quand l'illustration change (chargement, rotation de l'écran, moment de la journée), on revient à la vue d'ensemble.
  useEffect(() => { setZoom(1); setCenter([vb0.x + vb0.w / 2, vb0.y + vb0.h / 2]); }, [g]); // eslint-disable-line react-hooks/exhaustive-deps
  const svgRef = useRef<SVGSVGElement>(null);
  const [pxPerUnit, setPx] = useState(1);
  useEffect(() => {
    const el = svgRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // L'illustration garde ses proportions : en paysage, c'est la hauteur (68 % de l'écran) qui la limite.
    const measure = () => setPx(Math.min(el.clientWidth / (vb0.w / zoom), el.clientHeight > 0 ? el.clientHeight / (vb0.h / zoom) : Infinity));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [zoom, vb0.w, vb0.h]);
  const camW = vb0.w / zoom, camH = vb0.h / zoom;
  const clampC = ([x, y]: [number, number]): [number, number] => [
    Math.min(vb0.x + vb0.w - camW / 2, Math.max(vb0.x + camW / 2, x)),
    Math.min(vb0.y + vb0.h - camH / 2, Math.max(vb0.y + camH / 2, y)),
  ];
  const [cx, cy] = clampC(center);
  const cam = { x: cx - camW / 2, y: cy - camH / 2, w: camW, h: camH };
  const zoomTo = (z: number, at?: [number, number]) => { setZoom(z); if (at) setCenter(at); else if (z === 1) setCenter([vb0.x + vb0.w / 2, vb0.y + vb0.h / 2]); };
  // Glisser pour se déplacer ; un glissé n'ouvre rien.
  const drag = useRef<{ x: number; y: number; c: [number, number]; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const onDown = (e: React.PointerEvent) => { if (zoom > 1) drag.current = { x: e.clientX, y: e.clientY, c: [cx, cy], moved: false }; dragged.current = false; };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 8) return;
    d.moved = true; dragged.current = true;
    setCenter(clampC([d.c[0] - dx / pxPerUnit, d.c[1] - dy / pxPerUnit]));
  };
  const onUp = () => { drag.current = null; };
  const guard = (fn: () => void) => () => { if (dragged.current) { dragged.current = false; return; } fn(); };
  /** En vue d'ensemble sur un petit écran, les personnes sont un peu agrandies pour rester lisibles. */
  const figBoost = Math.min(1.5, Math.max(1, 1 / Math.pow(pxPerUnit, 0.6)));
  const minHit = 44 / pxPerUnit;

  const [s1, s2] = skyOf(view.light);
  const ground = useMemo(() => campusGround(view.light), [view.light]);
  const art = useMemo(
    () => [...view.buildings].sort((a, b) => depthOf(a.id) - depthOf(b.id)).map((b) => buildingSvg({ id: b.id, level: b.level, state: b.state, works: b.works }, view.colors, view.light)).join('') + duskVeil(view.light),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sig, view.light, view.colors[0], view.colors[1]],
  );
  const flashB = new Set(changes.filter((c) => c.kind === 'building').map((c) => c.key));
  const flashP = new Set(changes.filter((c) => c.kind === 'person').map((c) => c.key));
  // Deux personnes au même poste restent séparées d'au moins 46 px à l'écran : leurs zones ne se chevauchent pas.
  const gap = Math.max(PERSON_GAP, 46 / pxPerUnit);
  // Seules les personnes présentes à ce moment de la journée sont sur le campus.
  const people = placePeople(g, view.people.filter((p) => p.present), gap);
  const waiting = view.people.filter((p) => p.waiting).length + view.players.length;
  const players = view.players.map((p, i) => { const [x, y] = g.pitch(i * gap); return { p, x, y }; });
  // Sur un petit écran, deux personnes de postes voisins peuvent se recouvrir : on les écarte à l'horizontale
  // jusqu'à ce que leurs zones tactiles (44 px) ne se touchent plus.
  spreadApart([...people, ...players], 46 / pxPerUnit, (Math.max(72 * FIG_SCALE * figBoost + 16, minHit)) + 2 / pxPerUnit, vb0);
  const vb = vb0;
  // Plusieurs personnes concernées par un même dossier : le sujet n'est écrit qu'une fois dans la liste.
  const firstOn = new Map<number, string>();
  for (const p of view.people) if (p.dossierId != null && !firstOn.has(p.dossierId)) firstOn.set(p.dossierId, p.id);
  return (
    <section className={`cs light-${view.light}`} aria-labelledby={`${uid}-h`} data-testid="campus-scene">
      <header className="cs-head">
        <h2 id={`${uid}-h`}>Le campus <small>· {view.partLabel.toLowerCase()}</small></h2>
          <div className="cs-zoom" role="group" aria-label="Zoom du campus">
          <button type="button" onClick={() => zoomTo(Math.min(3, zoom + 1))} disabled={zoom >= 3} aria-label="Zoomer">+</button>
          <button type="button" onClick={() => zoomTo(Math.max(1, zoom - 1))} disabled={zoom <= 1} aria-label="Dézoomer">−</button>
          {zoom > 1 && <button type="button" className="cs-zoom-all" onClick={() => zoomTo(1)}>Vue d’ensemble</button>}
        </div>
        <span className="cs-sub">{waiting ? `${waiting} personne${waiting > 1 ? 's' : ''} vous attend${waiting > 1 ? 'ent' : ''}` : 'Personne ne vous attend'}</span>
      </header>
      <div className={`cs-stage${zoom > 1 ? ' zoomed' : ''}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={onUp}>
        <svg ref={svgRef} className="cs-svg" data-art-mode={g.image ? 'image' : 'svg'} viewBox={`${cam.x} ${cam.y} ${cam.w} ${cam.h}`} role="group" aria-label={`Vue du campus de ${view.clubName}${zoom > 1 ? `, zoom ×${zoom}` : ', vue d’ensemble'}`} data-zoom={zoom}>
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={s1} /><stop offset="1" stopColor={s2} /></linearGradient>
          </defs>
          <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={`url(#${uid}-sky)`} />
          {g.image
            ? <g aria-hidden="true">
                <image href={g.image.href} x={0} y={0} width={g.image.w} height={g.image.h} preserveAspectRatio="none" data-art={g.image.key} />
                {/* Soir sans illustration du soir : la même image, assombrie. */}
                {view.light === 'soir' && !g.image.key.includes('-soir-') && <rect x={0} y={0} width={g.image.w} height={g.image.h} fill="#141c3a" opacity="0.42" />}
              </g>
            : <g aria-hidden="true" dangerouslySetInnerHTML={{ __html: ground + art }} />}
          {view.buildings.map((b) => <BuildingHotspot key={b.id} g={g} b={b} reach={72 * FIG_SCALE * figBoost + 48 / pxPerUnit} minHit={minHit} flash={flashB.has(b.id)} onOpen={guard(() => onBuilding(b.id))} />)}
          {view.buildings.map((b) => <AlertPin key={b.id} g={g} b={b} />)}
          {players.map(({ p, x, y }) => <PlayerFigure key={p.id} p={p} x={x} y={y} colors={view.colors} flash={flashP.has(p.id)} boost={figBoost} minHit={minHit} onOpen={guard(() => onPlayer(p.id))} />)}
          {people.map(({ p, x, y }) => <Person key={p.id} p={p} x={x} y={y} colors={view.colors} flash={flashP.has(p.role)} boost={figBoost} minHit={minHit} onOpen={guard(() => onPerson(p.role))} />)}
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
          <li key={p.id} className={p.present ? '' : 'absent'}>
            <button onClick={() => onPerson(p.role)} data-person-card={p.role} data-present={p.present ? '1' : '0'} className={`${p.waiting ? 'waiting' : ''}${flashP.has(p.role) ? ' cs-flash' : ''}`}>
              <svg viewBox="4 2 24 30" className="cs-face" aria-hidden="true" dangerouslySetInnerHTML={{ __html: figureSvg(p.id, p.age, p.role, moodOf(p.mood), view.colors) }} />
              <span>
                <strong>{p.name}</strong>
                <small>{p.roleLabel} · {p.present ? p.doing : `absent, ${p.where}`}</small>
                {p.waiting && (firstOn.get(p.dossierId ?? -1) ?? p.id) !== p.id
                  ? <em className="also">Même dossier que {view.people.find((q) => q.id === firstOn.get(p.dossierId!))?.name}</em>
                  : p.waiting && <em>Attend : {p.waiting}</em>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
