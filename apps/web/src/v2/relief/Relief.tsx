/** Une scène en relief dans la page, avec ses repères ; un dessin la remplace si l'appareil ne sait pas l'afficher. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { lireReglages } from '../reglages.ts';
import type { V3, Vue } from './kit.ts';
import type { Monde, Montage, Prise } from './moteur.ts';
import './relief.css';

export type Usine = typeof import('./usine.ts');
export interface Repere<M> { id: string; at: (m: M) => V3 | null; ton?: 'alerte' | 'or' | 'nom' | 'moral'; label?: string; contenu: ReactNode; onClick?: () => void; on?: boolean }

let sait: boolean | null = null;
export function reliefPossible(): boolean {
  if (lireReglages().relief === 'non') return false;
  if (sait === null) {
    try { const x = document.createElement('canvas').getContext('webgl2'); sait = !!x; x?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { sait = false; }
  }
  return sait;
}
let chargee: Usine | null = null, enCours: Promise<Usine> | null = null;
const charger = () => (enCours ??= import('./usine.ts').then(async (u) => {
  // Les textes peints dans la scène ont besoin de la police du jeu.
  try { await Promise.race([document.fonts.load("700 40px 'Barlow Condensed'"), new Promise((r) => setTimeout(r, 1200))]); } catch { /* police de secours */ }
  chargee = u;
  return u;
}).catch((e: unknown) => { enCours = null; throw e; }));
/** Précharge le relief dès que le jeu est ouvert, sans bloquer l'écran. */
export function precharger(): void { if (reliefPossible()) void charger().catch(() => {}); }

/** Le monde du club est gardé d'un écran à l'autre : on ne le reconstruit que s'il change. */
const garde = new Map<string, { cle: string; monde: Monde }>();

export interface SceneProps<M extends Monde> {
  /** Famille de monde (« club », « region »…) et ce qui oblige à le reconstruire. */
  famille: string; cle: string;
  creer: (u: Usine) => M;
  regler?: (m: M) => void;
  vue: (m: M) => Vue; cleVue: string;
  reperes?: Repere<M>[];
  label: string;
  className?: string;
  repli: ReactNode;
  vif?: boolean;
  marge?: () => [number, number];
  suivre?: (m: M) => Montage['suivre'];
  toucher?: (m: M, x: number, z: number) => void;
  glisser?: (m: M, x: number, z: number, debut: boolean) => void;
  viser?: (m: M, r: Parameters<NonNullable<Montage['viser']>>[0]) => void;
  children?: ReactNode;
}

export function Scene<M extends Monde>(x: SceneProps<M>) {
  const [possible, setPossible] = useState(reliefPossible);
  const [monde, setMonde] = useState<M | null>(() => { const g = garde.get(x.famille); return chargee && g?.cle === x.cle ? (g.monde as M) : null; });
  const hote = useRef<HTMLDivElement>(null), prise = useRef<Prise | null>(null), pins = useRef(new Map<string, HTMLElement>());
  const dernier = useRef(x); dernier.current = x;
  const mondeRef = useRef<M | null>(monde);

  useEffect(() => {
    if (!possible) return;
    let mort = false;
    const g = garde.get(x.famille);
    if (chargee && g?.cle === x.cle) { mondeRef.current = g.monde as M; setMonde(g.monde as M); return; }
    charger().then((u) => {
      // On laisse la page s'afficher avant de construire le décor.
      setTimeout(() => {
        if (mort) return;
        try {
          const m = dernier.current.creer(u), ancien = garde.get(x.famille);
          garde.set(x.famille, { cle: x.cle, monde: m });
          mondeRef.current = m; prise.current?.changer({ monde: m });
          setMonde(m);
          // L'ancien décor s'en va plus tard : le nouveau reprend ses matières au lieu de les réapprendre.
          if (ancien) setTimeout(() => ancien.monde.liberer(), 4000);
        } catch (e) { console.warn('Relief indisponible', e); setPossible(false); }
      }, 0);
    }).catch(() => { if (!mort) setPossible(false); });
    return () => { mort = true; };
  }, [possible, x.famille, x.cle]);

  const pret = !!monde;
  useLayoutEffect(() => {
    const m = mondeRef.current;
    if (!pret || !m || !chargee || !hote.current) return;
    try {
      dernier.current.regler?.(m);
      prise.current = chargee.monter({
        hote: hote.current, monde: m, vue: dernier.current.vue(m), vif: !!dernier.current.vif, marge: () => dernier.current.marge?.() ?? [0, 0],
        pins: () => (dernier.current.reperes ?? []).flatMap((r) => { const el = pins.current.get(r.id); return el ? [{ el, at: () => r.at(mondeRef.current!) }] : []; }),
        ...(dernier.current.suivre ? { suivre: (rig, dt) => dernier.current.suivre!(mondeRef.current!)?.(rig, dt) } : {}),
        ...(dernier.current.glisser ? { glisser: (a, b, d) => dernier.current.glisser?.(mondeRef.current!, a, b, d) } : {}),
        ...(dernier.current.viser ? { viser: (r) => dernier.current.viser?.(mondeRef.current!, r) } : {}),
        ...(dernier.current.toucher ? { toucher: (a, b) => dernier.current.toucher?.(mondeRef.current!, a, b) } : {}),
      });
    } catch (e) { console.warn('Relief indisponible', e); setPossible(false); }
    return () => { prise.current?.demonter(); prise.current = null; };
  }, [pret]);

  // À chaque affichage : l'état de la partie passe dans le décor.
  useEffect(() => { const m = mondeRef.current; if (m) { x.regler?.(m); prise.current?.changer({ vif: !!x.vif }); } });
  const vueVue = useRef(x.cleVue);
  useEffect(() => { const m = mondeRef.current; if (!m || vueVue.current === x.cleVue) return; vueVue.current = x.cleVue; prise.current?.voler(dernier.current.vue(m)); }, [x.cleVue, monde]);

  if (!possible) return <>{x.repli}</>;
  return (
    <div className={`relief ${x.className ?? ''} ${pret ? 'pret' : ''}`} ref={hote} role="group" aria-label={x.label}>
      {!pret && <p className="relief-attente" aria-hidden="true">…</p>}
      {pret && (
        <div className="relief-reperes">
          {(x.reperes ?? []).map((r) => {
            const cl = `relief-pin ${r.ton ?? ''} ${r.on ? 'on' : ''}`, ref = (el: HTMLElement | null) => { if (el) pins.current.set(r.id, el); else pins.current.delete(r.id); };
            return r.onClick
              ? <button key={r.id} ref={ref} className={cl} aria-label={r.label} aria-pressed={r.on} onClick={r.onClick}>{r.contenu}</button>
              : <span key={r.id} ref={ref} className={cl} aria-hidden="true">{r.contenu}</span>;
          })}
        </div>
      )}
      {x.children}
    </div>
  );
}

const TRACES: Record<string, string> = {
  volant: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3.5 10h6.6M13.9 10h6.6M12 14v7', usine: 'M3 21V10l6 4v-4l6 4V4h4v17zM7 18h2M12 18h2',
  fauteuil: 'M10 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM10 8v6h6l2 5M10 10h5M8 11a5.2 5.2 0 1 0 6 7', velo: 'M6 18a3.5 3.5 0 1 0 0-.1M18 18a3.5 3.5 0 1 0 0-.1M6 18l4-8h6l2 8M10 10l3 8h-7M16 10l-3 8M9 7h3M15 6h2l1 4',
  frites: 'M6 11h12l-2 10H8zM8 11V4M11 11V3M14 11V5M17 11V6', cafe: 'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 5h-2M8 6V3M12 6V3',
  burger: 'M4 11c0-4 4-6 8-6s8 2 8 6zM4 14h16M5 17h14v1a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z', gaufre: 'M5 5h14v14H5zM10 5v14M14 5v14M5 10h14M5 14h14', goutte: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 15a3 3 0 0 0 3 3',
  biere: 'M6 8h9v11H6zM15 10h3v6h-3M8 8V5h5v3', chantier: 'M4 20h16M6 20V9l6-4 6 4v11M10 20v-6h4v6', maillot: 'M8 4h8l4 3-2 4h-2v9H8v-9H6L4 7z', bureau: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  meuble: 'M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M3 11a2 2 0 0 1 4 0v3h10v-3a2 2 0 0 1 4 0v7H3zM6 18v2M18 18v2', cadre: 'M4 5h16v14H4zM7 16l3.5-4 2.5 3 2-2 2.5 3M15 9h.01',
  drapeau: 'M6 21V4M6 4h11l-3 4 3 4H6',
  eponge: 'M5 9h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM8 13h.01M12 15h.01M16 12h.01M8 5h.01M13 4h.01M17 6h.01',
  ballon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8l4 3-1.5 5h-5L8 11z', public: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-4 2-6 5-6s5 2 5 6M13 15c4-2 8 0 8 5', lettre: 'M4 6h16v12H4zM4 7l8 6 8-6',
  carte: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14', micro: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6', chant: 'M4 10v4h4l6 5V5L8 10zM17 8c2 2 2 6 0 8', billet: 'M4 7h16v4a2 2 0 0 0 0 3v4H4v-4a2 2 0 0 0 0-3zM14 7v11', alerte: 'M12 4l9 16H3zM12 10v4M12 17v.5', coeur: 'M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z', lampe: 'M8 4h8v5H8zM12 9v11M9 20h6',
  sifflet: 'M10 8h11v4h-5.2a5.5 5.5 0 1 1-5.8-4zM10 13v1M6 5L5 3M10 4V2',
  loupe: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20', pied: 'M13 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8 12l2-4 3 0 2 3 3 1M12 9l-1 5 3 3 1 4M11 14l-2 3-3 4', maison: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6', carnet: 'M6 4h12v16H6zM9 4v16M12 9h4M12 13h4', telephone: 'M6 4h4l1.5 4.5L9 10c1 2.4 2.6 4 5 5l1.5-2.5L20 14v4c0 1.2-.8 2-2 2C10.5 20 4 13.5 4 6c0-1.2.8-2 2-2z', coupe: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.5 3.3 5M17 6h3c0 3-1 4.5-3.3 5M12 14v4M8 20h8', photo: 'M4 7h4l1.5-2h5L16 7h4v12H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
};
export function Icone({ n }: { n: string }) {
  return <svg className="relief-i" viewBox="0 0 24 24" aria-hidden="true"><path d={TRACES[n] ?? TRACES.alerte!} /></svg>;
}
/** La boîte à outils du relief, une fois chargée (null avant, ou si l'appareil n'en veut pas). */
export function useUsine(): Usine | null {
  const [u, setU] = useState<Usine | null>(chargee);
  useEffect(() => { if (u || !reliefPossible()) return; let mort = false; charger().then((x) => { if (!mort) setU(x); }).catch(() => {}); return () => { mort = true; }; }, [u]);
  return u;
}
