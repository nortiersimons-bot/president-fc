/**
 * Le président au stade le jour d'un match à domicile : deux petites décisions avant le coup d'envoi (pluie,
 * buvette, tribune, invité, entrée des enfants), puis, après le match, l'arbitre à recevoir. Sans réponse, ce qui
 * se fait d'habitude se fait.
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { assurerVie, demarcherSponsor, ECHELLE, emplacementsLibres, mouvement, niveau, peutPayer } from './vie.ts';
import { meteoDu } from './coupes.ts';
import { assurerStade } from './stade.ts';
import { assurerBuvette, commander, PRODUITS, type Produit } from './buvette.ts';
import { previsionBuvette } from './responsables.ts';
import { estDerby } from './rivalites.ts';
import { assurerSupporters } from './supporters.ts';
import { souvenir } from './village.ts';

export type CleDecision = 'pluie' | 'rupture' | 'tribune' | 'invite' | 'enfants' | 'arbitre' | 'grand' | 'vin' | 'programme' | 'diffusion' | 'saison';
export interface DecisionMatch { cle: CleDecision; titre: string; texte: string; choix: string[]; apres?: boolean }
export interface JourMatch {
  date: string; adversaire: string;
  decisions: DecisionMatch[];
  /** Choix faits (index), par décision. */
  faits: Partial<Record<CleDecision, number>>;
  /** Effets pour le match : affluence, part payante, risque d'incident. */
  affluence: number; payants: number; securite: number;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const echelle = (p: Partie) => Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45));
const ar = (x: number) => Math.round(x / 10) * 10;

/** Préparé quand le jour d'un match à domicile arrive. */
export function preparerJourMatch(p: Partie, homeId: string, awayId: string): void {
  if (homeId !== p.clubId || p.jourMatch?.date === p.date) return;
  const rng = Rng.fromSeed(`jour-match:${p.seed}:${p.date}`);
  const possibles: DecisionMatch[] = [];
  const meteo = meteoDu(p, p.date).type;
  const terrain = assurerStade(p).installations.terrain;
  if ((meteo === 'pluie' || meteo === 'neige') && terrain.niveau < 2) possibles.push({ cle: 'pluie', titre: 'Le terrain est gorgé d’eau', texte: 'Il a plu toute la nuit. Le terrain souffrira si on joue tel quel.', choix: ['Rappeler les bénévoles pour bâcher et sabler', 'Jouer tel quel'] });
  const b = p.buvette;
  if (b && niveau(p) >= 2) {
    const prev = previsionBuvette(p, 1);
    const manque = (Object.keys(PRODUITS) as Produit[]).filter((x) => b.stock[x] < prev.besoin[x] * 0.7);
    if (manque.length) possibles.push({ cle: 'rupture', titre: 'La buvette va manquer', texte: `Avec le monde attendu, il manquera ${manque.map((x) => PRODUITS[x].nom.toLowerCase()).join(', ')}.`, choix: ['Courir chez le grossiste (plus cher)', 'Tant pis, on fera avec'] });
  }
  if (estDerby(p, awayId)) possibles.push({ cle: 'tribune', titre: 'Derby : les visiteurs arrivent nombreux', texte: 'Les supporters adverses sont annoncés en nombre. L’ambiance peut chauffer.', choix: [`Renforcer l’accueil et la sécurité (${ar(80 * echelle(p))} €)`, 'Faire confiance'] });
  if (rng.chance(0.35)) possibles.push({ cle: 'invite', titre: 'Un invité en tribune', texte: rng.chance(0.5) ? 'L’échevin des sports vient voir le match.' : 'Un commerçant intéressé par un panneau vient au match.', choix: ['L’accueillir vous-même', 'Le laisser au bar'] });
  if (niveau(p) >= 3 && rng.chance(0.3)) possibles.push({ cle: 'enfants', titre: 'Entrée gratuite pour les enfants ?', texte: 'Les parents de l’école des jeunes demandent l’entrée gratuite pour les enfants aujourd’hui.', choix: ['Oui, entrée gratuite pour les enfants', 'Non, tarif normal'] });
  const mois = Number(p.date.slice(5, 7));
  const grand = estDerby(p, awayId) ? 'Derby' : (p.pyramid.series[p.seriesId]?.clubIds.includes(awayId) && rng.chance(0.15)) ? 'Choc au sommet' : null;
  if (grand) possibles.push({ cle: 'grand', titre: `${grand} : faire de ce match une fête`, texte: 'Les supporters proposent un tifo et un cortège jusqu’au stade. On peut aussi ouvrir les portes gratuitement pour remplir les tribunes.', choix: [`Tifo et cortège avec les supporters (${ar(120 * echelle(p))} €)`, 'Entrée gratuite pour tous', 'Rien de spécial'] });
  if ((mois >= 11 || mois <= 2) && p.buvette) possibles.push({ cle: 'vin', titre: 'Il gèle en tribune', texte: 'Les bénévoles de la buvette proposent du vin chaud et de la soupe à l’oignon.', choix: ['Vin chaud et soupe à la buvette', 'Carte habituelle'] });
  const md = p.date.slice(5);
  if (p.buvette && md >= '12-01' && md <= '12-31') possibles.push({ cle: 'saison', titre: 'Bière de Noël', texte: 'Le dépositaire propose des bières de Noël pour les fêtes : plus chères à l’achat, très demandées.', choix: [`En commander (${ar(60 * echelle(p))} €)`, 'Pas cette année'] });
  if (p.buvette && md >= '03-15' && md <= '05-15' && rng.chance(0.5)) possibles.push({ cle: 'saison', titre: 'Bières de printemps', texte: 'Le soleil revient : le brasseur propose ses bières de saison et un fût de blanche pour la terrasse.', choix: [`En commander (${ar(50 * echelle(p))} €)`, 'Carte habituelle'] });
  if (niveau(p) >= 2 && rng.chance(0.35)) possibles.push({ cle: 'programme', titre: 'Un programme de match ?', texte: 'Le secrétaire propose d’imprimer un livret pour le match : compositions, mot du président, publicités des commerçants.', choix: [`Imprimer le programme (${ar(40 * echelle(p))} €)`, 'Pas de programme'] });
  if (p.stade?.equipements?.camera) possibles.push({ cle: 'diffusion', titre: 'Diffuser le match en ligne ?', texte: 'La caméra du club peut filmer le match en direct sur internet.', choix: ['Diffusion gratuite', 'Diffusion payante (2 € le match)', 'Pas de diffusion'] });
  p.jourMatch = { date: p.date, adversaire: awayId, decisions: rng.shuffle(possibles).slice(0, 3), faits: {}, affluence: 1, payants: 1, securite: 1 };
}

/** Les décisions encore ouvertes (avant le match le jour même, après le match pendant trois jours). */
export function decisionsJourMatch(p: Partie): DecisionMatch[] {
  const j = p.jourMatch;
  if (!j) return [];
  const joue = p.matchs.some((m) => m.date === j.date);
  return j.decisions.filter((d) => j.faits[d.cle] === undefined && (d.apres ? joue && addDays(j.date, 3) >= p.date : !joue && p.date === j.date));
}

export function deciderJourMatch(p: Partie, cle: CleDecision, index: number): string {
  const j = p.jourMatch;
  if (!j || j.faits[cle] !== undefined) return '';
  j.faits[cle] = index;
  const v = assurerVie(p);
  const oui = index === 0;
  switch (cle) {
    case 'pluie': {
      const t = assurerStade(p).installations.terrain;
      if (oui) { for (const b of v.benevoles) b.motivation = clamp(b.motivation - 3); t.etat = clamp(t.etat - 4); return 'Bâches et sable : le terrain tient, les bénévoles ont les mains gelées.'; }
      t.etat = clamp(t.etat - 15);
      return 'On joue tel quel : le terrain en gardera des traces.';
    }
    case 'rupture': {
      if (!oui) return 'On fera avec : il y aura des déçus au comptoir.';
      const b = assurerBuvette(p);
      const prev = previsionBuvette(p, 1);
      const achats: string[] = [];
      for (const x of Object.keys(PRODUITS) as Produit[]) {
        const manque = prev.besoin[x] - b.stock[x];
        if (manque > 0 && commander(p, x, manque).ok) { achats.push(PRODUITS[x].nom.toLowerCase()); mouvement(p, 'achats buvette', -Math.round(manque * 0.2)); }
      }
      return achats.length ? `Aller-retour au grossiste : ${achats.join(', ')}.` : 'Le grossiste était fermé.';
    }
    case 'tribune': {
      if (!oui) { j.securite = 1.6; return 'Vous faites confiance aux supporters.'; }
      const c = ar(80 * echelle(p));
      if (!peutPayer(p, c)) return 'La caisse ne le permet pas.';
      mouvement(p, 'personnel', -c);
      j.securite = 0.3;
      return 'Accueil renforcé : chacun à sa place.';
    }
    case 'invite': {
      const commercant = j.decisions.find((d) => d.cle === 'invite')?.texte.includes('commerçant');
      if (!oui) return 'Votre invité boit un verre au bar, seul.';
      if (!commercant) { souvenir(p, 'echevin', 'Le président l’a accueilli personnellement au match', 4); return 'Vous faites le tour du propriétaire avec l’échevin : il repart conquis.'; }
      const libre = emplacementsLibres(p)[0];
      if (libre && !v.offre && Rng.fromSeed(`invite:${p.seed}:${p.date}`).chance(0.6)) { const r = demarcherSponsor(p, libre); return r.ok ? `Le commerçant est séduit. ${r.texte}` : 'Le commerçant a passé un bon moment ; il vous rappellera.'; }
      return 'Le commerçant a passé un bon moment ; il vous rappellera.';
    }
    case 'enfants': {
      if (oui) { j.affluence = 1.12; j.payants = 0.9; const s = assurerSupporters(p); s.humeur = clamp(s.humeur + 2); return 'Entrée gratuite pour les enfants : les familles viennent en nombre.'; }
      return 'Tarif normal pour tout le monde.';
    }
    case 'grand': {
      const sup = assurerSupporters(p);
      if (index === 0) { const c = ar(120 * echelle(p)); if (!peutPayer(p, c)) return 'La caisse ne le permet pas.'; mouvement(p, 'supporters', -c); j.affluence = 1.1; sup.humeur = clamp(sup.humeur + 6); for (const id of p.squads[p.clubId] ?? []) { const pl = p.players[id]; if (pl) pl.morale = clamp(pl.morale + 4); } return 'Un tifo aux couleurs du club, un cortège dans les rues : les joueurs ont des frissons à l’entrée.'; }
      if (index === 1) { j.affluence = 1.3; j.payants = 0; sup.humeur = clamp(sup.humeur + 4); sup.noyau = Math.round(sup.noyau * 1.02); return 'Entrée gratuite : les tribunes sont pleines, la buvette compensera.'; }
      return 'Un match comme un autre.';
    }
    case 'vin': {
      if (!oui) return 'Carte habituelle.';
      mouvement(p, 'buvette', ar(90 * echelle(p))); mouvement(p, 'achats buvette', -ar(30 * echelle(p)));
      return 'Le vin chaud part comme des petits pains.';
    }
    case 'saison': {
      if (!oui) return 'Carte habituelle.';
      const hiver = p.date.slice(5, 7) === '12';
      const c = ar((hiver ? 60 : 50) * echelle(p));
      const meteo = meteoDu(p, p.date).type;
      const f = hiver ? 2.1 : meteo === 'soleil' ? 2.3 : meteo === 'pluie' ? 1.1 : 1.7;
      mouvement(p, 'achats buvette', -c); mouvement(p, 'buvette', ar(c * f));
      return hiver ? 'Les bières de Noël partent avant la mi-temps : les habitués en redemandent.' : f > 2 ? 'Grand soleil : la terrasse est pleine, les bières de saison s’arrachent.' : f < 1.5 ? 'Il pleut : les bières de saison restent au frigo.' : 'Les bières de saison se vendent bien.';
    }
    case 'programme': {
      if (!oui) return 'Pas de programme cette fois.';
      const c = ar(40 * echelle(p));
      mouvement(p, 'matériel', -c); mouvement(p, 'sponsors', ar(c * (1.3 + Rng.fromSeed(`prog:${p.seed}:${p.date}`).next())));
      return 'Le programme est vendu à l’entrée, les publicités des commerçants le paient largement.';
    }
    case 'diffusion': {
      if (index === 0) { if (p.courrier) p.courrier.reseau.abonnes += Math.round(8 * echelle(p)); return 'Diffusion gratuite : les expatriés et les grands-parents suivent le match.'; }
      if (index === 1) { mouvement(p, 'droits TV', ar(25 * echelle(p) * (0.6 + Rng.fromSeed(`diff:${p.seed}:${p.date}`).next()))); j.affluence = Math.min(j.affluence, 0.97); return 'Quelques dizaines d’abonnés paient le match. Certains sont restés chez eux.'; }
      return 'Pas de diffusion.';
    }
    case 'arbitre': {
      if (oui) return 'Un verre avec l’arbitre et ses assistants : on se quitte bons amis.';
      const rng = Rng.fromSeed(`arbitre:${p.seed}:${p.date}`);
      const s = assurerSupporters(p);
      s.humeur = clamp(s.humeur + 3);
      if (rng.chance(0.4)) { const a = ar(60 * echelle(p)); mouvement(p, 'arbitrage', -a); return `Vous lui dites ce que vous pensez… le rapport arrive à la fédération : ${a} € d’amende.`; }
      return 'Vous lui dites ce que vous pensez. Les supporters ont apprécié.';
    }
  }
}

/** Avant le match : les décisions non prises reçoivent le choix par défaut (le dernier). */
export function avantCoupEnvoi(p: Partie): void {
  const j = p.jourMatch;
  if (!j || j.date !== p.date) return;
  for (const d of j.decisions) if (!d.apres && j.faits[d.cle] === undefined) deciderJourMatch(p, d.cle, d.choix.length - 1);
}

/** Après un match à domicile : l'arbitre, surtout après une défaite. */
export function apresMatchDomicile(p: Partie, perdu: boolean): void {
  const j = p.jourMatch;
  if (!j || j.date !== p.date) return;
  if (perdu || Rng.fromSeed(`arbitre-q:${p.seed}:${p.date}`).chance(0.25)) {
    j.decisions.push({ cle: 'arbitre', apres: true, titre: 'L’arbitre au bar', texte: perdu ? 'Après la défaite, l’arbitre passe au bar. Des supporters le regardent de travers.' : 'L’arbitre et ses assistants passent au bar après le match.', choix: ['Lui offrir un verre', 'Lui dire ce que vous pensez de son match'] });
  }
}

