/**
 * Reconstruction · Lot B : caractère des joueurs (joueurs générés : aucun trait ne vise une personne réelle).
 *
 * Chaque joueur reçoit, de façon déterministe (graine du monde + identifiant), des traits de 0 à 1 :
 * - ambition : veut jouer plus haut, plus souvent, et le fait savoir ;
 * - patience : supporte d'attendre son tour ;
 * - loyauté : attaché au club, rechigne à partir ;
 * - argent : sensible au salaire ;
 * - pression : résiste mal aux critiques et aux mauvaises séries ;
 * - attache : attaché à sa région (joueur du pays du club).
 * Les traits évoluent avec l'âge (la patience augmente, l'ambition baisse après 30 ans) et avec les faits de la partie
 * (une promesse rompue entame la loyauté). Ce sont des règles du jeu, pas des statistiques réelles.
 */
import type { Career } from '../career.ts';
import { Rng, deriveSeed } from '../rng.ts';
import { ageAt } from '../world/dates.ts';
import type { Player } from '../world/types.ts';
import { simOf } from './core.ts';

export interface Persona {
  ambition: number;
  patience: number;
  loyalty: number;
  money: number;
  pressure: number;
  roots: number;
  /** Décalage dû aux faits de la partie (promesses, désaveux), borné. */
  loyaltyShift?: number;
}

export const TRAIT_LABEL: Record<keyof Omit<Persona, 'loyaltyShift'>, string> = {
  ambition: 'Ambitieux', patience: 'Patient', loyalty: 'Fidèle au club', money: 'Attentif au salaire', pressure: 'Fragile sous pression', roots: 'Attaché à sa région',
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Traits de naissance, déterministes. */
function innate(seed: string, p: Player, country: string | undefined): Persona {
  const r = Rng.fromSeed(deriveSeed(seed, 'persona', p.id));
  const b = () => (r.next() + r.next()) / 2; // en cloche autour de 0,5
  return {
    ambition: clamp01(b() + (p.potential >= 15 ? 0.15 : 0)),
    patience: b(),
    loyalty: b(),
    money: b(),
    pressure: b(),
    roots: clamp01(b() * 0.6 + (country && p.nationality === country ? 0.4 : 0)),
  };
}

/** Caractère du joueur aujourd'hui (âge et faits de la partie compris). */
export function personaOf(c: Career, p: Player): Persona {
  const country = c.world.clubs[c.clubId]?.country ?? 'BEL';
  const base = innate(c.world.seed, p, country);
  const age = ageAt(p.birthDate, c.world.currentDate);
  const shift = simOf(c).personas?.[p.id] ?? 0;
  return {
    ...base,
    ambition: clamp01(base.ambition - Math.max(0, age - 30) * 0.05),
    patience: clamp01(base.patience + Math.max(0, age - 24) * 0.02),
    loyalty: clamp01(base.loyalty + shift),
  };
}

/** Un fait de la partie modifie durablement la loyauté d'un joueur (borné à ±0,4). */
export function shiftLoyalty(c: Career, playerId: string, delta: number): void {
  const s = simOf(c);
  s.personas ??= {};
  s.personas[playerId] = Math.max(-0.4, Math.min(0.4, (s.personas[playerId] ?? 0) + delta));
}

/** Deux ou trois traits marquants, pour l'affichage. */
export function personaTraits(pr: Persona): string[] {
  const out: string[] = [];
  for (const k of ['ambition', 'patience', 'loyalty', 'money', 'pressure', 'roots'] as const) if (pr[k] >= 0.68) out.push(TRAIT_LABEL[k]);
  if (pr.patience <= 0.3) out.push('Impatient');
  if (pr.loyalty <= 0.3) out.push('Peu attaché au club');
  return out.slice(0, 3);
}
