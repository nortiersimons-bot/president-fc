/**
 * Les gobelets réutilisables : on les loue ou on les achète à nos couleurs, on fixe la caution, on organise le lavage.
 * Un gobelet qui ne revient pas, c'est une caution gardée… et un souvenir de plus dans une cuisine.
 */
import { enPro } from './grandclub.ts';
import { assurerSupporters } from './supporters.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type Lavage = 'benevoles' | 'machine' | 'societe';
export interface ChoixGobelets { club: boolean; caution: 0 | 1 | 2; lavage: Lavage }
export interface Gobelets extends ChoixGobelets { depuis: string; stock: number; machine?: boolean; perdus: number; dernier?: { date: string; servis: number; perdus: number; net: number } }
const rond = (x: number, n = 10) => Math.round(x / n) * n;

/** Le nombre de gobelets qu'il faut : un par personne, plus une réserve. */
export const besoinGobelets = (p: Partie, public_ = assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect): number => Math.max(100, rond(Math.max(public_, ECHELLE[niveau(p)]!.spect) * 1.5, 50));
export const PRIX_GOBELET = 0.48;
export const prixMachine = (p: Partie): number => rond(1_400 * Math.max(1, Math.sqrt(ECHELLE[niveau(p)]!.spect / 140)), 50);
/** À la main, les bénévoles ne suivent plus au-delà de quelques centaines de verres. */
export const lavageMain = (p: Partie): boolean => !enPro(p) && besoinGobelets(p) <= 700;
const PERTE = [0.34, 0.11, 0.045];
/** La part qui ne revient pas : la caution la retient, un beau gobelet au logo donne envie de le garder. */
export const partPerdue = (c: ChoixGobelets): number => PERTE[c.caution]! + (c.club ? [0.04, 0.07, 0.035][c.caution]! : 0);
/** Ce qui traîne par terre après le match, de 0 à 1. Sans gobelets réutilisables, tout y est. */
export const parTerre = (c: ChoixGobelets | null): number => (c ? [0.42, 0.07, 0.02][c.caution]! : 1);

export function prevoirGobelets(p: Partie, c: ChoixGobelets, public_ = assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect): { servis: number; perdus: number; net: number } {
  const servis = Math.round(public_ * 0.85), perdus = Math.round(servis * partPerdue(c));
  // Plus de jetables à acheter (deux ou trois par personne) ; une caution trop haute fait renoncer à un verre.
  const jetables = public_ * 2.2 * 0.045, lavage = c.lavage === 'societe' ? servis * 0.1 : c.lavage === 'machine' ? servis * 0.015 : 0;
  const net = jetables + perdus * c.caution - (c.club ? 0 : servis * 0.07 + perdus * 0.9) - lavage - (c.caution === 2 ? public_ * 0.2 : 0);
  return { servis, perdus, net: Math.round(net) };
}
export function coutGobelets(p: Partie, c: ChoixGobelets): number {
  const g = p.gobelets, manque = c.club ? Math.max(0, besoinGobelets(p) - (g?.club ? g.stock : 0)) : 0;
  return Math.round((manque ? manque * PRIX_GOBELET + (g?.club ? 0 : 60) : 0) + (c.lavage === 'machine' && !g?.machine ? prixMachine(p) : 0));
}
export function choisirGobelets(p: Partie, c: ChoixGobelets): Resultat {
  if (c.lavage === 'benevoles' && !lavageMain(p)) return { ok: false, texte: 'Trop de gobelets pour les laver à la main.' };
  const cout = coutGobelets(p, c), avant = p.gobelets;
  if (cout && !peutPayer(p, cout)) return { ok: false, texte: 'La caisse ne le permet pas.' };
  if (cout) mouvement(p, 'matériel', -cout);
  if (!avant) { const s = assurerSupporters(p), v = assurerVie(p); s.humeur = Math.min(100, s.humeur + 2); v.commune.relation = Math.min(100, v.commune.relation + 4); }
  p.gobelets = { ...c, depuis: avant?.depuis ?? p.date, stock: c.club ? Math.max(besoinGobelets(p), avant?.club ? avant.stock : 0) : 0, perdus: avant?.perdus ?? 0, ...(avant?.machine || c.lavage === 'machine' ? { machine: true } : {}), ...(avant?.dernier ? { dernier: avant.dernier } : {}) };
  return { ok: true, texte: avant ? 'C’est changé dès le prochain match.' : c.club ? 'Les cartons arrivent avant le prochain match. Le premier gobelet est pour vous.' : 'Les caisses arrivent avant chaque match, et repartent après.' };
}
/** Une proposition par saison, quand le championnat a repris et que rien n'est encore choisi. */
export const gobeletsAProposer = (p: Partie): boolean => !p.gobelets && p.gobeletsPlusTard !== p.pyramid.year && p.date >= `${p.pyramid.year}-09-15` && p.date <= `${p.pyramid.year + 1}-04-01` && p.matchs.length >= 5;
export const gobeletsPlusTard = (p: Partie): void => { p.gobeletsPlusTard = p.pyramid.year; };
/** Le stock ne suffit plus : il faut en racheter. */
export const gobeletsManquent = (p: Partie): boolean => !!p.gobelets?.club && p.gobelets.stock < (assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect) * 0.85;

export function gobeletsApresMatch(p: Partie, public_: number): string | null {
  const g = p.gobelets; if (!g || public_ <= 0) return null;
  const x = prevoirGobelets(p, g, g.club ? Math.min(public_, g.stock / 0.85) : public_);
  if (x.net) mouvement(p, 'buvette', x.net);
  if (g.club) g.stock = Math.max(0, g.stock - x.perdus);
  g.perdus += x.perdus; g.dernier = { date: p.date, ...x };
  if (g.lavage === 'benevoles') for (const b of assurerVie(p).benevoles.filter((y) => y.role === 'buvette').slice(0, 3)) b.motivation = Math.max(0, b.motivation - 0.6);
  return gobeletsManquent(p) ? 'Il ne reste plus assez de gobelets du club : trop de souvenirs sont partis dans les cuisines.' : null;
}
