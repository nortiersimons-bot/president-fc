import { useMemo, useState } from 'react';
import { createCareerWorld, expectationLabel, importSquads, newCareer, selectableClubs, type Career, type Involvement, type SquadImportReport } from '@president-fc/engine';
import { InvolvementPicker } from './InvolvementPicker.tsx';
import { seasonLabel, thousands } from './format.ts';
import { SlotList } from './SavesMenu.tsx';
import type { SlotMeta } from './storage.ts';
import { Fine } from './ui.tsx';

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
  const [division, setDivision] = useState<'D1' | 'D2'>('D1');
  const [chosen, setChosen] = useState<string | null>(null);
  const [involvement, setInvolvement] = useState<Involvement>('seuils');
  const [csv, setCsv] = useState<string | null>(null);
  const [csvReport, setCsvReport] = useState<SquadImportReport | null>(null);
  const world = useMemo(() => createCareerWorld(seed), [seed]);
  const buildWorld = () => {
    const w = createCareerWorld(seed);
    if (csv) importSquads(w, csv);
    return w;
  };
  const onCsv = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setCsv(text);
    setCsvReport(importSquads(createCareerWorld(seed), text));
  };
  const clubs = selectableClubs(world).filter((c) => c.divisionId === division);
  const pick = chosen ? selectableClubs(world).find((c) => c.club.id === chosen) : undefined;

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
        <p className="muted small">Les vrais clubs belges de la saison 2026-27 : Jupiler Pro League (18 clubs) et Challenger Pro League (15, dont 4 équipes U23 qu’on ne peut pas présider). Stades, capacités et force des équipes sont tirés de sources publiques ; les joueurs sont inventés.</p>
        <div className="row-between">
          <button className="link" onClick={() => { setSeed(randomSeed()); setChosen(null); }}>Générer d’autres effectifs</button>
          <button className="link" onClick={onImport}>Importer une sauvegarde</button>
        </div>
        {onCancel && <button className="link" onClick={onCancel}>Revenir à la partie en cours</button>}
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

      <div className="segmented">
        {(['D1', 'D2'] as const).map((d) => (
          <button key={d} className={division === d ? 'on' : ''} onClick={() => setDivision(d)}>{d === 'D1' ? 'Jupiler Pro League' : 'Challenger Pro League'}</button>
        ))}
      </div>

      <section className="card">
        <h2>Choisissez votre club</h2>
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

      {pick && (
        <div className="sticky-cta">
          <button
            className="primary"
            onClick={() => onStart(newCareer({ world: buildWorld(), clubId: pick.club.id, presidentName: name, involvement }))}
          >
            Présider {pick.club.name}
          </button>
        </div>
      )}
    </main>
  );
}
