/**
 * Gestion totale pendant le match : remplacements et consignes donnés en direct. Le match est rejoué à chaque ordre à
 * partir du même tirage : tout ce qui s'est passé avant l'ordre reste identique, seule la suite change.
 */
import type { TeamOrders } from '../match/engine.ts';
import { isAvailable } from '../match/lineup.ts';
import { continuer } from './core.ts';
import { assurerTerrain, effetMiTemps, type CauserieMiTemps } from './terrain.ts';
import type { MatchJoue, Partie } from './types.ts';

export type ConsigneJeu = 'normal' | 'attaquer' | 'fermer' | 'presser';
export type OrdreJeu = { minute: number; type: 'consigne'; consigne: ConsigneJeu } | { minute: number; type: 'remplacement'; sort: string; entre: string };

export const CONSIGNES_JEU: Record<ConsigneJeu, { nom: string; texte: string }> = {
  normal: { nom: 'Jeu normal', texte: 'On suit le plan de départ.' },
  attaquer: { nom: 'Attaquer', texte: 'Plus d’occasions, mais on s’expose.' },
  fermer: { nom: 'Fermer', texte: 'Moins d’occasions des deux côtés.' },
  presser: { nom: 'Presser haut', texte: 'Fort pendant vingt minutes, puis les jambes lâchent.' },
};

/** Changements permis dans un match. */
export const CHANGEMENTS_MAX = 5;
/** Minutes de pressing que l'équipe peut tenir. */
const SOUFFLE = 20;

/** Un ordre donné à cette minute prend effet à la prochaine tranche de jeu. */
export function minuteOrdre(minute: number): number {
  return Math.ceil((minute + 0.01) / 5) * 5;
}

/** Traduit les ordres du match et la consigne de mi-temps pour le moteur. */
export function ordresMoteur(ordres: readonly OrdreJeu[], miTemps?: CauserieMiTemps | null): Omit<TeamOrders, 'side'> {
  const tri = [...ordres].sort((a, b) => a.minute - b.minute);
  const plans: { from: number; consigne: ConsigneJeu }[] = tri.flatMap((o) => (o.type === 'consigne' ? [{ from: o.minute, consigne: o.consigne }] : []));
  // « Tout pour l'attaque » et « Fermer la boutique » valent jusqu'à la consigne suivante.
  if (miTemps === 'attaquer' || miTemps === 'fermer') {
    const i = plans.findIndex((x) => x.from > 45);
    plans.splice(i < 0 ? plans.length : i, 0, { from: 45, consigne: miTemps });
  }
  const phases: TeamOrders['phases'] = [];
  let presse = 0;
  plans.forEach((x, i) => {
    const fin = plans[i + 1]?.from ?? 120;
    if (x.consigne !== 'presser') { phases.push({ from: x.from, ...effetConsigne(x.consigne) }); return; }
    const reste = Math.max(0, SOUFFLE - presse);
    if (reste > 0) phases.push({ from: x.from, own: 1.14, opp: 0.93 });
    if (x.from + reste < fin) phases.push({ from: x.from + reste, own: 0.92, opp: 1.12 });
    presse += fin - x.from;
  });
  return { subs: tri.flatMap((o) => (o.type === 'remplacement' ? [{ minute: o.minute, offId: o.sort, onId: o.entre }] : [])), phases };
}

function effetConsigne(c: Exclude<ConsigneJeu, 'presser'>): { own: number; opp: number } {
  if (c === 'normal') return { own: 1, opp: 1 };
  return effetMiTemps({} as Partie, c);
}

/** Qui est sur le terrain et qui peut entrer, à cette minute du match affiché. */
export function bancEnDirect(p: Partie, m: MatchJoue, minute: number): { terrain: string[]; banc: string[]; restants: number } {
  const cote = m.homeId === p.clubId ? 'home' : 'away';
  const lu = m.result.lineups[cote];
  const terrain = new Set(lu.starters.map((s) => s.playerId));
  const banc = new Set(lu.bench);
  let faits = 0;
  for (const e of m.result.events) {
    if (e.minute > minute || !('side' in e) || e.side !== cote) continue;
    if (e.type === 'sub') { terrain.delete(e.offId); terrain.add(e.onId); banc.delete(e.onId); faits++; }
    if (e.type === 'red') terrain.delete(e.playerId);
  }
  // Un blessé sans remplaçant ne rejoue pas.
  for (const e of m.result.events) if (e.type === 'injury' && e.minute <= minute && e.side === cote) terrain.delete(e.playerId);
  return { terrain: [...terrain].filter((id) => p.players[id]), banc: [...banc].filter((id) => p.players[id] && isAvailable(p.players[id]!, 'cup')), restants: Math.max(0, CHANGEMENTS_MAX - faits) };
}

/** Le match du jour avec ces ordres, sans rien changer à la partie. */
export function rejouerMatch(p: Partie, ordres: readonly OrdreJeu[], miTemps: CauserieMiTemps | null): MatchJoue | null {
  const copie = (globalThis as unknown as { structuredClone: <T>(x: T) => T }).structuredClone(p);
  donnerOrdres(copie, ordres, miTemps);
  return continuer(copie).match ?? null;
}

/** Ordres retenus pour le match du jour, juste avant de le jouer pour de vrai. */
export function donnerOrdres(p: Partie, ordres: readonly OrdreJeu[], miTemps: CauserieMiTemps | null): void {
  const t = assurerTerrain(p);
  t.ordres = [...ordres];
  t.miTemps = miTemps;
}
