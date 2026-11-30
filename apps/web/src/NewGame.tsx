import { useMemo, useState } from 'react';
import { CONFEDERATIONS, OWNER_PROFILES, ROLE_LABEL_START, START_SCENARIOS, availableScenarios, difficultyPreview, newScenarioCareer, scenarioCandidates, type PreviewLine, type StartScenarioId, PACKS, ROUTES, acquisitionPlan, bindWorld, countriesOf, createCareerWorld, isPackCountry, expectationLabel, importSquads, newCareer, newOwnerCareer, selectableClubs, type AcquisitionRoute, type Career, type ConfederationId, type Difficulty, type Involvement, type SquadImportReport, type WealthProfile, formatEuros, cents } from '@president-fc/engine';
import { InvolvementPicker } from './InvolvementPicker.tsx';
import { seasonLabel, thousands } from './format.ts';
import { SlotList } from './SavesMenu.tsx';
import type { SlotMeta } from './storage.ts';
import { Fine, compactEuros } from './ui.tsx';

const k = (minor: number) => compactEuros(minor / 100);

function randomSeed(): string {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return `pfc-${a[0]!.toString(36)}${a[1]!.toString(36)}`;
}

export function NewGame({ onStart, onImport, onCancel, slots = [], onResume }: {
  onStart: (c: Career) => void;
  onImport: () => void;
  onCancel?: () => void;
  slots?: SlotMeta[];
  onResume?: (slotId: string) => void;
}) {
  const [seed, setSeed] = useState(randomSeed);
  const [name, setName] = useState('');
  const [conf, setConf] = useState<ConfederationId>('UEFA');
  const [countryCode, setCountryCode] = useState('BEL');
  const [division, setDivision] = useState('D1');
  const [chosen, setChosen] = useState<string | null>(null);
  const [involvement, setInvolvement] = useState<Involvement>('seuils');
  const [mode, setMode] = useState<'owner' | 'president'>('owner');
  const [profile, setProfile] = useState<WealthProfile>('entrepreneur');
  const [route, setRoute] = useState<AcquisitionRoute>('rachat');
  // Partie libre : pas de curseur de difficulté (choix de Simon, 30/11) ; moyens « confortables » par défaut.
  const difficulty: Difficulty = 'confortable';
  const [scenarioId, setScenarioId] = useState<StartScenarioId | null>(null);
  const [holding, setHolding] = useState(false);
  const [csv, setCsv] = useState<string | null>(null);
  const [csvReport, setCsvReport] = useState<SquadImportReport | null>(null);
  const world = useMemo(() => createCareerWorld(seed, 2026, countryCode), [seed, countryCode]);
  // Dates et libellés de saison du pays choisi (calendrier réel, ADR 0008).
  bindWorld(world);
  const buildWorld = () => {
    const w = createCareerWorld(seed, 2026, countryCode);
    if (csv) importSquads(w, csv);
    return w;
  };
  const onCsv = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setCsv(text);
    setCsvReport(importSquads(createCareerWorld(seed, 2026, countryCode), text));
  };
  const scenarios = useMemo(() => availableScenarios(world), [world]);
  const sc = scenarioId ? { id: scenarioId, ...START_SCENARIOS[scenarioId] } : null;
  const clubs = sc ? scenarioCandidates(world, sc.id) : selectableClubs(world).filter((c) => c.divisionId === division);
  const pick = chosen ? selectableClubs(world).find((c) => c.club.id === chosen) : undefined;
  const ownerMode = sc ? !!sc.owner : mode === 'owner';
  const pickScenario = (id: StartScenarioId | null) => { setScenarioId(id); setChosen(null); };
  // Aperçu de difficulté : calculé sur une partie jetable, identique à celle qui sera créée.
  const preview = useMemo<PreviewLine[]>(() => {
    if (!chosen) return [];
    try {
      const w = createCareerWorld(seed, 2026, countryCode);
      const c = scenarioId
        ? newScenarioCareer({ world: w, scenario: scenarioId, clubId: chosen, name: '' })
        : mode === 'owner' ? newOwnerCareer({ world: w, clubId: chosen, name: '', profile, route, difficulty }) : newCareer({ world: w, clubId: chosen, presidentName: '' });
      return difficultyPreview(c);
    } catch {
      return [];
    } finally {
      bindWorld(world);
    }
  }, [chosen, seed, countryCode, scenarioId, mode, profile, route, difficulty, world]);
  // Aperçu de l'opération d'acquisition (sur un monde jetable : la vraie partie est créée au démarrage).
  const plan = useMemo(() => {
    if (!ownerMode || !chosen) return null;
    try {
      const terms = sc?.owner ? { route: sc.owner.route, difficulty: sc.owner.terms } : { route, difficulty };
      return acquisitionPlan(newCareer({ world: createCareerWorld(seed, 2026, countryCode), clubId: chosen, presidentName: '' }), terms);
    } catch {
      return null;
    } finally {
      bindWorld(world);
    }
  }, [ownerMode, sc, chosen, seed, route, difficulty, countryCode, world]);
  const confCountries = countriesOf(conf);
  const playable = confCountries.filter((x) => x.status === 'jouable');
  const pack = isPackCountry(countryCode) ? PACKS[countryCode] : null;
  const divisions = world.divisions.filter((d) => d.simulated);
  const pickCountry = (code: string) => { setCountryCode(code); setChosen(null); setDivision('D1'); setCsv(null); setCsvReport(null); };
  const start = () => {
    if (!pick) return;
    const w = buildWorld();
    if (sc) { onStart(newScenarioCareer({ world: w, scenario: sc.id, clubId: pick.club.id, name, involvement, holding })); return; }
    onStart(mode === 'owner'
      ? newOwnerCareer({ world: w, clubId: pick.club.id, name, profile, route, difficulty, involvement, holding })
      : newCareer({ world: w, clubId: pick.club.id, presidentName: name, involvement }));
  };

  const [step, setStep] = useState(0);
  const STEPS = ['Monde', 'Scénario', 'Club', 'Démarrage'];
  const canGo = (i: number) => i < 3 || !!pick;
  const go = (i: number) => { if (canGo(i)) { setStep(i); window.scrollTo(0, 0); } };
  const others = confCountries.filter((x) => x.status !== 'jouable');
  const leagueOf = (code: string) => (code === 'BEL' ? 'Jupiler Pro League' : isPackCountry(code) ? PACKS[code].league : '');

  return (
    <main className="shell wizard">
      <header className="page-head">
        <div>
          <h1>Président FC</h1>
          <p className="tagline">Le joueur dirige le club. Le staff le fait fonctionner.</p>
        </div>
        {onCancel && <button className="link" onClick={onCancel}>Revenir à la partie en cours</button>}
      </header>
      {slots.length > 0 && onResume && !onCancel && step === 0 && (
        <section className="card">
          <h2>Reprendre une partie</h2>
          <SlotList slots={slots} onResume={onResume} />
        </section>
      )}
      <h2>Nouvelle partie · saison {seasonLabel(world.seasonYear)}</h2>
      <ol className="steps" aria-label="Étapes de la nouvelle partie" data-testid="wizard-steps">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button className={i === step ? 'on' : i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined} disabled={!canGo(i)} onClick={() => go(i)}>
              <small>Étape {i + 1}</small><b>{label}</b>
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <section className="card" data-testid="country-pick">
            <h2>Le pays et son championnat</h2>
            <div className="segmented wrap ops-tabs">
              {(Object.keys(CONFEDERATIONS) as ConfederationId[]).map((x) => (
                <button key={x} className={conf === x ? 'on' : ''} onClick={() => setConf(x)}>{CONFEDERATIONS[x].name}</button>
              ))}
            </div>
            <p className="muted small">{CONFEDERATIONS[conf].region} · {confCountries.length} associations membres de la FIFA</p>
            {playable.length > 0 ? (
              <div className="country-list" role="radiogroup" aria-label="Pays jouables">
                {playable.map((x) => (
                  <button key={x.code} role="radio" aria-checked={countryCode === x.code} className={countryCode === x.code ? 'on' : ''} onClick={() => pickCountry(x.code)}>
                    {x.name}<small>{leagueOf(x.code) || 'jouable'}</small>{isPackCountry(x.code) && <em className="tag-test">En test</em>}
                  </button>
                ))}
              </div>
            ) : <p className="empty small">Aucun championnat encore jouable dans cette confédération.</p>}
            {others.length > 0 && (
              <details className="small">
                <summary>{others.length} autres pays au répertoire, pas encore jouables</summary>
                <p className="muted small">{others.map((x) => x.name).join(' · ')}. Un championnat n’ouvre qu’avec ses vrais clubs.</p>
              </details>
            )}
            <p className="muted small">{pack
              ? `Les vrais clubs de ${pack.league} (${divisions[0]!.clubIds.length} clubs), avec leurs stades et leur rang réel. Les joueurs sont inventés ; ${pack.simplified[0]!.charAt(0).toLowerCase()}${pack.simplified[0]!.slice(1)}.`
              : 'Les vrais clubs belges de la saison 2026-27 : Jupiler Pro League (18 clubs) et Challenger Pro League (15, dont 4 équipes U23 qu’on ne peut pas présider). Les joueurs sont inventés.'}</p>
            {pack && (
              <div className="test-note" data-testid="country-test">
                <b>Pays en test.</b> La Belgique est le pays de référence, simulé en entier. Ici, il manque encore :
                <ul>{pack.simplified.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            )}
          </section>
          <section className="card" data-testid="squad-import">
            <h2>Vrais effectifs (facultatif)</h2>
            <Fine>Importez votre propre fichier CSV de joueurs : il reste sur votre téléphone, dans votre partie. En-tête : club;prenom;nom;poste;naissance;note;potentiel (poste G, DC, DL, MD, MC, MO, AI ou BU ; note sur 20 ou sur 100). Chaque ligne remplace un joueur inventé du club, contrat gardé.</Fine>
            <label className="secondary block file-btn">
              Choisir un fichier CSV
              <input type="file" accept=".csv,text/csv,text/plain" hidden onChange={(e) => void onCsv(e.target.files?.[0])} />
            </label>
            {csvReport && (
              <p className="small" data-testid="squad-import-report">
                {csvReport.players} joueur(s) importé(s) dans {csvReport.clubs.length} club(s).
                {csvReport.errors.length > 0 && <> {csvReport.errors.length} ligne(s) ignorée(s) : {csvReport.errors.slice(0, 3).join(' ; ')}{csvReport.errors.length > 3 ? '…' : ''}</>}
                {' '}<button className="link small" onClick={() => { setCsv(null); setCsvReport(null); }}>Retirer</button>
              </p>
            )}
            <div className="row-between">
              <button className="link" onClick={() => { setSeed(randomSeed()); setChosen(null); }}>Générer d’autres effectifs</button>
              <button className="link" onClick={onImport}>Importer une sauvegarde</button>
            </div>
          </section>
        </>
      )}

      {step === 1 && (
        <>
          <section className="card" data-testid="scenario-pick">
            <h2>Votre scénario</h2>
            <label className="field">
              <span>Votre nom de président</span>
              <input value={name} maxLength={40} placeholder="Président" onChange={(e) => setName(e.target.value)} />
            </label>
            <p className="muted small">Un vrai club dans sa vraie situation. Le scénario fixe votre rôle, l’argent dont vous disposez et ce qui sera dur ; il n’y a pas d’autre réglage de difficulté.</p>
            <div className="scenario-list" role="radiogroup" aria-label="Scénarios de départ">
              {scenarios.map((x) => (
                <button key={x.id} role="radio" aria-checked={scenarioId === x.id} className={`scenario-pick ${scenarioId === x.id ? 'on' : ''}`} onClick={() => pickScenario(x.id)}>
                  <strong>{x.label}</strong>
                  <span className="small">{x.pitch}</span>
                  <span className="muted small">{ROLE_LABEL_START[x.role]} · {x.financing}</span>
                </button>
              ))}
              <button role="radio" aria-checked={scenarioId === null} className={`scenario-pick ${scenarioId === null ? 'on' : ''}`} onClick={() => pickScenario(null)}>
                <strong>Partie libre</strong>
                <span className="small">N’importe quel club, propriétaire ou président mandaté.</span>
              </button>
            </div>
          </section>
          {sc ? (sc.owner && (
            <section className="card">
              <h2>Détention</h2>
              <div className="segmented" data-testid="holding-choice">
                <button className={!holding ? 'on' : ''} onClick={() => setHolding(false)}>En direct</button>
                <button className={holding ? 'on' : ''} onClick={() => setHolding(true)}>Par une holding</button>
              </div>
              <p className="muted small">{holding ? 'Une société à vous détient vos actions : les dividendes y restent avec le régime des sociétés. Frais de création et de tenue.' : 'Vous détenez les actions vous-même. Vous pourrez créer une holding plus tard.'}</p>
            </section>
          )) : (
          <section className="card" data-testid="mode-pick">
            <h2>Votre rôle</h2>
            <div className="segmented">
              <button className={mode === 'owner' ? 'on' : ''} onClick={() => setMode('owner')}>Propriétaire</button>
              <button className={mode === 'president' ? 'on' : ''} onClick={() => setMode('president')}>Président mandaté</button>
            </div>
            {mode === 'owner' ? (
              <>
                <p className="small">Vous possédez le club avec votre propre fortune. Votre patrimoine et les comptes du club restent séparés : chaque euro qui passe de l’un à l’autre est une opération que vous décidez (capital, prêt, garantie, dividende).</p>
                <h3>Votre fortune</h3>
                <div className="segmented wrap">
                  {(Object.keys(OWNER_PROFILES) as WealthProfile[]).map((x) => <button key={x} className={profile === x ? 'on' : ''} onClick={() => setProfile(x)}>{OWNER_PROFILES[x].label}</button>)}
                </div>
                <p className="muted small">{OWNER_PROFILES[profile].text}</p>
                <h3>Comment vous entrez au capital</h3>
                <div className="segmented">
                  {(Object.keys(ROUTES) as AcquisitionRoute[]).filter((x) => x !== 'minoritaire').map((x) => <button key={x} className={route === x ? 'on' : ''} onClick={() => setRoute(x)}>{ROUTES[x].label}</button>)}
                </div>
                <p className="muted small">{ROUTES[route].text}</p>
                <h3>Détention</h3>
                <div className="segmented" data-testid="holding-choice">
                  <button className={!holding ? 'on' : ''} onClick={() => setHolding(false)}>En direct</button>
                  <button className={holding ? 'on' : ''} onClick={() => setHolding(true)}>Par une holding</button>
                </div>
                <p className="muted small">{holding ? 'Une société à vous détient le club : les dividendes y restent avec le régime des sociétés, vous décidez ce qu’elle vous verse. Frais de création et de tenue.' : 'Vous détenez les actions vous-même. Vous pourrez créer une holding plus tard.'}</p>
              </>
            ) : (
              <p className="small">Un actionnaire vous confie la présidence : il décide des apports, vous rendez des comptes.</p>
            )}
          </section>
          )}
          <section className="card">
            <h2>Votre implication</h2>
            <InvolvementPicker value={involvement} onChange={setInvolvement} />
            <p className="muted small">Modifiable à tout moment dans Club, puis Mandats, où chaque mandat se règle aussi un par un.</p>
          </section>
        </>
      )}

      {step === 2 && (
        <>
          {!sc && divisions.length > 1 && (
            <div className="segmented">
              {divisions.map((d) => (
                <button key={d.id} className={division === d.id ? 'on' : ''} onClick={() => setDivision(d.id)}>{d.name}</button>
              ))}
            </div>
          )}
          <section className="card">
            <h2>{sc ? `Clubs dans cette situation · ${sc.label}` : `Choisissez votre club${pack ? ` · ${pack.league}` : ''}`}</h2>
            {sc && <p className="muted small">Les clubs dont les comptes, le rang et l’actionnariat correspondent à ce scénario, du plus au moins représentatif.</p>}
            <ul className="club-list">
              {clubs.map(({ club, expectedPosition, scenario }) => (
                <li key={club.id}>
                  <button className={`club-pick ${chosen === club.id ? 'on' : ''}`} aria-pressed={chosen === club.id} onClick={() => setChosen(club.id)}>
                    <span className="swatch" style={{ background: `linear-gradient(135deg, ${club.colors[0]} 50%, ${club.colors[1]} 50%)` }} />
                    <span className="club-info">
                      <strong>{club.name}</strong>
                      <span className="muted small">{club.city} · {thousands(club.stadiumCapacity)} places{club.estimated?.includes('capacity') ? ' (estim.)' : ''} · réputation {club.reputation}</span>
                      <span className="small"><span className="scenario">{scenario.label}</span> · {expectationLabel(expectedPosition, world.divisions.find((d) => d.clubIds.includes(club.id))!.clubIds.length, world.divisions.find((d) => d.clubIds.includes(club.id))!.level)}</span>
                      {scenario.id === 'indebted' && <span className="muted small">{scenario.challenge}</span>}
                      {club.heritage && <span className="muted small">{club.heritage}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {step === 3 && pick && (
        <>
          <section className="card" data-testid="recap">
            <h2>Récapitulatif</h2>
            <dl className="recap">
              <div><dt>Championnat</dt><dd>{leagueOf(countryCode) || countryCode} · saison {seasonLabel(world.seasonYear)}</dd></div>
              <div><dt>Club</dt><dd>{pick.club.name}</dd></div>
              {sc && <div><dt>Scénario</dt><dd>{sc.label}</dd></div>}
              <div><dt>Rôle</dt><dd>{sc ? `${ROLE_LABEL_START[sc.role]}${sc.owner && holding ? ' · holding' : ''}` : mode === 'owner' ? `Propriétaire · ${OWNER_PROFILES[profile].label} · ${ROUTES[route].label}${holding ? ' · holding' : ''}` : 'Président mandaté'}</dd></div>
              {sc && <div><dt>Financement</dt><dd>{sc.financing}</dd></div>}
              <div><dt>Président</dt><dd>{name.trim() || 'Président'}</dd></div>
              <div><dt>Vrais effectifs</dt><dd>{csvReport ? `${csvReport.players} joueur(s) importé(s)` : 'non (joueurs inventés)'}</dd></div>
            </dl>
          </section>
          {preview.length > 0 && (
            <section className="card" data-testid="difficulty-preview">
              <h2>Ce qui sera dur</h2>
              <ul className="preview-lines">
                {preview.map((l) => (
                  <li key={l.topic} className={`pressure-${l.level}`}>
                    <span className={`pill ${l.level === 'forte' ? 'danger' : l.level === 'moyenne' ? 'warn' : 'ok'}`}>{l.level === 'forte' ? 'Fort' : l.level === 'moyenne' ? 'Moyen' : 'Faible'}</span>
                    <span><b>{l.topic}.</b> {l.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {plan && (
            <section className="card" data-testid="acquisition">
              <h2>L’opération : {pick.club.name}</h2>
              <ul className="ledger small">
                <li><span>Valeur estimée des actions du club</span><strong>{k(plan.equityValue)}</strong></li>
                {plan.price > 0 && <li><span>Prix de {Math.round(plan.stake * 100)} % des actions, payé aux vendeurs</span><strong>{k(plan.price)}</strong></li>}
                {plan.fees > 0 && <li><span>Frais (avocats, audit)</span><strong>{k(plan.fees)}</strong></li>}
                {plan.loan > 0 && <li><span>dont crédit d’acquisition personnel</span><strong>{k(plan.loan)}</strong></li>}
                {plan.price === 0 && <li><span>Héritage de {Math.round(plan.stake * 100)} % des actions</span><strong>{formatEuros(cents(0))}</strong></li>}
                <li><span>Votre patrimoine hors club au départ</span><strong>{k(plan.otherWealth)}</strong></li>
                {plan.clubNeeds > 0 && <li><span>Besoins du club à couvrir bientôt (dettes, licence)</span><strong className="neg">{k(plan.clubNeeds)}</strong></li>}
              </ul>
              <p className="muted small">La dette du club ({k(Math.max(0, plan.netDebt))} nette) reste dans le club : vous ne la remboursez que si vous le décidez.</p>
            </section>
          )}
        </>
      )}

      <div className="sticky-cta wizard-nav">
        {step > 0 ? <button className="secondary" onClick={() => go(step - 1)}>Retour</button> : <span />}
        {step < 3 ? (
          <button className="primary" disabled={step === 2 && !pick} onClick={() => go(step + 1)}>
            {step === 2 ? (pick ? `Continuer avec ${pick.club.name}` : 'Choisissez un club') : `Suivant : ${STEPS[step + 1]}`}
          </button>
        ) : pick && (
          <button className="primary" onClick={start}>
            {ownerMode ? `Reprendre ${pick.club.name}` : `Présider ${pick.club.name}`}
          </button>
        )}
      </div>
    </main>
  );
}
