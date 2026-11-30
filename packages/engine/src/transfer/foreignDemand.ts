// Demande des clubs étrangers (données sans dépendance, partagées par le marché et les budgets).

/**
 * Montant que les clubs étrangers dépensent pour des joueurs des clubs belges, par fenêtre.
 * Sources : été 2025, 381 M€ de ventes (D1 et D2, annonce de la Pro League, Belga) ; été 2026,
 * 390 M€ en D1 et environ 20 M€ en D2 (Voetbalkrant, 04/09/2026) ; hiver 2023-24, 80,2 M€ (Sporza,
 * 02/02/2024). Ces totaux comprennent quelques ventes entre clubs belges, simulées à part : le plafond
 * en retient environ 90 % (estimation du jeu, la répartition n'étant pas publiée).
 */
export const FOREIGN_DEMAND_EUROS = { summer: 350_000_000, winter: 70_000_000 } as const;

/**
 * Ventes annuelles aux clubs étrangers des autres championnats jouables (euros, toutes fenêtres) et part
 * de la fenêtre principale. Sources dans docs/sources/transferts-etrangers.md.
 */
export const FOREIGN_DEMAND_BY_COUNTRY: Record<string, { year: number; mainShare: number }> = {
  BEL: { year: FOREIGN_DEMAND_EUROS.summer + FOREIGN_DEMAND_EUROS.winter, mainShare: FOREIGN_DEMAND_EUROS.summer / (FOREIGN_DEMAND_EUROS.summer + FOREIGN_DEMAND_EUROS.winter) },
  // FIFA 2025 : 1,71 Md USD reçus par les clubs français (toutes divisions) ; 90 % pour la L1 (estimation) ; hiver 2026 : 215 M USD.
  FRA: { year: 1_400_000_000, mainShare: 0.87 },
  // FIFA 2025 : 220 M USD de ventes et prêts vers l'étranger ; part de la fenêtre européenne estimée.
  ARG: { year: 200_000_000, mainShare: 0.75 },
  // Été 2025 : 73,75 M€ de ventes en Liga MX (dont des ventes entre clubs mexicains : moitié retenue, estimation), hiver estimé.
  MEX: { year: 60_000_000, mainShare: 0.62 },
  // J1, exercice 2025 : 8 096 M¥ d'indemnités de transfert reçues (Japon et étranger) ; 60 % vers l'étranger (estimation).
  JPN: { year: 27_600_000, mainShare: 0.7 },
  // Maroc 2025 : environ 18 M USD de ventes (rapport Mercato Al Sharq).
  MAR: { year: 16_400_000, mainShare: 0.7 },
  // Nouvelle-Zélande : aucun total publié ; ventes rares des clubs semi-professionnels (estimation).
  NZL: { year: 500_000, mainShare: 0.6 },
};

