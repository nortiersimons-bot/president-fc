/**
 * Buvette complète : carte et prix, stock et commandes, contrat avec un brasseur, bière du club, friteuse et
 * contrôles d'hygiène, soirée du vendredi.
 *
 * Ordres de grandeur (réglages du jeu, calés sur le réel) : un fût de 50 litres de pils coûte au club autour de
 * 120 à 160 € selon le contrat (0,60 à 0,80 € le verre de 25 cl) ; les brasseurs financent souvent du matériel ou
 * versent une prime en échange de l'exclusivité et d'un volume ; une petite brasserie produit une bière
 * personnalisée à partir de quelques centaines de litres ; l'agence fédérale pour la sécurité de la chaîne
 * alimentaire contrôle aussi les buvettes de clubs qui servent de la petite restauration.
 */
import { Rng } from '../rng.ts';
import { weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, presenceBuvette, type Resultat } from './vie.ts';
import { assurerStade, facteurBuvette } from './stade.ts';
import { modeJourMatch } from './benevoles.ts';
import { savoirBuvette } from './benevoles.ts';
import { facteurDecor } from './decor.ts';
import { commissionTerminal, exemptControle } from './installes.ts';

export type Produit = 'pils' | 'speciale' | 'soft' | 'cafe' | 'snack' | 'cuvee';
export const PRODUITS: Record<Produit, { nom: string; unite: string; ref: number; cout: number; conso: number; lot: number }> = {
  pils: { nom: 'Pils au fût', unite: 'verres', ref: 1, cout: 0.9, conso: 1, lot: 200 },
  speciale: { nom: 'Bières spéciales', unite: 'bouteilles', ref: 1.4, cout: 1.15, conso: 0.25, lot: 24 },
  soft: { nom: 'Softs et eaux', unite: 'bouteilles', ref: 0.8, cout: 0.55, conso: 0.35, lot: 24 },
  cafe: { nom: 'Cafés', unite: 'tasses', ref: 0.6, cout: 0.25, conso: 0.2, lot: 100 },
  snack: { nom: 'Frites et hot-dogs', unite: 'portions', ref: 1.2, cout: 1, conso: 0.3, lot: 40 },
  cuvee: { nom: 'Bière du club', unite: 'bouteilles', ref: 1.6, cout: 1.4, conso: 0.18, lot: 24 },
};

export type IdBrasseur = 'regional' | 'groupe' | 'artisan';
export const BRASSEURS: Record<IdBrasseur, { nom: string; pils: number; prime: number; ans: number; volume: number; texte: string }> = {
  regional: { nom: 'Brasserie régionale', pils: 0.72, prime: 0, ans: 3, volume: 0, texte: 'Prix correct, une tireuse neuve offerte, pas de volume imposé.' },
  groupe: { nom: 'Grand groupe brassicole', pils: 0.8, prime: 1_500, ans: 5, volume: 4_000, texte: 'Une prime à la signature, mais cinq ans d’exclusivité et un volume minimum par saison.' },
  artisan: { nom: 'Brasserie artisanale', pils: 0.85, prime: 0, ans: 3, volume: 0, texte: 'Pils plus chère à l’achat, mais une bière du club lancée à moitié prix, moins chère à l’achat, et une pils que les gens aiment.' },
};

export interface Buvette {
  prix: Record<Exclude<Produit, 'pils'>, number>;
  stock: Record<Produit, number>;
  /** Repère pour dessiner les étagères ; le responsable commande selon le public attendu (previsionBuvette). */
  cible: Record<Produit, number>;
  brasseur: { id: IdBrasseur; jusqua: number; volumeSaison: number } | null;
  cuvee: { nom: string; depuis: string } | null;
  friteuse: boolean;
  hygiene: number;
  vendredi: boolean;
  /** Ventes du dernier jour d'ouverture. */
  derniere: { date: string; quoi: string; visiteurs: number; recette: number; ruptures: Produit[] } | null;
  controle?: { date: string; texte: string };
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const arrondi = (x: number) => Math.round(x * 10) / 10;

function echelle(p: Partie): number {
  return ECHELLE[niveau(p)]!.biere / 2.5;
}

function rngOf(p: Partie, tag: string): Rng {
  return Rng.fromSeed(`buvette:${p.seed}:${tag}:${p.date}`);
}

/** Prix habituel d'un produit à ce niveau. */
export function prixRef(p: Partie, x: Produit): number {
  return arrondi(ECHELLE[niveau(p)]!.biere * PRODUITS[x].ref);
}

export function assurerBuvette(p: Partie): Buvette {
  if (p.buvette) return p.buvette;
  const ref = (x: Produit) => prixRef(p, x);
  const k = Math.max(1, ECHELLE[niveau(p)]!.spect / 45);
  const cible = { pils: 0, speciale: 0, soft: 0, cafe: 0, snack: 0, cuvee: 0 } as Record<Produit, number>;
  for (const x of Object.keys(PRODUITS) as Produit[]) cible[x] = Math.ceil((PRODUITS[x].conso * 100 * k * 2) / PRODUITS[x].lot) * PRODUITS[x].lot;
  cible.snack = 0;
  cible.cuvee = 0;
  p.buvette = {
    prix: { speciale: ref('speciale'), soft: ref('soft'), cafe: ref('cafe'), snack: ref('snack'), cuvee: ref('cuvee') },
    stock: { ...cible }, cible, brasseur: { id: 'regional', jusqua: p.pyramid.year + 2, volumeSaison: 0 }, cuvee: null,
    friteuse: false, hygiene: 70, vendredi: false, derniere: null,
  };
  return p.buvette;
}

/** Dépense moyenne d'un visiteur à la buvette, aux prix actuels (sans les ruptures). */
/** Part du chiffre du traiteur reversée au club (Pro League). */
export const REDEVANCE_TRAITEUR = 0.25;

export function depenseParVisiteur(p: Partie): number {
  const b = assurerBuvette(p);
  let t = 0;
  for (const x of Object.keys(PRODUITS) as Produit[]) {
    if ((x === 'snack' && !b.friteuse) || (x === 'cuvee' && !b.cuvee)) continue;
    const prix = prixDe(p, b, x);
    t += facteurDecor(p, x) * PRODUITS[x].conso * Math.pow(prixRef(p, x) / Math.max(0.3, prix), 1.3) * prix;
  }
  return t * presenceBuvette(p) * facteurBuvette(p);
}

function prixDe(p: Partie, b: Buvette, x: Produit): number {
  return x === 'pils' ? assurerVie(p).prixBiere : b.prix[x];
}

/** Coût d'achat d'une unité (contrat du brasseur pour la pils, moitié prix de la cuvée chez l'artisan). */
export function coutAchat(p: Partie, x: Produit): number {
  const b = assurerBuvette(p);
  const e = echelle(p);
  if (x === 'pils') return arrondi((b.brasseur ? BRASSEURS[b.brasseur.id].pils : PRODUITS.pils.cout) * e * 100) / 100;
  const base = PRODUITS[x].cout * (x === 'cuvee' && b.brasseur?.id === 'artisan' ? 0.75 : 1);
  return Math.round(base * e * 100) / 100;
}

/** Le produit est-il à la carte ? */
export function alaCarte(b: Buvette, x: Produit): boolean {
  return (x !== 'snack' || b.friteuse) && (x !== 'cuvee' || !!b.cuvee);
}

/** Ce qu'un visiteur demande en moyenne d'un produit : prix, installations, monde au bar, brasseur. */
export function demandeParVisiteur(p: Partie, x: Produit): number {
  const b = assurerBuvette(p);
  if (!alaCarte(b, x)) return 0;
  let conso = PRODUITS[x].conso * (x === 'pils' && b.brasseur?.id === 'artisan' ? 1.05 : 1);
  if (x === 'speciale' && b.cuvee) conso *= 0.7; // la bière du club prend sa place
  const facteur = presenceBuvette(p) * facteurBuvette(p) * (1 + savoirBuvette(p)) * facteurDecor(p, x) * (b.brasseur?.id === 'regional' ? 1.03 : 1);
  return conso * Math.pow(prixRef(p, x) / Math.max(0.3, prixDe(p, b, x)), 1.3) * facteur;
}

/** Ventes d'un jour d'ouverture pour un nombre de visiteurs. */
export function vendre(p: Partie, visiteurs: number, quoi: string): number {
  const b = assurerBuvette(p);
  const v = assurerVie(p);
  const rng = rngOf(p, quoi);
  // Pro League : le traiteur tient les bars et paie au club une redevance sur son chiffre.
  if (modeJourMatch(p) === 'prestataires') {
    if (quoi !== 'jour de match') return 0;
    const ca = visiteurs * depenseParVisiteur(p) * (0.9 + rng.next() * 0.2);
    const redevance = ca * REDEVANCE_TRAITEUR;
    mouvement(p, 'buvette', redevance);
    b.derniere = { date: p.date, quoi, visiteurs, recette: Math.round(redevance), ruptures: [] };
    return redevance;
  }
  let recette = 0;
  const ruptures: Produit[] = [];
  for (const x of Object.keys(PRODUITS) as Produit[]) {
    if (!alaCarte(b, x)) continue;
    const prix = prixDe(p, b, x);
    const demande = Math.round(visiteurs * demandeParVisiteur(p, x) * (0.9 + rng.next() * 0.2));
    const vendu = Math.min(demande, Math.max(0, Math.floor(b.stock[x])));
    if (vendu < demande) ruptures.push(x);
    b.stock[x] -= vendu;
    if (x === 'pils' && b.brasseur) b.brasseur.volumeSaison += vendu;
    recette += vendu * prix;
  }
  mouvement(p, 'buvette', recette); commissionTerminal(p, recette);
  b.derniere = { date: p.date, quoi, visiteurs, recette: Math.round(recette), ruptures };
  return recette;
}

/** Commander (réassort jusqu'au stock visé ou quantité donnée). */
export function commander(p: Partie, x: Produit, quantite: number): Resultat {
  const b = assurerBuvette(p);
  if (x === 'snack' && !b.friteuse) return { ok: false, texte: 'Pas de friteuse : pas de petite restauration.' };
  if (x === 'cuvee' && !b.cuvee) return { ok: false, texte: 'Le club n’a pas encore sa bière.' };
  const q = Math.max(0, Math.ceil(quantite / PRODUITS[x].lot) * PRODUITS[x].lot);
  if (!q) return { ok: false, texte: 'Rien à commander.' };
  let cout = Math.round(q * coutAchat(p, x));
  // Caisse vide : le fournisseur livre à crédit, un peu plus cher, tant que la commande reste raisonnable.
  const credit = !peutPayer(p, cout);
  if (credit && cout > ECHELLE[niveau(p)]!.caisse * 0.4) return { ok: false, texte: `Il faut ${cout} € en caisse : le fournisseur refuse une aussi grosse commande à crédit.` };
  if (credit) cout = Math.round(cout * 1.1);
  mouvement(p, 'achats buvette', -cout);
  b.stock[x] += q;
  return { ok: true, texte: `${q} ${PRODUITS[x].unite} (${PRODUITS[x].nom.toLowerCase()}) commandés pour ${cout} €${credit ? ', à crédit' : ''}.` };
}

export function reglerCible(p: Partie, x: Produit, valeur: number): void {
  const b = assurerBuvette(p);
  b.cible[x] = Math.max(0, Math.round(valeur / PRODUITS[x].lot) * PRODUITS[x].lot);
}

export function reglerPrixProduit(p: Partie, x: Exclude<Produit, 'pils'>, valeur: number): void {
  const b = assurerBuvette(p);
  b.prix[x] = Math.max(0.5, Math.min(prixRef(p, x) * 3, arrondi(valeur)));
}

/** Chaque jour : réassort du lundi, frites périmées, hygiène, soirée du vendredi, contrôle sanitaire. */
export function buvetteJour(p: Partie): void {
  const b = assurerBuvette(p);
  const v = assurerVie(p);
  const j = weekday(p.date);
  if (j === 1) {
    // Les produits frais ne se gardent pas.
    b.stock.snack = Math.floor(b.stock.snack * 0.6);
    const etat = assurerStade(p).installations.buvette.etat;
    const benevoles = v.benevoles.filter((x) => x.role === 'buvette' && x.motivation >= 25).length;
    b.hygiene = clamp(b.hygiene - (b.friteuse ? 3 : 1.5) + benevoles * 0.6 + (etat - 60) / 40);
  }
  if (j === 5 && b.vendredi) {
    const benevoles = v.benevoles.filter((x) => x.role === 'buvette' && x.motivation >= 30);
    if (benevoles.length >= 2) {
      vendre(p, Math.round(22 * Math.sqrt(ECHELLE[niveau(p)]!.spect / 45)), 'soirée du vendredi');
      for (const x of benevoles) x.motivation = clamp(x.motivation - 1.5);
    }
  }
  // Contrôle sanitaire (petite restauration) : quelques fois par saison au plus.
  if (b.friteuse && rngOf(p, 'controle').chance(1 / 120) && !exemptControle(p)) {
    if (b.hygiene >= 55) b.controle = { date: p.date, texte: 'Contrôle sanitaire : rien à signaler, le contrôleur est reparti avec une portion de frites.' };
    else {
      const amende = b.hygiene < 35 ? 1_000 : 500;
      mouvement(p, 'buvette', -amende);
      b.controle = { date: p.date, texte: `Contrôle sanitaire : la cuisine n’est pas en ordre. Amende de ${amende} €.` };
    }
    p.nouvelles.push({ date: p.date, type: 'club', texte: b.controle.texte });
  }
}

export function grandNettoyage(p: Partie): Resultat {
  const b = assurerBuvette(p);
  const v = assurerVie(p);
  const dispo = v.benevoles.filter((x) => x.motivation >= 35);
  if (dispo.length < 3) return { ok: false, texte: 'Il faut trois bénévoles motivés pour un grand nettoyage.' };
  if (b.hygiene >= 90) return { ok: false, texte: 'La buvette brille déjà.' };
  for (const x of dispo.slice(0, 4)) x.motivation = clamp(x.motivation - 5);
  mouvement(p, 'buvette', -60);
  b.hygiene = clamp(b.hygiene + 30);
  return { ok: true, texte: 'Grand nettoyage fait : produits, joints, frigos. La buvette est nickel.' };
}

export function acheterFriteuse(p: Partie): Resultat {
  const b = assurerBuvette(p);
  if (b.friteuse) return { ok: false, texte: 'Le club a déjà une friteuse.' };
  const cout = Math.round(850 * Math.sqrt(echelle(p)));
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} € (friteuse professionnelle et hotte).` };
  mouvement(p, 'matériel', -cout);
  b.friteuse = true;
  b.cible.snack = Math.ceil((PRODUITS.snack.conso * 100 * 2) / PRODUITS.snack.lot) * PRODUITS.snack.lot;
  return { ok: true, texte: `Friteuse installée (${cout} €). Attention à l’hygiène : la cuisine sera contrôlée.` };
}

/** Changer de brasseur (contrat terminé) ou en signer un. */
export function signerBrasseur(p: Partie, id: IdBrasseur): Resultat {
  const b = assurerBuvette(p);
  if (b.brasseur && b.brasseur.jusqua > p.pyramid.year) return { ok: false, texte: `Le contrat avec la ${BRASSEURS[b.brasseur.id].nom.toLowerCase()} court jusqu’en ${b.brasseur.jusqua}.` };
  const d = BRASSEURS[id];
  b.brasseur = { id, jusqua: p.pyramid.year + d.ans, volumeSaison: 0 };
  const prime = Math.round(d.prime * echelle(p) * Math.max(1, Math.sqrt(ECHELLE[niveau(p)]!.spect / 45)));
  if (prime) mouvement(p, 'sponsors', prime);
  return { ok: true, texte: `Contrat signé avec la ${d.nom.toLowerCase()} jusqu’en ${b.brasseur.jusqua}.${prime ? ` Prime de ${prime} €.` : ''}` };
}

/** Créer la bière du club avec une petite brasserie. */
export function creerCuvee(p: Partie, nom: string): Resultat {
  const b = assurerBuvette(p);
  if (b.cuvee) return { ok: false, texte: `Le club a déjà sa bière : ${b.cuvee.nom}.` };
  const cout = b.brasseur?.id === 'artisan' ? 1_250 : 2_500;
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} € (recette, étiquettes, premier brassin).` };
  const n = nom.trim().slice(0, 40) || `Cuvée ${p.pyramid.clubs[p.clubId]!.short}`;
  mouvement(p, 'achats buvette', -cout);
  b.cuvee = { nom: n, depuis: p.date };
  b.stock.cuvee = 240;
  b.cible.cuvee = 96;
  p.nouvelles.push({ date: p.date, type: 'club', texte: `La ${n} arrive au comptoir : le club a sa propre bière.` });
  return { ok: true, texte: `${n} : premier brassin livré (240 bouteilles).` };
}

/** Fin de saison : volume minimum du grand groupe ; fin de contrat. */
export function buvetteNouvelleSaison(p: Partie): void {
  const b = assurerBuvette(p);
  const c = b.brasseur;
  if (c) {
    const d = BRASSEURS[c.id];
    const volume = Math.round(d.volume * Math.max(1, ECHELLE[niveau(p)]!.spect / 45) * 0.5);
    if (d.volume && c.volumeSaison < volume) {
      const penalite = Math.round((volume - c.volumeSaison) * 0.25);
      mouvement(p, 'buvette', -penalite);
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Volume de pils sous le minimum du contrat : pénalité de ${penalite} € au brasseur.` });
    }
    c.volumeSaison = 0;
    if (c.jusqua <= p.pyramid.year) {
      b.brasseur = null;
      p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le contrat avec le brasseur est arrivé à son terme : choisissez un nouveau fournisseur.' });
    }
  }
}

export function reglerVendredi(p: Partie, ouvert: boolean): void {
  assurerBuvette(p).vendredi = ouvert;
}
