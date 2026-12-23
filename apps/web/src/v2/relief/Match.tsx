/** Le décor du match en direct : le stade de l'hôte, les vraies actions du résultat et la caméra. */
import { useEffect, useRef, type ReactNode } from 'react';
import { aspectVoisin, matchDuSoir, matchHuisClos, niveau, portraitOf, revuesVideo, stadeLoue, type PlaceMatch, TRIBUNES_DEPART, type MatchJoue, type Partie } from '@president-fc/engine';
import { animationsReduites } from '../reglages.ts';
import type { MondeClub } from './club.ts';
import { drapDuJour, empreinte, etatClub, graineDe, placesDessinees, type EtatClub } from './etat.ts';
import type { ActionMatch, JoueurMatch, MatchRelief, PlanMatch } from './match.ts';
import type { Rig, V3, Vue } from './kit.ts';
import { Scene } from './Relief.tsx';

export type Camera = 'ballon' | 'stade' | PlaceMatch;
const DEHORS: Camera[] = ['stade', 'loge', 'hote'];

/** Le stade de l'hôte : le nôtre tel qu'il est, celui d'un adversaire à l'allure de son niveau. */
function stadeHote(p: Partie, m: MatchJoue, sombre = false): EtatClub {
  const e = etatClub(p), heure = matchDuSoir(p, m) ? 20.7 : sombre ? 18 : 14.2;
  // Un grand match de coupe se joue parfois dans un stade loué.
  const loue = m.homeId === p.clubId ? stadeLoue(p, m.awayId, m.date) : null;
  if (loue) return { ...stadeDe(p, loue.club!, heure, loue.capacite), couleurs: e.couleurs };
  return m.homeId === p.clubId ? { ...e, match: true, entrainement: false, heure, drap: drapDuJour(p, m.date) } : stadeDe(p, m.homeId, heure);
}
/** Le stade d'un autre club, à l'allure de son niveau, ou à sa vraie taille quand on la connaît. */
export function stadeDe(p: Partie, id: string, heure: number, capacite?: number): EtatClub {
  const e = etatClub(p), c = p.pyramid.clubs[id]!, l = Object.values(p.pyramid.series).find((s) => s.clubIds.includes(id))?.level ?? niveau(p);
  // Un voisin qui bâtit se voit quand on se déplace chez lui, un club à l'abandon aussi.
  const v = l > 2 ? aspectVoisin(p, id) : null, n = l <= 2 ? 2 : v ? (v.n >= 5 ? 2 : v.n >= 2 ? 1 : 0) : 0, etat = v?.quoi === 'friche' ? 25 : v?.quoi ? 92 : 70;
  const [assises, debout] = capacite ? [capacite * .55, capacite * .45] : [[14000, 2500], [14000, 2500], [6500, 1500], [1500, 1200], [600, 900], [350, 700], [200, 450], [120, 300], [60, 220], [0, 160]][l] ?? [0, 160];
  return {
    ...e, graine: graineDe(id), couleurs: [...c.colors] as [string, string], village: l > 2, assises: placesDessinees(assises!), debout: placesDessinees(debout!),
    inst: { terrain: { niveau: l <= 2 ? 1 : n, etat }, eclairage: { niveau: n, etat }, vestiaires: { niveau: n, etat }, tribune: { niveau: assises! >= 500 || (v?.quoi === 'tribune' && v.n >= 3) ? 2 : assises ? 1 : 0, etat }, buvette: { niveau: n, etat } },
    drap: null, propre: [], fanions: false, crue: false, bornes: 0, banc: null, chantiers: [], equipements: [], panneaux: [], nomTribune: null, nomBuvette: null, match: true, entrainement: false, remplissage: .5, affluence: 200, heure, nomClub: '', decor: { jeux: false, terrasse: null, fresque: null, tribunes: TRIBUNES_DEPART }, fete: null,
  };
}

/** Ce que le relief rejoue : les tirs et les buts du résultat, avec leur vrai tireur et leur minute. */
function planDuMatch(p: Partie, m: MatchJoue, base: Record<string, [number, number][]>, kit: { home: [string, string]; away: [string, string] }): PlanMatch {
  const r = m.result, cotes = ['home', 'away'] as const;
  const places = cotes.map((c) => (base[r.lineups[c].formation] ?? base['4-4-2']!).map(([px, py]) => [-47 + (94 - py) * .9, (px - 50) * .6] as [number, number])) as PlanMatch['places'];
  // Un remplaçant prend la place de celui qui sort.
  const rang = new Map<string, number>();
  cotes.forEach((c, k) => r.lineups[c].starters.forEach((s, i) => rang.set(s.playerId, k * 11 + i)));
  for (const e of r.events) if (e.type === 'sub' && rang.has(e.offId)) rang.set(e.onId, rang.get(e.offId)!);
  const joueurs = cotes.map((c) => r.lineups[c].starters.map((s): JoueurMatch => { const t = portraitOf(`${p.seed}:${s.playerId}`, { kind: 'player' }); return { nom: p.players[s.playerId]?.lastName ?? '', peau: t.skin, cheveux: t.hairColor }; })) as PlanMatch['joueurs'];
  const actions: ActionMatch[] = [];
  const revues = revuesVideo(p, m), annule = (e: { minute: number; type: string }) => e.type === 'shot' && revues.some((x) => x.annule && x.minute === e.minute);
  const faire = (e: (typeof r.events)[number]): ActionMatch | null => {
    if (e.type !== 'goal' && e.type !== 'shot') return null;
    const camp = e.side === 'home' ? 0 : 1, passeur = e.type === 'goal' && e.assistId ? rang.get(e.assistId) : undefined;
    return { m: e.minute, camp, issue: e.type === 'goal' ? 'but' : annule(e) ? 'annule' : e.onTarget ? 'arret' : e.xg >= .3 && e.minute % 3 === 0 ? 'poteau' : 'dehors', tireur: rang.get(e.playerId) ?? camp * 11 + 9, ...(passeur !== undefined ? { passeur } : {}) };
  };
  for (const e of r.events) if (e.type === 'goal') actions.push(faire(e)!);
  // Les autres tirs quand ils ont la place de se jouer, les plus dangereux d'abord.
  for (const e of [...r.events].flatMap((x) => (x.type === 'shot' ? [x] : [])).sort((a, b) => Number(annule(b)) - Number(annule(a)) || b.xg - a.xg)) if (actions.every((a) => Math.abs(a.m - e.minute) >= 3)) actions.push(faire(e)!);
  actions.sort((a, b) => a.m - b.m);
  const sorties = r.events.flatMap((e) => (e.type === 'red' && rang.has(e.playerId) ? [{ m: e.minute, i: rang.get(e.playerId)! }] : []));
  return { actions, places, tenues: [kit.home, kit.away], joueurs, pression: r.pressure?.length ? r.pressure : [.5], sorties };
}

function Perdu({ fait, children }: { fait: () => void; children: ReactNode }) { useEffect(() => { fait(); }, []); return <>{children}</>; }

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const F_OEIL = 58;
/** La caméra tient à une place et regarde un point : on en déduit l'angle et la largeur de vue. */
function depuis([x, y, z]: V3, [tx, ty, tz]: V3, aspect: number): Vue {
  const dx = x - tx, dy = y - ty, dz = z - tz, d = Math.hypot(dx, dy, dz), w = 2 * d * Math.tan((F_OEIL * Math.PI) / 360) * aspect;
  return { t: [tx, ty, tz], az: Math.atan2(dx, dz), el: Math.asin(dy / d), p: w, l: w, f: F_OEIL };
}
const auTerrain = ([x, , z]: V3): V3 => [Math.max(-22, Math.min(30, x * .5)), 1.2, z * .1];
const placeDe = (c: Camera): PlaceMatch | null => (c === 'ballon' || c === 'stade' ? null : c);

export function MatchEnRelief({ p, m, base, kit, minute, camera, prise, perdu, marge, sombre }: { /** On joue sous les projecteurs. */ sombre?: boolean;
  p: Partie; m: MatchJoue; base: Record<string, [number, number][]>; kit: { home: [string, string]; away: [string, string] };
  minute: () => number; camera: Camera; prise: { current: MatchRelief | null }; perdu: () => void; marge: () => [number, number];
}) {
  const e = useRef<EtatClub | null>(null); e.current ??= stadeHote(p, m, sombre);
  const etat = e.current, monde = useRef<MondeClub | null>(null), lance = useRef<unknown>(null), nom = useRef<HTMLSpanElement>(null), cam = useRef(camera);
  cam.current = camera;
  useEffect(() => () => {
    const w = monde.current; prise.current = null;
    if (w) { w.match.arreter(); w.jourDeMatch(false); w.ouvrir(false); w.asseoir(null); w.remplir(0); }
  }, []);
  const suivre = (w: MondeClub) => (rig: Rig, dt: number) => {
    const place = placeDe(cam.current);
    if (rig.vole || cam.current === 'stade' || animationsReduites()) return;
    const f = w.match.fete, b = w.match.ballon;
    if (place) {
      // Le regard suit le ballon, avec un temps de retard, sans jamais quitter sa place.
      const q = Math.min(1, dt * 2.4), o = w.places[place], v = depuis(o, [lerp(rig.t.x, f ? f.cote * 42 : b.x, q), lerp(rig.t.y, 1.2, q), lerp(rig.t.z, f ? 14 : b.z, q)], rig.cam.aspect);
      rig.t.set(...v.t); rig.az = v.az; rig.el = v.el; rig.w = v.p; return;
    }
    const k = Math.min(1, dt * 1.8), v = w.vues.match!, but = w.vues.but!;
    rig.t.x = lerp(rig.t.x, f ? f.cote * 38 : Math.max(-34, Math.min(34, b.x)), k); rig.t.z = lerp(rig.t.z, f ? 16 : b.z * .4 - 1, k); rig.t.y = lerp(rig.t.y, f ? 2 : 0, k);
    rig.w = lerp(rig.w, rig.width(f ? but : v), k * .7); rig.az = lerp(rig.az, f ? -.35 * f.cote : 0, k * .5); rig.el = lerp(rig.el, f ? .32 : v.el, k * .5);
  };
  return (
    <Scene<MondeClub>
      famille={m.homeId === p.clubId ? 'club' : 'exterieur'} cle={empreinte(etat)} creer={(u) => u.creerClub(etat)} vif className="relief-match" label="Le match vu de la tribune"
      regler={(w) => {
        monde.current = w; prise.current = w.match; w.ouvrir(!DEHORS.includes(cam.current)); w.asseoir(placeDe(cam.current));
        if (lance.current !== m) { lance.current = m; w.regler(etat); w.match.lancer(planDuMatch(p, m, base, kit), minute()); w.remplir(matchHuisClos(p, m) ? 0 : Math.max(.12, etat.remplissage)); }
      }}
      vue={(w) => (cam.current === 'stade' ? w.vues.club! : placeDe(cam.current) ? depuis(w.places[placeDe(cam.current)!], auTerrain(w.places[placeDe(cam.current)!]), innerWidth / innerHeight) : w.vues.match!)} cleVue={camera} suivre={suivre} marge={marge}
      reperes={[{ id: 'porteur', ton: 'nom', contenu: <span ref={nom} />, at: (w) => { const q = cam.current === 'stade' ? null : w.match.porteur(); if (!q || !nom.current) return null; if (nom.current.textContent !== q.nom) nom.current.textContent = q.nom; nom.current.parentElement!.style.setProperty('--c', kit[q.camp ? 'away' : 'home'][0]); return q.at; } }]}
      repli={<Perdu fait={perdu}>{null}</Perdu>}
    />
  );
}

/** L'élan du match, tranche par tranche, avec les buts. */
export function Elan({ m, minute, fin, couleurs }: { m: MatchJoue; minute: number; fin: number; couleurs: [string, string] }) {
  const pr = m.result.pressure ?? [], n = Math.max(1, pr.length), w = 300, h = 40, k = w / n;
  return (
    <svg className="relief-elan" viewBox={`-6 -3 ${w + 12} ${h + 6}`} preserveAspectRatio="none" role="img" aria-label="Élan du match">
      <line x1={0} x2={w} y1={h / 2} y2={h / 2} stroke="#ffffff50" />
      <line x1={(w * 45) / fin} x2={(w * 45) / fin} y1={2} y2={h - 2} stroke="#ffffff40" />
      {pr.map((v, i) => { if (minute < i * 5 + 1) return null; const occasions = m.result.events.reduce((a, e) => a + ((e.type === 'goal' || e.type === 'shot') && e.minute <= minute && Math.min(n - 1, Math.floor((e.minute - 1) / 5)) === i ? (e.side === 'home' ? 1 : -1) * (.3 + e.xg) : 0), 0), d = Math.max(-1, Math.min(1, (v - .5) * 3 + occasions)), y = Math.max(1.5, Math.abs(d) * 18); return <rect key={i} x={i * k + 1} width={k - 2} y={d > 0 ? h / 2 - y : h / 2} height={y} fill={couleurs[d > 0 ? 0 : 1]} stroke="#ffffff70" strokeWidth=".6" />; })}
      {m.result.events.map((e, i) => (e.type === 'goal' && e.minute <= minute ? <ellipse key={i} cx={(e.minute / fin) * w} cy={e.side === 'home' ? 4 : h - 4} rx={4} ry={4} fill="#fff" stroke="#12211b" strokeWidth="1.6" /> : null))}
    </svg>
  );
}
