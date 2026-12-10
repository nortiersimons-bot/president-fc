/**
 * Équipe réserve : elle joue la veille des matchs de l'équipe première, contre la réserve du même adversaire.
 * Elle donne du temps de jeu aux remplaçants (moins de démissions, meilleure progression) et remet les revenants
 * dans le rythme. Il faut onze joueurs disponibles et un délégué, sinon c'est forfait (amende).
 */
import { effetStaff } from './responsables.ts';
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { isAvailable } from '../match/lineup.ts';
import { playerAbility } from '../world/positions.ts';
import type { Partie } from './types.ts';
import { assurerVie, mouvement, niveau, type Resultat } from './vie.ts';

export interface LigneReserve { j: number; g: number; n: number; p: number; bp: number; bc: number; pts: number }

export interface MatchReserve { date: string; adversaire: string; domicile: boolean; pour: number; contre: number; forfait?: boolean; joueurs: string[] }

export interface Reserve {
  active: boolean;
  /** Saison d'inscription. */
  saison: number;
  classement: Record<string, LigneReserve>;
  matchs: MatchReserve[];
  /** Minutes jouées en réserve cette saison. */
  minutes: Record<string, number>;
}

/** Nombre de joueurs gardés pour l'équipe première (titulaires et banc). */
export const NOYAU_A = 16;
const AMENDE_FORFAIT = 75;
const FRAIS_INSCRIPTION = 250;

export function assurerReserve(p: Partie): Reserve {
  p.reserve ??= { active: niveau(p) <= 7, saison: p.pyramid.year, classement: {}, matchs: [], minutes: {} };
  return p.reserve;
}

/** Inscrire ou retirer la réserve (avant le 31 août). */
export function inscrireReserve(p: Partie, active: boolean): Resultat {
  const r = assurerReserve(p);
  const m = Number(p.date.slice(5, 7));
  if (!(m >= 6 && m <= 8)) return { ok: false, texte: 'Les inscriptions se font avant le 31 août.' };
  if (r.active === active) return { ok: false, texte: active ? 'La réserve est déjà inscrite.' : 'Pas de réserve inscrite.' };
  r.active = active;
  if (active) mouvement(p, 'arbitrage', -FRAIS_INSCRIPTION);
  return { ok: true, texte: active ? `Réserve inscrite (${FRAIS_INSCRIPTION} € d’inscription).` : 'La réserve est retirée du championnat.' };
}

/** Joueurs qui joueraient en réserve : hors des seize premiers, disponibles. */
export function joueursReserve(p: Partie): string[] {
  const dispo = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter((j) => j && isAvailable(j));
  const tri = [...dispo].sort((a, b) => playerAbility(b) - playerAbility(a));
  const a = new Set(tri.slice(0, NOYAU_A).map((j) => j.id));
  if (p.terrain?.titulaires.length) for (const id of p.terrain.titulaires) if (id) a.add(id);
  return tri.filter((j) => !a.has(j.id)).map((j) => j.id);
}

function ligne(r: Reserve, id: string): LigneReserve {
  return (r.classement[id] ??= { j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, pts: 0 });
}

function enregistrer(r: Reserve, a: string, b: string, ga: number, gb: number): void {
  const la = ligne(r, a), lb = ligne(r, b);
  la.j++; lb.j++;
  la.bp += ga; la.bc += gb; lb.bp += gb; lb.bc += ga;
  if (ga > gb) { la.g++; lb.p++; la.pts += 3; } else if (ga < gb) { lb.g++; la.p++; lb.pts += 3; } else { la.n++; lb.n++; la.pts++; lb.pts++; }
}

/** Chaque jour : si l'équipe première joue demain, la réserve joue aujourd'hui (les autres réserves aussi). */
export function reserveJour(p: Partie): string | null {
  const r = assurerReserve(p);
  if (r.saison !== p.pyramid.year) { r.saison = p.pyramid.year; r.classement = {}; r.matchs = []; r.minutes = {}; }
  if (!r.active) return null;
  const demain = addDays(p.date, 1);
  const rounds = p.pyramid.rounds[p.seriesId] ?? [];
  const round = rounds.find((x) => x.date === demain);
  if (!round) return null;
  const rng = Rng.fromSeed(`reserve:${p.seed}:${p.date}`);
  let texte: string | null = null;
  for (const m of round.matches) {
    const [h, a] = m;
    const moi = h === p.clubId || a === p.clubId;
    if (!moi) {
      const fh = p.pyramid.clubs[h]!.strength - 1.5, fa = p.pyramid.clubs[a]!.strength - 1.5;
      const [gh, ga] = score(rng, fh, fa);
      enregistrer(r, h, a, gh, ga);
      continue;
    }
    const dom = h === p.clubId;
    const adv = dom ? a : h;
    const ids = joueursReserve(p);
    const v = assurerVie(p);
    const delegue = effetStaff(p, 'teamManager') > 0 || v.benevoles.some((b) => b.role === 'délégué' && b.motivation >= 25);
    if (ids.length < 11 || !delegue) {
      mouvement(p, 'arbitrage', -AMENDE_FORFAIT);
      enregistrer(r, dom ? p.clubId : adv, dom ? adv : p.clubId, dom ? 0 : 5, dom ? 5 : 0);
      r.matchs.push({ date: p.date, adversaire: adv, domicile: dom, pour: 0, contre: 5, forfait: true, joueurs: [] });
      texte = `Réserve : forfait (${ids.length < 11 ? 'pas assez de joueurs' : 'pas de délégué'}), ${AMENDE_FORFAIT} € d’amende.`;
      continue;
    }
    const onze = ids.slice(0, 11);
    const force = onze.reduce((s, id) => s + playerAbility(p.players[id]!), 0) / 11;
    const fAdv = p.pyramid.clubs[adv]!.strength - 1.5;
    const [gm, gadv] = dom ? score(rng, force, fAdv) : score(rng, fAdv, force).reverse() as [number, number];
    enregistrer(r, dom ? p.clubId : adv, dom ? adv : p.clubId, dom ? gm : gadv, dom ? gadv : gm);
    for (const id of onze) {
      r.minutes[id] = (r.minutes[id] ?? 0) + 90;
      const j = p.players[id]!;
      j.morale = Math.min(100, j.morale + (gm > gadv ? 3 : gm < gadv ? 0 : 1.5));
      j.form = Math.max(-5, Math.min(5, Math.round((j.form + 0.3) * 10) / 10));
      j.fatigue = Math.min(100, j.fatigue + 15);
    }
    if (dom) mouvement(p, 'arbitrage', -35);
    r.matchs.push({ date: p.date, adversaire: adv, domicile: dom, pour: gm, contre: gadv, joueurs: onze });
    texte = `Réserve : ${gm > gadv ? 'victoire' : gm < gadv ? 'défaite' : 'nul'} ${gm}-${gadv} contre ${p.pyramid.clubs[adv]!.short}.`;
  }
  if (texte) p.nouvelles.push({ date: p.date, type: 'match', texte });
  return texte;
}

function score(rng: Rng, fh: number, fa: number): [number, number] {
  const d = (fh - fa) * 0.18;
  return [rng.poisson(Math.max(0.3, 1.5 + d + 0.15)), rng.poisson(Math.max(0.3, 1.3 - d))];
}

export function classementReserve(p: Partie): { clubId: string; l: LigneReserve }[] {
  const r = assurerReserve(p);
  const ids = p.pyramid.series[p.seriesId]!.clubIds;
  return ids.map((id) => ({ clubId: id, l: r.classement[id] ?? { j: 0, g: 0, n: 0, p: 0, bp: 0, bc: 0, pts: 0 } }))
    .sort((a, b) => b.l.pts - a.l.pts || (b.l.bp - b.l.bc) - (a.l.bp - a.l.bc) || b.l.bp - a.l.bp);
}
