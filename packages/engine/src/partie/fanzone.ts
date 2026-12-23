/**
 * La fan-zone d'avant-match : cinq places devant le stade, où l'on installe un bar, de la musique, des jeux ou des camions
 * de nourriture. Un camion paie son emplacement, pluie ou soleil, mais prend des ventes à notre bar.
 */
import { Rng } from '../rng.ts';
import { daysBetween } from '../world/dates.ts';
import { modeJourMatch, tarifJobiste } from './benevoles.ts';
import { depenseParVisiteur } from './buvette.ts';
import { prochainRendezVous } from './core.ts';
import { meteoDu, type Meteo } from './coupes.ts';
import { grandMatchA } from './foule.ts';
import { enPro, selonClub } from './grandclub.ts';
import { effetGeste } from './gestes.ts';
import { stadeLoue } from './grandstade.ts';
import { inscrireEnfants } from './jeunes.ts';
import { assurerSupporters } from './supporters.ts';
import type { MatchJoue, Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type Stand = 'bar' | 'musique' | 'jeux' | 'frites' | 'burger' | 'gaufres';
export const STANDS_ZONE: Stand[] = ['bar', 'musique', 'jeux', 'frites', 'burger', 'gaufres'];
export const PLACES_ZONE = 5;
export type PlanZone = (Stand | null)[];
export interface Zone { date: string; adversaire: string; plan: PlanZone; loyers: number }
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const rond = (x: number) => Math.round(x / 5) * 5;
export const estCamion = (s: Stand | null): boolean => s === 'frites' || s === 'burger' || s === 'gaufres';
export const nomStand = (p: Partie, s: Stand): { nom: string; effet: string } => ({
  bar: { nom: selonClub(p, 'Notre bar', 'Bar du club'), effet: 'Des ventes avant le match' },
  musique: { nom: selonClub(p, 'La fanfare', 'Un DJ'), effet: 'On vient plus tôt' },
  jeux: { nom: 'Jeux pour enfants', effet: 'Les familles viennent' },
  frites: { nom: 'Camion à frites', effet: 'Paie sa place' }, burger: { nom: 'Camion à burgers', effet: 'Paie sa place' }, gaufres: { nom: 'Camion à gaufres', effet: 'Paie sa place' },
})[s];

/** Le grand match à domicile de la semaine, tant que la place n'est pas préparée. */
export function fanzonePossible(p: Partie): { date: string; adversaire: string; attendus: number; derby: boolean; jours: number; meteo: Meteo } | null {
  const n = prochainRendezVous(p), jours = n ? daysBetween(p.date, n.date) : 99;
  if (!n || n.homeId !== p.clubId || jours > 6 || p.fanzone?.date === n.date || p.fanzoneRefusee === n.date || p.matchs.at(-1)?.date === n.date || !!stadeLoue(p, n.awayId, n.date)) return null;
  const g = grandMatchA(p, n); if (!g) return null;
  return { date: n.date, adversaire: n.awayId, attendus: g.attendus, derby: g.derby, jours, meteo: meteoDu(p, n.date).type };
}

const CIEL: Record<Meteo, number> = { soleil: 1.15, nuages: 1, froid: 0.8, vent: 0.75, pluie: 0.5, neige: 0.45 };
const POIDS: Record<Stand, number> = { bar: 0.12, musique: 0.13, jeux: 0.09, frites: 0.08, burger: 0.07, gaufres: 0.06 };
/** La part du public qui viendra sur la place avant d'entrer au stade. Deux fois la même chose n'attire pas deux fois plus. */
export function attraitZone(plan: PlanZone, meteo: Meteo): number {
  const vus = new Map<Stand, number>(); let t = 0;
  for (const s of plan) if (s) { const n = vus.get(s) ?? 0; vus.set(s, n + 1); t += POIDS[s] * [1, 0.3, 0.1, 0.05, 0][n]!; }
  const complet = plan.includes('bar') && plan.includes('musique') && plan.some(estCamion) ? 0.06 : 0;
  return clamp((t + complet) * CIEL[meteo], 0, 0.62);
}
/** De deux heures avant le match au coup d'envoi : la part du public présente sur la place. */
export function fouleZone(plan: PlanZone, meteo: Meteo): number[] {
  const a = attraitZone(plan, meteo), out: number[] = [];
  for (let t = -120; t <= 0; t += 2) { const monte = clamp((t + 125) / 75), part = clamp((-t - 6) / 30); out.push(a * Math.sin((monte * Math.PI) / 2) * part); }
  return out;
}
/** Le prix d'un emplacement : un camion déçu la fois d'avant paie moins, un camion content revient au même prix. */
export function loyerCamion(p: Partie, attendus: number): number {
  return rond(Math.max(25, 20 + Math.min(attendus, 4000) * 0.32 + Math.max(0, attendus - 4000) * 0.03) * (1 + clamp((p.camions ?? 0) * 0.12, -0.4, 0.25)));
}
export function coutStand(p: Partie, s: Stand, attendus: number): number {
  const k = Math.max(1, Math.sqrt(attendus / 150));
  return s === 'bar' ? (enPro(p) ? rond(tarifJobiste(p) * 2 * k) : rond(tarifJobiste(p) * 0.5 * k)) : s === 'musique' ? rond(120 * k) : s === 'jeux' ? rond(85 * k) : -loyerCamion(p, attendus);
}
export const coutZone = (p: Partie, plan: PlanZone, attendus: number): { frais: number; loyers: number } => plan.reduce((a, s) => { const c = s ? coutStand(p, s, attendus) : 0; return { frais: a.frais + Math.max(0, c), loyers: a.loyers + Math.max(0, -c) }; }, { frais: 0, loyers: 0 });

export function installerZone(p: Partie, plan: PlanZone): Resultat {
  const x = fanzonePossible(p); if (!x) return { ok: false, texte: 'La place est déjà prête.' };
  const l = Array.from({ length: PLACES_ZONE }, (_, i) => plan[i] ?? null);
  if (!l.some(Boolean)) return { ok: false, texte: 'La place est vide : posez au moins un stand.' };
  const { frais, loyers } = coutZone(p, l, x.attendus);
  if (frais && !peutPayer(p, frais)) return { ok: false, texte: 'La caisse ne le permet pas.' };
  if (frais) mouvement(p, 'événements', -frais);
  p.fanzone = { date: x.date, adversaire: x.adversaire, plan: l, loyers };
  return { ok: true, texte: x.jours ? 'Tout est réservé. La place sera prête le jour du match.' : 'Tout est monté. Les premiers arrivent.' };
}
export function refuserZone(p: Partie): void { const x = fanzonePossible(p); if (x) p.fanzoneRefusee = x.date; }
/** La fan-zone prête pour le match du jour. */
export const zoneDuJour = (p: Partie, date = p.date): Zone | null => (p.fanzone?.date === date ? p.fanzone : null);

/** Au coup de sifflet final : loyers, ventes de la place, ce que les camions nous ont pris, et le bruit chez les voisins. */
export function reglerZone(p: Partie, m: MatchJoue, public_: number): string | null {
  const z = zoneDuJour(p, m.date); if (!z || m.homeId !== p.clubId) return null;
  const meteo = meteoDu(p, m.date).type, part = attraitZone(z.plan, meteo), monde = Math.round(public_ * part), camions = z.plan.filter(estCamion).length, n = z.plan.filter((s) => s === 'bar').length;
  const v = assurerVie(p), s = assurerSupporters(p), traiteur = modeJourMatch(p) === 'prestataires' ? 0.25 : 1, dep = depenseParVisiteur(p);
  const bar = n ? Math.round(monde * dep * (0.34 + (n - 1) * 0.1) * traiteur) : 0, perdu = Math.round(public_ * dep * 0.035 * camions * traiteur);
  if (z.loyers) mouvement(p, 'locations', z.loyers);
  if (bar - perdu) mouvement(p, 'buvette', bar - perdu);
  s.humeur = Math.min(100, s.humeur + effetGeste(p, 'fanzone', Math.min(4, part * 9)));
  if (z.plan.includes('musique') && !enPro(p)) v.commune.relation = Math.max(0, v.commune.relation - 0.5);
  // Un camion a besoin d'une quarantaine de clients pour ne pas avoir perdu sa journée.
  if (camions) { const c = monde / camions; p.camions = Math.max(-3, Math.min(2, (p.camions ?? 0) + (c >= 60 ? 1 : c < 30 ? -1 : 0))); }
  const jeunes = z.plan.includes('jeux') && Rng.fromSeed(`fanzone:${p.seed}:${m.date}`).chance(clamp(monde / 400, 0.15, 0.6)) ? inscrireEnfants(p, 1) : 0;
  const net = z.loyers + bar - perdu;
  return `Fan-zone : ${monde.toLocaleString('fr-BE')} personnes sur la place avant le match, ${net.toLocaleString('fr-BE')} € de recettes${jeunes ? ', et un enfant inscrit à l’école des jeunes' : ''}.${camions && monde / camions < 30 ? ' Les camions ont fait une petite journée : ils paieront moins cher la prochaine fois.' : ''}`;
}
/** Une fan-zone fait venir du monde qui serait resté chez lui. */
export const publicZone = (p: Partie, date: string): number => { const z = zoneDuJour(p, date); return z ? 1 + attraitZone(z.plan, meteoDu(p, date).type) * 0.16 : 1; };
/** Rapport entre le public d'un petit et d'un grand club, pour dessiner la place à la bonne taille. */
export const ampleurZone = (p: Partie): number => clamp(Math.log10(ECHELLE[niveau(p)]!.spect) / 4.1, 0.3, 1);
