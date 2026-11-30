/**
 * Règles de championnat du monde actif : règles belges par défaut, nombre de relégués du pack de
 * ligue ailleurs (phase 3C).
 */
import { isPackCountry, PACKS } from '../world/packs.ts';
import type { World } from '../world/types.ts';
import { DEFAULT_LEAGUE_RULES, type LeagueRules } from './types.ts';

export function leagueRulesFor(world: World): LeagueRules {
  const country = world.country;
  if (!isPackCountry(country)) return DEFAULT_LEAGUE_RULES;
  const relegatedCount = PACKS[country].relegated;
  return { ...DEFAULT_LEAGUE_RULES, relegatedCount, promotedCount: relegatedCount };
}
