/** Onglet Club : 4 familles puis sous-onglets, chacun avec son chiffre clé (phase 4, choix de Simon du 30/11/2026). */
import { boardOf, currentOccupancy, isOwnerMode, ownerState, stakePct, territoryOf, wealth, type Career } from '@president-fc/engine';
import { compactEuros } from './ui.tsx';

export type ClubTabId = 'squad' | 'mercato' | 'finances' | 'stadium' | 'campus' | 'image' | 'gazette' | 'owner' | 'wealth' | 'territory' | 'staff' | 'mandates' | 'audit';

export function ClubTiles({ career, current, onPick }: { career: Career; current: ClubTabId; onPick: (id: ClubTabId) => void }) {
  const { world, clubId } = career;
  const f = world.finance[clubId]!;
  const squad = Object.values(world.players).filter((p) => p.clubId === clubId).length;
  const occ = currentOccupancy(career);
  const board = boardOf(career);
  const staffIds = world.clubs[clubId]!.staffIds as Record<string, string | null>;
  const vacant = Object.values(staffIds).filter((v) => !v).length;
  const pending = career.proposals.filter((p) => p.status === 'pending').length;
  const transferLeft = (f.budget.transfers - f.transferSpent) / 100;
  const terr = territoryOf(career);
  const low = Object.values(terr.relations).filter((v) => v < 30).length;
  const running = terr.projects.filter((p) => p.status === 'running').length;
  const owner = isOwnerMode(career) ? wealth(career) : null;
  const tiles: { id: ClubTabId; label: string; icon: string; value: string; alert?: boolean }[] = [
    { id: 'squad', label: 'Effectif', icon: 'users', value: `${squad} joueurs` },
    { id: 'mercato', label: 'Mercato', icon: 'transfer', value: `${compactEuros(Math.max(0, transferLeft))} dispo`, alert: pending > 0 },
    { id: 'finances', label: 'Finances', icon: 'euro', value: compactEuros(f.cash / 100), alert: f.cash < 0 },
    { id: 'stadium', label: 'Stade', icon: 'shield', value: occ.matches ? `${Math.round(occ.fillPct)} % rempli` : 'remplissage –' },
    { id: 'image', label: 'Image et presse', icon: 'chart', value: career.press?.interviews.some((i) => i.status === 'pending') ? 'interview demandée' : f.image ? `public ${Math.round(f.image.public)}/100` : '–', alert: (!!f.image && f.image.groups.ultras < 25) || !!career.press?.interviews.some((i) => i.status === 'pending') },
    ...(owner
      ? [
          { id: 'wealth' as const, label: 'Mon patrimoine', icon: 'euro', value: compactEuros(owner.net / 100), alert: owner.runwayMonths < 6 || !!ownerState(career).distressSince },
          { id: 'owner' as const, label: 'Propriété', icon: 'desk', value: `${Math.round(stakePct(ownerState(career)) * 100)} % des actions` },
        ]
      : [{ id: 'owner' as const, label: 'Actionnaire', icon: 'desk', value: `confiance ${board.confidence}`, alert: board.confidence < 30 }]),
    // Territoire : partenaires locaux et subsides belges ; ailleurs, reporté (ADR 0008).
    ...((career.world.country ?? 'BEL') !== 'BEL' ? [] : [{ id: 'territory' as const, label: 'Territoire', icon: 'shield', value: low ? `${low} relation${low > 1 ? 's' : ''} tendue${low > 1 ? 's' : ''}` : running ? `${running} projet${running > 1 ? 's' : ''} en cours` : 'réseau local', alert: low > 0 }]),
    { id: 'staff', label: 'Staff', icon: 'users', value: vacant ? `${vacant} poste${vacant > 1 ? 's' : ''} vacant${vacant > 1 ? 's' : ''}` : 'au complet', alert: vacant > 0 },
    { id: 'mandates', label: 'Mandats', icon: 'week', value: 'délégation' },
    { id: 'audit', label: 'Historique', icon: 'clock', value: `${career.history.length} saison${career.history.length > 1 ? 's' : ''}` },
  ];
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const owned = !!owner;
  type Fam = { id: string; label: string; full: string; ids: ClubTabId[] };
  const families: Fam[] = ([
    { id: 'sport', label: 'Sport', full: 'Sport', ids: ['squad', 'mercato', 'staff', 'mandates'] },
    { id: 'gestion', label: 'Gestion', full: 'Gestion du club', ids: ['finances', 'stadium', 'image', 'territory'] },
    { id: 'propriete', label: owned ? 'Propriété' : 'Actionnaire', full: owned ? 'Propriété et patrimoine' : 'Relation avec l’actionnaire', ids: ['owner', 'wealth'] },
    { id: 'historique', label: 'Historique', full: 'Historique', ids: ['audit'] },
  ] as Fam[]).map((f) => ({ ...f, ids: f.ids.filter((id) => byId.has(id)) }));
  const fam = families.find((f) => f.ids.includes(current)) ?? families[0]!;
  return (
    <nav className="club-nav" aria-label="Sections du club" data-testid="club-nav">
      <div className="club-families" role="tablist">
        {families.map((f) => (
          <button key={f.id} data-fam-ids={f.ids.join(' ')} role="tab" aria-selected={f === fam} title={f.full} className={f === fam ? 'on' : ''} onClick={() => onPick(f.ids[0]!)}>
            {f.label}
            {f.ids.some((id) => byId.get(id)?.alert) && <span className="fam-alert" aria-label="à surveiller" />}
          </button>
        ))}
      </div>
      {fam.ids.length > 1 && (
        <div className="subtabs">
          {fam.ids.map((id) => {
            const t = byId.get(id)!;
            return (
              <button key={id} data-tab={id} className={current === id ? 'on' : ''} aria-current={current === id ? 'page' : undefined} onClick={() => onPick(id)}>
                {t.label}
                <small>{t.value}</small>
                {t.alert && <span className="warn-mark" aria-label="à surveiller" />}
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
}
