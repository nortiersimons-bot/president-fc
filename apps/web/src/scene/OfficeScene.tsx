/**
 * Transformation v2 · lot C : le bureau présidentiel en scène, écran d'arrivée (choix de Simon, 1/12).
 *
 * L'illustration du bureau (matin, journée, soir ; paysage ou portrait) porte ce que le moteur décrit (officeView) :
 * la pile de dossiers posée sur le bureau a la hauteur des décisions en attente, le visiteur à la porte est une
 * personne présente qui attend une réponse, l'écran mural annonce le prochain match, la fenêtre donne sur le campus
 * et la porte mène à la salle du conseil. Le briefing du jour est lisible à côté. Sans image, un repli en liste
 * garde toutes les actions.
 */
import { useMemo } from 'react';
import { officeView, type Career, type OfficeBriefingLine, type OfficeVisitor } from '@president-fc/engine';
import { figureSvg, moodOf } from './art.ts';
import { artUrl, pickArt, useArtManifest, type ArtManifest } from './assets.ts';
import { MOOD_LABEL, useNarrow } from './CampusScene.tsx';

type Rect = { x: number; y: number; w: number; h: number };
/** Emplacements dans l'image, en fractions de sa largeur et de sa hauteur (relevés sur les illustrations livrées). */
interface OfficeGeo {
  /** Partie verticale de l'image affichée (le plafond et le sol du format portrait sont rognés). */
  crop: [number, number];
  window: Rect;
  desk: Rect;
  door: Rect;
  tv: Rect;
  /** Pile : centre et bas, largeur. */
  pile: { cx: number; by: number; w: number };
  /** Visiteur : centre des pieds, hauteur. */
  visitor: { cx: number; by: number; h: number };
  /** Fauteuils au premier plan : redessinés devant le visiteur, qui se tient derrière eux, à la porte. */
  front: [number, number][];
}
const GEO: Record<'paysage' | 'portrait', OfficeGeo> = {
  paysage: {
    crop: [0, 1],
    window: { x: 0.16, y: 0.1, w: 0.3, h: 0.42 },
    desk: { x: 0.2, y: 0.5, w: 0.42, h: 0.16 },
    door: { x: 0.585, y: 0.17, w: 0.095, h: 0.48 },
    tv: { x: 0.877, y: 0.178, w: 0.118, h: 0.255 },
    pile: { cx: 0.44, by: 0.598, w: 0.085 },
    visitor: { cx: 0.632, by: 0.655, h: 0.41 },
    front: [[0.445, 1], [0.445, 0.7], [0.455, 0.672], [0.555, 0.652], [0.675, 0.618], [0.6875, 0.612], [0.79, 0.572], [0.798, 0.58], [0.798, 1]],
  },
  portrait: {
    crop: [0.16, 0.8],
    window: { x: 0.02, y: 0.19, w: 0.43, h: 0.3 },
    desk: { x: 0.08, y: 0.49, w: 0.6, h: 0.09 },
    door: { x: 0.615, y: 0.34, w: 0.14, h: 0.215 },
    tv: { x: 0.805, y: 0.345, w: 0.195, h: 0.115 },
    pile: { cx: 0.4, by: 0.538, w: 0.13 },
    visitor: { cx: 0.69, by: 0.556, h: 0.19 },
    front: [[0.42, 0.8], [0.42, 0.59], [0.43, 0.585], [0.583, 0.566], [0.6, 0.56], [0.745, 0.551], [0.76, 0.549], [0.797, 0.541], [0.907, 0.53], [0.912, 0.8]],
  },
};

const pct = (n: number) => `${(n * 100).toFixed(3)}%`;

/** Silhouette d'un visiteur : l'entraîneur en survêtement, un joueur en tenue, les cadres en costume. */
function spriteFor(m: ArtManifest | null, v: OfficeVisitor): string | null {
  if (!m) return null;
  const h = [...v.id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const keys = v.kind === 'player' ? ['pied-joueur-01', 'pied-joueur-02'] : v.role === 'COACH' ? ['pied-coach-01'] : ['pied-president-01', 'pied-president-02', 'pied-president-03'];
  const have = keys.filter((k) => m.images[k]);
  return have.length ? have[h % have.length]! : null;
}

export function OfficeScene({ career, colors, onVisitor, onPile, onCampus, onBoardroom, onScreen, onBriefing }: {
  career: Career;
  colors: [string, string];
  onVisitor: (v: OfficeVisitor) => void;
  onPile: () => void;
  onCampus: () => void;
  onBoardroom: () => void;
  onScreen: () => void;
  onBriefing: (line: OfficeBriefingLine) => void;
}) {
  const view = useMemo(() => officeView(career), [career, career.world.currentDate, career.daypart]);
  const manifest = useArtManifest();
  const narrow = useNarrow();
  const art = useMemo(() => pickArt(manifest, 'bureau', view.light, narrow), [manifest, view.light, narrow]);
  const format: 'paysage' | 'portrait' = art?.key.endsWith('portrait') ? 'portrait' : 'paysage';
  const g = GEO[format];
  const [y0, y1] = g.crop;
  const span = y1 - y0;
  const X = (x: number) => pct(x);
  const Y = (y: number) => pct((y - y0) / span);
  const H = (h: number) => pct(h / span);
  // Le soir sans image du soir dans ce format : l'image de la journée assombrie.
  const dusk = view.light === 'soir' && art && !art.key.includes('-soir-');
  const v = view.visitor;
  const pileKey = view.pile.level > 0 ? `pile-${view.pile.level}` : null;
  const pileArt = pileKey ? manifest?.images[pileKey] : undefined;
  const sprite = v ? spriteFor(manifest, v) : null;
  const spriteArt = sprite ? manifest!.images[sprite]! : null;
  const pileLabel = view.pile.count === 0 ? 'Bureau dégagé' : `${view.pile.count} décision${view.pile.count > 1 ? 's' : ''} en attente`;

  const hot = (r: Rect) => ({ left: X(r.x), top: Y(r.y), width: X(r.w), height: H(r.h) });

  const stage = art ? (
    <div className="of-stage" style={{ aspectRatio: `${art.w} / ${art.h * span}` }} data-art={art.key} data-testid="office-stage">
      <img className="of-bg" src={artUrl(art.src)} alt="" style={{ top: pct(-y0 / span), height: pct(1 / span) }} />
      {view.screen && (
        <div className="of-tv" style={hot(g.tv)} aria-hidden="true">
          <small>Prochain match</small><b>{view.screen.title}</b><span>{view.screen.line}</span>
        </div>
      )}
      {pileArt && (() => {
        const w = g.pile.w * (pileKey === 'pile-3' ? 0.66 : 1);
        const hFrac = (w * art.w * (pileArt.h / pileArt.w)) / art.h;
        return <img className="of-pile" src={artUrl(pileArt.src)} alt="" style={{ left: X(g.pile.cx - w / 2), top: Y(g.pile.by - hFrac), width: X(w) }} data-testid="office-pile" data-level={view.pile.level} />;
      })()}
      {v && (() => {
        const ratio = spriteArt ? spriteArt.w / spriteArt.h : 32 / 72;
        const w = (g.visitor.h * art.h * ratio) / art.w;
        const box = { left: X(g.visitor.cx - w / 2), top: Y(g.visitor.by - g.visitor.h), width: X(w), height: H(g.visitor.h) };
        return spriteArt
          ? <img className="of-visitor" src={artUrl(spriteArt.src)} alt="" style={box} data-testid="office-visitor-figure" />
          : <svg className="of-visitor" style={box} viewBox="0 0 32 72" aria-hidden="true" dangerouslySetInnerHTML={{ __html: figureSvg(v.id, v.age || 40, v.kind === 'player' ? 'player' : v.role ?? 'DG', moodOf(v.mood), colors) }} />;
      })()}
      {v && <img className="of-bg of-front" src={artUrl(art.src)} alt="" aria-hidden="true" style={{ top: pct(-y0 / span), height: pct(1 / span), clipPath: `polygon(${g.front.map(([x, y]) => `${pct(x)} ${pct(y)}`).join(', ')})` }} />}
      {dusk && <span className="of-dusk" aria-hidden="true" />}
      <button className="of-hot" style={hot(g.window)} onClick={onCampus} data-testid="office-window"><span className="of-tag">Campus</span><span className="sr-only">Regarder par la fenêtre : aller sur le campus</span></button>
      <button className="of-hot of-hot-desk" style={hot(g.desk)} onClick={onPile} data-testid="office-desk"><span className="of-tag">{pileLabel}</span></button>
      {v ? (
        <button className="of-hot of-hot-v" style={{ ...hot(g.door), height: H(g.visitor.h), top: Y(g.visitor.by - g.visitor.h) }} onClick={() => onVisitor(v)} data-testid="office-visitor">
          <span className="of-tag warn">{v.name.split(' ')[0]} attend</span><span className="sr-only">{v.name}, {v.roleLabel} : {v.reason}</span>
        </button>
      ) : (
        <button className="of-hot" style={hot(g.door)} onClick={onBoardroom} data-testid="office-door"><span className="of-tag">Salle du conseil</span></button>
      )}
      {view.screen && <button className="of-hot" style={hot(g.tv)} onClick={onScreen} data-testid="office-tv"><span className="sr-only">Prochain match : {view.screen.title}, {view.screen.line}. Ouvrir le calendrier</span></button>}
    </div>
  ) : (
    <div className="of-stage of-plain" data-testid="office-stage" data-art="repli">
      <button className="secondary" onClick={onPile} data-testid="office-desk">{pileLabel}</button>
      {v && <button className="secondary" onClick={() => onVisitor(v)} data-testid="office-visitor">{v.name} attend</button>}
      <button className="secondary" onClick={onBoardroom} data-testid="office-door">Salle du conseil</button>
      <button className="secondary" onClick={onCampus} data-testid="office-window">Campus</button>
    </div>
  );

  return (
    <section className="of" aria-label="Bureau du président" data-testid="office-scene" data-light={view.light}>
      <header className="of-head">
        <h2>Bureau du président</h2>
        <span className="small muted-c">{view.partLabel}</span>
      </header>
      <div className="of-grid">
        {stage}
        <aside className="of-side">
          {v && (
            <div className="of-visit" data-testid="office-visit-card">
              <span className="p5-label">À la porte</span>
              <strong>{v.name}</strong>
              <small>{v.roleLabel}{v.kind !== 'meeting' ? ` · ${MOOD_LABEL[moodOf(v.mood)]}` : ''}</small>
              <p>{v.kind === 'meeting' ? v.reason : `Attend votre réponse : ${v.reason}`}</p>
              <button className="primary" onClick={() => onVisitor(v)}>{v.kind === 'meeting' ? 'Voir l’ordre du jour' : 'Le recevoir'}</button>
              {view.waiting.length > 0 && <small className="muted-c">Attendent aussi : {view.waiting.map((w) => w.name).join(', ')}</small>}
            </div>
          )}
          <nav className="of-links" aria-label="Depuis le bureau">
            <button className="secondary" onClick={onBoardroom} data-testid="office-boardroom-link">Salle du conseil{view.meeting ? ` · réunion ${view.meeting.status === 'open' ? 'convoquée' : 'en cours'}` : ''}</button>
            <button className="secondary" onClick={onCampus}>Campus</button>
          </nav>
          <div className="of-brief" data-testid="office-briefing">
            <span className="p5-label">Briefing du jour</span>
            <ul>
              {view.briefing.map((b, i) => (
                <li key={i} className={`lv-${b.level}`}>
                  {b.target ? <button className="linkish" onClick={() => onBriefing(b)}><b>{b.area}</b> {b.text}</button> : <span><b>{b.area}</b> {b.text}</span>}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
