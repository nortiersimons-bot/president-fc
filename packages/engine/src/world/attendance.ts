/**
 * Affluences réelles de la Jupiler Pro League 2026-27, moyenne par match à domicile après 7 journées
 * (3 ou 4 matchs à domicile par club). Source : VoetbalBelgie, « De toeschouwersaantallen in de Pro
 * League: 7 clubs +10.000 fans », 23/09/2026. Repère de la saison précédente : Club Brugge 20 805 de
 * moyenne en 2025-26, Dender 2 155 (FootyStats, relevé le 29/11/2026) ; 11 175 de moyenne pour toute
 * la division 2025-26 (Wikipedia).
 *
 * Le jeu règle le public de chaque club sur ces chiffres (finance/calibrate.ts). Les clubs de D2 n'ont
 * pas de chiffre publié : leur public reste celui du modèle, corrigé par leurs comptes.
 */
export const REAL_ATTENDANCE_SOURCE = 'VoetbalBelgie, 23/09/2026 (moyenne après 7 journées de 2026-27)';

export const REAL_ATTENDANCE: Record<string, number> = {
  'club-brugge': 23_731,
  anderlecht: 15_362,
  antwerp: 14_809,
  gent: 13_284,
  standard: 16_262,
  genk: 15_140,
  mechelen: 13_149,
  kortrijk: 7_621,
  'sint-truiden': 7_089,
  'union-sg': 6_929,
  charleroi: 6_833,
  'zulte-waregem': 6_767,
  westerlo: 5_510,
  lommel: 5_264,
  'oh-leuven': 5_208,
  beveren: 5_199,
  'la-louviere': 4_088,
  'cercle-brugge': 4_071,
};
