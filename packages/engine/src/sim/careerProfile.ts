/**
 * Reprise 0.67 · lot 2 : carrière d'un joueur vue par le président.
 *
 * - Agent : un intermédiaire générique (nom inventé, jamais une personne réelle), avec sa commission et son
 *   influence. L'influence accélère les démarches du joueur (sim/ambitions.ts) ; la commission est payée quand le
 *   club revalorise le contrat à la demande du joueur.
 * - Préférences : rôle voulu, pays préféré, statut dans le vestiaire. Elles pèsent sur le choix entre deux offres et
 *   sur la façon dont une demande se propage (un leader entraîne le vestiaire).
 * - Historique : matchs joués, titularisations et minutes, saison en cours et saisons passées.
 *
 * Tout est déterministe (graine du monde + identifiant). Ce sont des règles du jeu, pas des données réelles.
 */
import type { Career } from '../career.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { ageAt } from '../world/dates.ts';
import { playerAbility } from '../world/positions.ts';
import type { Player } from '../world/types.ts';
import { simOf, type CareerLine } from './core.ts';
import { minutesSince } from './careers.ts';
import { personaOf } from './people.ts';

export interface Intermediary {
  id: string;
  name: string;
  /** Commission sur les contrats négociés (part du salaire annuel brut). */
  commission: number;
  /** 0 à 1 : réseau, accès à la presse et aux clubs étrangers. */
  influence: number;
}

const FIRST = ['Alain', 'Bruno', 'Cédric', 'Dirk', 'Eric', 'Fabrice', 'Geert', 'Hugo', 'Ivan', 'Joris', 'Karim', 'Luc', 'Marco', 'Nabil', 'Olivier', 'Pieter', 'Rachid', 'Serge', 'Tom', 'Wim', 'Yannick', 'Samir', 'Koen', 'Didier'];
const LAST = ['Vandamme', 'Lemaire', 'Peeters', 'Moreau', 'Claes', 'Benali', 'Dumont', 'Willems', 'Ferreira', 'Jacobs', 'Lambrecht', 'Renard', 'Maes', 'Haddad', 'Verbeke', 'Collard', 'Mertens', 'Dubois', 'Smet', 'Laurent'];
const POOL = 24;

/** Intermédiaires actifs dans la partie (générés une fois par graine). */
export function intermediaries(seed: string): Intermediary[] {
  const r = Rng.fromSeed(deriveSeed(seed, 'intermediaires'));
  const used = new Set<string>();
  const out: Intermediary[] = [];
  for (let i = 0; out.length < POOL && i < 200; i++) {
    const name = `${FIRST[r.int(0, FIRST.length - 1)]} ${LAST[r.int(0, LAST.length - 1)]}`;
    if (used.has(name)) continue;
    used.add(name);
    out.push({ id: `int-${out.length + 1}`, name, commission: Math.round((0.05 + r.next() * 0.05) * 1000) / 1000, influence: Math.round((0.15 + r.next() * 0.8) * 100) / 100 });
  }
  return out.sort((a, b) => b.influence - a.influence || a.id.localeCompare(b.id));
}

/** L'agent d'un joueur : les meilleurs joueurs sont représentés par les intermédiaires les plus influents. */
export function playerAgent(c: Career, p: Player): Intermediary {
  const pool = intermediaries(c.world.seed);
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'agent-joueur', p.id));
  const level = Math.max(0, Math.min(1, (Math.max(playerAbility(p), p.potential * 0.8) - 8) / 9));
  const tier = Math.floor((1 - level) * (pool.length - 6));
  return pool[Math.min(pool.length - 1, tier + r.int(0, 5))]!;
}

export type SquadStatus = 'leader' | 'cadre' | 'titulaire' | 'rotation' | 'espoir';
export const STATUS_LABEL: Record<SquadStatus, string> = { leader: 'Leader du vestiaire', cadre: 'Cadre', titulaire: 'Titulaire', rotation: 'Joueur de rotation', espoir: 'Espoir' };

/** Statut dans le vestiaire : âge, rang de niveau dans l'effectif, ancienneté au club (saisons suivies). */
export function squadStatus(c: Career, p: Player): SquadStatus {
  const club = c.world.clubs[p.clubId ?? c.clubId];
  const age = ageAt(p.birthDate, c.world.currentDate);
  const ranked = (club?.playerIds ?? []).map((id) => c.world.players[id]!).filter((x) => x && !x.left).sort((a, b) => playerAbility(b) - playerAbility(a) || a.id.localeCompare(b.id));
  const rank = ranked.findIndex((x) => x.id === p.id) + 1 || 99;
  const seasons = (simOf(c).careers?.[p.id] ?? []).filter((l) => l.clubId === p.clubId).length;
  if (age >= 27 && rank <= 6 && (seasons >= 1 || age >= 30)) return 'leader';
  if (age >= 25 && rank <= 11) return 'cadre';
  if (rank <= 11) return 'titulaire';
  if (age <= 21) return 'espoir';
  return 'rotation';
}

export interface Preferences {
  role: 'titulaire' | 'rotation';
  /** Pays où il aimerait jouer (code), ou null s'il n'a pas de préférence. */
  country: string | null;
  countryLabel: string;
}

const ABROAD: [string, string][] = [['ENG', 'Angleterre'], ['GER', 'Allemagne'], ['FRA', 'France'], ['NED', 'Pays-Bas'], ['ITA', 'Italie'], ['ESP', 'Espagne']];

export function preferencesOf(c: Career, p: Player): Preferences {
  const pr = personaOf(c, p);
  const home = c.world.clubs[c.clubId]?.country ?? 'BEL';
  const r = Rng.fromSeed(deriveSeed(c.world.seed, 'preference-pays', p.id));
  const pick = ABROAD[r.int(0, ABROAD.length - 1)]!;
  const role = pr.ambition >= 0.55 || pr.patience < 0.35 ? 'titulaire' : 'rotation';
  if (pr.roots >= 0.6) return { role, country: home, countryLabel: home === 'BEL' ? 'rester en Belgique' : 'rester au pays' };
  if (pr.ambition >= 0.6) return { role, country: pick[0], countryLabel: `jouer en ${pick[1]}` };
  return { role, country: null, countryLabel: 'pas de préférence' };
}

export interface PlayerHistory {
  season: { apps: number; starts: number; minutes: number; possible: number };
  past: CareerLine[];
}

export function playerHistory(c: Career, p: Player): PlayerHistory {
  const m = minutesSince(c, p, '0000-01-01');
  return { season: { apps: m.apps, starts: m.starts, minutes: m.minutes, possible: m.possible }, past: [...(simOf(c).careers?.[p.id] ?? [])].sort((a, b) => b.season - a.season) };
}
