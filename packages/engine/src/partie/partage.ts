/**
 * Ce qu'un club professionnel ne garde pas : la commission de l'agent et la part des clubs formateurs sur une vente, la
 * prime que réclame un joueur libre, la part des joueurs sur l'argent de l'Europe et l'impôt sur les bénéfices.
 *
 * Repères réels : impôt des sociétés de 25 % en Belgique comme en France ; au-delà d'un million de bénéfice, les pertes
 * passées n'en effacent plus que 70 % (50 % en France) ; 5 % d'un transfert vont aux clubs formateurs ; Bruges, le meilleur
 * vendeur de Belgique, n'a encaissé plus de 60 millions de transferts que deux fois en treize saisons. La part des joueurs
 * et la prime des joueurs libres sont des réglages du jeu.
 */
import { enFrance } from '../pyramid/france.ts';
import type { Player } from '../world/types.ts';
import { estPro, valeurJoueur } from './pro.ts';
import type { Partie } from './types.ts';
import { assurerVie, mouvement, niveau, resultatSaison, type Categorie } from './vie.ts';

/** L'impôt : pertes à déduire des bénéfices à venir, et ce qui reste à payer. */
export interface Fisc { pertes: number; du?: { montant: number; le: string } }

const AGENT_VENTE = 0.1, FORMATEURS = 0.05, TAUX = 0.25;
/** Part des primes de l'UEFA que les joueurs touchent d'habitude. */
export const PART_EUROPE = 0.25;
const eur = (n: number) => `${Math.round(n).toLocaleString('fr-BE')} €`;

/* ---------- Transferts ---------- */

/** Ce qu'il reste d'une vente une fois l'agent et les clubs formateurs servis. */
export const netVente = (p: Partie, montant: number): number => (estPro(p) ? Math.round(montant * (1 - AGENT_VENTE - FORMATEURS)) : montant);

/** L'argent d'un joueur vendu arrive ; chacun prend sa part. */
export function encaisserVente(p: Partie, montant: number): void {
  if (!estPro(p)) { mouvement(p, 'transferts', montant); return; }
  mouvement(p, 'transferts', montant * (1 - FORMATEURS));
  mouvement(p, 'agents', -montant * AGENT_VENTE);
}

/** Un joueur libre ne coûte pas d'indemnité : il en réclame une partie pour lui, à la signature. */
export function primeLibre(p: Partie, j: Player): number {
  return estPro(p) ? Math.round((valeurJoueur(p, j) * 0.2) / 5_000) * 5_000 : 0;
}

/* ---------- Impôt sur les bénéfices ---------- */

/** Une association ne paie pas cet impôt ; une société, oui. */
export const soumisImpot = (p: Partie): boolean => !p.bacASable && (estPro(p) || (niveau(p) <= 4 && p.presidence?.forme === 'sa'));

/** Impôt d'un résultat, et pertes qui restent à déduire ensuite. L'argent des actionnaires et l'impôt payé ne comptent pas. */
function calcul(p: Partie, total: number, detail: Partial<Record<Categorie, number>>): { impot: number; pertes: number } {
  const avant = p.fisc?.pertes ?? 0, benefice = total - Math.max(0, detail['comité'] ?? 0) - (detail['impôts'] ?? 0);
  if (benefice <= 0) return { impot: 0, pertes: avant - benefice };
  const deduit = Math.min(avant, Math.min(benefice, 1_000_000) + Math.max(0, benefice - 1_000_000) * (enFrance(p) ? 0.5 : 0.7));
  return { impot: Math.round(((benefice - deduit) * TAUX) / 100) * 100, pertes: avant - deduit };
}

/** Ce que le club devrait si la saison s'arrêtait aujourd'hui. */
export function impotEstime(p: Partie): number {
  const v = assurerVie(p);
  return soumisImpot(p) ? calcul(p, resultatSaison(v), v.bilan).impot : 0;
}

/** Nouvelle saison : les comptes de la précédente sont clos, l'impôt se paie en octobre. */
export function impotNouvelleSaison(p: Partie): void {
  const b = assurerVie(p).bilans.at(-1);
  if (!b || b.annee !== p.pyramid.year - 1 || !soumisImpot(p)) return;
  const { impot, pertes } = calcul(p, b.total, b.detail);
  p.fisc = { pertes };
  if (impot <= 0) return;
  p.fisc.du = { montant: impot, le: `${p.pyramid.year}-10-15` };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Les comptes sont clos : le club a gagné de l’argent, il paiera ${eur(impot)} d’impôt le 15 octobre. Ce qu’on investit dans le club n’est pas taxé.` });
}

export function impotJour(p: Partie): void {
  const du = p.fisc?.du;
  if (!du || p.date < du.le) return;
  delete p.fisc!.du;
  mouvement(p, 'impôts', -du.montant);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Impôt sur les bénéfices de la saison passée : ${eur(du.montant)} payés.` });
}
