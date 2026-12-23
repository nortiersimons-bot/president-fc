/**
 * Fiche de l'adversaire avant un match de championnat : classement, forme, buts, bilan à domicile et à l'extérieur,
 * dernier duel, et le mot de l'analyste (ou de l'entraîneur à défaut).
 */
import { seriesTable } from '../pyramid/season.ts';
import { effetStaff } from './responsables.ts';
import { distance } from './mercato.ts';
import { rivalite } from './rivalites.ts';
import type { Partie } from './types.ts';
import { levier } from './acquis.ts';

export interface FicheAdversaire {
  nom: string;
  rang: number;
  taille: number;
  points: number;
  forme: ('V' | 'N' | 'D')[];
  buts: number;
  encaisses: number;
  domicile: string;
  exterieur: string;
  dernierDuel?: string;
  /** Écart de force estimé (positif : il est plus fort). */
  ecart: number;
  mot: string;
  auteur: string;
}

export function ficheAdversaire(p: Partie, advId: string): FicheAdversaire | null {
  const s = p.pyramid.series[p.seriesId];
  if (!s?.clubIds.includes(advId)) return null;
  const table = seriesTable(p.pyramid, p.seriesId);
  const i = table.findIndex((r) => r.clubId === advId);
  const r = table[i];
  if (!r) return null;
  const dom = { v: 0, n: 0, d: 0 }, ext = { v: 0, n: 0, d: 0 };
  for (const round of p.pyramid.rounds[p.seriesId] ?? []) {
    for (const [h, a, hg, ag] of round.matches) {
      if (hg < 0 || (h !== advId && a !== advId)) continue;
      const t = h === advId ? dom : ext;
      const [x, y] = h === advId ? [hg, ag] : [ag, hg];
      if (x > y) t.v++; else if (x < y) t.d++; else t.n++;
    }
  }
  const duel = [...p.matchs].reverse().find((m) => m.homeId === advId || m.awayId === advId);
  let dernierDuel: string | undefined;
  if (duel) {
    const nousDom = duel.homeId === p.clubId;
    const [x, y] = nousDom ? [duel.result.homeGoals, duel.result.awayGoals] : [duel.result.awayGoals, duel.result.homeGoals];
    dernierDuel = `${x > y ? 'Victoire' : x < y ? 'Défaite' : 'Nul'} ${x}-${y} (${duel.date.split('-').reverse().join('/')})`;
  }
  const nous = p.pyramid.clubs[p.clubId]!.strength;
  const eux = p.pyramid.clubs[advId]!.strength;
  const cellule = levier(p, 'preparation') > 0.3, analyste = cellule || effetStaff(p, 'analyste') > 0;
  // Sans analyste, l'estimation est approximative.
  const ecart = Math.round((eux - nous) * (analyste ? 1 : 0.7) * 10) / 10;
  const forme = r.form.slice(-5);
  const victoires = forme.filter((f) => f === 'V').length;
  const buts = r.gf / Math.max(1, r.played), encaisses = r.ga / Math.max(1, r.played);
  let mot: string;
  if (ecart > 0.8) mot = 'Une équipe au-dessus de nous sur le papier : rester compacts et jouer les contres.';
  else if (ecart < -0.8) mot = 'On est plus forts : il faudra faire le jeu et ne pas les sous-estimer.';
  else mot = 'Un match équilibré : celui qui fera le moins d’erreurs l’emportera.';
  if (analyste) {
    if (encaisses > 1.8) mot += ' Leur défense prend beaucoup de buts : on peut tirer de loin.';
    else if (buts > 2) mot += ' Ils marquent beaucoup : attention aux transitions.';
    if (victoires >= 4) mot += ' Ils sont sur une série : l’ambiance chez eux est excellente.';
    if (dom.v + dom.n + dom.d >= 3 && dom.v / (dom.v + dom.n + dom.d) > 0.7) mot += ' Très difficiles à battre chez eux.';
  }
  return {
    nom: p.pyramid.clubs[advId]!.name, rang: i + 1, taille: table.length, points: r.points, forme, buts: r.gf, encaisses: r.ga,
    domicile: `${dom.v} V, ${dom.n} N, ${dom.d} D`, exterieur: `${ext.v} V, ${ext.n} N, ${ext.d} D`,
    ...(dernierDuel ? { dernierDuel } : {}), ecart, mot, auteur: cellule ? 'La cellule d’analyse' : analyste ? 'L’analyste vidéo' : 'L’entraîneur',
  };
}

/**
 * Clubs à placer sur la carte des distances : ceux de la province (ou des environs), avec la distance du jeu et une
 * direction (réelle quand les deux clubs ont des coordonnées).
 */
export function carteProvince(p: Partie): { id: string; nom: string; km: number | null; angle: number; niveau: number; serie: boolean; rival: number }[] {
  const moi = p.pyramid.clubs[p.clubId]!;
  const niveauDe: Record<string, number> = {};
  for (const s of Object.values(p.pyramid.series)) for (const id of s.clubIds) niveauDe[id] = s.level;
  const serie = new Set(p.pyramid.series[p.seriesId]?.clubIds ?? []);
  const situe = (x: { lat?: number | null; lon?: number | null }) => x.lat != null && x.lon != null;
  const out: { id: string; nom: string; km: number | null; angle: number; niveau: number; serie: boolean; rival: number }[] = [];
  for (const [id, c] of Object.entries(p.pyramid.clubs)) {
    if (id === p.clubId || c.reserveOf || c.u23 || id.startsWith('eu-') || niveauDe[id] == null) continue;
    if (moi.province ? c.province !== moi.province : c.wing !== moi.wing) continue;
    // Sans position connue des deux clubs, on n'invente pas de distance.
    const km = situe(moi) && situe(c) ? distance(p, p.clubId, id) : null;
    let angle = 0;
    if (moi.lat != null && moi.lon != null && c.lat != null && c.lon != null) angle = Math.atan2((c.lat - moi.lat) * 111, (c.lon - moi.lon) * 71);
    out.push({ id, nom: c.short, km, angle, niveau: niveauDe[id]!, serie: serie.has(id), rival: rivalite(p, id) });
  }
  return out.sort((a, b) => (a.km ?? 999) - (b.km ?? 999) || Number(b.serie) - Number(a.serie) || b.rival - a.rival || a.niveau - b.niveau || a.nom.localeCompare(b.nom)).slice(0, 80);
}
