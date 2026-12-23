/**
 * L'accueil d'un grand match : quand on attend bien plus de monde que d'habitude, le président règle l'heure d'ouverture,
 * le nombre de caisses et le parking, puis regarde la foule arriver. Ceux qui sont encore dehors au coup d'envoi râlent ou
 * font demi-tour ; ceux qui entrent tôt passent au bar. Sans préparation, tout se passe comme avant : ni gain ni perte.
 */
import { meteoDu } from './coupes.ts';
import { sansVoiture } from './abords.ts';
import { attraitZone, zoneDuJour } from './fanzone.ts';
import { stadeLoue } from './grandstade.ts';
import { aHuisClos } from './huisclos.ts';
import type { MatchJoue, Partie } from './types.ts';
import { modeJourMatch, tarifJobiste } from './benevoles.ts';
import { depenseParVisiteur } from './buvette.ts';
import { prochainRendezVous } from './core.ts';
import { enPro, selonClub } from './grandclub.ts';
import { estDerby } from './rivalites.ts';
import { assurerSupporters } from './supporters.ts';
import { affluencePrevue, assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type ParkingAccueil = 'habitude' | 'guides' | 'prairie';
export interface ChoixAccueil { ouverture: 60 | 90 | 120; plus: number; parking: ParkingAccueil }
export interface Accueil { date: string; choix: ChoixAccueil; retard: number; minutes: number; retard0: number; minutes0: number }
/** Une minute avant (négatif) ou après le coup d'envoi : qui est là. */
export interface InstantFoule { t: number; venus: number; voitures: number; file: number; dedans: number }
export interface GrandMatch { adversaire: string; attendus: number; habitude: number; caisses: number; derby: boolean; /** Part du public déjà sur la fan-zone. */ tot?: number; /** Part du public venue à vélo ou en navette. */ doux?: number }
export const ACCUEIL_HABITUEL: ChoixAccueil = { ouverture: 90, plus: 0, parking: 'habitude' };

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const euros = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;

/** Le grand match du jour, à domicile ; null si c'est un match comme un autre ou si l'accueil est déjà réglé. */
/** Ce match à domicile sort-il de l'ordinaire : un derby, ou bien plus de monde que d'habitude ? */
export function grandMatchA(p: Partie, n: { date: string; awayId: string }): GrandMatch | null {
  if (aHuisClos(p, n.awayId) || stadeLoue(p, n.awayId, n.date)) return null;
  const habitude = Math.max(20, assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect), attendus = affluencePrevue(p, n.awayId, n.date), derby = estDerby(p, n.awayId);
  if (!derby && attendus < habitude * 1.3) return null;
  const z = zoneDuJour(p, n.date);
  return { adversaire: n.awayId, attendus, habitude, caisses: clamp(1 + Math.floor(habitude / 350), 1, 12), derby, doux: sansVoiture(p, derby), ...(z ? { tot: attraitZone(z.plan, meteoDu(p, n.date).type) } : {}) };
}
export function grandMatchDuJour(p: Partie): GrandMatch | null {
  const n = prochainRendezVous(p);
  if (!n || n.date !== p.date || n.homeId !== p.clubId || p.accueil?.date === p.date || p.matchs.some((m) => m.date === p.date)) return null;
  return grandMatchA(p, n);
}

/** Minute par minute, de l'ouverture des portes à la vingtième minute de jeu. */
export function arriveeFoule(g: GrandMatch, c: ChoixAccueil): InstantFoule[] {
  const force = Math.max(1.3, g.attendus / g.habitude), out: InstantFoule[] = [];
  // Tout est en parts du public attendu. En temps normal, les caisses avalent le public habituel en trois quarts d'heure ; la route d'accès, elle,
  // se bouche avant le parking.
  const caisse = (1 + c.plus * 0.42) / (46 * force), route = { habitude: 1, guides: 1.35, prairie: 1.9 }[c.parking] / (56 * force);
  // Une fan-zone fait venir plus tôt : la file s'étale.
  const tot = (c.ouverture === 120 ? 0.3 : c.ouverture === 90 ? 0.12 : 0) + (g.tot ?? 0) * (c.ouverture === 60 ? 0 : 0.45), densite = (t: number, m: number, s: number) => Math.exp(-(((t - m) / s) ** 2) / 2) / (s * 2.5066);
  const auto = 0.67 - (g.doux ?? 0);
  let route_ = 0, garees = 0, file = 0, dedans = 0;
  for (let t = -c.ouverture; t <= 20; t++) {
    const arrive = t === -c.ouverture ? 0.02 : (1 - tot) * densite(t, -27, 13) + tot * densite(t, -c.ouverture + 25, 12);
    // Un tiers vient à pied ou à vélo : le reste passe par le parking.
    route_ += arrive * auto; const passe = Math.min(route_, route); route_ -= passe; garees += passe; file += passe + arrive * (1 - auto);
    const entre = Math.min(file, caisse); file -= entre; dedans += entre;
    out.push({ t, venus: Math.min(1, garees + file), voitures: garees / auto, file, dedans: Math.min(1, dedans) });
  }
  return out;
}

/** La part du public encore dehors au coup d'envoi, et le temps passé à l'intérieur avant le match. */
export function bilanFoule(l: readonly InstantFoule[]): { retard: number; minutes: number } {
  const z = l.find((x) => x.t === 0)!, minutes = l.filter((x) => x.t < 0).reduce((a, x) => a + x.dedans, 0);
  return { retard: clamp(1 - z.dedans, 0, 1), minutes };
}

export function coutAccueil(p: Partie, g: GrandMatch, c: ChoixAccueil): number {
  const t = tarifJobiste(p), pro = enPro(p), caisse = t * Math.max(1, Math.round(g.habitude / 1200));
  const parking = c.parking === 'habitude' ? 0 : c.parking === 'guides' ? (pro ? g.attendus * 0.08 : 0) : pro ? g.attendus * 0.3 : 40 + g.attendus * 0.12;
  return Math.round((c.plus * caisse + parking + (c.ouverture === 120 ? caisse : 0)) / 5) * 5;
}
/** Combien de caisses (ou de portes) compte un renfort, à la taille du club. */
export const caissesOuvertes = (g: GrandMatch, plus: number): number => g.caisses + plus * Math.max(1, Math.round(g.caisses / 3));
export const motsParking = (p: Partie): Record<ParkingAccueil, string> => ({ habitude: 'Comme d’habitude', guides: selonClub(p, 'Guider les voitures', 'Plus de stewards'), prairie: selonClub(p, 'Ouvrir la prairie', 'Navettes de la gare') });

/** Ouvrir les portes : le choix est fait pour ce match. */
export function preparerAccueil(p: Partie, c: ChoixAccueil): Resultat {
  const g = grandMatchDuJour(p);
  if (!g) return { ok: false, texte: 'L’accueil est déjà réglé.' };
  const x: ChoixAccueil = { ouverture: c.ouverture, plus: clamp(Math.round(c.plus), 0, 3), parking: c.parking }, cout = coutAccueil(p, g, x);
  if (cout > 0 && !peutPayer(p, cout)) return { ok: false, texte: 'La caisse ne le permet pas.' };
  if (cout > 0) mouvement(p, 'personnel', -cout);
  if (x.parking === 'guides' && !enPro(p)) for (const b of assurerVie(p).benevoles.filter((y) => y.role === 'terrain' || y.role === 'délégué').slice(0, 2)) b.motivation = Math.max(0, b.motivation - 1);
  // Ouvrir plus tard ménage les bénévoles ; ouvrir deux heures avant leur prend l'après-midi.
  if (x.ouverture !== 90) for (const y of assurerVie(p).benevoles) y.motivation = clamp(y.motivation + (x.ouverture === 60 ? 1 : -0.5), 0, 100);
  const a = bilanFoule(arriveeFoule(g, x)), b = bilanFoule(arriveeFoule(g, ACCUEIL_HABITUEL));
  p.accueil = { date: p.date, choix: x, retard: a.retard, minutes: a.minutes, retard0: b.retard, minutes0: b.minutes };
  return { ok: true, texte: a.retard < 0.03 ? 'Tout le monde est à sa place avant le coup d’envoi.' : `${Math.round(a.retard * g.attendus).toLocaleString('fr-BE')} personnes sont encore dehors au coup d’envoi.` };
}

/** Au coup de sifflet final : l'écart avec un accueil ordinaire, en recettes et en humeur. */
export function reglerAccueil(p: Partie, m: MatchJoue, public_: number): string | null {
  const a = p.accueil;
  if (!a || a.date !== m.date || m.homeId !== p.clubId) return null;
  const v = assurerVie(p), mieux = a.retard0 - a.retard, traiteur = modeJourMatch(p) === 'prestataires';
  const entrees = Math.round(public_ * v.prixEntree * 0.8 * 0.4 * mieux), bar = Math.round(public_ * depenseParVisiteur(p) * 0.16 * clamp((a.minutes - a.minutes0) / 25, -0.6, 1) * (traiteur ? 0.2 : 1));
  if (entrees) mouvement(p, 'entrées', entrees);
  if (bar) mouvement(p, 'buvette', bar);
  const s = assurerSupporters(p); s.humeur = clamp(s.humeur + clamp(Math.round(mieux * 10), -3, 3), 0, 100);
  const total = entrees + bar;
  return a.retard < 0.05 ? `Accueil réussi : personne n’a raté le début${total > 0 ? `, et ${euros(total)} de recettes en plus` : ''}.`
    : mieux >= 0 ? `La foule est entrée plus vite que d’habitude${total > 0 ? ` : ${euros(total)} de recettes en plus` : ''}.` : 'Les portes ont ouvert trop tard : beaucoup ont raté le début du match, et ils vous l’ont dit.';
}
