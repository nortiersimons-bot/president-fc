/**
 * Le tirage de coupe rêvé : un club professionnel vient chez nous. On joue chez soi, dans un stade trop petit mais brûlant,
 * ou on loue un plus grand stade de la région, avec plus de monde et moins d'avantage.
 */
import { BELGIAN_AMATEUR, BELGIAN_D1, BELGIAN_D2 } from '../world/belgium.ts';
import { daysBetween } from '../world/dates.ts';
import { niveauClub, prochainMatchCoupe } from './coupes.ts';
import { selonClub } from './grandclub.ts';
import { distance } from './mercato.ts';
import { capacite } from './places.ts';
import { assurerSupporters } from './supporters.ts';
import { placesFrance } from '../pyramid/france.ts';
import type { Partie } from './types.ts';
import { affluenceDetail, assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export interface GrandStade { date: string; adversaire: string; /** Absent : on joue chez nous. */ club?: string; capacite?: number; cout?: number }
export interface StadeALouer { club: string; nom: string; capacite: number; cout: number; km: number; attendus: number }
const REELS = [...BELGIAN_D1, ...BELGIAN_D2, ...BELGIAN_AMATEUR];
const PLACES = [16000, 16000, 8000, 2700, 1500, 1050, 650, 420, 280, 160];
const placesDe = (p: Partie, id: string): number => REELS.find((c) => c.id === id)?.capacity ?? placesFrance(id) ?? PLACES[niveauClub(p, id)] ?? 160;

/** Combien de fois plus de monde quand un club professionnel vient jouer chez un amateur. */
export function facteurGrandVisiteur(p: Partie, adversaire: string): number {
  const nous = niveau(p), eux = niveauClub(p, adversaire);
  return nous >= 3 && eux <= 2 ? 1 + 1.3 * (nous - eux) : 1;
}
/** Le stade loué pour ce match, ou null. */
export function stadeLoue(p: Partie, adversaire: string, date?: string): GrandStade | null {
  const g = p.grandStade;
  return g?.club && g.adversaire === adversaire && (date ? g.date === date : g.date >= p.date) ? g : null;
}
export const capacitePour = (p: Partie, adversaire: string): number => stadeLoue(p, adversaire)?.capacite ?? capacite(p);

/** Le match de coupe pour lequel il faut choisir un stade. */
export function stadeAChoisir(p: Partie): { date: string; adversaire: string; tour: string; places: number; demande: number; louer: StadeALouer } | null {
  const n = prochainMatchCoupe(p);
  if (!n || n.paire.home !== p.clubId || n.date <= p.date || daysBetween(p.date, n.date) > 60 || p.grandStade?.date === n.date || facteurGrandVisiteur(p, n.paire.away) === 1) return null;
  const demande = affluenceDetail(p, n.paire.away, n.date).demande, places = capacite(p);
  if (demande < places * 1.15) return null;
  const l = Object.keys(p.pyramid.clubs).filter((id) => id !== p.clubId && id !== n.paire.away && !/u23/i.test(id) && !/ (B|C|U23)$/.test(p.pyramid.clubs[id]!.short)).flatMap((id) => { const cap = placesDe(p, id); if (cap < places * 1.6) return []; const km = distance(p, p.clubId, id); return km !== null && km <= 60 ? [{ id, cap, km }] : []; });
  // Le plus proche qui peut accueillir la demande, sinon le plus grand du coin.
  const x = l.filter((y) => y.cap >= demande * 0.9 && y.cap <= demande * 6).sort((a, b) => a.km - b.km)[0] ?? l.sort((a, b) => b.cap - a.cap)[0];
  if (!x) return null;
  const attendus = Math.min(x.cap, Math.round(demande * 1.12));
  return { date: n.date, adversaire: n.paire.away, tour: n.coupe.nom, places, demande, louer: { club: x.id, nom: REELS.find((c) => c.id === x.id)?.stadium ?? `Stade ${/^[aeiouyéèêh]/i.test(p.pyramid.clubs[x.id]!.short) ? 'd’' : 'de '}${p.pyramid.clubs[x.id]!.short}`, capacite: x.cap, km: Math.max(1, Math.round(x.km)), attendus, cout: Math.round((900 + attendus * 2.2) / 50) * 50 } };
}
export function choisirStade(p: Partie, louer: boolean): Resultat {
  const c = stadeAChoisir(p); if (!c) return { ok: false, texte: 'Le stade est déjà choisi.' };
  const s = assurerSupporters(p), eux = p.pyramid.clubs[c.adversaire]!.short;
  if (!louer) {
    p.grandStade = { date: c.date, adversaire: c.adversaire }; s.humeur = Math.min(100, s.humeur + 4);
    for (const b of assurerVie(p).benevoles) b.motivation = Math.min(100, b.motivation + 4);
    const texte = `${eux} viendra jouer chez nous, sur notre pelouse. ${selonClub(p, 'Tout le village ne parle que de ça.', 'Toute la ville ne parle que de ça.')}`;
    p.nouvelles.push({ date: p.date, type: 'club', texte }); return { ok: true, texte };
  }
  if (!peutPayer(p, c.louer.cout)) return { ok: false, texte: 'La caisse ne permet pas cette location.' };
  mouvement(p, 'événements', -c.louer.cout); s.humeur = Math.max(0, s.humeur - 2);
  p.grandStade = { date: c.date, adversaire: c.adversaire, club: c.louer.club, capacite: c.louer.capacite, cout: c.louer.cout };
  const texte = `Le match contre ${eux} se jouera au ${c.louer.nom}. Plus de places, un peu moins de chez nous.`;
  p.nouvelles.push({ date: p.date, type: 'club', texte }); return { ok: true, texte };
}
