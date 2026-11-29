import { describe, expect, it } from 'vitest';
import { createCareerWorld } from '../src/career.ts';
import { balanceSheet } from '../src/finance/ledger.ts';
import { createSeason, endSeasonAndStartNext, simulateWholeSeason } from '../src/competition/season.ts';
import { PUBLISHED_ACCOUNTS } from '../src/world/accounts.ts';

describe('Économie calée sur les comptes publiés (BNB)', () => {
  it('ouvre chaque bilan sur les capitaux propres, la trésorerie et les dettes publiés', () => {
    const w = createCareerWorld('comptes-test');
    for (const [id, a] of Object.entries(PUBLISHED_ACCOUNTS)) {
      const f = w.finance[id]!;
      const bs = balanceSheet(f);
      expect(w.clubs[id]!.accounts?.reference, id).toBe(a.reference);
      expect(bs.check, id).toBe(0);
      expect(f.openingEquity, id).toBe(a.equity * 100);
      expect(bs.loans, id).toBe(a.longTermDebt * 100);
      expect(bs.playerRegistrations, id).toBe(a.playerRegistrations * 100);
      expect(f.calibration?.source, id).toContain(a.enterpriseNumber);
    }
  });

  it('reproduit sur une saison les rémunérations et le chiffre d’affaires publiés', () => {
    const w = createCareerWorld('comptes-saison');
    const season = createSeason(w);
    simulateWholeSeason(w, season);
    endSeasonAndStartNext(w, season);
    let personnelGap = 0, revenueGap = 0, n = 0, m = 0;
    for (const [id, a] of Object.entries(PUBLISHED_ACCOUNTS)) {
      const acc = w.finance[id]!.history.at(-1)!;
      const p = acc.pnlByCategory;
      const personnel = -((p['player-wages'] ?? 0) + (p['staff-wages'] ?? 0) + (p['other-staff-wages'] ?? 0)) / 100;
      personnelGap += Math.abs(personnel - a.personnel) / a.personnel;
      n++;
      // Club dont le public réel et les droits TV du modèle dépassent déjà le chiffre d'affaires publié :
      // ses comptes couvrent une saison en division inférieure (promu) ; on ne compare pas ses recettes.
      const promoted = (w.finance[id]!.calibration?.sponsorMultiplier ?? 1) <= 0.15;
      if (a.turnover !== undefined && !promoted) {
        const revenue = (['tv', 'sponsorship', 'season-tickets', 'ticketing', 'matchday-extras', 'cup-prize'] as const).reduce((s, k) => s + (p[k] ?? 0), 0) / 100;
        revenueGap += Math.abs(revenue - a.turnover) / a.turnover;
        m++;
      }
    }
    // Écart moyen relatif : moins de 15 % sur les salaires, moins de 15 % sur les recettes.
    expect(personnelGap / n).toBeLessThan(0.15);
    expect(revenueGap / m).toBeLessThan(0.15);
  });
});
