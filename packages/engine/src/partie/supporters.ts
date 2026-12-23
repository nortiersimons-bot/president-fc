/**
 * Supporters, abonnements et boutique du club.
 *
 * Réglages du jeu calés sur le réel : en provinciale, une carte de saison coûte souvent entre 40 et 80 € (environ
 * deux tiers du prix des matchs à domicile) ; les abonnés paient en début de saison et entrent sans payer ; un club
 * de supporters organise le car des déplacements et l'ambiance ; les écharpes et bonnets se vendent au stand les
 * jours de match.
 */
import { attraitMaillot } from './garderobe.ts';
import { pardonDuCru } from './racines.ts';
import { souvenir } from './village.ts';
import { enPro } from './grandclub.ts';
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { MatchJoue, Partie } from './types.ts';
import { effetGeste, motUsure } from './gestes.ts';
import { estDerby } from './rivalites.ts';
import { assurerVie, ECHELLE, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';

export type Article = 'echarpe' | 'bonnet' | 'maillot' | 'mug';
export const ARTICLES: Record<Article, { nom: string; cout: number; ref: number; part: number; lot: number }> = {
  echarpe: { nom: 'Écharpe', cout: 6, ref: 15, part: 0.012, lot: 25 },
  bonnet: { nom: 'Bonnet', cout: 5, ref: 12, part: 0.008, lot: 25 },
  maillot: { nom: 'Maillot réplique', cout: 24, ref: 45, part: 0.004, lot: 10 },
  mug: { nom: 'Mug', cout: 3, ref: 8, part: 0.01, lot: 24 },
};

/** Quantité d'une commande : quelques cartons en amateur, des palettes chez les pros. */
export function lotArticle(p: Partie, a: Article): number {
  return ARTICLES[a].lot * (niveau(p) === 1 ? 40 : niveau(p) === 2 ? 10 : 1);
}

export interface Supporters {
  /** Noyau de fidèles. */
  noyau: number;
  humeur: number;
  prixAbonnement: number;
  abonnes: number;
  /** Abonnements visés pour la campagne en cours (calculé au début de la campagne). */
  campagne: { annee: number; vendus: number } | null;
  clubSupporters: { nom: string; responsable: string; membres: number; depuis: string } | null;
  boutique: { prix: Record<Article, number>; stock: Record<Article, number>; ventesSaison: number };
  derniers: Partial<Record<'car' | 'tifo' | 'rencontre', string>>;
  /** Car payé pour le prochain déplacement, animation payée pour le prochain match à domicile : ce qu'il en reste d'effet. */
  prevus?: { car?: number; tifo?: number };
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const PRENOMS = ['Steve', 'Johnny', 'Cindy', 'Ludo', 'Greg', 'Tatiana', 'Kevin', 'Mélanie', 'Raphaël', 'Jessica'];
const NOMS = ['Dumont', 'Wéry', 'Thys', 'Bertrand', 'Leclercq', 'Mathieu', 'Goffin', 'Hardy'];

function echelle(p: Partie): number {
  return Math.max(1, ECHELLE[niveau(p)]!.spect / 45);
}

/** Prix habituel d'une carte de saison à ce niveau (13 matchs à domicile, un tiers de remise). */
export function prixAbonnementRef(p: Partie): number {
  return Math.round((ECHELLE[niveau(p)]!.entree * 13 * 0.65) / 5) * 5;
}

export function assurerSupporters(p: Partie): Supporters {
  if (p.supporters) return p.supporters;
  const k = Math.sqrt(echelle(p));
  p.supporters = {
    noyau: Math.round(ECHELLE[niveau(p)]!.spect * 0.55), humeur: 60, prixAbonnement: prixAbonnementRef(p), abonnes: 0, campagne: null,
    clubSupporters: null,
    boutique: {
      prix: { echarpe: Math.round(ARTICLES.echarpe.ref * Math.min(2, k)), bonnet: Math.round(ARTICLES.bonnet.ref * Math.min(2, k)), maillot: Math.round(ARTICLES.maillot.ref * Math.min(2, k)), mug: ARTICLES.mug.ref },
      stock: { echarpe: 25, bonnet: 0, maillot: 0, mug: 0 }, ventesSaison: 0,
    },
    derniers: {},
  };
  if (enPro(p)) {
    // Les supporters d'un club professionnel sont organisés depuis longtemps, et la boutique est garnie.
    const rng = Rng.fromSeed(`supporters:${p.seed}:${p.clubId}`);
    const s = p.supporters;
    s.clubSupporters = { nom: `Fédération des supporters de ${p.pyramid.clubs[p.clubId]!.short}`, responsable: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, membres: Math.round(s.noyau * 0.3), depuis: p.date };
    for (const a of Object.keys(ARTICLES) as Article[]) s.boutique.stock[a] = lotArticle(p, a);
  }
  return p.supporters;
}

/** Multiplicateur d'affluence : noyau de fidèles et humeur. */
export function facteurSupporters(p: Partie): number {
  const s = p.supporters;
  if (!s) return 1;
  const ref = ECHELLE[niveau(p)]!.spect * 0.55;
  return (0.9 + s.humeur / 500) * Math.sqrt(clamp(s.noyau / Math.max(1, ref), 0.6, 1.8));
}

/** Abonnés présents à un match à domicile (ils sont dans l'affluence et ne paient pas l'entrée). */
export function abonnesPresents(p: Partie): number {
  const s = p.supporters;
  return s ? Math.round(s.abonnes * (0.7 + s.humeur / 500)) : 0;
}

/** Taux d'achat d'un abonnement parmi les fidèles, selon le prix. */
export function tauxAbonnement(p: Partie): number {
  const s = assurerSupporters(p);
  return clamp(0.5 * Math.pow(prixAbonnementRef(p) / Math.max(5, s.prixAbonnement), 1.5) * (0.7 + s.humeur / 170), 0, 0.92);
}

export function reglerAbonnement(p: Partie, prix: number): Resultat {
  const s = assurerSupporters(p);
  if (s.campagne && s.campagne.annee === p.pyramid.year && s.campagne.vendus > 0) return { ok: false, texte: 'La campagne est lancée : le prix ne bouge plus cette saison.' };
  s.prixAbonnement = Math.max(0, Math.min(prixAbonnementRef(p) * 3, Math.round(prix / 5) * 5));
  return { ok: true, texte: `Carte de saison : ${s.prixAbonnement} €.` };
}

export function reglerPrixArticle(p: Partie, a: Article, prix: number): void {
  const s = assurerSupporters(p);
  s.boutique.prix[a] = Math.max(1, Math.min(ARTICLES[a].ref * 4, Math.round(prix)));
}

export function commanderArticle(p: Partie, a: Article): Resultat {
  const s = assurerSupporters(p);
  const d = ARTICLES[a];
  const lot = lotArticle(p, a);
  const cout = coutLot(p, a);
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout.toLocaleString('fr-BE')} €.` };
  mouvement(p, 'boutique', -cout);
  s.boutique.stock[a] += lot;
  return { ok: true, texte: `${lot.toLocaleString('fr-BE')} × ${d.nom.toLowerCase()} aux couleurs du club pour ${cout.toLocaleString('fr-BE')} €.` };
}

/** Ce qu'un article devrait se vendre à un match à domicile, au prix actuel. */
export function venteAttendue(p: Partie, a: Article): number {
  const s = assurerSupporters(p);
  const d = ARTICLES[a];
  const public_ = assurerVie(p).derniereAffluence || ECHELLE[niveau(p)]!.spect;
  return attraitMaillot(p, a) * public_ * d.part * Math.pow((d.ref * Math.min(2, Math.sqrt(echelle(p)))) / Math.max(1, s.boutique.prix[a]), 1.4) * (0.6 + s.humeur / 125);
}

/** Articles à recommander : bientôt épuisés, vendus plus cher qu'achetés, et qui partiront en quatre saisons au plus. */
export function articlesARecommander(p: Partie): Article[] {
  const s = assurerSupporters(p);
  const mois = Number(p.date.slice(5, 7));
  if (mois === 5 || mois === 6) return [];
  return (Object.keys(ARTICLES) as Article[]).filter((a) => {
    const v = venteAttendue(p, a), lot = lotArticle(p, a);
    return s.boutique.stock[a] < v * 2 && v * 13 >= lot / 4 && s.boutique.prix[a] * lot > coutLot(p, a);
  });
}

/** Prix d'une commande, marquage aux couleurs du club compris. */
export function coutLot(p: Partie, a: Article): number {
  return ARTICLES[a].cout * lotArticle(p, a) + (a === 'maillot' ? 120 : 40);
}

/** Ce que coûtent les commandes d'une saison, avec le public et les prix d'aujourd'hui. */
export function achatsBoutique(p: Partie): number {
  return (Object.keys(ARTICLES) as Article[]).reduce((t, a) => {
    const saison = venteAttendue(p, a) * 17, lot = lotArticle(p, a);
    return saison < lot / 4 ? t : t + Math.ceil(saison / lot + 0.5) * coutLot(p, a);
  }, 0);
}

/** Qui recommande sans vous : le club de supporters, puis le responsable des supporters à partir de la D1 amateurs. */
export function gerantBoutique(p: Partie): string | null {
  const s = assurerSupporters(p);
  const m = niveau(p) <= 3 ? p.responsables?.membres.find((x) => x.pole === 'supporters') : undefined;
  return m?.nom ?? s.clubSupporters?.nom ?? null;
}

/** Chaque jour : campagne d'abonnements le lundi en juillet et en août. */
export function supportersJour(p: Partie): void {
  const s = assurerSupporters(p);
  const mois = Number(p.date.slice(5, 7));
  // Les supporters pardonnent et s'emballent moins vite qu'on ne croit : l'humeur revient doucement vers la normale.
  if (weekday(p.date) === 1) s.humeur = clamp(s.humeur + (55 - s.humeur) * 0.07);
  // Le club de supporters tient le stand : il recommande ce qui se vend, si la caisse suit sans se vider.
  if (weekday(p.date) === 1 && s.clubSupporters && gerantBoutique(p) === s.clubSupporters.nom) for (const a of articlesARecommander(p)) {
    if (!p.bacASable && coutLot(p, a) > assurerVie(p).caisse * 0.25) continue;
    const r = commanderArticle(p, a);
    if (r.ok) p.nouvelles.push({ date: p.date, type: 'club', texte: `Boutique : ${s.clubSupporters.nom} recommande ${r.texte}` });
  }
  if (weekday(p.date) !== 1 || (mois !== 7 && mois !== 8)) return;
  if (!s.campagne || s.campagne.annee !== p.pyramid.year) { s.campagne = { annee: p.pyramid.year, vendus: 0 }; s.abonnes = 0; }
  const cible = Math.round(s.noyau * tauxAbonnement(p));
  // Ventes étalées sur les lundis restants jusqu'au 31 août.
  let restants = 0;
  for (let d = p.date; d.slice(5, 7) === '07' || d.slice(5, 7) === '08'; d = addDays(d, 7)) restants++;
  const lot = Math.max(0, Math.round((cible - s.campagne.vendus) / Math.max(1, restants)));
  if (!lot) return;
  s.campagne.vendus += lot;
  s.abonnes += lot;
  mouvement(p, 'abonnements', lot * s.prixAbonnement);
}

/** Après un match du club : humeur, boutique (à domicile). */
export function supportersMatch(p: Partie, m: MatchJoue, affluence: number | null): void {
  const s = assurerSupporters(p);
  const dom = m.homeId === p.clubId;
  const [gf, ga] = dom ? [m.result.homeGoals, m.result.awayGoals] : [m.result.awayGoals, m.result.homeGoals];
  // Le résultat compte selon ce qu'on attendait : battre plus fort que soi enflamme, perdre contre plus faible fâche.
  const adv = dom ? m.awayId : m.homeId;
  const ecart = (p.pyramid.clubs[adv]?.strength ?? 0) - (p.pyramid.clubs[p.clubId]?.strength ?? 0);
  let d = gf > ga ? 2 + Math.max(0, ecart) * 2 : gf < ga ? -2 + Math.max(0, ecart) * 1.2 : ecart > 0.3 ? 1 : -0.5;
  if (gf >= 4) d += 1;
  // Les séries : trois victoires d'affilée, la tribune chante.
  const club = p.matchs.filter((x) => x.homeId === p.clubId || x.awayId === p.clubId).slice(-3);
  const gagne = (x: MatchJoue) => (x.homeId === p.clubId ? x.result.homeGoals > x.result.awayGoals : x.result.awayGoals > x.result.homeGoals);
  if (club.length === 3 && club.every(gagne)) d += 2;
  s.humeur = clamp(s.humeur + pardonDuCru(p, m, d));
  // Le car et l'animation payés d'avance font leur effet ce jour-là.
  const prevus = (s.prevus ??= {});
  if (!dom && prevus.car !== undefined) {
    s.humeur = clamp(s.humeur + 6 * prevus.car);
    s.noyau += 2;
    if (s.clubSupporters) s.clubSupporters.membres += 2;
    delete prevus.car;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Le car des supporters a suivi l’équipe chez ${p.pyramid.clubs[adv]?.short ?? 'l’adversaire'} : on n’entendait qu’eux.` });
  }
  if (dom && prevus.tifo !== undefined) {
    s.humeur = clamp(s.humeur + 4 * prevus.tifo);
    s.noyau += 3;
    delete prevus.tifo;
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Drapeaux, banderole et tambours : l’animation des supporters a lancé le match.' });
  }
  if (dom) {
    delete p.courrier?.reseau.billetterie; // l'appel « Venez nombreux » valait pour ce match
    if (p.quotidien?.midi && estDerby(p, adv)) delete p.quotidien.midi;
  }
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  // Les prix trop élevés agacent.
  if (dom && (v.prixEntree > e.entree * 1.4 || v.prixBiere > e.biere * 1.35)) s.humeur = clamp(s.humeur - 1);
  if (!dom || !affluence) return;
  const rng = Rng.fromSeed(`boutique:${p.seed}:${p.date}`);
  let recette = 0;
  for (const a of Object.keys(ARTICLES) as Article[]) {
    const d = ARTICLES[a];
    const demande = Math.round(attraitMaillot(p, a) * affluence * d.part * Math.pow((d.ref * Math.min(2, Math.sqrt(echelle(p)))) / Math.max(1, s.boutique.prix[a]), 1.4) * (0.6 + s.humeur / 125) * (0.7 + rng.next() * 0.6));
    const vendu = Math.min(demande, s.boutique.stock[a]);
    s.boutique.stock[a] -= vendu;
    recette += vendu * s.boutique.prix[a];
  }
  if (recette > 0) { mouvement(p, 'boutique', recette); s.boutique.ventesSaison += recette; }
}

/** Fonder un club de supporters (il faut assez de fidèles). */
export function fonderClubSupporters(p: Partie, nom: string): Resultat {
  const s = assurerSupporters(p);
  if (s.clubSupporters) return { ok: false, texte: 'Le club a déjà ses supporters organisés.' };
  if (s.noyau < 30) return { ok: false, texte: 'Pas encore assez de fidèles (30 au moins).' };
  if (s.humeur < 45) return { ok: false, texte: 'Les fidèles boudent : regagnez leur confiance d’abord.' };
  const rng = Rng.fromSeed(`supporters:${p.seed}:${p.date}`);
  s.clubSupporters = { nom: nom.trim().slice(0, 40) || `Les Fidèles de ${p.pyramid.clubs[p.clubId]!.short}`, responsable: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, membres: Math.round(s.noyau * 0.3), depuis: p.date };
  s.humeur = clamp(s.humeur + 5);
  return { ok: true, texte: `${s.clubSupporters.nom} est fondé, ${s.clubSupporters.responsable} en prend la tête.` };
}

function delai(s: Supporters, k: 'rencontre', date: string, jours: number): boolean {
  const d = s.derniers[k];
  return !d || addDays(d, jours) <= date;
}

/** Payer la moitié du car pour un déplacement. */
export function organiserCar(p: Partie): Resultat {
  const s = assurerSupporters(p);
  if (!s.clubSupporters) return { ok: false, texte: 'Il faut un club de supporters pour remplir un car.' };
  if (s.prevus?.car !== undefined) return { ok: false, texte: 'Le car du prochain déplacement est déjà réservé.' };
  const cout = Math.round(225 * Math.sqrt(echelle(p)));
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} € (la moitié du car).` };
  mouvement(p, 'supporters', -cout);
  s.derniers.car = p.date;
  (s.prevus ??= {}).car = effetGeste(p, 'car', 1);
  return { ok: true, texte: `Le car est réservé (${cout} € pour le club) : les supporters suivront l’équipe au prochain déplacement.${motUsure(p, 'car')}` };
}

/** Financer une animation (drapeaux, fumigènes autorisés non, tambours oui). */
export function financerTifo(p: Partie): Resultat {
  const s = assurerSupporters(p);
  if (!s.clubSupporters) return { ok: false, texte: 'Il faut un club de supporters pour préparer une animation.' };
  if (s.prevus?.tifo !== undefined) return { ok: false, texte: 'L’animation du prochain match est déjà financée.' };
  const cout = Math.round(150 * Math.sqrt(echelle(p)));
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} €.` };
  mouvement(p, 'supporters', -cout);
  s.derniers.tifo = p.date;
  (s.prevus ??= {}).tifo = effetGeste(p, 'tifo', 1);
  return { ok: true, texte: `Drapeaux, banderole et tambours (${cout} €) : l’ambiance sera là au prochain match à domicile.${motUsure(p, 'tifo')}` };
}

/** Rencontrer les supporters (soirée questions-réponses). */
export function rencontrerSupporters(p: Partie): Resultat {
  const s = assurerSupporters(p);
  if (!delai(s, 'rencontre', p.date, 30)) return { ok: false, texte: 'Vous les avez vus il y a moins d’un mois.' };
  s.derniers.rencontre = p.date;
  const gain = effetGeste(p, 'rencontre:supporters', s.humeur < 40 ? 10 : 5);
  s.humeur = clamp(s.humeur + gain);
  souvenir(p, 'doyen', 'Une soirée avec les supporters', 3);
  return { ok: true, texte: `${s.humeur < 50 ? 'Soirée tendue, mais vous avez écouté : ça compte.' : 'Une bonne soirée : les fidèles se sentent écoutés.'}${motUsure(p, 'rencontre:supporters')}` };
}

/** Début de saison : le noyau évolue selon l'humeur et la saison passée. */
export function supportersNouvelleSaison(p: Partie, issue: 'montée' | 'descente' | 'maintien' | null): void {
  const s = assurerSupporters(p);
  const f = 1 + (s.humeur - 50) / 400 + (issue === 'montée' ? 0.12 : issue === 'descente' ? -0.1 : 0);
  s.noyau = Math.max(10, Math.round(s.noyau * f));
  if (issue === 'montée') s.humeur = clamp(s.humeur + 12);
  if (issue === 'descente') s.humeur = clamp(s.humeur - 10);
  s.humeur = clamp(s.humeur * 0.7 + 18);
  s.boutique.ventesSaison = 0;
  if (s.clubSupporters) s.clubSupporters.membres = Math.round(s.noyau * 0.3);
}
