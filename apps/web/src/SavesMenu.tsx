import { UI_LABEL, type UiMode } from './p5/flag.ts';
import { useState } from 'react';
import { setThemePref, themePref, type ThemePref } from './theme.ts';
import { ENGINE_VERSION, type Career } from '@president-fc/engine';
import { longDate } from './format.ts';
import type { RestorePoint, SlotMeta, StorageStatus } from './storage.ts';
import { useInstallPrompt } from './pwa.ts';

function when(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? `aujourd’hui à ${time}` : `le ${d.toLocaleDateString('fr-BE', { day: 'numeric', month: 'short' })} à ${time}`;
}

function size(bytes: number): string {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(bytes / 1000))} ko`;
}

/** Liste des parties enregistrées sur l'appareil. */
export function SlotList({ slots, activeId, onResume, onDelete }: {
  slots: SlotMeta[];
  activeId?: string | null;
  onResume: (slotId: string) => void;
  onDelete?: (slot: SlotMeta) => void;
}) {
  if (!slots.length) return <p className="muted small">Aucune autre partie sur cet appareil.</p>;
  return (
    <ul className="slots-list">
      {slots.map((s) => (
        <li key={s.slotId} className={s.slotId === activeId ? 'on' : ''}>
          <span className="swatch" style={{ background: s.color }} />
          <span className="slot-info">
            <strong>{s.clubName}</strong>
            <span className="muted small">{s.divisionName} · {longDate(s.gameDate)}</span>
            <span className="muted small">{s.presidentName} · enregistrée {when(s.savedAt)}</span>
          </span>
          <span className="slot-actions">
            {s.slotId === activeId ? <span className="pill">En cours</span> : <button className="secondary" onClick={() => onResume(s.slotId)}>Reprendre</button>}
            {onDelete && s.slotId !== activeId && (
              <button className="link danger-link" onClick={() => onDelete(s)} aria-label={`Supprimer la partie ${s.clubName}`}>Supprimer</button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface SavesMenuProps {
  career: Career;
  savedAt: string | null;
  slotId: string;
  slots: SlotMeta[];
  points: RestorePoint[];
  storage: StorageStatus | null;
  canShare: boolean;
  onClose: () => void;
  onSeasonReview: () => void;
  ui: UiMode;
  onUi: (m: UiMode) => void;
  onExport: (mode: 'download' | 'share') => void;
  onImport: () => void;
  onNewGame: () => void;
  onResume: (slotId: string) => void;
  onDelete: (slot: SlotMeta) => void;
  onRestore: (point: RestorePoint) => void;
}

export function SavesMenu(p: SavesMenuProps) {
  const { canInstall, installed, install } = useInstallPrompt();
  const others = p.slots.filter((s) => s.slotId !== p.slotId);
  const current = p.slots.find((s) => s.slotId === p.slotId);
  return (
    <div className="sheet-backdrop" onClick={p.onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Menu">
        <button className="sheet-close" onClick={p.onClose} aria-label="Fermer">✕</button>
        <h2>Menu</h2>

        <h3>Cette partie</h3>
        <p className="small">
          Président : {p.career.presidentName}. Enregistrée automatiquement sur cet appareil
          {p.savedAt ? `, dernière fois ${when(p.savedAt)}` : ''}{current ? ` (${size(current.bytes)})` : ''}.
        </p>
        {p.storage && !p.storage.persisted && (
          <p className="notice-warn small">
            Le navigateur n’a pas garanti la conservation des données : il peut les effacer s’il manque de place, et
            « Effacer les données » de Chrome les supprime. Exportez la partie de temps en temps.
          </p>
        )}
        {p.storage?.persisted && <p className="muted small">Données protégées : le navigateur ne les effacera pas de lui-même.</p>}
        <div className="btn-row">
          <button className="secondary" onClick={() => p.onExport('download')}>Exporter (fichier)</button>
          {p.canShare && <button className="secondary" onClick={() => p.onExport('share')}>Envoyer…</button>}
        </div>
        <button className="secondary block" onClick={p.onSeasonReview}>Bilan de saison</button>

        <h3>Affichage</h3>
        <ThemePick />
        <h3>Interface</h3>
        <div className="segmented ui-pick" role="radiogroup" aria-label="Interface" data-testid="ui-pick">
          {(['classic', 'a', 'b'] as const).map((m) => (
            <button key={m} role="radio" aria-checked={p.ui === m} className={p.ui === m ? 'on' : ''} onClick={() => p.onUi(m)}>{m === 'classic' ? 'Actuelle' : m === 'a' ? 'Nouvelle A' : 'Nouvelle B'}</button>
          ))}
        </div>
        <p className="muted small">{UI_LABEL[p.ui]}. La nouvelle interface est en construction : votre partie reste la même quel que soit le choix.</p>

        <h3>Points de restauration</h3>
        {p.points.length === 0 ? (
          <p className="muted small">Ils sont créés après chaque match du club, à chaque nouveau mois et avant les opérations importantes (transferts, licenciements, apports, fin de saison). Les {5} plus récents sont gardés.</p>
        ) : (
          <ul className="points">
            {p.points.map((pt) => (
              <li key={pt.key}>
                <span>
                  <strong className="small">{pt.label}</strong>
                  <span className="muted small">{longDate(pt.gameDate)} · {when(pt.savedAt)}</span>
                </span>
                <button className="secondary" onClick={() => p.onRestore(pt)}>Revenir</button>
              </li>
            ))}
          </ul>
        )}

        <h3>Mes autres parties</h3>
        <SlotList slots={others} activeId={p.slotId} onResume={p.onResume} onDelete={p.onDelete} />
        <div className="btn-row">
          <button className="secondary" onClick={p.onNewGame}>Nouvelle partie</button>
          <button className="secondary" onClick={p.onImport}>Importer</button>
        </div>

        {!installed && (
          <>
            <h3>Application</h3>
            {canInstall ? (
              <button className="primary block" onClick={() => void install()}>Installer Président FC sur le téléphone</button>
            ) : (
              <p className="muted small">Pour l’installer : menu ⋮ de Chrome, puis « Ajouter à l’écran d’accueil » ou « Installer l’application ». Le jeu fonctionne ensuite sans connexion.</p>
            )}
          </>
        )}
        <p className="muted small">Moteur {ENGINE_VERSION} · univers {p.career.world.seed}</p>
      </div>
    </div>
  );
}

function ThemePick() {
  const [pref, setPref] = useState<ThemePref>(themePref());
  const opts: [ThemePref, string][] = [['auto', 'Auto'], ['dark', 'Sombre'], ['light', 'Clair']];
  return (
    <div className="segmented theme-pick" role="radiogroup" aria-label="Thème" data-testid="theme-pick">
      {opts.map(([v, label]) => (
        <button key={v} role="radio" aria-checked={pref === v} className={pref === v ? 'on' : ''} onClick={() => { setThemePref(v); setPref(v); }}>{label}</button>
      ))}
    </div>
  );
}
