/**
 * Reprise 0.67 · lot 4 : le campus dessiné (bâtiments selon leur niveau, leur état et leurs chantiers), la fiche d'un
 * bâtiment (étude, financement, suivi du chantier) et les tenues du club saison par saison. Tout vient du moteur.
 */
import { useState } from 'react';
import {
  BUILDING_EFFECT, BUILDING_LABEL, cents, KIT_PATTERN_LABEL, KIT_SLOT_LABEL, WORKS_LABEL, buildingCapacity, buildingOwner, campusOf, canExtend,
  chooseNextKit, extraRunningCost, formatEuros, fundBuilding, kitsOf, nextKitWindowOpen, studyBuilding, visitWorks,
  type Building, type BuildingId, type Career, type Kit, type KitSeason, type WorksKind,
} from '@president-fc/engine';
import { shortDate } from '../format.ts';

type Run = (fn: (c: Career) => string) => void;

/** Emplacement de chaque bâtiment sur le plan (unités SVG). */
const SPOT: Record<BuildingId, { x: number; y: number; w: number; h: number }> = {
  stade: { x: 18, y: 20, w: 150, h: 100 },
  entrainement: { x: 190, y: 20, w: 120, h: 70 },
  academie: { x: 190, y: 104, w: 70, h: 52 },
  medical: { x: 270, y: 104, w: 40, h: 52 },
  bureaux: { x: 18, y: 136, w: 70, h: 40 },
  boutique: { x: 98, y: 136, w: 70, h: 40 },
};

const SHORT: Record<BuildingId, string> = { stade: 'Stade', entrainement: 'Entraînement', academie: 'Académie', medical: 'Médical', bureaux: 'Bureaux', boutique: 'Boutique' };
const stateClass = (v: number) => (v < 38 ? 'bad' : v < 60 ? 'warn' : 'ok');

function BuildingShape({ b, onOpen }: { b: Building; onOpen: () => void }) {
  const s = SPOT[b.id];
  // La surface bâtie grandit avec le niveau (ailes ajoutées), dans l'emplacement réservé.
  const share = 0.55 + b.level * 0.09;
  const w = s.w * share, h = s.h * (b.id === 'stade' ? share : 0.72 + b.level * 0.05);
  const x = s.x + (s.w - w) / 2, y = s.y + (s.h - h) / 2;
  return (
    <g className={`cp-b ${stateClass(b.state)}`} role="button" tabIndex={0} data-building={b.id} aria-label={`${BUILDING_LABEL[b.id]}, niveau ${b.level}, état ${b.state} sur 100${b.works ? ', chantier en cours' : ''}`}
      onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(); }}>
      <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={6} className="cp-lot" />
      {b.id === 'stade' ? (
        <>
          <rect x={x} y={y} width={w} height={h} rx={14} className="cp-roof" />
          <rect x={x + w * 0.16} y={y + h * 0.2} width={w * 0.68} height={h * 0.6} rx={4} className="cp-grass" />
        </>
      ) : b.id === 'entrainement' ? (
        <>
          {Array.from({ length: b.level + 1 }, (_, i) => {
            const pw = (s.w - 12) / Math.min(3, b.level + 1), ph = (s.h - 14) / Math.ceil((b.level + 1) / 3);
            return <rect key={i} x={s.x + 6 + (i % 3) * pw} y={s.y + 7 + Math.floor(i / 3) * ph} width={pw - 4} height={ph - 4} rx={2} className="cp-grass" />;
          })}
        </>
      ) : (
        <>
          <rect x={x} y={y} width={w} height={h} rx={3} className="cp-roof" />
          {Array.from({ length: b.level }, (_, i) => <line key={i} x1={x + 4} x2={x + w - 4} y1={y + ((i + 1) * h) / (b.level + 1)} y2={y + ((i + 1) * h) / (b.level + 1)} className="cp-floor" />)}
        </>
      )}
      {b.works && <rect x={s.x + 2} y={s.y + 2} width={s.w - 4} height={s.h - 4} rx={5} className="cp-works" />}
      <text x={s.x + 4} y={s.y + s.h - 5} className="cp-label">{SHORT[b.id]} · {b.level}</text>
    </g>
  );
}

function BuildingSheet({ career, b, run, onClose }: { career: Career; b: Building; run: Run; onClose: () => void }) {
  const own = buildingOwner(career, b.id);
  const extra = extraRunningCost(b);
  const kinds: WorksKind[] = [...(b.state < 85 ? ['renovation' as const] : []), ...(canExtend(b) ? ['extension' as const] : [])];
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet cp-sheet" role="dialog" aria-label={`Fiche : ${BUILDING_LABEL[b.id]}`} data-testid="building-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Fermer">✕</button>
        <h2>{BUILDING_LABEL[b.id]}</h2>
        <dl className="recap small">
          <div><dt>Niveau</dt><dd>{b.level} / 5{b.level > b.baseLevel ? ` (+${b.level - b.baseLevel} depuis votre arrivée)` : ''}</dd></div>
          <div><dt>État</dt><dd><span className={`pill ${stateClass(b.state)}`}>{b.state} / 100</span></dd></div>
          <div><dt>Capacité</dt><dd>{buildingCapacity(career, b)}</dd></div>
          <div><dt>Responsable</dt><dd>{own.name ? `${own.name} (${own.label})` : own.label}</dd></div>
          <div><dt>Fonctionnement</dt><dd>{extra ? `budget du club + ${formatEuros(cents(Math.round(extra * 100)))} par mois` : 'inclus dans le budget du club'}</dd></div>
        </dl>
        <p className="small">{BUILDING_EFFECT[b.id]}</p>
        {b.works ? (
          <section className="cp-works-box" data-testid="building-works">
            <h3>Chantier : {WORKS_LABEL[b.works.kind].toLowerCase()}</h3>
            <div className="gauge-track"><div className="gauge-fill" style={{ width: `${Math.round((b.works.paid / b.works.cost) * 100)}%` }} /></div>
            <p className="small">Payé {formatEuros(cents(b.works.paid))} sur {formatEuros(cents(b.works.cost))} · fin prévue le {shortDate(b.works.end)}{b.works.delays ? ` · ${b.works.delays} mois de retard` : ''} · risque de retard {Math.round(b.works.risk * 100)} % par mois.</p>
            <button type="button" className="secondary" onClick={() => run((c) => visitWorks(c, b.id))}>Visiter le chantier (1 créneau)</button>
            <p className="small muted-c">Une visite ce mois-ci ramène le risque de retard à 4 %.</p>
          </section>
        ) : (
          <section>
            <h3>Travaux</h3>
            {kinds.map((k) => {
              const st = b.studies[k];
              const valid = st && st.until >= career.world.currentDate;
              return (
                <div key={k} className="cp-works-row">
                  <div>
                    <b>{WORKS_LABEL[k]}</b>{k === 'extension' ? ` vers le niveau ${b.level + 1}` : ' (état remis à 100)'}
                    {valid && <div className="small">Devis : {formatEuros(cents(st.cost))}, {st.months} mois, risque de retard {Math.round(st.risk * 100)} % par mois. Valable jusqu’au {shortDate(st.until)}.</div>}
                  </div>
                  {valid
                    ? <button type="button" className="primary" data-testid="building-fund" onClick={() => run((c) => fundBuilding(c, b.id, k))}>Financer</button>
                    : <button type="button" className="secondary" data-testid="building-study" onClick={() => run((c) => studyBuilding(c, b.id, k))}>Commander une étude</button>}
                </div>
              );
            })}
            {kinds.length === 0 && <p className="small muted-c">Bâtiment en bon état et au niveau maximal : aucun chantier utile.</p>}
            {b.id === 'stade' && <p className="small muted-c">L’agrandissement du stade passe par les projets de stade (onglet Stade).</p>}
          </section>
        )}
        {b.history.length > 0 && (
          <details className="small"><summary>Historique</summary><ul>{b.history.slice(0, 10).map((h, i) => <li key={i}><span className="muted-c">{shortDate(h.date)}</span> {h.text}</li>)}</ul></details>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tenues                                                              */
/* ------------------------------------------------------------------ */

function Shirt({ kit, sponsor, id }: { kit: Kit; sponsor: string | null; id: string }) {
  const body = 'M18 8l10-5h12l10 5 12 10-7 9-6-4v35H19V23l-6 4-7-9Z';
  const cid = `kit-${id}`;
  const stroke = kit.trim;
  return (
    <svg className="kit-svg" viewBox="0 0 68 70" role="img" aria-label={`${KIT_SLOT_LABEL[kit.slot]} : motif ${KIT_PATTERN_LABEL[kit.pattern]}`}>
      <defs><clipPath id={cid}><path d={body} /></clipPath></defs>
      <path d={body} fill={kit.body} />
      <g clipPath={`url(#${cid})`} fill={kit.trim}>
        {kit.pattern === 'rayures' && [22, 30, 38, 46].map((x) => <rect key={x} x={x} y={0} width={4} height={70} />)}
        {kit.pattern === 'cerceaux' && [24, 34, 44, 54].map((y) => <rect key={y} x={0} y={y} width={68} height={5} />)}
        {kit.pattern === 'bande' && <path d="M8 30L52 2l8 6L16 40Z" />}
        {kit.pattern === 'demi' && <rect x={34} y={0} width={34} height={70} />}
        {kit.pattern === 'epaules' && <path d="M0 0h68v20L50 14H18L0 20Z" />}
      </g>
      <path d={body} fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="1" />
      <path d="M28 3q6 6 12 0" fill="none" stroke={stroke} strokeWidth="2.4" />
      {sponsor && <text x="34" y="40" textAnchor="middle" className="kit-sponsor" fill={kit.pattern === 'demi' ? kit.body : kit.trim}>{sponsor.slice(0, 12)}</text>}
    </svg>
  );
}

function KitSeasonView({ k }: { k: KitSeason }) {
  return (
    <div className="kit-row">
      {k.kits.map((x) => (
        <figure key={x.slot} className="kit">
          <Shirt kit={x} sponsor={x.slot === 'troisieme' ? null : k.sponsor} id={`${k.season}-${x.slot}`} />
          <figcaption className="small">{KIT_SLOT_LABEL[x.slot]}<br /><span className="muted-c">{KIT_PATTERN_LABEL[x.pattern]}</span></figcaption>
        </figure>
      ))}
    </div>
  );
}

export function KitsPanel({ career, run }: { career: Career; run: Run }) {
  const st = kitsOf(career);
  const [season, setSeason] = useState(career.season.year);
  const k = st.seasons.find((x) => x.season === season) ?? st.seasons.at(-1)!;
  const open = nextKitWindowOpen(career);
  return (
    <section className="card kits" data-testid="kits-panel">
      <h2>Tenues {k.label}</h2>
      <p className="small">{k.supplier ?? 'Équipementier non désigné'}{k.sponsor ? ` · sponsor maillot : ${k.sponsor}` : ''} · {k.style === 'audace' ? 'nouveau dessin' : 'motif de tradition'}</p>
      <KitSeasonView k={k} />
      {st.seasons.length > 1 && (
        <div className="kit-archive small">
          Collections : {st.seasons.map((x) => <button key={x.season} type="button" className={`link small ${x.season === k.season ? 'on' : ''}`} onClick={() => setSeason(x.season)}>{x.label}</button>)}
        </div>
      )}
      <h3>Saison prochaine</h3>
      {open ? (
        <div className="p5-org-actions">
          <button type="button" className={`secondary ${st.next === 'tradition' ? 'on' : ''}`} onClick={() => run((c) => chooseNextKit(c, 'tradition'))}>Garder la tradition</button>
          <button type="button" className={`secondary ${st.next === 'audace' ? 'on' : ''}`} onClick={() => run((c) => chooseNextKit(c, 'audace'))}>Oser un nouveau dessin</button>
          <span className="small muted-c">{st.next ? `Choix retenu : ${st.next === 'audace' ? 'nouveau dessin' : 'tradition'}.` : 'Sans choix, l’équipementier reconduit la tradition.'} La tradition plaît à la tribune ; un nouveau dessin vend un peu plus en boutique.</span>
        </div>
      ) : <p className="small muted-c">L’équipementier recueille votre choix de janvier à juin.</p>}
    </section>
  );
}

export function CampusPanel({ career, run }: { career: Career; run: Run }) {
  const st = campusOf(career);
  const [open, setOpen] = useState<BuildingId | null>(null);
  const b = open ? st.buildings.find((x) => x.id === open)! : null;
  return (
    <>
      <section className="card cp" data-testid="campus-panel">
        <h2>Campus</h2>
        <svg className="cp-map" viewBox="0 0 328 190" role="group" aria-label="Plan du campus : touchez un bâtiment">
          <rect x={0} y={0} width={328} height={190} rx={10} className="cp-ground" />
          <path d="M0 128h328M178 0v190" className="cp-road" />
          {st.buildings.map((x) => <BuildingShape key={x.id} b={x} onOpen={() => setOpen(x.id)} />)}
        </svg>
        <ul className="cp-list small">
          {st.buildings.map((x) => (
            <li key={x.id}>
              <button type="button" className="link small" data-testid="building-open" onClick={() => setOpen(x.id)}>{BUILDING_LABEL[x.id]}</button>
              <span>niveau {x.level}</span>
              <span className={`pill ${stateClass(x.state)}`}>{x.state}</span>
              <span className="muted-c">{x.works ? `chantier jusqu’au ${shortDate(x.works.end)}` : buildingCapacity(career, x)}</span>
            </li>
          ))}
        </ul>
      </section>
      {b && <BuildingSheet career={career} b={b} run={run} onClose={() => setOpen(null)} />}
    </>
  );
}
