/**
 * Vie du club amateur : caisse, buvette, entrées, cotisations, défraiements, bénévoles, sponsors locaux,
 * commune, comité et événements. Joueurs qui travaillent : certains manquent le match.
 *
 * Ordres de grandeur (réglages du jeu, calés sur le réel) :
 * - enquête Adeps 2026 (clubs sportifs francophones) : budget médian 24 129 €, moyen 50 833 €, cotisation moyenne
 *   161 €, recettes 43 % cotisations, 21 % buvette, 9 % événements, 9 % subsides, 8 % sponsors ; 14 bénévoles en moyenne ;
 *   69 % des clubs louent leurs installations à la commune ;
 * - football amateur : la buvette dépasse souvent la moitié du budget (président de l'ACFF, 2020) ;
 * - volontariat : 42,31 € par jour au plus (2025), plafond annuel majoré pour le sport ;
 * - cadre financier du football amateur (URBSFA, FFA, Voetbal Vlaanderen, depuis 2023-24) : primes de joueurs
 *   de 100 € par point au plus et 4 500 € par saison au plus, exonérées d'ONSS, payées par virement.
 */
import { publicDuCru } from './racines.ts';
import { libreDuTravail } from './metiers.ts';
import { aHuisClos, apresHuisClos, matchHuisClos } from './huisclos.ts';
import { effetHoraire } from './horaire.ts';
import { famillesDuJour, reglerEntree } from './entree.ts';
import { abordsApresMatch, publicAbords } from './abords.ts';
import { publicZone, reglerZone } from './fanzone.ts';
import { gobeletsApresMatch } from './gobelets.ts';
import { capacitePour, facteurGrandVisiteur, stadeLoue } from './grandstade.ts';
import { facteurPlan } from './dettes.ts';
import { admettre } from './places.ts';
import { courbeMatch } from './courbes.ts';
import { souvenir } from './village.ts';
import { estDerby, facteurDerby } from './rivalites.ts';
import { reputationClub } from './pro.ts';
import { controleFilets } from './materiel.ts';
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import { levier } from './acquis.ts';
import type { MatchJoue, Partie } from './types.ts';
import { abriPluie, facteurAffluence, facteurBuvette, facteurMembres } from './stade.ts';
import { effetGeste, motUsure } from './gestes.ts';
import { inscrireEnfants } from './jeunes.ts';
import { METEO, meteoDu } from './coupes.ts';
import { competence } from './carriere.ts';
import { vendre } from './buvette.ts';
import { coutRenforts, facteurCaisse, postesDuMatch, presenceBar } from './benevoles.ts';
import { bonusReseau } from './courrier.ts';
import { enPro, evenementPro, nomEmplacementPro, type FicheEvenement } from './grandclub.ts';
import { abonnesPresents, facteurSupporters, supportersMatch } from './supporters.ts';
import { lotsTombola } from './commerces.ts';
import { garderobeMatch } from './garderobe.ts';
import { kopMatch } from './kop.ts';
import { facteurEnergie, facteurSubsideCommunal } from './commune.ts';
import { absentsExamens } from './quotidien.ts';
import { reglerAccueil } from './foule.ts';

export type Categorie =
  | 'buvette' | 'entrées' | 'cotisations' | 'sponsors' | 'subsides' | 'événements'
  | 'locations' | 'défraiements' | 'arbitrage' | 'frais fixes' | 'bénévoles' | 'travaux' | 'transferts' | 'jeunes' | 'staff' | 'comité' | 'matériel' | 'achats buvette' | 'abonnements' | 'boutique' | 'supporters' | 'salaires' | 'droits TV' | 'agents' | 'personnel' | 'europe' | 'hospitalité' | 'emprunts' | 'train de vie';

export const RECETTES: Categorie[] = ['buvette', 'entrées', 'cotisations', 'sponsors', 'subsides', 'événements', 'locations', 'comité', 'abonnements', 'boutique', 'droits TV', 'europe', 'hospitalité'];

export type Role = 'buvette' | 'terrain' | 'secrétariat' | 'délégué' | 'formateur';
export const ROLES: Role[] = ['buvette', 'terrain', 'secrétariat', 'délégué', 'formateur'];

export interface Benevole {
  id: string; nom: string; role: Role; motivation: number;
  profil?: import('./benevoles.ts').Profil;
  /** Savoir-faire de 1 à 5. */ savoir?: number;
  /** Heures données par semaine. */ heures?: number;
  defraye?: boolean;
  /** Date de la dernière formation. */ formation?: string;
  /** Arrivé au club (ancienneté). */ depuis?: string;
  /** D'où il vient : parent d'un jeune, ancien joueur, supporter, voisin. */ origine?: string;
}
/** Emplacements à vendre aux sponsors (panneaux autour du terrain, maillot, buvette, tableau, tribune). */
export type Emplacement = 'panneau' | 'poitrine' | 'dos' | 'short' | 'buvette' | 'tableau' | 'tribune';
export const EMPLACEMENTS: Record<Emplacement, { nom: string; valeur: number; niveauMax: number }> = {
  panneau: { nom: 'Panneau autour du terrain', valeur: 0.6, niveauMax: 9 },
  poitrine: { nom: 'Maillot (poitrine)', valeur: 5, niveauMax: 9 },
  dos: { nom: 'Maillot (dos)', valeur: 2.5, niveauMax: 9 },
  short: { nom: 'Short', valeur: 1.2, niveauMax: 9 },
  buvette: { nom: 'Nom de la buvette', valeur: 1.5, niveauMax: 9 },
  tableau: { nom: 'Tableau d’affichage', valeur: 2, niveauMax: 9 },
  tribune: { nom: 'Nom de la tribune', valeur: 3.5, niveauMax: 6 },
};

export interface Sponsor { /** Saison de la signature. */ depuis?: number; id: string; nom: string; montant: number; saison: number; emplacement?: Emplacement; /** Dernière saison payée du contrat. */ jusqua?: number; /** Renouvelle sans discuter. */ fidele?: boolean; /** Mentions sur les réseaux du club. */ visibilite?: number;
  /** Première saison payée, quand le contrat signé au printemps ne commence qu'à l'été. */ debut?: number;
  /** Versé au club cette saison (selon les mois restants à la signature). */ verse?: number;
  /** Montant négocié en mai, à partir de la saison prochaine. */ prochain?: number;
  /** Ne renouvelle pas : l'emplacement se libère au 30 juin. */ part?: boolean;
  /** Paie en marchandises ou en travaux : un panneau pour la saison. */ nature?: boolean }
export interface OffreSponsor {
  nom: string; montant: number; expire: string; emplacement?: Emplacement;
  /** Montant au-delà duquel le sponsor ne suivra pas (caché). */ plafond?: number; tours?: number;
  /** Contrat à renouveler (identifiant du sponsor en place). */
  renouvelle?: string;
}

export interface Vie {
  /** Jobistes engagés par poste pour chaque match à domicile (provinciales, D3-D2 amateurs). */
  jobistes?: Partial<Record<Role, number>>;
  caisse: number;
  /** Bilan de la saison en cours, par catégorie (recettes positives, dépenses négatives). */
  bilan: Partial<Record<Categorie, number>>;
  /** Bilans des saisons passées. */
  bilans: { annee: number; total: number; detail: Partial<Record<Categorie, number>> }[];
  prixBiere: number;
  prixEntree: number;
  cotisation: number;
  /** Prime par point gagné, par joueur aligné (football amateur : 100 € par point au plus). */
  defraiement: number;
  /** Primes versées cette saison, par joueur (plafond amateur de 4 500 €). */
  primes?: Record<string, number>;
  benevoles: Benevole[];
  sponsors: Sponsor[];
  offre: OffreSponsor | null;
  /** Autres offres reçues en même temps : elles attendent sans se remplacer. */
  offres?: OffreSponsor[];
  /** Niveau du club quand les contrats ont été réglés pour la dernière fois. */
  niveauSponsors?: number;
  /** Dernière date d'une démarche (sponsors, commune, appel aux bénévoles, événement). */
  derniers: Partial<Record<'sponsor' | 'commune' | 'appel' | 'evenement' | 'merci' | 'invitation', string>>;
  commune: { relation: number; subsideDemande: number | null };
  comite: { confiance: number; objectif: 'montée' | 'haut de tableau' | 'maintien' };
  /** Affluence du dernier match à domicile. */
  derniereAffluence: number;
  /** Apports des actionnaires par saison. */
  apports?: Record<number, number>;
  nextId: number;
  /** Saison où un bénévole a été mis à l'honneur. */
  honneur?: number;
  /** Dernier démarchage par emplacement, dernier appel par poste, dernier événement par type. */
  demarchages?: Partial<Record<Emplacement, string>>;
  /** Démarches faites dans la saison : les entreprises se lassent. */ demarches?: { annee: number; n: number };
  appels?: Partial<Record<Role, string>>;
  evenements?: Partial<Record<Evenement, string>>;
  /** Date d'une publication « appel aux bénévoles ». */
  bonusAppel?: string;
}

interface Echelle {
  spect: number; entree: number; biere: number; fixes: number; arbitre: number; sponsor: number;
  subside: number; caisse: number; cotisation: number; defraiementMax: number; benevoles: number;
}

/** Réglages par niveau (1 = Pro League … 9 = P4). Les frais fixes excluent le staff (payé à part chaque mois). */
export const ECHELLE: Record<number, Echelle> = {
  9: { spect: 45, entree: 3, biere: 2.5, fixes: 7_200, arbitre: 70, sponsor: 400, subside: 1_500, caisse: 3_000, cotisation: 180, defraiementMax: 100, benevoles: 6 },
  8: { spect: 60, entree: 4, biere: 2.5, fixes: 8_600, arbitre: 75, sponsor: 550, subside: 2_000, caisse: 4_000, cotisation: 170, defraiementMax: 100, benevoles: 7 },
  7: { spect: 85, entree: 5, biere: 2.7, fixes: 9_500, arbitre: 85, sponsor: 800, subside: 2_500, caisse: 6_000, cotisation: 150, defraiementMax: 100, benevoles: 8 },
  6: { spect: 140, entree: 6, biere: 2.8, fixes: 15_500, arbitre: 120, sponsor: 1_300, subside: 4_000, caisse: 10_000, cotisation: 120, defraiementMax: 100, benevoles: 10 },
  5: { spect: 260, entree: 8, biere: 3, fixes: 21_000, arbitre: 250, sponsor: 3_000, subside: 8_000, caisse: 25_000, cotisation: 0, defraiementMax: 100, benevoles: 14 },
  4: { spect: 420, entree: 10, biere: 3, fixes: 74_000, arbitre: 300, sponsor: 6_000, subside: 12_000, caisse: 45_000, cotisation: 0, defraiementMax: 100, benevoles: 18 },
  3: { spect: 750, entree: 12, biere: 3.2, fixes: 105_000, arbitre: 350, sponsor: 12_000, subside: 18_000, caisse: 80_000, cotisation: 0, defraiementMax: 100, benevoles: 12 },
  2: { spect: 2_800, entree: 15, biere: 3.5, fixes: 250_000, arbitre: 1_200, sponsor: 90_000, subside: 50_000, caisse: 600_000, cotisation: 0, defraiementMax: 600, benevoles: 10 },
  1: { spect: 12_000, entree: 25, biere: 4, fixes: 4_200_000, arbitre: 3_500, sponsor: 600_000, subside: 150_000, caisse: 4_000_000, cotisation: 0, defraiementMax: 3_000, benevoles: 8 },
};

const PRENOMS = ['Jean-Marc', 'Christiane', 'Didier', 'Martine', 'Patrick', 'Nadine', 'Eric', 'Josiane', 'Michel', 'Brigitte', 'Fabrice', 'Sylvie', 'José', 'Isabelle', 'Thierry', 'Sabrina', 'Kevin', 'Chantal', 'Marc', 'Véronique'];
const NOMS = ['Lambert', 'Dubois', 'Leroy', 'Delhaye', 'Hanot', 'Collard', 'Wauters', 'Pirson', 'Gilson', 'Renard', 'Lecomte', 'Delvaux', 'Bastin', 'Maes', 'Fontaine', 'Hubert'];
/** En football professionnel, ce sont des entreprises qui s'affichent, pas la friterie du coin. */
const ENTREPRISES = ['Assurances', 'Construction', 'Transports', 'Brasserie', 'Groupe immobilier', 'Énergies', 'Intérim', 'Distribution', 'Télécoms', 'Agroalimentaire', 'Automobiles', 'Logistique'];
const COMMERCES = ['Boulangerie', 'Garage', 'Friterie', 'Boucherie', 'Agence d’assurances', 'Café', 'Toiture', 'Électricité', 'Pharmacie', 'Pneus', 'Agence immobilière', 'Pizzeria', 'Carrosserie', 'Jardinerie'];

/** Prime par point de départ, en part du maximum (les petits clubs paient peu ou rien). */
const PRIME_DEPART: Record<number, number> = { 9: 0.05, 8: 0.08, 7: 0.12, 6: 0.2, 5: 0.3, 4: 0.4, 3: 0.5, 2: 0.4, 1: 0.4 };

/** Plafond des primes d'un joueur amateur par saison (cadre financier du football amateur). */
export const PLAFOND_AMATEUR = 4_500;

/** En football pro, le sponsoring suit la taille du club (1 en amateur). */
export function facteurSponsorPro(p: Partie): number {
  return niveau(p) <= 2 ? Math.exp(0.015 * (reputationClub(p) - 50)) : 1;
}

export function niveau(p: Partie): number {
  return p.pyramid.series[p.seriesId]!.level;
}

function rngOf(p: Partie, tag: string): Rng {
  return Rng.fromSeed(`vie:${p.seed}:${tag}:${p.date}:${p.vie?.nextId ?? 0}`);
}

export function nomBenevole(rng: Rng): string {
  return `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`;
}

/** Crée la vie du club (nouvelle partie ou ancienne sauvegarde). */
export function assurerVie(p: Partie): Vie {
  if (p.vie) return p.vie;
  const e = ECHELLE[niveau(p)]!;
  const rng = Rng.fromSeed(`vie:${p.seed}:depart`);
  const benevoles: Benevole[] = [];
  for (let i = 0; i < e.benevoles; i++) {
    benevoles.push({ id: `b${i}`, nom: nomBenevole(rng), role: ROLES[i % 4]!, motivation: rng.int(55, 85) });
  }
  p.vie = {
    caisse: e.caisse, bilan: {}, bilans: [], prixBiere: e.biere, prixEntree: e.entree, cotisation: e.cotisation,
    defraiement: Math.round(e.defraiementMax * (PRIME_DEPART[niveau(p)] ?? 0.4)), benevoles, sponsors: [], offre: null, derniers: {},
    commune: { relation: 55, subsideDemande: null }, comite: { confiance: 60, objectif: objectifDe(p) },
    derniereAffluence: 0, nextId: e.benevoles,
  };
  // Sponsors déjà fidèles au club à la reprise.
  const l = niveau(p);
  const nb = l >= 6 ? rng.int(2, 4) : l >= 3 ? rng.int(6, 9) : rng.int(12, 18);
  for (let i = 0; i < nb; i++) {
    p.vie.sponsors.push({ id: `s${p.vie.nextId++}`, nom: `${rng.pick(niveau(p) <= 2 ? ENTREPRISES : COMMERCES)} ${rng.pick(NOMS)}`, montant: Math.round((e.sponsor * facteurSponsorPro(p) * (0.6 + rng.next() * 0.9)) / 50) * 50, saison: p.pyramid.year, emplacement: 'panneau', jusqua: p.pyramid.year });
  }
  if (l <= 2) {
    // Un club professionnel a déjà ses grands partenaires : même total, mais le maillot vaut bien plus qu'un écran.
    const s = p.vie.sponsors;
    const total = s.reduce((a, x) => a + x.montant, 0);
    const places: [Emplacement, number, number][] = [['poitrine', 7, 2], ['tribune', 4, 1], ['dos', 3, 1], ['short', 2, 0]];
    places.forEach(([emp], i) => { if (s[i]) s[i]!.emplacement = emp; });
    const poids = s.map((_, i) => places[i]?.[1] ?? 0.6 + rng.next() * 0.8);
    const somme = poids.reduce((a, x) => a + x, 0);
    s.forEach((x, i) => { x.montant = Math.round((total * poids[i]!) / somme / 1_000) * 1_000; x.jusqua = p.pyramid.year + (places[i]?.[2] ?? 0); });
    // Deux entreprises du même nom sur le même stade : on les distingue.
    const vus = new Set<string>();
    for (const x of s) { while (vus.has(x.nom)) x.nom = `${rng.pick(ENTREPRISES)} ${rng.pick(NOMS)}`; vus.add(x.nom); }
  }
  return p.vie;
}

/** Nom d'un objectif pour le joueur : en première division, viser « la montée » veut dire viser le titre. */
export function nomObjectif(p: Partie, o: Vie['comite']['objectif']): string {
  // En dernière division, personne ne descend : on demande au moins de ne pas traîner tout en bas.
  if (o === 'maintien' && niveau(p) === 9) return 'éviter les deux dernières places';
  return o === 'montée' && niveau(p) === 1 ? 'titre de champion' : o;
}

function objectifDe(p: Partie): Vie['comite']['objectif'] {
  const s = p.pyramid.series[p.seriesId]!;
  const rang = [...s.clubIds].sort((a, b) => p.pyramid.clubs[b]!.strength - p.pyramid.clubs[a]!.strength).indexOf(p.clubId) + 1;
  if (rang <= 2) return 'montée';
  if (rang <= Math.ceil(s.clubIds.length / 2)) return 'haut de tableau';
  return 'maintien';
}

export function mouvement(p: Partie, cat: Categorie, montant: number): void {
  const v = assurerVie(p);
  const m = Math.round(montant);
  v.bilan[cat] = (v.bilan[cat] ?? 0) + m;
  // Bac à sable : l'argent ne manque jamais (la caisse ne descend pas).
  if (p.bacASable && m < 0) return;
  v.caisse += m;
}

/**
 * Échéances du mois. La saison passe directement au 1er juillet : ce jour-là n'est jamais vécu, ses échéances tombent
 * donc le 2.
 */
export function debutDeMois(date: string): boolean {
  return date.slice(8) === '01' || date.slice(5) === '07-02';
}

/** La caisse permet-elle cette dépense ? (toujours vrai en bac à sable). */
export function peutPayer(p: Partie, montant: number): boolean {
  return p.bacASable || assurerVie(p).caisse >= montant;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

/** Bénévoles présents pour un rôle (motivation suffisante). */

/** Chaque jour : frais fixes et buvette des entraînements le lundi, moral des bénévoles. */
/**
 * En nationale 1 et en pro, les actionnaires (ou les mécènes du comité) comblent les trous de trésorerie, comme dans
 * la réalité ; mais pas sans limite (deux fois la réserve de départ par saison), et le comité le fait payer.
 */
function apportActionnaire(p: Partie): void {
  const v = assurerVie(p);
  if (p.bacASable || niveau(p) > 3 || !debutDeMois(p.date) || v.caisse >= 0 || p.actionnaire?.enVente) return;
  const e = ECHELLE[niveau(p)]!;
  v.apports ??= {};
  const deja = v.apports[p.pyramid.year] ?? 0;
  const plafond = e.caisse * (p.realisme ? 1 : 2);
  if (deja >= plafond) return;
  const montant = Math.min(plafond - deja, Math.round((-v.caisse + e.caisse * 0.25) / 1000) * 1000);
  v.apports[p.pyramid.year] = deja + montant;
  mouvement(p, 'comité', montant);
  v.comite.confiance = clamp(v.comite.confiance - 8);
  if (p.actionnaire) p.actionnaire.patience = clamp(p.actionnaire.patience - 8);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Les actionnaires remettent ${montant.toLocaleString('fr-BE')} € pour payer les factures. Ils attendent des économies.` });
}

export function vieJour(p: Partie): void {
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  apportActionnaire(p);
  sponsorsJour(p);
  if (weekday(p.date) !== 1) return;
  const enSaison = !!(p.pyramid.rounds[p.seriesId] ?? []).some((r) => r.date >= p.date && r.date <= addDays(p.date, 21));
  mouvement(p, 'frais fixes', (-e.fixes / 52) * (1 - 0.03 * competence(p, 'gestion')) * facteurEnergie(p) * facteurPlan(p));
  if (enSaison && niveau(p) >= 3) {
    // Après les entraînements, les joueurs passent à la buvette.
    const joueurs = p.squads[p.clubId]?.length ?? 22;
    vendre(p, Math.round(joueurs * 1.6), 'après l’entraînement');
  }
  for (const b of v.benevoles) b.motivation = clamp(b.motivation - 0.15 * (1 - 0.08 * competence(p, 'communication')));
  // Confiance du comité : glisse vers un niveau lié à la caisse (sauf bac à sable).
  if (!p.bacASable) {
    if (v.caisse < 0) v.comite.confiance = clamp(v.comite.confiance - 2);
    else if (v.caisse > e.caisse * 1.5) v.comite.confiance = clamp(v.comite.confiance + 0.3);
  }
}

/* ---------- Offres de sponsors ---------- */

/** Toutes les offres en attente, celle qu'on regarde d'abord. */
export function offresSponsors(p: Partie): OffreSponsor[] {
  const v = assurerVie(p);
  return [...(v.offre ? [v.offre] : []), ...(v.offres ?? [])];
}

function ajouterOffre(v: Vie, o: OffreSponsor): void {
  if (v.offre) (v.offres ??= []).push(o); else v.offre = o;
}

/** Regarder une autre offre : celle qu'on quitte continue d'attendre. */
export function choisirOffre(p: Partie, nom: string): void {
  const v = assurerVie(p);
  const o = v.offres?.find((x) => x.nom === nom);
  if (!o) return;
  v.offres = [...(v.offre ? [v.offre] : []), ...v.offres!.filter((x) => x !== o)];
  v.offre = o;
}

/** Une offre disparaît (signée, refusée, rompue) ; la suivante prend sa place. Un contrat non renouvelé finit en juin. */
export function retirerOffre(p: Partie, nom: string, signee = false): void {
  const v = assurerVie(p);
  const o = offresSponsors(p).find((x) => x.nom === nom);
  if (!o) return;
  if (o.renouvelle && !signee) { const s = v.sponsors.find((x) => x.id === o.renouvelle); if (s) s.part = true; }
  if (v.offre === o) v.offre = v.offres?.shift() ?? null;
  else v.offres = (v.offres ?? []).filter((x) => x !== o);
}

/** Baisse d'un gros contrat reconduit sans que le président ait répondu. */
export const RECONDUCTION = 0.85;

/** Chance qu'un sponsor en fin de contrat veuille continuer. */
function chanceRenouvellement(p: Partie, s: Sponsor): number {
  const v = assurerVie(p);
  // Un président qui n'a jamais pris son téléphone pour les sponsors de la saison les voit filer.
  const malus = v.derniers.sponsor && addDays(v.derniers.sponsor, 365) > p.date ? 0 : 0.14;
  return 0.62 - malus + ((p.supporters?.humeur ?? 50) - 50) / 300 + Math.min(0.15, (s.visibilite ?? 0) * 0.03) + 0.02 * competence(p, 'negociation') + levier(p, 'sponsors') * 0.6;
}

/** Chaque jour : offres périmées ; en mai, les gros sponsors en fin de contrat viennent discuter. */
export function sponsorsJour(p: Partie): void {
  const v = assurerVie(p);
  for (const o of offresSponsors(p).filter((x) => x.expire < p.date)) {
    const s = o.renouvelle ? v.sponsors.find((x) => x.id === o.renouvelle) : undefined;
    retirerOffre(p, o.nom, !!s);
    if (s) {
      s.prochain = Math.max(50, Math.round((s.montant * RECONDUCTION) / 10) * 10);
      s.jusqua = p.pyramid.year + 1;
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Sans réponse de votre part, ${s.nom} reconduit son contrat d’un an, mais pour ${s.prochain.toLocaleString('fr-BE')} € au lieu de ${s.montant.toLocaleString('fr-BE')} €.` });
    }
  }
  if (p.date !== `${p.pyramid.year + 1}-05-02`) return;
  for (const s of v.sponsors) {
    if ((s.emplacement ?? 'panneau') === 'panneau' || s.jusqua !== p.pyramid.year || s.fidele || s.part || s.debut) continue;
    const rng = Rng.fromSeed(`renegociation:${p.seed}:${s.id}:${p.pyramid.year}`);
    const ou = nomEmplacement(p, s.emplacement!).toLowerCase();
    if (!rng.chance(chanceRenouvellement(p, s) + 0.1)) {
      s.part = true;
      p.nouvelles.push({ date: p.date, type: 'club', texte: `${s.nom} ne renouvellera pas son contrat (${ou}). L’emplacement est à vendre pour la saison prochaine.` });
      continue;
    }
    const montant = Math.max(50, Math.round((s.montant * (0.85 + rng.next() * 0.2) * Math.sqrt(attraitSportif(p))) / 10) * 10);
    ajouterOffre(v, { nom: s.nom, montant, expire: `${p.pyramid.year + 1}-05-31`, emplacement: s.emplacement!, plafond: Math.round(montant * (1.05 + rng.next() * 0.25)), tours: 0, renouvelle: s.id });
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Le contrat de ${s.nom} (${ou}) finit en juin : ils veulent en discuter avec vous avant la fin du mois.` });
  }
}

/** Part d'une saison (juillet à juin) encore à venir. Dès avril, un contrat ne commence qu'à la saison suivante (0). */
export function partSaison(date: string): number {
  const mois = (Number(date.slice(5, 7)) + 5) % 12; // 0 en juillet, 11 en juin
  return mois >= 9 ? 0 : (12 - mois) / 12;
}

/** Montant par saison selon la durée : plus long, un peu moins cher, mais garanti. */
export function montantSigne(o: OffreSponsor, duree: number): number {
  return Math.round((o.montant * (duree === 1 ? 1 : duree === 2 ? 0.95 : 0.9)) / 10) * 10;
}

function margeBiere(prix: number): number {
  return Math.max(0, prix - 0.95);
}

/** Consommation relative selon le prix (référence du niveau). */
function consommation(prix: number, ref: number): number {
  return Math.pow(ref / Math.max(0.5, prix), 1.3);
}

/** Part du bar tenue (voir benevoles.ts : bénévoles et renforts). */
export function presenceBuvette(p: Partie): number {
  return presenceBar(p);
}

/** Affluence attendue pour un match à domicile. */
export function affluencePrevue(p: Partie, awayId: string, date = p.date): number {
  return affluenceDetail(p, awayId, date).total;
}

/** L'affluence attendue et ce qui la fait monter ou descendre (pour l'expliquer au président). */
export function affluenceDetail(p: Partie, awayId: string, date = p.date): { base: number; total: number; capacite: number; demande: number; facteurs: { nom: string; f: number }[] } {
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  const table = seriesTable(p.pyramid, p.seriesId);
  const pos = table.findIndex((r) => r.clubId === p.clubId) + 1;
  const posAdv = table.findIndex((r) => r.clubId === awayId) + 1 || Math.ceil(table.length / 2);
  const n = table.length;
  const forme = table[pos - 1]?.form ?? [];
  const elan = forme.reduce((s, f) => s + (f === 'V' ? 0.05 : f === 'D' ? -0.04 : 0), 0);
  // Une tribune et un parking gardent une partie de ceux que la pluie ou la neige retiennent chez eux.
  const temps = meteoDu(p, date).type;
  const brut = METEO[temps].public;
  const meteo = temps === 'pluie' || temps === 'neige' ? 1 - (1 - brut) * (1 - abriPluie(p)) : brut;
  const heure = effetHoraire(p, date, awayId);
  const facteurs: { nom: string; f: number }[] = [
    { nom: 'Notre classement', f: 1 + (0.5 - pos / n) * 0.3 },
    { nom: 'Classement de l’adversaire', f: 1 + (0.5 - posAdv / n) * 0.15 },
    { nom: 'Forme récente', f: 1 + elan },
    { nom: 'Rivalité (derby)', f: facteurDerby(p, awayId) },
    { nom: 'Coupe', f: !table.some((r) => r.clubId === awayId) ? 1.25 : 1 },
    ...(facteurGrandVisiteur(p, awayId) > 1 ? [{ nom: 'Un club professionnel en visite', f: facteurGrandVisiteur(p, awayId) }] : []),
    ...(publicZone(p, date) > 1 ? [{ nom: 'Fan-zone avant le match', f: publicZone(p, date) }] : []),
    ...(stadeLoue(p, awayId, date) ? [] : publicAbords(p, estDerby(p, awayId))),
    ...(stadeLoue(p, awayId, date) ? [{ nom: 'Un plus grand stade', f: 1.12 }] : []),
    { nom: 'Prix d’entrée', f: Math.min(1.6, Math.pow(e.entree / Math.max(0.5, v.prixEntree || 0.5), 0.6)) },
    { nom: 'Installations', f: facteurAffluence(p) },
    { nom: 'Humeur des supporters', f: facteurSupporters(p) },
    ...(publicDuCru(p, date) > 1 ? [{ nom: 'Les familles des joueurs du coin', f: publicDuCru(p, date) }] : []),
    { nom: 'Réseaux sociaux', f: bonusReseau(p) },
    ...(levier(p, 'public') ? [{ nom: 'Ce que vous avez mis en place', f: 1 + levier(p, 'public') }] : []),
    { nom: 'Météo', f: meteo },
    ...(heure ? [{ nom: heure.quand === 'samedi' ? 'Samedi, 20 h' : 'Dimanche, 15 h', f: heure.public }] : []),
    ...(p.quotidien?.midi && estDerby(p, awayId) ? [{ nom: 'Coup d’envoi à midi, sans visiteurs', f: 0.8 }] : []),
  ];
  const demande = Math.max(10, Math.round(facteurs.reduce((a, x) => a * x.f, e.spect)));
  const cap = capacitePour(p, awayId);
  if (aHuisClos(p, awayId)) return { base: e.spect, total: 0, capacite: cap, demande: 0, facteurs: [{ nom: 'Match à huis clos', f: 0 }] };
  return { base: e.spect, total: Math.min(demande, cap), capacite: cap, demande, facteurs };
}

/** Après un match du club : recettes à domicile, défraiements, arbitrage, comité. */
export function vieMatch(p: Partie, m: MatchJoue): string[] {
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  const notes: string[] = [];
  const dom = m.homeId === p.clubId;
  const [buts, contre] = dom ? [m.result.homeGoals, m.result.awayGoals] : [m.result.awayGoals, m.result.homeGoals];
  const points = buts > contre ? 3 : buts === contre ? 1 : 0;
  if (v.defraiement > 0 && points > 0) {
    v.primes ??= {};
    const plafond = niveau(p) >= 3 ? PLAFOND_AMATEUR : Infinity;
    let total = 0;
    for (const l of m.result.players) {
      if (l.side !== (dom ? 'home' : 'away') || l.minutes <= 0) continue;
      const deja = v.primes[l.playerId] ?? 0;
      const prime = Math.max(0, Math.min(points * v.defraiement, plafond - deja));
      v.primes[l.playerId] = deja + prime;
      total += prime;
    }
    if (total > 0) mouvement(p, 'défraiements', -total);
  }
  const ferme = matchHuisClos(p, m);
  let public_ = 0;
  if (dom && ferme) {
    const t = apresHuisClos(p, m.awayId); if (t) notes.push(t);
    mouvement(p, 'arbitrage', -e.arbitre);
  } else if (dom) {
    const rng = rngOf(p, 'match');
    const loue = stadeLoue(p, m.awayId, m.date);
    const jm = p.jourMatch?.date === p.date ? p.jourMatch : null;
    const admis = admettre(p, Math.round(affluenceDetail(p, m.awayId).demande * (0.85 + rng.next() * 0.3) * (jm?.affluence ?? 1)) + famillesDuJour(p), loue?.capacite);
    const aff = admis.public;
    public_ = aff;
    if (admis.note) notes.push(admis.note);
    // Dans un stade loué, le chiffre du jour ne dit rien de nos soirées à nous.
    if (!loue) v.derniereAffluence = aff;
    // Les abonnés ont déjà payé : seuls les autres paient l'entrée.
    mouvement(p, 'entrées', Math.max(0, aff - Math.min(aff, abonnesPresents(p))) * v.prixEntree * 0.8 * facteurCaisse(p) * (jm?.payants ?? 1));
    if (facteurCaisse(p) < 1) notes.push('Pas assez de monde à l’entrée : des spectateurs sont passés sans payer.');
    const postes = postesDuMatch(p);
    if (!postes.find((x) => x.role === 'délégué')!.presents) { mouvement(p, 'arbitrage', -25); notes.push('Pas de délégué du club : amende de 25 €.'); }
    const heure = effetHoraire(p, m.date, m.awayId);
    const recetteBuvette = vendre(p, Math.round((aff + 30) * (heure?.buvette ?? 1)), 'jour de match');
    if (heure?.lumiere) { mouvement(p, 'frais fixes', -heure.lumiere); notes.push(`Match en nocturne : ${heure.lumiere} € d’électricité pour les projecteurs.`); }
    if (loue) { mouvement(p, 'buvette', -recetteBuvette / 2); notes.push(`Stade loué : ${aff.toLocaleString('fr-BE')} spectateurs, et la moitié des ventes du bar pour ceux qui nous reçoivent.`); }
    else { const z = reglerZone(p, m, aff); if (z) notes.push(z); }
    if (!loue) notes.push(...abordsApresMatch(p, aff, estDerby(p, m.awayId)));
    const gob = gobeletsApresMatch(p, loue ? 0 : aff); if (gob) notes.push(gob);
    courbeMatch(p, aff, recetteBuvette, m.awayId);
    const foule = reglerAccueil(p, m, aff);
    if (foule) notes.push(foule);
    notes.push(...reglerEntree(p, m));
    mouvement(p, 'arbitrage', -e.arbitre);
    const renforts = coutRenforts(p);
    if (renforts > 0) mouvement(p, 'personnel', -renforts);
    const bar = postes.find((x) => x.role === 'buvette')!;
    if (bar.presents < bar.besoin) notes.push('Il manquait du monde au bar : la buvette a tourné au ralenti.');
    if (postes.find((x) => x.role === 'terrain')!.presents < 1) notes.push('Personne pour tracer le terrain : le comité râle.');
    // Fatigue des bénévoles : seulement quand leur poste est en sous-effectif (ils font le travail de deux).
    for (const b of v.benevoles) {
      const x = postes.find((y) => y.role === b.role);
      if (x) b.motivation = clamp(b.motivation - (x.presents < x.besoin ? 1.5 : 0.4));
    }
  }
  // Résultat et objectif.
  const [gf, ga] = dom ? [m.result.homeGoals, m.result.awayGoals] : [m.result.awayGoals, m.result.homeGoals];
  const poids = v.comite.objectif === 'montée' ? 1.3 : v.comite.objectif === 'maintien' ? 0.7 : 1;
  v.comite.confiance = clamp(v.comite.confiance + (gf > ga ? 2 : gf < ga ? -2.5 * poids : -0.5 * poids));
  if (dom) { const f = controleFilets(p); if (f) notes.push(f); }
  supportersMatch(p, m, dom && !ferme ? public_ : null); garderobeMatch(p, m); kopMatch(p, m);
  return notes;
}

/** Joueurs absents pour le travail ou la famille (football amateur). Plus le défraiement est bas, plus on manque. */
export function absentsTravail(p: Partie, date: string): string[] {
  const l = niveau(p);
  if (l <= 2) return [];
  const v = assurerVie(p);
  const e = ECHELLE[l]!;
  const rng = Rng.fromSeed(`travail:${p.seed}:${date}`);
  const base = l >= 6 ? 0.07 : 0.04;
  const taux = base * (1.3 - 0.8 * Math.min(1, v.defraiement / Math.max(1, e.defraiementMax)));
  const examens = new Set(absentsExamens(p, date));
  return (p.squads[p.clubId] ?? []).filter((id) => { const manque = examens.has(id) || rng.chance(taux); return manque && (examens.has(id) || !libreDuTravail(p, id, date)); });
}

/* ---------- Décisions du président ---------- */

export interface Resultat { ok: boolean; texte: string }

function delai(v: Vie, cle: keyof Vie['derniers'], date: string, jours: number): boolean {
  const d = v.derniers[cle];
  return !d || addDays(d, jours) <= date;
}

export function reglerPrix(p: Partie, champ: 'prixBiere' | 'prixEntree' | 'cotisation' | 'defraiement', valeur: number): void {
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  const bornes: Record<typeof champ, [number, number]> = {
    prixBiere: [1, 8], prixEntree: [0, e.entree * 3], cotisation: [0, 600], defraiement: [0, e.defraiementMax],
  };
  const [a, b] = bornes[champ];
  v[champ] = Math.round(clamp(valeur, a, b) * 10) / 10;
}

/** Démarcher les commerçants du coin (une fois par semaine). */
/** Nombre de panneaux possibles autour du terrain. */
export function panneauxMax(p: Partie): number {
  const l = niveau(p);
  return l >= 8 ? 10 : l >= 6 ? 16 : l >= 4 ? 24 : 40;
}

/**
 * Valeur d'un emplacement pour le sponsor. Les panneaux se partagent la visibilité : plus il y en a, moins chacun
 * vaut (en pro, panneaux LED tournants : la bande entière vaut à peu près un sponsor maillot).
 */
export function valeurEmplacement(p: Partie, e: Emplacement): number {
  const l = niveau(p);
  // En pro, l'échelle de base compte déjà les gros contrats : les emplacements démarchés valent moins en proportion.
  if (e !== 'panneau') return EMPLACEMENTS[e].valeur * (l <= 2 ? 0.6 : 1);
  if (l >= 6) return EMPLACEMENTS.panneau.valeur;
  return EMPLACEMENTS.panneau.valeur * (10 / panneauxMax(p)) * (l <= 2 ? 0.5 : 1);
}

/** Nom d'un emplacement à l'échelle du club. */
export function nomEmplacement(p: Partie, e: Emplacement): string {
  return (enPro(p) ? nomEmplacementPro(e) : undefined) ?? EMPLACEMENTS[e].nom;
}

/** Emplacements encore libres. */
export function emplacementsLibres(p: Partie): Emplacement[] {
  const v = assurerVie(p);
  const l = niveau(p);
  const pris = (e: Emplacement) => v.sponsors.filter((s) => (s.emplacement ?? 'panneau') === e && !s.part).length;
  return (Object.keys(EMPLACEMENTS) as Emplacement[]).filter((e) => l <= EMPLACEMENTS[e].niveauMax && (e !== 'tableau' || !!p.stade?.equipements?.tableau) && (e !== 'tribune' || !p.kop?.tribune) && (e === 'panneau' ? pris(e) < panneauxMax(p) : pris(e) === 0));
}

/** Ce que valent les résultats aux yeux des sponsors : de 0,7 (dernier) à 1,3 (premier). */
export function attraitSportif(p: Partie): number {
  const t = seriesTable(p.pyramid, p.seriesId);
  const i = t.findIndex((x) => x.clubId === p.clubId);
  if (i < 0 || t.length < 2 || t[i]!.played < 4) return 1;
  return 1.3 - (0.6 * i) / (t.length - 1);
}

/** Chance qu'un commerçant s'engage aujourd'hui pour cet emplacement. */
export function chanceSponsor(p: Partie, emplacement: Emplacement): number {
  const v = assurerVie(p);
  const l = niveau(p);
  const saturation = v.sponsors.length / (l >= 6 ? 8 : l >= 3 ? 16 : 30);
  const popularite = 0.5 + v.comite.confiance / 200;
  // Les commerçants suivent les résultats, et chaque contrat signé dans la saison rend le suivant plus difficile.
  const signes = v.sponsors.filter((s) => s.depuis === p.pyramid.year).length;
  const lasses = v.demarches?.annee === p.pyramid.year ? v.demarches.n : 0;
  const gros = EMPLACEMENTS[emplacement].valeur >= 2.5 ? 0.75 : 1;
  return clamp((0.65 * popularite * gros * attraitSportif(p) * (1 + levier(p, 'sponsors'))) / (1 + 0.3 * signes) / (1 + (LASSITUDE[l] ?? 0) * lasses) - saturation * 0.25, 0.02, 0.8);
}

/** Faire le tour des partenaires en place : ils se sentent suivis, et renouvellent plus volontiers. */
export function visiterPartenaires(p: Partie): Resultat {
  const v = assurerVie(p);
  if (!v.sponsors.length) return { ok: false, texte: 'Aucun partenaire à aller voir.' };
  // Ceux qu'on a le moins mis en avant passent d'abord.
  const vus = [...v.sponsors].sort((a, b) => (a.visibilite ?? 0) - (b.visibilite ?? 0)).slice(0, 3);
  for (const s of vus) s.visibilite = (s.visibilite ?? 0) + 1;
  v.derniers.sponsor = p.date;
  return { ok: true, texte: `Visite aux partenaires : ${vus.map((s) => s.nom).join(', ')}. Ils se sentent suivis et renouvelleront plus volontiers.` };
}

/** Démarcher les commerçants du coin pour un emplacement (une fois par semaine). `recommande` : quelqu'un vous présente, le rendez-vous est acquis. */
export function demarcherSponsor(p: Partie, emplacement: Emplacement = 'panneau', recommande = false, connu?: string): Resultat {
  const v = assurerVie(p);
  if (!emplacementsLibres(p).includes(emplacement)) return { ok: false, texte: 'Cet emplacement est déjà vendu.' };
  const attente = offresSponsors(p).filter((o) => (o.emplacement ?? 'panneau') === emplacement);
  const places = emplacement === 'panneau' ? panneauxMax(p) - v.sponsors.filter((s) => (s.emplacement ?? 'panneau') === 'panneau').length : 1;
  if (attente.length >= places) return { ok: false, texte: `${attente[0]!.nom} attend déjà votre réponse pour cet emplacement.` };
  // Chaque emplacement se démarche de son côté (une fois par semaine pour le même emplacement).
  const dem = (v.demarchages ??= {});
  if (!recommande && dem[emplacement] && addDays(dem[emplacement]!, 7) > p.date) return { ok: false, texte: 'Vous avez déjà démarché pour cet emplacement cette semaine.' };
  if (!recommande) { dem[emplacement] = p.date; v.derniers.sponsor = p.date; }
  const chance = recommande ? 1 : chanceSponsor(p, emplacement);
  if (!recommande) v.demarches = { annee: p.pyramid.year, n: (v.demarches?.annee === p.pyramid.year ? v.demarches.n : 0) + 1 };
  const rng = rngOf(p, `sponsor:${emplacement}`);
  const e = ECHELLE[niveau(p)]!;
  const l = niveau(p);
  if (!rng.chance(chance)) {
    v.nextId++;
    return { ok: false, texte: 'Personne n’a voulu s’engager cette fois-ci.' };
  }
  const village = p.pyramid.clubs[p.clubId]!.short.replace(/ B$/, '');
  const visibilite = (p.stade?.equipements?.camera ? 1.05 : 1) * Math.min(1.3, Math.max(0.8, Math.sqrt((v.derniereAffluence || e.spect) / e.spect)));
  // En nationale, le bassin de commerçants s'épuise : chaque nouveau partenaire paie un peu moins que le précédent.
  const bassin = l >= 3 && l <= 5 ? 1 / (1 + 0.06 * v.sponsors.length) : 1;
  const base = e.sponsor * facteurSponsorPro(p) * valeurEmplacement(p, emplacement) * bassin * visibilite * (1 + 0.04 * competence(p, 'negociation'));
  const montant = Math.round((base * (0.6 + rng.next() * 0.5)) / 50) * 50 || 50;
  const plafond = Math.round(montant * (1.1 + rng.next() * 0.5));
  let nom = '';
  const pris = new Set([...v.sponsors, ...offresSponsors(p)].map((x) => x.nom));
  do nom = `${rng.pick(niveau(p) <= 2 ? ENTREPRISES : COMMERCES)} ${rng.pick(NOMS)}${rng.chance(0.3) ? ` (${village})` : ''}`; while (pris.has(nom));
  if (connu && !pris.has(connu)) nom = connu;
  ajouterOffre(v, { nom, montant, expire: addDays(p.date, 7), emplacement, plafond, tours: 0 });
  v.nextId++;
  return { ok: true, texte: `${nom} propose ${montant.toLocaleString('fr-BE')} € par saison (${nomEmplacement(p, emplacement).toLowerCase()}).` };
}

/** Combien chaque démarche de la saison rend la suivante plus difficile : nul en provinciale, fort en nationale. */
const LASSITUDE: Record<number, number> = { 1: 0.15, 2: 0.15, 3: 0.55, 4: 0.7, 5: 0.25 };

/** Demander plus : le sponsor accepte, propose un compromis ou s'en va. */
export function negocierSponsor(p: Partie, demande: number): Resultat {
  const v = assurerVie(p);
  const o = v.offre;
  if (!o) return { ok: false, texte: 'Aucune offre en attente.' };
  const plafond = o.plafond ?? o.montant;
  if (demande <= o.montant) return { ok: false, texte: 'C’est déjà ce qu’il propose.' };
  if (demande <= plafond) {
    o.montant = Math.round(demande);
    o.plafond = o.montant;
    return { ok: true, texte: `${o.nom} accepte ${o.montant} €. Reste à signer.` };
  }
  o.tours = (o.tours ?? 0) + 1;
  if (o.tours >= 2 || demande > plafond * 1.35) {
    retirerOffre(p, o.nom);
    return { ok: false, texte: `${o.nom} trouve que vous exagérez et retire son offre.` };
  }
  o.montant = Math.round((o.montant + plafond) / 2 / 10) * 10;
  return { ok: true, texte: `${o.nom} ne peut pas aller jusque-là, mais monte à ${o.montant} €. Dernière proposition.` };
}

/** Signer (durée de 1 à 3 saisons : plus long, un peu moins cher par saison, mais garanti). */
export function repondreSponsor(p: Partie, accepter: boolean, duree = 1): Resultat {
  const v = assurerVie(p);
  const o = v.offre;
  if (!o) return { ok: false, texte: 'Aucune offre en attente.' };
  const ancien = o.renouvelle ? v.sponsors.find((s) => s.id === o.renouvelle) : undefined;
  retirerOffre(p, o.nom, accepter);
  if (!accepter) return { ok: true, texte: ancien ? `Vous ne renouvelez pas avec ${o.nom} : le contrat s’arrête en juin.` : `Vous déclinez l’offre de ${o.nom}.` };
  const d = Math.max(1, Math.min(3, Math.round(duree)));
  const montant = montantSigne(o, d);
  const saisons = `${d} saison${d > 1 ? 's' : ''}`;
  const an = p.pyramid.year;
  v.derniers.sponsor = p.date;
  if (ancien) {
    ancien.prochain = montant;
    ancien.jusqua = an + d;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${o.nom} renouvelle : ${montant.toLocaleString('fr-BE')} € par saison pour ${saisons}, dès juillet.` });
    return { ok: true, texte: `${o.nom} reste partenaire pour ${saisons} de plus, à ${montant.toLocaleString('fr-BE')} € par saison.` };
  }
  // Signé en cours de route, un contrat paie les mois qui restent ; au printemps, il attend la saison suivante.
  const part = partSaison(p.date);
  const debut = part > 0 ? an : an + 1;
  const verse = Math.round((montant * part) / 10) * 10;
  v.sponsors.push({ id: `s${v.nextId++}`, nom: o.nom, montant, saison: debut, emplacement: o.emplacement ?? 'panneau', jusqua: debut + d - 1, depuis: an, ...(part > 0 ? { verse } : { debut }) });
  if (verse) mouvement(p, 'sponsors', verse);
  const paie = part === 0 ? 'le contrat commence en juillet' : part < 1 ? `${verse.toLocaleString('fr-BE')} € pour la fin de cette saison` : 'versés tout de suite';
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Nouveau sponsor : ${o.nom} (${montant.toLocaleString('fr-BE')} € par saison, ${saisons} ; ${paie}).` });
  return { ok: true, texte: `${o.nom} rejoint les sponsors du club pour ${saisons} : ${montant.toLocaleString('fr-BE')} € par saison, ${paie}.` };
}

/** Rencontrer l'échevin des sports pour demander un subside (une fois par saison). */
export function demanderSubside(p: Partie): Resultat {
  const v = assurerVie(p);
  if (v.commune.subsideDemande === p.pyramid.year) return { ok: false, texte: 'La commune a déjà examiné votre demande cette saison.' };
  v.commune.subsideDemande = p.pyramid.year;
  v.derniers.commune = p.date;
  const rng = rngOf(p, 'commune');
  const e = ECHELLE[niveau(p)]!;
  const chance = 0.25 + v.commune.relation / 120;
  if (!rng.chance(chance)) {
    v.commune.relation = clamp(v.commune.relation - 3);
    souvenir(p, 'echevin', 'Une demande de subside refusée', 0);
    return { ok: false, texte: 'L’échevin vous écoute, mais le budget communal est bouclé. Rien cette année.' };
  }
  const montant = Math.round((e.subside * facteurSubsideCommunal(p) * (0.6 + v.commune.relation / 100) * (p.realisme ? 0.7 : 1)) / 50) * 50;
  mouvement(p, 'subsides', montant);
  souvenir(p, 'echevin', `Un subside de ${montant} € accordé au club`, 0);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `La commune accorde un subside de ${montant} €.` });
  return { ok: true, texte: `La commune accorde ${montant} € au club.` };
}

/** Inviter l'échevin au match : la relation s'améliore. */
export function inviterEchevin(p: Partie): Resultat {
  const v = assurerVie(p);
  if (!delai(v, 'invitation', p.date, 28)) return { ok: false, texte: 'Vous avez invité l’échevin il y a moins d’un mois.' };
  v.derniers.invitation = p.date;
  v.derniers.commune = p.date;
  mouvement(p, 'événements', -60);
  v.commune.relation = clamp(v.commune.relation + effetGeste(p, 'invitation:echevin', 8 + competence(p, 'reseau')));
  return { ok: true, texte: `L’échevin a apprécié l’accueil au bar et le match.${motUsure(p, 'invitation:echevin')}` };
}

/** Lancer un appel aux bénévoles (toutes les deux semaines). */
export function appelBenevoles(p: Partie, role: Role): Resultat {
  const v = assurerVie(p);
  // Un appel par poste à pourvoir (deux semaines d'écart pour le même poste).
  const ap = (v.appels ??= {});
  if (ap[role] && addDays(ap[role]!, 14) > p.date) return { ok: false, texte: 'Un appel pour ce poste date de moins de deux semaines.' };
  ap[role] = p.date;
  v.derniers.appel = p.date;
  const rng = rngOf(p, `appel:${role}`);
  const enfants = (p.jeunes?.equipes ?? []).reduce((a, e) => a + e.enfants, 0);
  if (!rng.chance(Math.min(0.9, 0.5 + enfants / 400 + (v.bonusAppel && addDays(v.bonusAppel, 7) >= p.date ? 0.2 : 0)))) {
    v.nextId++;
    return { ok: false, texte: 'Pas de volontaire pour l’instant. Réessayez plus tard.' };
  }
  const b: Benevole = { id: `b${v.nextId++}`, nom: nomBenevole(rng), role, motivation: rng.int(60, 90) };
  v.benevoles.push(b);
  return { ok: true, texte: `${b.nom} rejoint les bénévoles (${role}).` };
}

/** Souper des bénévoles : coûte, remotive tout le monde (une fois par mois). */
export function remercierBenevoles(p: Partie): Resultat {
  const v = assurerVie(p);
  if (!delai(v, 'merci', p.date, 30)) return { ok: false, texte: 'Le dernier souper des bénévoles date de moins d’un mois.' };
  const cout = v.benevoles.length * 25;
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} € en caisse.` };
  v.derniers.merci = p.date;
  mouvement(p, 'bénévoles', -cout);
  const gain = effetGeste(p, 'souper:benevoles', 25);
  for (const b of v.benevoles) b.motivation = clamp(b.motivation + gain);
  return { ok: true, texte: `Souper offert aux ${v.benevoles.length} bénévoles (${cout} €). Tout le monde repart motivé.${motUsure(p, 'souper:benevoles')}` };
}

export function changerRole(p: Partie, id: string, role: Role): void {
  const b = assurerVie(p).benevoles.find((x) => x.id === id);
  if (b) b.role = role;
}

export type Evenement = 'souper' | 'tournoi' | 'tombola' | 'car' | 'stage' | 'entreprises' | 'salle' | 'fete' | 'portes' | 'gala' | 'diables' | 'finale' | 'ecole';
export const EVENEMENTS: Record<Evenement, FicheEvenement> = {
  souper: { nom: 'Souper du club', cout: 900, benevoles: 6, texte: 'Boulettes ou moules à la salle, 150 couverts à remplir.' },
  tournoi: { nom: 'Tournoi de jeunes', cout: 500, benevoles: 8, texte: 'Une journée de matchs, la buvette tourne.' },
  tombola: { nom: 'Tombola', cout: 200, benevoles: 3, texte: 'Lots offerts par les commerçants, billets vendus au match.' },
  car: { nom: 'Car de supporters', cout: 650, benevoles: 2, texte: 'Un car pour suivre l’équipe en déplacement : les places vendues paient presque tout, et l’équipe se sent soutenue.', rendement: 0.85 },
  stage: { nom: 'Stage d’été', cout: 1_200, benevoles: 4, texte: 'Une semaine de foot pour les enfants du coin, payée par les parents.', mois: [7, 8], quand: 'en juillet et août', rendement: 1.3 },
  entreprises: { nom: 'Tournoi d’entreprises', cout: 400, benevoles: 4, texte: 'Les terrains loués aux entreprises du coin pour un tournoi.', mois: [5, 6, 7, 8, 9], quand: 'de mai à septembre', rendement: 1.5 },
  salle: { nom: 'Tournoi en salle', cout: 350, benevoles: 4, texte: 'Pendant la trêve, un tournoi en salle avec les clubs voisins.', mois: [12, 1, 2], quand: 'de décembre à février' },
  fete: { nom: 'Fête des bénévoles', cout: 600, benevoles: 0, texte: 'Un barbecue offert à ceux qui font vivre le club. Ça ne rapporte rien, mais ça remotive.', rendement: 0 },
  portes: { nom: 'Journée portes ouvertes', cout: 250, benevoles: 5, texte: 'Faire découvrir le club aux familles : de nouveaux jeunes s’inscrivent.', mois: [8, 9], quand: 'en août et septembre', rendement: 0.6 },
  gala: { nom: 'Match de gala des anciens', cout: 700, benevoles: 6, texte: 'Les anciens du club rechaussent les crampons. Le village vient en nombre.', rendement: 1.4 },
  diables: { nom: 'Soirée Diables Rouges', cout: 300, benevoles: 3, texte: 'Grand écran au clubhouse pour un match de l’équipe nationale : la buvette tourne à plein.', mois: [3, 6, 9, 10, 11], quand: 'les mois de matchs internationaux', rendement: 1.6 },
  finale: { nom: 'Accueillir une finale de coupe provinciale', cout: 800, benevoles: 10, texte: 'La fédération provinciale choisit votre terrain pour sa finale : entrées et buvette pour le club.', mois: [5], quand: 'en mai', rendement: 2 },
  ecole: { nom: 'Foot à l’école du village', cout: 150, benevoles: 2, texte: 'Les formateurs animent les cours de gym de l’école. Les enfants viennent ensuite au club.', rendement: 0.3 },
};

/** L'événement tel qu'il existe à ce niveau (null s'il n'a pas de sens pour le club). */
export function ficheEvenement(p: Partie, ev: Evenement): FicheEvenement | null {
  return enPro(p) ? evenementPro(p, ev) : EVENEMENTS[ev];
}

/** Pourquoi un événement ne peut pas avoir lieu aujourd'hui (null s'il peut). */
export function obstacleEvenement(p: Partie, ev: Evenement): string | null {
  const v = assurerVie(p);
  const d = ficheEvenement(p, ev);
  if (!d) return 'Ce n’est pas un événement pour un club de ce niveau.';
  const evs = v.evenements ?? {};
  if (evs[ev] && addDays(evs[ev]!, 45) > p.date) return `${d.nom} : la dernière fois date de moins de six semaines.`;
  const dispo = v.benevoles.filter((b) => b.motivation >= 40).length;
  if (d.mois && !d.mois.includes(Number(p.date.slice(5, 7)))) return `${d.nom} : seulement ${d.quand}.`;
  if (ev === 'gala' && !enPro(p) && !(p.memoire && Object.values(p.memoire.joueurs).filter((a) => a.parti !== undefined).length >= 5)) return 'Il faut au moins cinq anciens joueurs du club pour un match de gala.';
  if (ev === 'finale' && niveau(p) < 5) return 'Les finales provinciales se jouent chez les clubs provinciaux.';
  if (ev === 'finale' && evs.finale && evs.finale.slice(0, 4) === p.date.slice(0, 4)) return 'Une seule finale par saison.';
  if (dispo < d.benevoles) return `Il faut ${d.benevoles} bénévoles motivés, vous en avez ${dispo}.`;
  if (!peutPayer(p, d.cout)) return `Il faut ${d.cout.toLocaleString('fr-BE')} € en caisse.`;
  return null;
}

/** Organiser un événement (six semaines entre deux du même type). Il faut assez de bénévoles motivés. */
export function organiserEvenement(p: Partie, ev: Evenement): Resultat {
  const v = assurerVie(p);
  const obstacle = obstacleEvenement(p, ev);
  if (obstacle) return { ok: false, texte: obstacle };
  const d = ficheEvenement(p, ev)!;
  const evs = (v.evenements ??= {});
  const dispo = v.benevoles.filter((b) => b.motivation >= 40).length;
  v.derniers.evenement = p.date;
  evs[ev] = p.date;
  const rng = rngOf(p, `evenement:${ev}`);
  const e = ECHELLE[Math.max(6, niveau(p))]!;
  const echelle = e.spect / 45;
  const recette = Math.round((enPro(p) ? Math.round(d.cout * (d.rendement ?? 1) * (0.8 + rng.next() * 0.4)) : Math.round(d.cout * (d.rendement ?? 1) * (1.2 + rng.next() * 0.8) * Math.min(1.8, Math.sqrt(echelle)) * (0.85 + Math.min(dispo, 20) / 60))) * (ev === 'tombola' ? lotsTombola(p) : 1));
  mouvement(p, ev === 'entreprises' ? 'locations' : 'événements', recette - d.cout);
  const usure = effetGeste(p, `evenement:${ev}`, 1);
  if (ev === 'car') { const sp = p.supporters; if (sp) sp.humeur = clamp(sp.humeur + 4 * usure); for (const id of p.squads[p.clubId] ?? []) { const pl = p.players[id]; if (pl) pl.morale = clamp(pl.morale + 3); } }
  if (ev === 'fete') for (const b of v.benevoles) b.motivation = clamp(b.motivation + 15 * usure);
  else for (const b of v.benevoles) b.motivation = clamp(b.motivation - 6);
  if (ev === 'portes' || ev === 'ecole') {
    const n = inscrireEnfants(p, ev === 'portes' ? rng.int(4, 12) : rng.int(2, 6));
    mouvement(p, 'cotisations', n * 120);
    v.commune.relation = clamp(v.commune.relation + (ev === 'ecole' ? 4 : 1) * usure);
    p.nouvelles.push({ date: p.date, type: 'club', texte: n ? `${d.nom} : ${n} nouveau${n > 1 ? 'x' : ''} jeune${n > 1 ? 's' : ''} inscrit${n > 1 ? 's' : ''}.` : `${d.nom} : du monde, mais nos équipes de jeunes sont complètes.` });
  }
  v.commune.relation = clamp(v.commune.relation + 2 * usure);
  if (p.supporters) p.supporters.humeur = clamp(p.supporters.humeur + 3 * usure);
  const net = recette - d.cout;
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${d.nom} : ${net >= 0 ? 'bénéfice' : 'perte'} de ${Math.abs(net).toLocaleString('fr-BE')} €.` });
  return { ok: true, texte: `${d.nom} réussi : ${recette} € de recettes pour ${d.cout} € de frais.` };
}

/** Début de saison : cotisations, sponsors qui expirent, objectif du comité, bilan de la saison passée. */
export function vieNouvelleSaison(p: Partie, premiere: boolean): void {
  const v = assurerVie(p);
  if (!premiere) {
    v.bilans.push({ annee: p.pyramid.year - 1, total: resultatSaison(v), detail: v.bilan });
    v.bilan = {};
    v.primes = {};
    if (p.mecene) mouvement(p, 'comité', p.mecene.montant);
    // Les sponsors renouvellent selon la confiance et les résultats.
    const rng = rngOf(p, 'renouvellement');
    // Les accords en nature valaient pour une saison.
    v.sponsors = v.sponsors.filter((s) => !s.nature);
    const avant = v.sponsors.length;
    // Sans démarche pendant un an : moins de renouvellements, peu de remplaçants.
    const actif = !!v.derniers.sponsor && addDays(v.derniers.sponsor, 365) > p.date;
    // Contrats en cours : ils paient. Contrats finis : renouvelés ou non selon la confiance et la visibilité.
    v.sponsors = v.sponsors.filter((s) => !s.part && ((s.jusqua ?? p.pyramid.year - 1) >= p.pyramid.year || !!s.fidele || Rng.fromSeed(`renouvellement:${p.seed}:${s.id}:${p.pyramid.year}`).chance(chanceRenouvellement(p, s))));
    // Des commerçants du coin reprennent une partie des panneaux libérés.
    const perdus = Math.max(0, avant - v.sponsors.length);
    for (let i = 0; i < perdus; i++) {
      if (!rng.chance(actif ? 0.35 : 0.12)) continue;
      const e0 = ECHELLE[niveau(p)]!;
      v.sponsors.push({ id: `s${v.nextId++}`, nom: `${rng.pick(niveau(p) <= 2 ? ENTREPRISES : COMMERCES)} ${rng.pick(NOMS)}`, montant: Math.round((e0.sponsor * facteurSponsorPro(p) * (0.5 + rng.next() * 0.6)) / 50) * 50, saison: p.pyramid.year, emplacement: 'panneau', jusqua: p.pyramid.year });
    }
    // Plus de panneaux que de place (après une descente) : les derniers arrivés partent.
    const max = panneauxMax(p);
    let n = 0;
    v.sponsors = v.sponsors.filter((s) => (s.emplacement ?? 'panneau') !== 'panneau' || ++n <= max);
    // Montants négociés en mai.
    for (const s of v.sponsors) { if (s.prochain) s.montant = s.prochain; delete s.prochain; delete s.debut; }
    // Les contrats prévoient la descente et la montée : le montant suit l'audience de la division.
    const l = niveau(p);
    if (v.niveauSponsors && v.niveauSponsors !== l) {
      const ratio = ECHELLE[l]!.sponsor / ECHELLE[v.niveauSponsors]!.sponsor;
      for (const s of v.sponsors) s.montant = Math.max(50, Math.round((s.montant * ratio ** (ratio < 1 ? 0.9 : 0.5)) / 10) * 10);
    }
    v.niveauSponsors = l;
    for (const s of v.sponsors) {
      if ((s.jusqua ?? p.pyramid.year - 1) < p.pyramid.year) {
        s.montant = Math.max(50, Math.round((s.montant * (0.9 + rng.next() * 0.25)) / 10) * 10);
        s.jusqua = p.pyramid.year;
        s.fidele = false;
        s.visibilite = 0;
      }
      s.saison = p.pyramid.year;
      s.verse = s.montant;
      mouvement(p, 'sponsors', s.montant);
    }
    v.comite.confiance = clamp(v.comite.confiance * 0.7 + 18 - (v.caisse < 0 && !p.bacASable ? 8 : 0));
    // Si le club change de niveau, les prix de référence suivent.
    const e = ECHELLE[niveau(p)]!;
    v.defraiement = Math.min(v.defraiement, e.defraiementMax);
  }
  if (premiere) v.niveauSponsors = niveau(p);
  if (premiere) for (const s of v.sponsors) { s.verse = s.montant; mouvement(p, 'sponsors', s.montant); }
  v.comite.objectif = objectifDe(p);
  const joueurs = p.squads[p.clubId]?.length ?? 22;
  if (v.cotisation > 0) mouvement(p, 'cotisations', joueurs * v.cotisation * facteurMembres(p));
}

/** Effet de la saison sur le comité : objectif atteint ou manqué. Une montée le remplit toujours, une descente jamais. */
export function vieFinSaison(p: Partie, position: number, taille: number, issue: 'montée' | 'descente' | 'maintien'): boolean {
  const v = assurerVie(p);
  const ok = issue !== 'maintien' ? issue === 'montée' : v.comite.objectif === 'montée' ? position <= 1 : v.comite.objectif === 'haut de tableau' ? position <= Math.ceil(taille / 2) : niveau(p) < 9 || position <= taille - 2; // rester dans la division, c'est le maintien (la dernière n'a pas de descente)
  // Selon l'ambition négociée avec le comité en début de saison.
  const a = p.comite?.ambition ?? 'proposé';
  const delta = a === 'ambitieux' ? (ok ? 25 : -30) : a === 'prudent' ? (ok ? 10 : -25) : ok ? 20 : -20;
  v.comite.confiance = clamp(v.comite.confiance + (delta < 0 ? delta * (1 - 0.06 * competence(p, 'communication')) : delta));
  p.nouvelles.push({ date: p.date, type: 'club', texte: ok ? `Objectif du comité atteint (${nomObjectif(p, v.comite.objectif)}).` : `Objectif du comité manqué (${nomObjectif(p, v.comite.objectif)}).` });
  // Promesse faite au comité en janvier : la place devait s'améliorer.
  const pr = p.comite?.promesse;
  if (pr && pr.annee === p.pyramid.year - 1) {
    const tenue = ok || position < pr.position;
    v.comite.confiance = clamp(v.comite.confiance + (tenue ? 6 : -10));
    p.nouvelles.push({ date: p.date, type: 'club', texte: tenue ? `Vous aviez promis de réagir en janvier : ${position}e contre ${pr.position}e à mi-saison, le comité salue la parole tenue.` : `Vous aviez promis de réagir en janvier : ${position}e contre ${pr.position}e à mi-saison, le comité se sent trompé.` });
  }
  if (p.comite) delete p.comite.promesse;
  return ok;
}

export function totalBilan(v: Vie): number {
  return Object.values(v.bilan).reduce((a, b) => a + (b ?? 0), 0);
}

/** Résultat de la saison : ce que le club a gagné ou perdu. Un prêt reçu n'est pas un bénéfice, le rendre n'est pas une perte. */
export function resultatSaison(v: Vie): number {
  return totalBilan(v) - (v.bilan.emprunts ?? 0);
}
