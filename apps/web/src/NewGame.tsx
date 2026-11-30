import { useMemo, useState } from 'react';
import {
  CONFEDERATIONS, DIFFICULTIES, OWNER_PROFILES, PACKS, ROUTES, acquisitionPlan, bindWorld, countriesOf, createCareerWorld, isPackCountry, expectationLabel, importSquads, newCareer, newOwnerCareer, selectableClubs,
  type AcquisitionRoute, type Career, type ConfederationId, type Difficulty, type Involvement, type SquadImportReport, type WealthProfile,
} from '@president-fc/engine';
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
  const [difficulty, setDifficulty] = useState<Difficulty>('confortable');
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
  const clubs = selectableClubs(world).filter((c) => c.divisionId === division);
  const pick = chosen ? selectableClubs(world).find((c) => c.club.id === chosen) : undefined;
  // Aperçu de l'opération d'acquisition (sur un monde jetable : la vraie partie est créée au démarrage).
  const plan = useMemo(() => {
    if (mode !== 'owner' || !chosen) return null;
    try {
      return acquisitionPlan(newCareer({ world: createCareerWorld(seed, 2026, countryCode), clubId: chosen, presidentName: '' }), { route, difficulty });
    } catch {
      return null;
    } finally {
      bindWorld(world);
    }
  }, [mode, chosen, seed, route, difficulty, countryCode, world]);
  const confCountries = countriesOf(conf);
  const playable = confCountries.filter((x) => x.status === 'jouable');
  const pack = isPackCountry(countryCode) ? PACKS[countryCode] : null;
  const divisions = world.divisions.filter((d) => d.simulated);
  const pickCountry = (code: string) => { setCountryCode(code); setChosen(null); setDivision('D1'); setCsv(null); setCsvReport(null); };
  const start = () => {
    if (!pick) return;
    const w = buildWorld();
    onStart(mode === 'owner'
      ? newOwnerCareer({ world: w, clubId: pick.club.id, name, profile, route, difficulty, involvement })
      : newCareer({ world: w, clubId: pick.club.id, presidentName: name, involvement }));
  };

  return (
    <main className="shell">
      <header>
        <h1>Président FC</h1>
        <p className="tagline">Le joueur dirige le club. Le staff le fait fonctionner.</p>
      </header>
      {slots.length > 0 && onResume && !onCancel && (
        <section className="card">
          <h2>Reprendre une partie</h2>
          <SlotList slots={slots} onResume={onResume} />
        </section>
      )}
      <section className="card">
        <h2>Nouvelle partie · saison {seasonLabel(world.seasonYear)}</h2>
        <label className="field">
          <span>Votre nom de président</span>
          <input value={name} maxLength={40} placeholder="Président" onChange={(e) => setName(e.target.value)} />
        </label>
        <p className="muted small">{pack
          ? `Les vrais clubs de ${pack.league} (${divisions[0]!.clubIds.length} clubs), avec leurs stades et leur rang réel. Les joueurs sont inventés ; ${pack.simplified[0]!.charAt(0).toLowerCase()}${pack.simplified[0]!.slice(1)}.`
          : 'Les vrais clubs belges de la saison 2026-27 : Jupiler Pro League (18 clubs) et Challenger Pro League (15, dont 4 équipes U23 qu’on ne peut pas présider). Les joueurs sont inventés.'}</p>
        <div className="row-between">
          <button className="link" onClick={() => { setSeed(randomSeed()); setChosen(null); }}>Générer d’autres effectifs</button>
          <button className="link" onClick={onImport}>Importer une sauvegarde</button>
        </div>
        {onCancel && <button className="link" onClick={onCancel}>Revenir à la partie en cours</button>}
      </section>

      <section className="card" data-testid="country-pick">
        <h2>Le pays</h2>
        <div className="segmented wrap ops-tabs">
          {(Object.keys(CONFEDERATIONS) as ConfederationId[]).map((x) => (
            <button key={x} className={conf === x ? 'on' : ''} onClick={() => setConf(x)}>{CONFEDERATIONS[x].name}</button>
          ))}
        </div>
        <p className="muted small">{CONFEDERATIONS[conf].region} · {confCountries.length} associations membres de la FIFA</p>
        <div className="segmented wrap">
          {playable.map((x) => (
            <button key={x.code} className={countryCode === x.code ? 'on' : ''} onClick={() => pickCountry(x.code)}>{x.name}</button>
          ))}
        </div>
        <p className="muted small">{playable.length ? `${confCountries.length - playable.length} autres pays de la ${CONFEDERATIONS[conf].name} arriveront plus tard : un championnat n’ouvre qu’avec ses vrais clubs.` : 'Aucun championnat encore jouable dans cette confédération.'}</p>
      </section>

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
              {(Object.keys(ROUTES) as AcquisitionRoute[]).map((x) => <button key={x} className={route === x ? 'on' : ''} onClick={() => setRoute(x)}>{ROUTES[x].label}</button>)}
            </div>
            <p className="muted small">{ROUTES[route].text}</p>
            <h3>Moyens</h3>
            <div className="segmented">
              {(Object.keys(DIFFICULTIES) as Difficulty[]).map((x) => <button key={x} className={difficulty === x ? 'on' : ''} onClick={() => setDifficulty(x)}>{DIFFICULTIES[x].label}</button>)}
            </div>
          </>
        ) : (
          <p className="small">Un actionnaire vous confie la présidence : il décide des apports, vous rendez des comptes.</p>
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
      </section>

      <section className="card">
        <h2>Votre implication</h2>
        <InvolvementPicker value={involvement} onChange={setInvolvement} />
        <p className="muted small">Modifiable à tout moment dans Club, puis Mandats, où chaque mandat se règle aussi un par un.</p>
      </section>

      {divisions.length > 1 && (
        <div className="segmented">
          {divisions.map((d) => (
            <button key={d.id} className={division === d.id ? 'on' : ''} onClick={() => setDivision(d.id)}>{d.name}</button>
          ))}
        </div>
      )}

      <section className="card">
        <h2>Choisissez votre club{pack ? ` · ${pack.league}` : ''}</h2>
        <ul className="club-list">
          {clubs.map(({ club, expectedPosition, scenario }) => (
            <li key={club.id}>
              <button className={`club-pick ${chosen === club.id ? 'on' : ''}`} onClick={() => setChosen(club.id)}>
                <span className="swatch" style={{ background: `linear-gradient(135deg, ${club.colors[0]} 50%, ${club.colors[1]} 50%)` }} />
                <span className="club-info">
                  <strong>{club.name}</strong>
                  <span className="muted small">{club.city} · {thousands(club.stadiumCapacity)} places{club.estimated?.includes('capacity') ? ' (estim.)' : ''} · réputation {club.reputation}</span>
                  <span className="small"><span className="scenario">{scenario.label}</span> · {expectationLabel(expectedPosition, clubs.length, division === 'D1' ? 1 : 2)}</span>
                  {scenario.id === 'indebted' && <span className="muted small">{scenario.challenge}</span>}
                  {club.heritage && <span className="muted small">{club.heritage}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {pick && plan && (
        <section className="card" data-testid="acquisition">
          <h2>L’opération : {pick.club.name}</h2>
          <ul className="ledger small">
            <li><span>Valeur estimée des actions du club</span><strong>{k(plan.equityValue)}</strong></li>
            {plan.price > 0 && <li><span>Prix de {Math.round(plan.stake * 100)} % des actions, payé aux vendeurs</span><strong>{k(plan.price)}</strong></li>}
            {plan.fees > 0 && <li><span>Frais (avocats, audit)</span><strong>{k(plan.fees)}</strong></li>}
            {plan.loan > 0 && <li><span>dont crédit d’acquisition personnel</span><strong>{k(plan.loan)}</strong></li>}
            {plan.price === 0 && <li><span>Héritage de {Math.round(plan.stake * 100)} % des actions</span><strong>0 €</strong></li>}
            <li><span>Votre patrimoine hors club au départ</span><strong>{k(plan.otherWealth)}</strong></li>
            {plan.clubNeeds > 0 && <li><span>Besoins du club à couvrir bientôt (dettes, licence)</span><strong style={{ color: 'var(--loss)' }}>{k(plan.clubNeeds)}</strong></li>}
          </ul>
          <p className="muted small">La dette du club ({k(Math.max(0, plan.netDebt))} nette) reste dans le club : vous ne la remboursez que si vous le décidez.</p>
        </section>
      )}

      {pick && (
        <div className="sticky-cta">
          <button className="primary" onClick={start}>
            {mode === 'owner' ? `Reprendre ${pick.club.name}` : `Présider ${pick.club.name}`}
          </button>
        </div>
      )}
    </main>
  );
}
