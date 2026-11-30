/** Onglet Club en grille de tuiles, chacune avec son chiffre clé (choix de Simon, 29/11/2026). */
import { boardOf, currentOccupancy, isOwnerMode, ownerState, stakePct, territoryOf, wealth, type Career } from '@president-fc/engine';
import { Icon, compactEuros } from './ui.tsx';

export type ClubTabId = 'squad' | 'mercato' | 'finances' | 'stadium' | 'image' | 'owner' | 'wealth' | 'territory' | 'staff' | 'mandates' | 'audit';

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
  return (
    <div className="segmented tiles-nav">
      {tiles.map((t) => (
        <button key={t.id} className={`${current === t.id ? 'on' : ''}${t.alert ? ' warn' : ''}`} onClick={() => onPick(t.id)}>
          <Icon name={t.icon} size={18} />
          <span className="tn-label">{t.label}</span>
          <small>{t.value}</small>
        </button>
      ))}
    </div>
  );
}
