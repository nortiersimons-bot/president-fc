/** Place les clubs et les villages autour du nôtre, à leur vraie position, sur la carte en cases. */
import { aspectVoisin, assurerSupporters, ECHELLE, enFrance, niveau, rivalite, type Partie } from '@president-fc/engine';
import { couleurRepere } from '../ui.tsx';
import { RAYON, type ClubRegion } from './lieux.ts';
import { POSITIONS_CLUBS, VILLAGES_BE } from './lieux2026.ts';
import { VILLAGES_FRANCE } from './lieux2026fr.ts';

export interface Region { clubs: ClubRegion[]; villages: { q: number; r: number; nom: string }[]; echelle: number }

/** Taille d'une case (km) : un club de village vit à l'échelle du canton, un club professionnel à celle du pays. */
export const kmParCase = (l: number) => (l <= 2 ? 9 : l <= 5 ? 4.5 : 2);

export function regionDe(p: Partie): Region | null {
  const pos = (id: string): [number, number] | null => { const c = p.pyramid.clubs[id]; return c?.lat != null && c.lon != null ? [c.lat, c.lon] : POSITIONS_CLUBS[id] ?? null; };
  const moi = pos(p.clubId);
  if (!moi) return null;
  const l = niveau(p), km = kmParCase(l);
  const niveaux: Record<string, number> = {};
  for (const s of Object.values(p.pyramid.series)) for (const id of s.clubIds) niveaux[id] = s.level;
  const caseDe = ([lat, lon]: [number, number]): [number, number] => {
    // Le nord est en haut : z négatif. Cases hexagonales, arrondi par coordonnées cubiques.
    const X = ((lon - moi[1]) * 111 * Math.cos((moi[0] * Math.PI) / 180)) / km, Z = (-(lat - moi[0]) * 111) / km;
    const r = Z / .8665, q = X - r / 2;
    let a = Math.round(q), b = Math.round(r); const c = Math.round(-q - r);
    const da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c + q + r);
    if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c;
    return [a, b];
  };
  const dedans = (q: number, r: number) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= RAYON;
  const su = assurerSupporters(p), fidele = Math.min(1.6, Math.sqrt(su.noyau / Math.max(1, ECHELLE[l]!.spect * .55)));
  const force = (id: string) => 1.7 + (9 - (niveaux[id] ?? 9)) * .45;
  const pris = new Set<string>(['0,0']);
  const clubs: ClubRegion[] = [{ id: p.clubId, nom: p.pyramid.clubs[p.clubId]!.short, q: 0, r: 0, force: force(p.clubId) * fidele * (.7 + su.humeur / 200), couleur: couleurRepere(p.pyramid.clubs[p.clubId]!.colors), moi: true, grand: l <= 4 }];
  const serie = new Set(p.pyramid.series[p.seriesId]?.clubIds ?? []);
  const autres = Object.entries(p.pyramid.clubs).filter(([id, c]) => id !== p.clubId && !c.reserveOf && !c.u23 && !id.startsWith('eu-') && niveaux[id] != null && pos(id))
    // Sur une case déjà prise, on garde le rival, puis le club de la série, puis le mieux classé.
    .sort(([a], [b]) => (rivalite(p, b) >= 50 ? 1 : 0) - (rivalite(p, a) >= 50 ? 1 : 0) || Number(serie.has(b)) - Number(serie.has(a)) || niveaux[a]! - niveaux[b]!);
  for (const [id, c] of autres) {
    const [q, r] = caseDe(pos(id)!);
    if (!dedans(q, r) || pris.has(`${q},${r}`)) continue;
    pris.add(`${q},${r}`);
    clubs.push({ id, nom: c.short, q, r, force: force(id), couleur: couleurRepere(c.colors), moi: false, grand: niveaux[id]! <= 4, aspect: aspectVoisin(p, id).n });
  }
  const villages: Region['villages'] = [], vus = new Set<string>();
  const lus = (enFrance(p) ? VILLAGES_FRANCE : VILLAGES_BE).split(';').map((x) => x.split('|')).map(([nom, lat, lon, pop]) => ({ nom: nom!, lat: Number(lat), lon: Number(lon), pop: Number(pop) })).sort((a, b) => b.pop - a.pop);
  for (const v of lus) {
    if (l <= 5 && v.pop < 2000 && km > 2) continue;
    const [q, r] = caseDe([v.lat, v.lon]);
    if (!dedans(q, r) || vus.has(`${q},${r}`)) continue;
    vus.add(`${q},${r}`); villages.push({ q, r, nom: v.nom });
  }
  return { clubs, villages, echelle: km };
}
