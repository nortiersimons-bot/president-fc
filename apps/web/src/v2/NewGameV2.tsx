/** Création de partie : président, niveau de départ, série, vrai club, couleurs, mode et bac à sable. */
import { lazy, Suspense, useMemo, useState } from 'react';
import {
  createPyramid, creerPyramideFrance, LEVEL_LABELS, LEVEL_STRENGTH, nouvellePartie, PROVINCE_NAMES, takeoverCandidates,
  type ModeGestion, type Partie, type Province, type PyramidClub, type PyramidSeries,
} from '@president-fc/engine';
import { Crest, Maillot, MOTIFS_ECUSSON, MOTIFS_MAILLOT, PALETTE, Stars } from './ui.tsx';
import type { MotifEcusson, MotifMaillot, ScenarioDepart } from '@president-fc/engine';
import { lookDepart, type Look, type PassePresident } from '@president-fc/engine';
import { ChoixEnfance } from './Entourage.tsx';
import { ChoixPasse, EditeurLook } from './Personnage.tsx';
import { reglerPays } from './pays.ts';
import { SCENARIOS_DEPART, scenariosPour } from '@president-fc/engine';

const AIDE_FRANCE: Record<number, string> = {
  ...{ 3: 'La porte du monde professionnel : des déplacements dans toute la France.', 4: 'Trois groupes de clubs ambitieux, dans tout le pays.', 5: 'Huit groupes : le saut depuis la région.' },
  6: 'Le haut de la région, les derbies que tout le monde attend.', 7: 'Football régional, bénévoles et buvette.', 8: 'Clubs de petites villes et de quartier.',
  9: 'Tout en bas : un terrain, une buvette et des copains. Et la Coupe de France qui fait rêver.',
};

const CarteDepart = lazy(() => import('./CarteDepart.tsx'));

type Etape = 'president' | 'niveau' | 'club' | 'reglages';

const AIDE_NIVEAU: Record<number, string> = {
  1: 'Le sommet : stade plein, droits télé, licence exigeante.',
  2: 'Antichambre de l’élite, budgets serrés et licence professionnelle.',
  3: 'Premier niveau national amateur : déplacements dans tout le pays.',
  4: 'National amateur, des clubs de villes moyennes.',
  5: 'Dernier niveau national : le saut depuis la province.',
  6: 'Le haut de la province, les derbies régionaux.',
  7: 'Football de province, bénévoles et buvette.',
  8: 'Clubs de village et de quartier.',
  9: 'Tout en bas : un terrain, une buvette et des copains. Pas de descente possible.',
};

export function NewGameV2({ onStart, onCancel }: { onStart: (p: Partie) => void; onCancel?: (() => void) | undefined }) {
  const [seed] = useState(() => `v2-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`);
  const [pays, setPays] = useState<'FR' | undefined>(undefined);
  reglerPays(pays);
  const pyramid = useMemo(() => (pays ? creerPyramideFrance(seed) : createPyramid(seed)), [seed, pays]);
  const [etape, setEtape] = useState<Etape>('president');
  const [nom, setNom] = useState('');
  const [titre, setTitre] = useState<'Président' | 'Présidente'>('Président');
  const [level, setLevel] = useState(9);
  const [seriesId, setSeriesId] = useState<string | null>(null);
  const [club, setClub] = useState<PyramidClub | null>(null);
  const [province, setProvince] = useState<Province | null>(null);
  const [lookChoisi, setLook] = useState<Look | null>(null), [passe, setPasse] = useState<PassePresident | null>(null), [enfance, setEnfance] = useState<string | null>(null);
  const look = lookChoisi ?? lookDepart(`${seed}:president`, titre === 'Présidente');
  const [couleurs, setCouleurs] = useState<[string, string]>(['#c8102e', '#ffffff']);
  const [motif, setMotif] = useState<MotifEcusson>('parti');
  const [maillot, setMaillot] = useState<MotifMaillot>('uni');
  const [mode, setMode] = useState<ModeGestion>('president');
  const [bac, setBac] = useState(false);
  const [realisme, setRealisme] = useState(false);
  const [scenario, setScenario] = useState<ScenarioDepart>('libre');
  const [guide, setGuide] = useState(true);
  const [direct, setDirect] = useState(() => { try { return localStorage.getItem('pfc2-direct') !== 'non'; } catch { return true; } });

  const series = useMemo(() => Object.values(pyramid.series).filter((s) => s.level === level).sort((a, b) => a.name.localeCompare(b.name)), [pyramid, level]);
  const parProvince = useMemo(() => {
    const m = new Map<string, PyramidSeries[]>();
    for (const s of series) {
      const k = pays && !s.province ? (level <= 2 ? 'Football professionnel' : 'Toute la France') : s.province ? PROVINCE_NAMES[s.province] : s.wing === 'VV' ? 'Flandre (Voetbal Vlaanderen)' : s.wing === 'FFA' ? 'Wallonie-Bruxelles (FFA)' : 'Football professionnel';
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()];
  }, [series, pays, level]);

  const candidats = seriesId ? takeoverCandidates(pyramid, seriesId).sort((a, b) => a.name.localeCompare(b.name)) : [];
  const base = LEVEL_STRENGTH[level] ?? 7;

  function changerPays(x: 'FR' | undefined) { if (x === pays) return; setPays(x); setProvince(null); setSeriesId(null); setClub(null); setEnfance(null); }
  /** Là où la pyramide s'arrête un étage plus haut. */
  const sansDernier = (x: Province | null) => !!x && !Object.values(pyramid.series).some((s) => s.level === 9 && s.province === x);

  function choisirClub(c: PyramidClub) {
    setClub(c);
    setCouleurs(c.colors);
    setEtape('reglages');
  }

  function lancer() {
    if (!club) return;
    try { localStorage.setItem('pfc2-direct', direct ? 'oui' : 'non'); } catch { /* sans gravité */ }
    onStart(nouvellePartie({ seed, presidentNom: nom || (titre === 'Présidente' ? 'la présidente' : 'le président'), titre, clubId: club.id, mode, bacASable: bac && !realisme, realisme: realisme && !bac, pyramid, couleurs, guide, identite: { motif, maillot }, scenario, look, ...(passe ? { passe } : {}), ...(enfance ? { enfance } : {}) }));
  }

  return (
    <div className="v2-new">
      <header className="v2-new-head">
        <strong>Président FC</strong>
        <ol className="v2-steps" aria-label="Étapes">
          {(['president', 'niveau', 'club', 'reglages'] as Etape[]).map((e, i) => (
            <li key={e} className={e === etape ? 'on' : ''}>{i + 1}</li>
          ))}
        </ol>
        {onCancel && <button className="v2-link" onClick={onCancel}>Annuler</button>}
      </header>

      {etape === 'president' && (
        <section className="v2-pane">
          <h1>Qui reprend le club ?</h1>
          <label className="v2-field">
            <span>Votre nom</span>
            <input value={nom} onChange={(e) => setNom(e.target.value)} maxLength={40} placeholder="Ex. Simon Dupont" autoFocus />
          </label>
          <div className="v2-seg" role="radiogroup" aria-label="Titre">
            {(['Président', 'Présidente'] as const).map((t) => (
              <button key={t} role="radio" aria-checked={titre === t} className={titre === t ? 'on' : ''} onClick={() => setTitre(t)}>{t}</button>
            ))}
          </div>
          <EditeurLook look={look} onLook={setLook} couleurs={couleurs} />
          <h2 className="v2-sub">Avant le club, vous étiez…</h2>
          <ChoixPasse passe={passe} onPasse={setPasse} />
          <h2 className="v2-sub">Le club de votre enfance</h2>
          <ChoixEnfance pyramid={pyramid} choisi={enfance} onChoisir={setEnfance} />
          <button className="v2-primary" onClick={() => setEtape('niveau')}>Choisir le niveau</button>
        </section>
      )}

      {etape === 'niveau' && (
        <section className="v2-pane">
          <h1>Où commencer ?</h1>
          <p className="v2-muted">Tout en bas pour bâtir un club de village, ou directement plus haut.</p>
          <div className="depart-pays" role="radiogroup" aria-label="Pays">
            {([undefined, 'FR'] as const).map((x) => (
              <button key={x ?? 'BE'} type="button" role="radio" aria-checked={pays === x} className={pays === x ? 'on' : ''} onClick={() => changerPays(x)}>
                <svg viewBox="0 0 30 20" aria-hidden="true">{(x ? ['#21468b', '#fff', '#d52b1e'] : ['#111', '#fdda24', '#ef3340']).map((c, i) => <rect key={c} x={i * 10} width="10" height="20" fill={c} />)}</svg>
                {x ? 'France' : 'Belgique'}
              </button>
            ))}
          </div>
          <div className="v2-levels">
            {[9, 8, 7, 6, 5, 4, 3, 2, 1].map((l) => (
              <button key={l} className={`v2-level ${l === level ? 'on' : ''}`} onClick={() => { setLevel(l); setSeriesId(null); }}>
                <span className="lv">{l}</span>
                <span>
                  <strong>{LEVEL_LABELS[l]}</strong>
                  <small>{(pays && AIDE_FRANCE[l]) || AIDE_NIVEAU[l]}</small>
                </span>
              </button>
            ))}
          </div>
          <Suspense fallback={<div className="depart-carte" />}>
            <CarteDepart key={pays ?? 'BE'} pyramid={pyramid} level={level} province={province} onProvince={(x) => { setProvince(x); setSeriesId(null); if (level === 9 && sansDernier(x)) setLevel(8); }}
              onChoisir={(c, s) => { setLevel(s.level); setSeriesId(s.id); choisirClub(c); }} />
          </Suspense>
          <h2 className="v2-sub">Série</h2>
          {parProvince.filter(([, l]) => !province || level < 6 || l[0]!.province === province).map(([prov, list]) => (
            <div key={prov} className="v2-group">
              <h3>{prov}</h3>
              <div className="v2-chips">
                {list.map((s) => (
                  <button key={s.id} className={s.id === seriesId ? 'on' : ''} onClick={() => setSeriesId(s.id)}>
                    {s.name} <small>{s.clubIds.length} clubs</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {level === 9 && sansDernier(province) && <p className="v2-muted">{pays ? 'Cette ligue s’arrête à la R3.' : 'Cette province s’arrête à la P3.'}</p>}
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => setEtape('president')}>Retour</button>
            <button className="v2-primary" disabled={!seriesId} onClick={() => setEtape('club')}>Choisir le club</button>
          </div>
        </section>
      )}

      {etape === 'club' && seriesId && (
        <section className="v2-pane">
          <h1>{pyramid.series[seriesId]!.name}</h1>
          <p className="v2-muted">Choisissez le club que vous reprenez. Les étoiles comparent les équipes de cette série.</p>
          <ul className="v2-clubs">
            {candidats.map((c) => (
              <li key={c.id}>
                <button onClick={() => choisirClub(c)}>
                  <Crest colors={c.colors} name={c.short} size={30} />
                  <span className="nm">{c.name}</span>
                  <Stars value={3 + (c.strength - base) * 2.2} />
                </button>
              </li>
            ))}
          </ul>
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => setEtape('niveau')}>Retour</button>
          </div>
        </section>
      )}

      {etape === 'reglages' && club && (
        <section className="v2-pane">
          <div className="v2-hero-club">
            <Crest colors={couleurs} name={club.short} size={64} motif={motif} />
            <Maillot colors={couleurs} motif={maillot} size={64} numero={10} />
            <div>
              <h1>{club.name}</h1>
              <p className="v2-muted">{pyramid.series[seriesId!]!.name}</p>
            </div>
          </div>
          <h2 className="v2-sub">Couleurs du club</h2>
          <div className="v2-colors">
            {[0, 1].map((k) => (
              <div key={k}>
                <span>{k === 0 ? 'Principale' : 'Secondaire'}</span>
                <div className="sw">
                  {PALETTE.map((c) => (
                    <button key={c} aria-label={c} aria-pressed={couleurs[k] === c} style={{ background: c }} className={couleurs[k] === c ? 'on' : ''}
                      onClick={() => setCouleurs(k === 0 ? [c, couleurs[1]] : [couleurs[0], c])} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <h2 className="v2-sub">Écusson</h2>
          <div className="v2-seg" role="radiogroup" aria-label="Motif de l’écusson">
            {(Object.keys(MOTIFS_ECUSSON) as MotifEcusson[]).map((m) => (
              <button key={m} role="radio" aria-checked={motif === m} className={motif === m ? 'on' : ''} onClick={() => setMotif(m)}>{MOTIFS_ECUSSON[m]}</button>
            ))}
          </div>
          <h2 className="v2-sub">Maillot</h2>
          <div className="v2-seg" role="radiogroup" aria-label="Motif du maillot">
            {(Object.keys(MOTIFS_MAILLOT) as MotifMaillot[]).map((m) => (
              <button key={m} role="radio" aria-checked={maillot === m} className={maillot === m ? 'on' : ''} onClick={() => setMaillot(m)}>{MOTIFS_MAILLOT[m]}</button>
            ))}
          </div>
          <h2 className="v2-sub">Scénario</h2>
          <div className="v2-choice">
            {scenariosPour(level).map((id) => {
              const d = SCENARIOS_DEPART[id];
              return (
                <button key={id} className={scenario === id ? 'on' : ''} onClick={() => setScenario(id)}>
                  <strong>{d.nom}</strong>
                  <small>{d.texte}{d.objectif ? ` Objectif : ${d.objectif[0]!.toLowerCase()}${d.objectif.slice(1)} en ${d.saisons} saisons.` : ''}</small>
                </button>
              );
            })}
          </div>
          <h2 className="v2-sub">Votre rôle</h2>
          <div className="v2-choice">
            <button className={mode === 'president' ? 'on' : ''} onClick={() => setMode('president')}>
              <strong>Président seul</strong>
              <small>L’entraîneur s’occupe du terrain. Vous gérez le club, l’argent et les gens.</small>
            </button>
            <button className={mode === 'total' ? 'on' : ''} onClick={() => setMode('total')}>
              <strong>Gestion totale</strong>
              <small>Vous faites aussi la composition, l’entraînement et les causeries.</small>
            </button>
          </div>
          <h2 className="v2-sub">Premiers pas</h2>
          <div className="v2-choice">
            <button className={guide ? 'on' : ''} onClick={() => setGuide(true)}>
              <strong>Découvrir pas à pas</strong>
              <small>Trois semaines guidées, une découverte à la fois.</small>
            </button>
            <button className={!guide ? 'on' : ''} onClick={() => setGuide(false)}>
              <strong>Je connais déjà le jeu</strong>
              <small>Pas de guide (il reste disponible dans Président › Réglages).</small>
            </button>
          </div>
          <h2 className="v2-sub">Les matchs</h2>
          <div className="v2-choice">
            <button className={direct ? 'on' : ''} onClick={() => setDirect(true)}>
              <strong>En direct</strong>
              <small>Vous suivez le match en 2D, minute par minute.</small>
            </button>
            <button className={!direct ? 'on' : ''} onClick={() => setDirect(false)}>
              <strong>Résultat direct</strong>
              <small>Le score et la feuille de match tout de suite.</small>
            </button>
          </div>
          <p className="v2-muted">Modifiable à tout moment dans Président › Réglages.</p>
          <label className="v2-toggle">
            <input type="checkbox" checked={bac} onChange={(e) => { setBac(e.target.checked); if (e.target.checked) setRealisme(false); }} />
            <span>
              <strong>Mode bac à sable</strong>
              <small>Argent illimité et aucune sanction financière. Pour jouer sans pression.</small>
            </span>
          </label>
          <label className="v2-toggle">
            <input type="checkbox" checked={realisme} onChange={(e) => { setRealisme(e.target.checked); if (e.target.checked) setBac(false); }} />
            <span>
              <strong>Mode réalisme total</strong>
              <small>Plus d’imprévus, des amendes plus lourdes, moins de subsides et d’aide des actionnaires.</small>
            </span>
          </label>
          <div className="v2-actions">
            <button className="v2-ghost" onClick={() => setEtape('club')}>Retour</button>
            <button className="v2-primary" onClick={lancer}>Reprendre le club</button>
          </div>
        </section>
      )}
    </div>
  );
}
