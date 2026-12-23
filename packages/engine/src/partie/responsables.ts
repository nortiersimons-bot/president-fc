/**
 * Responsables du club : chaque pôle (bénévoles, buvette, communication, secrétariat, jeunes, sponsors, matériel,
 * événements, supporters) peut avoir un responsable à qui le président délègue.
 *
 * - Les pôles s'ouvrent en montant : 5 en P4, jusqu'à 9 en nationale 1 et en pro.
 * - Bénévoles (ou membres du comité) en provinciale, défrayés en D2-D3 amateurs, salariés en N1 et en pro.
 * - Délégation par pôle : « je décide » (rien ne se fait sans le président), « il propose » (le président valide le
 *   lundi), « il gère seul » dans une enveloppe pour la saison ; au-delà, il demande.
 * - Ce sont des personnes : compétence, heures disponibles, caractère, motivation. Ils se trompent, demandent des
 *   moyens, se disputent, et démissionnent quand on les ignore trop.
 * - Chaque lundi, un rapport : ce qui a été fait, l'argent engagé, les demandes à trancher.
 */
import { assurerStade, coutEntretien, entretienPossible, INSTALLATIONS, motsInstallation, remettreEnEtat, type Installation } from './stade.ts';
import { aHuisClos } from './huisclos.ts';
import { dateDuMatch, effetHoraire } from './horaire.ts';
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { poidsArgent } from './mesure.ts';
import { modeJourMatch, postesDuMatch } from './benevoles.ts';
import { coutReponse } from './decisions.ts';
import { deposerComptes, duClub, assurerFederation } from './federation.ts';
import { saisonsAuClub } from './carriere.ts';
import { prochainMatchCoupe } from './coupes.ts';
import { prochainMatchEurope } from './europe.ts';
import { interditDeRecruter } from './dettes.ts';
import { playerAbility } from '../world/positions.ts';
import { choisirOffre, offresSponsors, affluencePrevue, appelBenevoles, assurerVie, chanceSponsor, visiterPartenaires, demarcherSponsor, ECHELLE, EMPLACEMENTS, nomEmplacement, emplacementsLibres, ficheEvenement, mouvement, niveau, organiserEvenement, peutPayer, remercierBenevoles, repondreSponsor, type Categorie, type Emplacement, type Evenement, type Resultat, type Role } from './vie.ts';
import { alaCarte, assurerBuvette, coutAchat, commander, demandeParVisiteur, grandNettoyage, PRODUITS, type Produit } from './buvette.ts';
import { nonLues, publier, repondre, type Publication } from './courrier.ts';
import { assurerJeunes, changerFormateur, formateurActif, formateursLibres, organiserStage, portesOuvertes } from './jeunes.ts';
import { acheterMateriel, assurerMateriel, OBJETS, type Objet } from './materiel.ts';
import { achatsBoutique, ARTICLES, articlesARecommander, commanderArticle, coutLot, lotArticle, type Article, assurerSupporters, rencontrerSupporters } from './supporters.ts';
import { deposerDossier, dossierDepose, estPro, salaireDemande } from './pro.ts';
import { developPlayer } from '../world/progression.ts';
import { ageDe, chancesAccord, fenetreOuverte, indemnite, posteLePlusFaible, prospecter, proposer, tempsDeJeu } from './mercato.ts';
import { faireMonter } from './jeunes.ts';
import { progresse } from './terrain.ts';
import type { Position } from '../world/types.ts';
import { enPro } from './grandclub.ts';
import { consigneDe, reglageMedecin, reglagePrepa } from './consignes.ts';

export type PoleClub = 'benevoles' | 'buvette' | 'communication' | 'secretariat' | 'jeunes' | 'sponsors' | 'materiel' | 'evenements' | 'supporters';
/** Le staff sportif : mêmes règles (délégation, enveloppe, rapport du lundi), effets sur le terrain. */
export type PoleSportif = 'teamManager' | 'recruteur' | 'prepa' | 'medecin' | 'ds' | 'dtJeunes' | 'analyste' | 'prets';
export type Pole = PoleClub | PoleSportif;
export type FamillePole = 'club' | 'sportif';
export const POLES_ORDRE: Pole[] = ['benevoles', 'buvette', 'communication', 'secretariat', 'jeunes', 'sponsors', 'materiel', 'evenements', 'supporters',
  'teamManager', 'recruteur', 'prepa', 'medecin', 'ds', 'dtJeunes', 'analyste', 'prets'];

/** `ouvert` : niveau à partir duquel le pôle existe (9 = P4 … 1 = Pro League). */
export const POLES: Record<Pole, { nom: string; titre: string; ouvert: number; taches: string; budget: number; famille?: FamillePole; effet?: string }> = {
  benevoles: { nom: 'Bénévoles', titre: 'Responsable des bénévoles', ouvert: 9, taches: 'Comble les postes du jour de match, recrute, organise le souper des bénévoles.', budget: 300 },
  buvette: { nom: 'Buvette', titre: 'Responsable de la buvette', ouvert: 9, taches: 'Commande chaque lundi selon le public attendu, surveille l’hygiène.', budget: 0 },
  communication: { nom: 'Communication', titre: 'Responsable de la communication', ouvert: 9, taches: 'Publie sur les réseaux du club, annonce les matchs.', budget: 0 },
  secretariat: { nom: 'Secrétariat', titre: 'Secrétaire', ouvert: 9, taches: 'Répond au courrier, dépose les comptes de l’ASBL et le dossier de licence.', budget: 200 },
  jeunes: { nom: 'École des jeunes', titre: 'Responsable des jeunes', ouvert: 7, taches: 'Place les formateurs, organise portes ouvertes et stages.', budget: 600 },
  sponsors: { nom: 'Sponsors', titre: 'Responsable commercial', ouvert: 6, taches: 'Démarche les commerçants pour les emplacements libres et signe les offres.', budget: 0 },
  materiel: { nom: 'Matériel', titre: 'Intendant', ouvert: 9, taches: 'Remplace ballons, chasubles et filets avant que ça manque, et remet en état le terrain et les bâtiments abîmés.', budget: 800 },
  evenements: { nom: 'Événements', titre: 'Responsable des événements', ouvert: 5, taches: 'Organise tombola, souper et tournoi quand les bénévoles suivent.', budget: 1_500 },
  supporters: { nom: 'Supporters', titre: 'Responsable des supporters', ouvert: 3, taches: 'Garde le contact avec les supporters, calme les tensions, recommande pour la boutique.', budget: 0 },
  teamManager: { nom: 'Team manager', titre: 'Team manager', ouvert: 4, famille: 'sportif', taches: 'Organise les déplacements, les feuilles de match et sert de délégué ; règle les petits soucis du vestiaire.', effet: 'Délégué toujours présent (réserve comprise), moins de tensions au vestiaire.', budget: 300 },
  recruteur: { nom: 'Recrutement', titre: 'Recruteur', ouvert: 5, famille: 'sportif', taches: 'Fait le tour des terrains et juge les joueurs repérés.', effet: 'Niveau des joueurs repérés estimé plus juste ; prospection aux postes faibles.', budget: 200 },
  prepa: { nom: 'Préparation physique', titre: 'Préparateur physique', ouvert: 5, famille: 'sportif', taches: 'Dose les charges d’entraînement et la récupération.', effet: 'Moins de blessures à l’entraînement, récupération plus rapide.', budget: 400 },
  medecin: { nom: 'Médical', titre: 'Médecin du club', ouvert: 6, famille: 'sportif', taches: 'Suit les blessés et organise les examens.', effet: 'Blessés de retour plus vite.', budget: 600 },
  ds: { nom: 'Direction sportive', titre: 'Directeur sportif', ouvert: 7, famille: 'sportif', taches: 'Cherche des renforts aux postes faibles, prépare le mercato.', effet: 'Le mercato se prépare sans vous : pistes aux postes faibles, renforts proposés.', budget: 0 },
  dtJeunes: { nom: 'Direction technique des jeunes', titre: 'Directeur technique des jeunes', ouvert: 7, famille: 'sportif', taches: 'Suit les pépites et propose qui faire monter dans le noyau A.', effet: 'Les meilleures pépites montent au bon moment ; les jeunes progressent un peu plus.', budget: 0 },
  analyste: { nom: 'Analyse vidéo', titre: 'Analyste vidéo', ouvert: 3, famille: 'sportif', taches: 'Découpe les matchs de l’adversaire et les nôtres.', effet: 'Petit avantage tactique le jour du match.', budget: 500 },
  prets: { nom: 'Prêts', titre: 'Responsable des prêts', ouvert: 2, famille: 'sportif', taches: 'Place les jeunes qui ne jouent pas dans des clubs où ils joueront, et suit leur progression.', effet: 'Les jeunes prêtés reviennent meilleurs en fin de saison.', budget: 0 },
};

export function familleDe(pole: Pole): FamillePole { return POLES[pole].famille ?? 'club'; }

/**
 * Effet d'un membre du staff (0 = personne, 1 = excellent) : sa compétence, freinée s'il n'a plus le cœur à l'ouvrage.
 * L'effet ne dépend pas de la délégation : un préparateur physique fait son métier même si le président décide de tout.
 */
export function effetStaff(p: Partie, pole: Pole): number {
  if (!p.responsables) return 0;
  const m = p.responsables.membres.find((x) => x.pole === pole);
  if (!m || niveau(p) > POLES[pole].ouvert) return 0;
  return (m.competence / 10) * (m.motivation >= 30 ? 1 : 0.6);
}

export type CaractereResp = 'rigoureux' | 'fonceur' | 'prudent' | 'susceptible' | 'debrouillard';
export const CARACTERES_RESP: Record<CaractereResp, { nom: string; texte: string }> = {
  rigoureux: { nom: 'Rigoureux', texte: 'Se trompe rarement, ne prend pas d’initiative folle.' },
  fonceur: { nom: 'Fonceur', texte: 'Fait beaucoup, dépense volontiers, se trompe plus souvent.' },
  prudent: { nom: 'Prudent', texte: 'Dépense peu, préfère demander avant d’agir.' },
  susceptible: { nom: 'Susceptible', texte: 'Travaille bien, mais vit mal qu’on refuse ses idées.' },
  debrouillard: { nom: 'Débrouillard', texte: 'Trouve des bons plans : ses achats coûtent moins cher.' },
};

export type Statut = 'bénévole' | 'défrayé' | 'salarié';
export type Delegation = 'moi' | 'propose' | 'seul';
export const DELEGATIONS: Record<Delegation, string> = { moi: 'Je décide', propose: 'Il propose', seul: 'Il gère seul' };

export interface Responsable {
  id: string; nom: string; pole: Pole;
  /** Compétence de 1 à 10. */ competence: number;
  /** Heures disponibles par semaine. */ heures: number;
  caractere: CaractereResp; motivation: number; statut: Statut;
  /** Coût mensuel pour le club (0 pour un bénévole). */ mensuel: number;
  depuis: string;
  /** Membre du comité qui tient aussi ce rôle. */ comite?: string;
  felicite?: string;
  /** Semaines de métier accumulées depuis le dernier progrès. */ xp?: number;
  /** Dernière saison de formation, et date de fin d'une formation en cours. */ forme?: number; finFormation?: string;
  /** Recadré : il fait plus attention jusqu'à cette date. */ attentif?: string;
  /** Départ annoncé, effectif à cette date (on peut encore le retenir). */ depart?: string;
}

export interface CandidatResponsable extends Responsable { pourquoi: string }

export interface PoleEtat { delegation: Delegation; budget: number; depense: number; /** Dernier refus d'une rallonge. */ refus?: string;
  /** Consigne du président (voir consignes.ts). */ consigne?: string;
  /** Directeur sportif : il signe seul sous ces montants. */ plafond?: { indemnite: number; salaire: number };
  /** Semaines où le comité a dépanné ce poste vacant. */ depanne?: number;
  /** « Il propose » : ce qu'il fait sans attendre, faute de réponse, avec la date de la dernière fois. */ habitudes?: Record<string, string> }

/** Erreur grave d'un responsable : le président réagit, ou laisse passer. */
export interface Incident { id: string; pole: Pole; membre: string; date: string; texte: string; /** Prix de la réparation, si c'est réparable. */ reparation?: number }
export type ReactionIncident = 'recadrer' | 'couvrir' | 'reparer'

export interface Demande {
  id: string; pole: Pole; date: string; texte: string; cout: number;
  action: string; arg?: string;
  /** Première fois que c'est demandé, quand la demande revient de semaine en semaine. */ depuis?: string;
}

export interface LigneRapport { pole: Pole; texte: string; grave?: boolean; /** Essayé sans succès. */ rate?: boolean; /** Dépense engagée. */ cout?: number }
export interface Rapport { date: string; lignes: LigneRapport[] }

export interface Responsables {
  membres: Responsable[];
  poles: Record<Pole, PoleEtat>;
  demandes: Demande[];
  candidats: CandidatResponsable[];
  /** Dernière recherche par poste. */ recherches?: Partial<Record<Pole, string>>;
  semaine: LigneRapport[];
  /** Journal des responsables (les plus récents à la fin). */ journal?: (LigneRapport & { date: string })[];
  /** Début de l'avance en cours : le rapport couvre tout ce qui s'est passé depuis. */ debutAvance?: string;
  avanceRapide?: boolean;
  /** L'enveloppe de la boutique a été ouverte. */ boutique?: boolean;
  /** Lettres laissées au président, déjà signalées. */ laissees?: number[];
  /** Pôles déjà ouverts, pour annoncer les nouveaux. */ ouverts?: Pole[];
  /** Pôles pour lesquels des noms ont déjà été présentés. */ presentes?: Pole[];
  rapport: Rapport | null;
  /** Joueurs prêtés à d'autres clubs, de retour en fin de saison. */
  pretes?: { playerId: string; club: string; depuis: string }[];
  /** Erreur grave en attente de votre réaction. */ incident?: Incident; dernierIncident?: string;
  derniereRecherche?: string;
  nextId: number;
}

const PRENOMS = ['Marie-Claire', 'Jean-Pierre', 'Fabienne', 'Thierry', 'Anne', 'Robert', 'Sandrine', 'Michel', 'Laetitia', 'Francis', 'Carine', 'Damien', 'Valérie', 'Serge', 'Nadia', 'Bruno', 'Pascale', 'Ludovic', 'Isabelle', 'Yves'];
const NOMS = ['Gérard', 'Massart', 'Dethier', 'Lacroix', 'Mathy', 'Verhaegen', 'Poncelet', 'Lallemand', 'Dubois', 'Henrard', 'Cornet', 'Lemoine', 'Wéry', 'Gilson', 'Bodart', 'Fiévez'];
const CARACTERES_LISTE: CaractereResp[] = ['rigoureux', 'fonceur', 'prudent', 'susceptible', 'debrouillard'];

/** Les mêmes métiers dans un grand club : d'autres mots, d'autres tâches. */
const POLES_PRO: Partial<Record<Pole, { nom?: string; titre?: string; taches?: string }>> = {
  benevoles: { nom: 'Jour de match', titre: 'Responsable des opérations', taches: 'Organise stewards, accueil et équipes d’appoint les jours de match.' },
  buvette: { nom: 'Bars et salons', titre: 'Responsable de l’hospitalité', taches: 'Suit le traiteur, les bars du stade et les salons.' },
  communication: { titre: 'Directeur de la communication', taches: 'Tient la presse, les réseaux et l’image du club.' },
  secretariat: { titre: 'Secrétaire général', taches: 'Suit la ligue, la fédération et le dossier de licence.' },
  jeunes: { nom: 'Centre de formation', titre: 'Directeur du centre de formation', taches: 'Recrute les entraîneurs des jeunes et suit les générations.' },
  sponsors: { nom: 'Partenaires', titre: 'Directeur commercial', taches: 'Vend le maillot, les écrans et les noms de tribune aux entreprises.' },
  materiel: { nom: 'Logistique', titre: 'Chef matériel', taches: 'Équipements, déplacements et maillots : rien ne manque jamais.' },
  evenements: { taches: 'Gala des partenaires, tournois, stade ouvert aux familles.' },
  recruteur: { titre: 'Chef des recruteurs', taches: 'Dirige les recruteurs, en Belgique et à l’étranger.' },
};
export function motsPole(p: Partie, pole: Pole): { nom: string; titre: string; taches: string } {
  const f = POLES[pole];
  return { nom: f.nom, titre: f.titre, taches: f.taches, ...(enPro(p) ? POLES_PRO[pole] : {}) };
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function polesOuverts(p: Partie): Pole[] {
  const l = niveau(p);
  return POLES_ORDRE.filter((x) => l <= POLES[x].ouvert);
}

export function statutDuNiveau(level: number): Statut {
  return level >= 6 ? 'bénévole' : level >= 4 ? 'défrayé' : 'salarié';
}

/** Coût mensuel d'un responsable de compétence moyenne (5) selon le niveau. */
/** En Challenger Pro League, les responsables travaillent à mi-temps : le club ne remplit pas dix-sept temps pleins. */
const MENSUEL: Record<number, number> = { 5: 90, 4: 130, 3: 700, 2: 950, 1: 4_800 };

function echelle(p: Partie): number {
  return Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45));
}

/** Enveloppe de saison proposée par défaut pour un pôle. */
export function budgetConseille(p: Partie, pole: Pole): number {
  if (pole === 'buvette') {
    // Le minimum du niveau, ou les achats d'une saison entière avec le public et la carte de ce club.
    const base = 2_000 + ECHELLE[niveau(p)]!.spect * 25;
    if (!p.buvette || !p.vie || modeJourMatch(p) === 'prestataires') return Math.round(base / 100) * 100;
    const matchs = Math.max(13, (p.pyramid.series[p.seriesId]?.clubIds.length ?? 14) - 1) + 2;
    let visiteurs = matchs * ((p.vie.derniereAffluence || ECHELLE[niveau(p)]!.spect) + 30);
    if (niveau(p) >= 3) visiteurs += 42 * (p.squads[p.clubId]?.length ?? 22) * 1.6;
    if (p.buvette.vendredi) visiteurs += 52 * 22 * Math.sqrt(ECHELLE[niveau(p)]!.spect / 45);
    const parVisiteur = (Object.keys(PRODUITS) as Produit[]).reduce((a, x) => a + demandeParVisiteur(p, x) * coutAchat(p, x) * (x === 'snack' ? 1.5 : 1), 0);
    return Math.round(Math.max(base, visiteurs * parVisiteur * 1.2) / 100) * 100;
  }
  // La boutique se rembourse sur ses ventes, mais il faut d'abord acheter : les commandes d'une saison entière.
  if (pole === 'supporters') return p.vie && p.supporters && niveau(p) <= POLES.supporters.ouvert ? Math.round(achatsBoutique(p) / 50) * 50 : 0;
  return Math.round((POLES[pole].budget * echelle(p) * (niveau(p) === 1 ? 12 : niveau(p) === 2 ? 4 : 1)) / 50) * 50;
}

function nouveau(p: Partie, r: Responsables, rng: Rng, pole: Pole, base = 5): Responsable {
  const statut = statutDuNiveau(niveau(p));
  const competence = Math.round(clamp(base + rng.normal(0, 1.8), 1, 10));
  const ref = (MENSUEL[niveau(p)] ?? 0) * poidsArgent(niveau(p)) ** 0.35;
  const mensuel = statut === 'bénévole' ? 0 : Math.round((ref * (0.75 + competence * 0.05)) / 10) * 10;
  const heures = statut === 'salarié' ? (niveau(p) === 1 ? 38 : niveau(p) === 2 ? rng.int(16, 22) : rng.int(10, 20)) : rng.int(3, 12);
  return {
    id: `r${r.nextId++}`, nom: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, pole, competence, heures,
    caractere: rng.pick(CARACTERES_LISTE), motivation: rng.int(60, 85), statut, mensuel, depuis: p.date,
  };
}

export function assurerResponsables(p: Partie): Responsables {
  if (p.responsables) {
    // Anciennes parties : les pôles du staff sportif n'existaient pas.
    for (const pole of POLES_ORDRE) p.responsables.poles[pole] ??= { delegation: 'propose', budget: budgetConseille(p, pole), depense: 0 };
    // L'enveloppe des supporters était vide : sans elle, personne ne peut commander pour la boutique.
    if (!p.responsables.boutique && p.vie && p.supporters && niveau(p) <= POLES.supporters.ouvert) {
      p.responsables.boutique = true;
      p.responsables.poles.supporters.budget ||= budgetConseille(p, 'supporters');
    }
    return p.responsables;
  }
  const rng = Rng.fromSeed(`responsables:${p.seed}:${p.clubId}`);
  const r: Responsables = {
    membres: [], poles: {} as Record<Pole, PoleEtat>, demandes: [], candidats: [], semaine: [], rapport: null, nextId: 1,
  };
  for (const pole of POLES_ORDRE) r.poles[pole] = { delegation: pole === 'buvette' ? 'seul' : 'propose', budget: 0, depense: 0 };
  p.responsables = r;
  r.ouverts = polesOuverts(p);
  r.presentes = polesOuverts(p);
  for (const pole of POLES_ORDRE) r.poles[pole].budget = budgetConseille(p, pole);
  // Au départ : la buvette et le secrétariat sont tenus, les autres pôles le sont une fois sur deux.
  const admins = p.comite?.administrateurs ?? [];
  for (const pole of polesOuverts(p)) {
    if (!enPro(p) && pole !== 'buvette' && pole !== 'secretariat' && !rng.chance(familleDe(pole) === 'sportif' ? 0.35 : 0.5)) continue;
    // Un club professionnel a déjà toute son équipe, et elle connaît son métier.
    const m = nouveau(p, r, rng, pole, enPro(p) ? 7 : 5);
    const fonction = pole === 'buvette' ? 'responsable buvette' : pole === 'secretariat' ? 'secrétaire' : pole === 'jeunes' ? 'responsable des jeunes' : null;
    const a = fonction && niveau(p) >= 6 ? admins.find((x) => x.fonction === fonction) : undefined;
    if (a) { m.nom = a.nom; m.comite = a.id; }
    r.membres.push(m);
  }
  return r;
}

export function responsableDe(p: Partie, pole: Pole): Responsable | undefined {
  return p.responsables?.membres.find((m) => m.pole === pole);
}

/** Le pôle est-il pris en charge par un responsable (délégation « propose » ou « seul ») ? */
export function delegue(p: Partie, pole: Pole): boolean {
  const r = p.responsables;
  return !!r && !!responsableDe(p, pole) && r.poles[pole].delegation !== 'moi' && polesOuverts(p).includes(pole);
}

export function reglerDelegation(p: Partie, pole: Pole, d: Delegation): void {
  assurerResponsables(p).poles[pole].delegation = d;
}

export function reglerBudget(p: Partie, pole: Pole, montant: number): void {
  assurerResponsables(p).poles[pole].budget = Math.max(0, Math.round(montant / 50) * 50);
}

/** Jusqu'où le directeur sportif peut signer seul ; sans limite fixée, il demande toujours. */
export function reglerPlafond(p: Partie, plafond: { indemnite: number; salaire: number } | null): void {
  const e = assurerResponsables(p).poles.ds;
  if (plafond) e.plafond = { indemnite: Math.max(0, Math.round(plafond.indemnite)), salaire: Math.max(0, Math.round(plafond.salaire)) };
  else delete e.plafond;
}

/* ---------- Actions ---------- */

interface Tache {
  action: string; arg?: string | undefined; texte: string; cout: number;
  /** Échéance imposée au club : fait même si l'enveloppe est trop petite. */ obligatoire?: boolean;
  /** Toujours l'accord du président (faire signer un joueur). */ accord?: boolean;
}

/** Adversaires reçus dans les prochains jours, toutes compétitions confondues. */
function recus(p: Partie, jours: number): { adv: string; date: string }[] {
  const fin = addDays(p.date, jours);
  const dans = (d: string) => d >= p.date && d < fin;
  const out: { adv: string; date: string }[] = [];
  for (const [k, r] of (p.pyramid.rounds[p.seriesId] ?? []).entries()) { const date = dateDuMatch(p, k, r.date); if (dans(date)) for (const m of r.matches) if (m[0] === p.clubId && m[2] < 0) out.push({ adv: m[1], date }); }
  const c = prochainMatchCoupe(p);
  if (c && dans(c.date) && c.paire.home === p.clubId) out.push({ adv: c.paire.away, date: c.date });
  const eu = prochainMatchEurope(p);
  if (eu && dans(eu.date) && eu.domicile) out.push({ adv: eu.adversaire, date: eu.date });
  return out;
}

/**
 * Ce que le responsable de la buvette prévoit pour la semaine : les matchs à domicile (affluence attendue selon
 * l'adversaire, le classement, la météo), les passages après l'entraînement et la soirée du vendredi.
 * Un responsable peu compétent se trompe davantage dans son estimation.
 */
export function previsionBuvette(p: Partie, qualite = 1): { visiteurs: number; motif: string; besoin: Record<Produit, number> } {
  const b = assurerBuvette(p);
  const e = ECHELLE[niveau(p)]!;
  let visiteurs = 0;
  const motifs: string[] = [];
  for (const { adv, date } of recus(p, 7)) {
    if (aHuisClos(p, adv)) continue;
    const aff = affluencePrevue(p, adv, date) + 30;
    visiteurs += Math.round(aff * (effetHoraire(p, date, adv)?.buvette ?? 1));
    motifs.push(`${aff} personnes attendues contre ${p.pyramid.clubs[adv]?.name ?? 'l’adversaire'}`);
  }
  const enSaison = (p.pyramid.rounds[p.seriesId] ?? []).some((r) => r.date >= p.date && r.date <= addDays(p.date, 21));
  if (enSaison && niveau(p) >= 3) { visiteurs += Math.round((p.squads[p.clubId]?.length ?? 22) * 1.6); motifs.push('les entraînements'); }
  if (b.vendredi) { visiteurs += Math.round(22 * Math.sqrt(e.spect / 45)); motifs.push('le vendredi'); }
  const rng = Rng.fromSeed(`prevision:${p.seed}:${p.date}`);
  // Marge de sécurité de 15 %, sauf consigne ; l'erreur d'estimation grandit quand la compétence baisse.
  const cons = consigneDe(p, 'buvette');
  const marge = (cons === 'large' ? 1.4 : cons === 'serre' ? 0.95 : 1.15) + (1 - qualite) * (rng.next() * 0.7 - 0.3);
  const besoin = { pils: 0, speciale: 0, soft: 0, cafe: 0, snack: 0, cuvee: 0 } as Record<Produit, number>;
  for (const x of Object.keys(PRODUITS) as Produit[]) {
    if (!alaCarte(b, x)) continue;
    besoin[x] = Math.ceil((visiteurs * demandeParVisiteur(p, x) * marge) / PRODUITS[x].lot) * PRODUITS[x].lot;
  }
  return { visiteurs, motif: motifs.join(', ') || 'rien de prévu', besoin };
}

function coutReassort(p: Partie, qualite = 1): number {
  const b = assurerBuvette(p);
  const { besoin } = previsionBuvette(p, qualite);
  let c = 0;
  for (const x of Object.keys(PRODUITS) as Produit[]) {
    const manque = besoin[x] - b.stock[x];
    if (manque > 0) c += Math.ceil(manque / PRODUITS[x].lot) * PRODUITS[x].lot * coutAchat(p, x);
  }
  return Math.round(c);
}

/** Exécute une action ; `qualite` (0 à 1) vient de la compétence du responsable (1 pour le président). */
function executer(p: Partie, action: string, arg: string | undefined, qualite = 1): Resultat {
  switch (action) {
    case 'reassort': {
      const b = assurerBuvette(p);
      const prev = previsionBuvette(p, qualite);
      const lignes: string[] = [];
      for (const x of Object.keys(PRODUITS) as Produit[]) {
        const manque = prev.besoin[x] - b.stock[x];
        if (manque > 0) { const r = commander(p, x, manque); if (r.ok) lignes.push(PRODUITS[x].nom.toLowerCase()); }
      }
      return { ok: lignes.length > 0, texte: lignes.length ? `Commande pour ${prev.visiteurs} passages (${prev.motif}) : ${lignes.join(', ')}.` : `Stock suffisant pour la semaine (${prev.motif}).` };
    }
    case 'nettoyage': return grandNettoyage(p);
    case 'appel': return appelBenevoles(p, (arg ?? 'buvette') as Role);
    case 'souper': return remercierBenevoles(p);
    case 'publier': return publier(p, (arg ?? 'coulisses') as Publication);
    case 'repondre': { const [id, choix] = (arg ?? '0:0').split(':').map(Number); return repondre(p, id!, choix!); }
    case 'dossier': return deposerDossier(p);
    case 'portes': return portesOuvertes(p);
    case 'stage': return organiserStage(p);
    case 'formateur': {
      const [cat, bid] = (arg ?? ':').split(':');
      changerFormateur(p, cat as never, bid || null);
      const b = assurerVie(p).benevoles.find((x) => x.id === bid);
      return { ok: true, texte: `${b?.nom ?? 'Un bénévole'} encadre les ${cat}.` };
    }
    case 'demarcher': return demarcherSponsor(p, (arg ?? 'panneau') as Emplacement);
    case 'boutique': return commanderArticle(p, (arg ?? 'echarpe') as Article);
    case 'partenaires': return visiterPartenaires(p);
    case 'signer': if (arg) choisirOffre(p, arg); return repondreSponsor(p, true, qualite >= 0.6 ? 2 : 1);
    case 'materiel': return acheterMateriel(p, (arg ?? 'ballons') as Objet);
    case 'entretien': return remettreEnEtat(p, (arg ?? 'terrain') as Installation);
    case 'evenement': return organiserEvenement(p, (arg ?? 'tombola') as Evenement);
    case 'rencontre': return rencontrerSupporters(p);
    case 'prospecter': return prospecter(p, (arg || undefined) as Position | undefined);
    case 'monter': return faireMonter(p, arg ?? '');
    case 'preter': return preter(p, arg ?? '');
    case 'signerJoueur': return proposer(p, arg ?? '', 'rotation');
    case 'comptes': return deposerComptes(p);
    case 'ressouder': {
      const ve = p.vestiaire;
      if (!ve) return { ok: false, texte: 'Rien à arranger.' };
      ve.ambiance = clamp(ve.ambiance + 3 + Math.round(qualite * 4));
      return { ok: true, texte: 'Discussion avec les cadres : l’ambiance du vestiaire s’améliore.' };
    }
    default: return { ok: false, texte: 'Action inconnue.' };
  }
}

/* ---------- Prêts ---------- */

/** Jeunes du noyau A (21 ans au plus) qui jouent peu : candidats à un prêt. */
export function pretables(p: Partie): string[] {
  const noyau = p.squads[p.clubId] ?? [];
  if (noyau.length <= 18) return [];
  const liste = noyau.filter((id) => {
    const j = p.players[id];
    return !!j && ageDe(j, p.date) <= 21 && tempsDeJeu(p, id) < 0.2 && j.injuryDays <= 0;
  });
  return consigneDe(p, 'prets') === 'espoirs'
    ? liste.sort((a, b) => p.players[b]!.potential - p.players[a]!.potential)
    : liste.sort((a, b) => tempsDeJeu(p, a) - tempsDeJeu(p, b));
}

/** Prêter un jeune pour la saison à un club où il jouera ; il revient au 1er juillet. */
export function preter(p: Partie, playerId: string): Resultat {
  const r = assurerResponsables(p);
  const j = p.players[playerId];
  const noyau = p.squads[p.clubId] ?? [];
  if (!j || !noyau.includes(playerId)) return { ok: false, texte: 'Ce joueur n’est plus au club.' };
  if (!fenetreOuverte(p)) return { ok: false, texte: 'Les prêts se font pendant la période des transferts.' };
  if (p.marche?.empruntes.some((x) => x.playerId === playerId)) return { ok: false, texte: 'Il est lui-même en prêt chez nous.' };
  if (noyau.length <= 18) return { ok: false, texte: 'Le noyau est trop court pour prêter quelqu’un.' };
  const rng = Rng.fromSeed(`pret:${p.seed}:${playerId}:${p.date}`);
  // Un club un ou deux niveaux plus bas, où il jouera.
  const autres = Object.values(p.pyramid.series).filter((x) => x.level > niveau(p) && x.level <= niveau(p) + 2).flatMap((x) => x.clubIds).filter((id) => id !== p.clubId && !p.pyramid.clubs[id]?.reserveOf);
  const club = rng.pick(autres.length ? autres : Object.keys(p.pyramid.clubs).filter((id) => id !== p.clubId && !id.startsWith('eu-')));
  p.squads[p.clubId] = noyau.filter((x) => x !== playerId);
  (r.pretes ??= []).push({ playerId, club, depuis: p.date });
  const nom = `${j.firstName} ${j.lastName}`;
  return { ok: true, texte: `${nom} est prêté pour la saison à ${p.pyramid.clubs[club]?.short ?? 'un club de la région'}.` };
}

/** Fin de saison : les prêtés rentrent, plus ou moins progressés selon le suivi. */
function retourDesPrets(p: Partie, r: Responsables): void {
  if (!r.pretes?.length) return;
  const suivi = effetStaff(p, 'prets');
  const noms: string[] = [];
  for (const pr of r.pretes) {
    const j = p.players[pr.playerId];
    if (!j) continue;
    const rng = Rng.fromSeed(`retour-pret:${p.seed}:${pr.playerId}:${p.pyramid.year}`);
    const cles = (j.position === 'GK' ? ['goalkeeping', 'positioning', 'composure'] : ['passing', 'finishing', 'pace', 'stamina', 'composure', 'positioning']) as Parameters<typeof progresse>[1];
    // Une saison pleine ailleurs : il progresse comme un titulaire, un peu plus si quelqu'un suit son prêt.
    developPlayer(rng, j, ageDe(j, p.date), Math.min(1, 0.75 + suivi * 0.25));
    for (let i = 0; i < 10; i++) progresse(j, cles, rng, 0.2, 1 + suivi, p.date);
    (p.squads[p.clubId] ??= []).push(pr.playerId);
    noms.push(`${j.firstName} ${j.lastName}`);
  }
  r.pretes = [];
  if (noms.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Retour de prêt : ${noms.join(', ')}.` });
}

const CHOIX_SECRETARIAT: Record<string, number> = { voisin: 0, parent: 0, journal: 0, amical: 0, amende: 0, fete: 0, anciens: 0, sponsor: 0, ecole: 0, banc: 0, arbitre: 1, assurance: 1, caritatif: 1, radio: 0, voisinRappel: 0, parentAide: 0, journalSuite: 0 };

/** Les mêmes lettres quand la consigne est de rester ferme. */
const CHOIX_FERME: Record<string, number> = { voisin: 0, parent: 1, journal: 1, amical: 1, amende: 1, fete: 1, anciens: 1, sponsor: 1, ecole: 1, banc: 1, arbitre: 1, assurance: 1, caritatif: 2, radio: 1, voisinRappel: 1, parentAide: 1, journalSuite: 1 };

/** Une lettre que le secrétaire laisse au président : dite une seule fois. */
function laisser(p: Partie, m: Responsable, lettre: number, texte: string): void {
  const r = p.responsables!;
  if (r.laissees?.includes(lettre)) return;
  r.laissees = [...(r.laissees ?? []), lettre].slice(-40);
  noter(p, r, m.pole, `${m.nom} : ${texte}`);
}

const SUJETS: Record<Publication, string> = { resultat: 'la victoire', billetterie: 'le prochain match', coulisses: 'les coulisses', sponsors: 'merci aux sponsors', benevoles: 'appel aux bénévoles' };

/** Un appel par poste toutes les deux semaines. */
function appelPossible(p: Partie, role: Role): boolean {
  const d = assurerVie(p).appels?.[role];
  return !d || addDays(d, 14) <= p.date;
}

/** Le meilleur joueur repéré à un poste, s'il ferait progresser le noyau et a des chances de dire oui. */
function renfortPour(p: Partie, poste: Position): Tache | null {
  const noyau = (p.squads[p.clubId] ?? []).map((id) => p.players[id]).filter((j) => !!j);
  if (noyau.length >= 26) return null;
  const auPoste = noyau.filter((j) => j.position === poste).map((j) => playerAbility(j));
  const moyenne = auPoste.length ? auPoste.reduce((a, b) => a + b, 0) / auPoste.length : 0;
  const cons = consigneDe(p, 'ds');
  const voulu = (id: string) => (cons === 'jeunes' ? ageDe(p.players[id]!, p.date) <= 23 : cons === 'libres' ? indemnite(p, id) === 0 : true);
  const vu = (p.mercato?.candidats ?? []).filter((c) => !c.refus && p.players[c.playerId]?.position === poste && c.playerId !== p.mercato?.conseil?.playerId && voulu(c.playerId))
    .map((c) => ({ c, j: p.players[c.playerId]!, note: c.essai ?? playerAbility(p.players[c.playerId]!) + c.flou }))
    .filter((x) => x.note > moyenne && chancesAccord(p, x.c.playerId, 'rotation') >= 35)
    .sort((a, b) => b.note - a.note)[0];
  if (!vu) return null;
  const club = vu.c.origine ? p.pyramid.clubs[vu.c.origine]?.short ?? 'un autre club' : 'sans club';
  const mensuel = estPro(p) ? salaireDemande(p, vu.j) : 0;
  const salaire = mensuel ? `, salaire demandé ${mensuel.toLocaleString('fr-BE')} € par mois` : '';
  const prix = indemnite(p, vu.c.playerId);
  // Sous les plafonds du président, « il gère seul » signe lui-même.
  const limite = p.responsables?.poles.ds.plafond;
  const permis = !!limite && prix <= limite.indemnite && mensuel <= limite.salaire;
  return { action: 'signerJoueur', arg: vu.c.playerId, texte: `Faire signer ${vu.j.firstName} ${vu.j.lastName} (${POSTES_COURT[poste] ?? 'joueur'}, ${club}${salaire})`, cout: Math.round(prix + 12.5), ...(permis ? { obligatoire: true } : { accord: true }) };
}

/** En dessous, une démarche auprès d'un nouveau sponsor est presque toujours un refus. */
const CHANCE_UTILE = 0.12;

/** Ce que le responsable voudrait faire cette semaine, le plus pressé d'abord. */
function tachesDe(p: Partie, m: Responsable, rng: Rng): Tache[] {
  const out: Tache[] = [];
  const v = assurerVie(p);
  const mois = Number(p.date.slice(5, 7));
  switch (m.pole) {
    case 'buvette': {
      if (modeJourMatch(p) === 'prestataires') break; // le traiteur gère ses stocks
      const b = assurerBuvette(p);
      const propre: Tache = { action: 'nettoyage', texte: 'Grand nettoyage de la buvette', cout: 60 };
      if (b.hygiene < 45) out.push(propre); // un contrôle coûterait bien plus cher
      const q = m.competence / 10;
      const c = coutReassort(p, q);
      if (c > 0) out.push({ action: 'reassort', texte: `Commander pour la semaine (${previsionBuvette(p, q).motif})`, cout: c });
      if (b.hygiene >= 45 && b.hygiene < 55) out.push(propre);
      break;
    }
    case 'benevoles': {
      for (const x of postesDuMatch(p)) if (x.presents < x.besoin && appelPossible(p, x.role)) out.push({ action: 'appel', arg: x.role, texte: `Recruter un bénévole (${x.nom.toLowerCase()})`, cout: 0 });
      const moy = v.benevoles.length ? v.benevoles.reduce((a, b) => a + b.motivation, 0) / v.benevoles.length : 100;
      const ambiance = consigneDe(p, 'benevoles') === 'ambiance';
      if (moy < (ambiance ? 62 : 45) && (!v.derniers.merci || addDays(v.derniers.merci, ambiance ? 60 : 30) <= p.date)) out[ambiance ? 'unshift' : 'push']({ action: 'souper', texte: 'Offrir le souper des bénévoles', cout: v.benevoles.length * 25 });
      break;
    }
    case 'communication': {
      const m0 = p.matchs.at(-1);
      const victoire = !!m0 && addDays(m0.date, 3) >= p.date && (m0.homeId === p.clubId ? m0.result.homeGoals > m0.result.awayGoals : m0.result.awayGoals > m0.result.homeGoals);
      const publie = (t: Publication) => out.push({ action: 'publier', arg: t, texte: `Publier sur les réseaux : ${SUJETS[t]}`, cout: 0 });
      // La victoire d'abord, puis l'annonce du match à domicile ; le reste du temps, la vie du club.
      const cons = consigneDe(p, 'communication');
      const domicile = recus(p, 7).length > 0;
      if (cons === 'sponsors' || cons === 'benevoles') publie(cons);
      if (cons === 'public' && domicile) publie('billetterie');
      if (victoire) publie('resultat');
      if (cons !== 'public' && domicile) publie('billetterie');
      // Il varie : le sujet laissé de côté depuis le plus longtemps.
      if (!out.length) {
        const vus = p.courrier?.reseau.parType ?? {};
        publie((['coulisses', 'sponsors', 'benevoles'] as Publication[]).sort((a, b) => (vus[a] ?? '').localeCompare(vus[b] ?? ''))[0]!);
      }
      break;
    }
    case 'secretariat': {
      const etat = p.responsables!.poles.secretariat;
      for (const l of nonLues(p).filter((x) => addDays(x.date, 2) <= p.date)) {
        const objet = l.objet.replace(/ \[.*\]$/, '');
        const choix = (consigneDe(p, 'secretariat') === 'ferme' ? CHOIX_FERME : CHOIX_SECRETARIAT)[l.modele];
        // Corruption, terrain, mécène, conflits… : ces lettres sont pour le président, elles l'attendent sur l'accueil.
        if (choix === undefined) { laisser(p, m, l.id, `« ${objet} » vous attend : c’est à vous de trancher.`); continue; }
        const cout = coutReponse(p, l.id, choix);
        if (etat.delegation === 'seul' && !p.bacASable && cout > etat.budget - etat.depense) { laisser(p, m, l.id, `« ${objet} » vous attend : la réponse coûterait ${cout.toLocaleString('fr-BE')} €, plus que son enveloppe.`); continue; }
        out.push({ action: 'repondre', arg: `${l.id}:${choix}`, texte: `Répondre à « ${objet} » : ${l.choix[choix]!.toLowerCase()}`, cout });
      }
      const md = p.date.slice(5);
      // Les papiers qui ont une échéance passent avant le courrier.
      if (md >= '09-01' && md <= '12-31' && saisonsAuClub(p).length > 0 && assurerFederation(p).comptesDeposes !== p.pyramid.year - 1) out.unshift({ action: 'comptes', texte: `Déposer les comptes ${duClub(p)}`, cout: 25 });
      if (niveau(p) <= 3 && md >= '01-01' && md <= '02-16' && !dossierDepose(p)) out.unshift({ action: 'dossier', texte: 'Déposer le dossier de licence', cout: niveau(p) === 1 ? 25_000 : 12_000, ...(niveau(p) <= 2 ? { obligatoire: true } : {}) });
      break;
    }
    case 'jeunes': {
      const j = assurerJeunes(p);
      const libres = formateursLibres(p).filter((b) => b.motivation >= 25);
      const sans = j.equipes.find((e) => !formateurActif(p, e));
      if (sans && libres[0]) out.push({ action: 'formateur', arg: `${sans.cat}:${libres[0].id}`, texte: `Confier les ${sans.cat} à ${libres[0].nom}`, cout: 0 });
      else if (sans && appelPossible(p, 'formateur')) out.push({ action: 'appel', arg: 'formateur', texte: `Chercher un formateur pour les ${sans.cat}`, cout: 0 });
      if ((mois === 9 || mois === 1 || (consigneDe(p, 'jeunes') === 'nombre' && mois !== 6 && mois !== 7)) && (!j.derniers.portes || addDays(j.derniers.portes, 90) <= p.date)) out.push({ action: 'portes', texte: 'Journée portes ouvertes', cout: 150 });
      if ([7, 10, 2, 4].includes(mois) && (!j.derniers.stage || addDays(j.derniers.stage, 60) <= p.date)) out.push({ action: 'stage', texte: 'Stage de jeunes pendant les congés', cout: 0 });
      break;
    }
    case 'sponsors': {
      for (const o of offresSponsors(p)) out.push({ action: 'signer', arg: o.nom, texte: `${o.renouvelle ? 'Renouveler' : 'Signer'} avec ${o.nom} (${o.montant.toLocaleString('fr-BE')} € par saison)`, cout: 0 });
      if (!out.length) {
        // À tour de rôle : l'emplacement qu'on n'a plus proposé depuis longtemps, le plus cher d'abord.
        const dem = v.demarchages ?? {};
        const cons = consigneDe(p, 'sponsors');
        const vises: Emplacement[] = cons === 'maillot' ? ['poitrine', 'dos', 'short'] : cons === 'proches' ? ['panneau', 'buvette'] : [];
        const rang = (x: Emplacement) => (vises.includes(x) ? 0 : 1);
        const e = emplacementsLibres(p).sort((a, b) => rang(a) - rang(b) || (dem[a] ?? '').localeCompare(dem[b] ?? '') || EMPLACEMENTS[b].valeur - EMPLACEMENTS[a].valeur)[0];
        if (Number(p.date.slice(8)) <= 7) {
          // Quand les commerçants ont déjà tous été sollicités, il soigne ceux qui paient plutôt que d'essuyer des refus.
          if (e && (chanceSponsor(p, e) >= CHANCE_UTILE || !v.sponsors.length)) out.push({ action: 'demarcher', arg: e, texte: `Chercher un sponsor (${nomEmplacement(p, e).toLowerCase()})`, cout: 0 });
          else if (v.sponsors.length) out.push({ action: 'partenaires', texte: 'Faire le tour des partenaires', cout: 0 });
        }
      }
      break;
    }
    case 'materiel': {
      const mat = assurerMateriel(p);
      const cons = consigneDe(p, 'materiel');
      if (mat.ballons < (cons === 'avance' ? 16 : cons === 'economie' ? 8 : 12)) out.push({ action: 'materiel', arg: 'ballons', texte: OBJETS.ballons.achat, cout: OBJETS.ballons.cout });
      const pire = (Object.keys(mat.etat) as Exclude<Objet, 'ballons'>[]).sort((a, b) => mat.etat[a] - mat.etat[b])[0]!;
      if (mat.etat[pire] < (cons === 'avance' ? 50 : cons === 'economie' ? 15 : 30)) out.push({ action: 'materiel', arg: pire, texte: OBJETS[pire].achat, cout: OBJETS[pire].cout });
      // Le terrain et les bâtiments s'usent aussi : il s'en occupe avant que la pelouse ne meure, une chose à la fois.
      const etatDe = (i: Installation) => assurerStade(p).installations[i].etat, seuil = cons === 'avance' ? 55 : cons === 'economie' ? 25 : 42;
      const abime = INSTALLATIONS.filter((i) => etatDe(i) < seuil && entretienPossible(p, i)).sort((a, b) => etatDe(a) - etatDe(b))[0];
      if (abime) out.push({ action: 'entretien', arg: abime, texte: `Remettre en état : ${motsInstallation(p, abime).nom.toLowerCase()}`, cout: coutEntretien(p, abime) });
      break;
    }
    case 'evenements': {
      if (v.derniers.evenement && addDays(v.derniers.evenement, 60) > p.date) break;
      if (mois === 6 || mois === 7) break;
      const dispo = v.benevoles.filter((b) => b.motivation >= 40).length;
      // On varie : l'événement le moins récent d'abord, et de préférence un que l'enveloppe permet.
      const reste = p.responsables!.poles.evenements.budget - p.responsables!.poles.evenements.depense;
      const cons = consigneDe(p, 'evenements');
      const possibles = (['souper', 'tournoi', 'tombola'] as Evenement[]).map((e) => ({ e, f: ficheEvenement(p, e) })).filter((x) => x.f && x.f.benevoles <= dispo)
        .sort((a, b) => (cons === 'simple' ? a.f!.cout - b.f!.cout : cons === 'grand' ? b.f!.cout - a.f!.cout : 0) || (v.evenements?.[a.e] ?? '').localeCompare(v.evenements?.[b.e] ?? ''));
      const fiche = possibles.find((x) => p.bacASable || x.f!.cout <= reste) ?? possibles[0];
      if (fiche?.f) out.push({ action: 'evenement', arg: fiche.e, texte: `Organiser : ${fiche.f.nom.toLowerCase()}`, cout: fiche.f.cout });
      break;
    }
    case 'teamManager': {
      const ve = p.vestiaire;
      if (ve && ve.ambiance < (consigneDe(p, 'teamManager') === 'present' ? 60 : 45) && rng.chance(0.5)) out.push({ action: 'ressouder', texte: 'Réunir les cadres pour apaiser le vestiaire', cout: 0 });
      break;
    }
    case 'recruteur': {
      if (rng.chance(fenetreOuverte(p) ? 0.6 : 0.2)) {
        const cons = consigneDe(p, 'recruteur');
        const poste = cons === 'attaque' ? rng.pick<Position>(['ST', 'W', 'AM']) : cons === 'defense' ? rng.pick<Position>(['GK', 'CB', 'FB', 'DM']) : posteLePlusFaible(p, rng);
        out.push({ action: 'prospecter', arg: poste, texte: `Tour des terrains pour un ${POSTES_COURT[poste] ?? 'joueur'}`, cout: Math.round(40 * echelle(p)) });
      }
      break;
    }
    case 'ds': {
      if (!fenetreOuverte(p)) break;
      const poste = posteLePlusFaible(p, rng);
      const renfort = interditDeRecruter(p) ? null : renfortPour(p, poste);
      if (renfort) out.push(renfort);
      // Sans recruteur, il fait lui-même le tour des terrains.
      if (!responsableDe(p, 'recruteur')) out.push({ action: 'prospecter', arg: poste, texte: `Chercher un renfort (${POSTES_COURT[poste] ?? 'joueur'})`, cout: 0 });
      break;
    }
    case 'dtJeunes': {
      const j = p.jeunes;
      if (!j?.pepites.length || ![7, 8].includes(mois)) break;
      const top = [...j.pepites].sort((a, b) => b.potentiel - a.potentiel)[0]!;
      const force = p.pyramid.clubs[p.clubId]!.strength;
      // Un bon DT ne fait monter que ceux qui ont l'avenir devant eux ; un DT moyen pousse aussi les autres.
      const marge = consigneDe(p, 'dtJeunes') === 'oser' ? 2 : 0;
      if (m.competence < 4 || top.potentiel >= force + 1 - marge || top.note >= force - 1 - marge) out.push({ action: 'monter', arg: top.id, texte: `Faire monter ${top.nom} (${top.age} ans) dans le noyau A`, cout: 0 });
      break;
    }
    case 'prets': {
      const cand = pretables(p)[0];
      if (cand && fenetreOuverte(p)) { const j = p.players[cand]!; out.push({ action: 'preter', arg: cand, texte: `Prêter ${j.firstName} ${j.lastName} pour qu’il joue`, cout: 0 }); }
      break;
    }
    case 'prepa': case 'medecin': case 'analyste': break; // effets permanents, pas de tâches
    case 'supporters': {
      const s = assurerSupporters(p);
      if (s.humeur < (consigneDe(p, 'supporters') === 'proche' ? 101 : 50) && (!s.derniers.rencontre || addDays(s.derniers.rencontre, 60) <= p.date)) out.push({ action: 'rencontre', texte: 'Soirée avec les supporters', cout: 0 });
      for (const a of articlesARecommander(p)) out.push({ action: 'boutique', arg: a, texte: `Recommander pour la boutique : ${ARTICLES[a].nom.toLowerCase()} (${lotArticle(p, a).toLocaleString('fr-BE')})`, cout: coutLot(p, a) });
      break;
    }
  }
  return out;
}

const ERREURS: Record<Pole, (p: Partie) => string> = {
  benevoles: (p) => { const b = assurerVie(p).benevoles[0]; if (b) b.motivation = clamp(b.motivation - 12); return `Accrochage avec ${b?.nom ?? 'un bénévole'}, qui le prend mal.`; },
  buvette: (p) => { mouvement(p, 'achats buvette', -Math.round(80 * echelle(p))); return 'Commande passée en double : il a fallu payer le surplus.'; },
  communication: (p) => { const s = assurerSupporters(p); s.humeur = clamp(s.humeur - 4); return 'Publication maladroite : des supporters râlent dans les commentaires.'; },
  secretariat: (p) => { mouvement(p, 'arbitrage', -50); return 'Formulaire de la fédération oublié : 50 € d’amende.'; },
  jeunes: (p) => { const j = assurerJeunes(p); const e = j.equipes[0]; if (e && e.enfants > 6) e.enfants--; return 'Des parents mécontents de l’organisation : un enfant arrête.'; },
  sponsors: (p) => { const s = p.vie?.sponsors[0]; if (s) s.fidele = false; return `Promesse de visibilité non tenue : ${s?.nom ?? 'un sponsor'} est refroidi.`; },
  materiel: (p) => { mouvement(p, 'matériel', -Math.round(60 * echelle(p))); return 'Mauvais modèle commandé : retour impossible, argent perdu.'; },
  evenements: (p) => { mouvement(p, 'événements', -Math.round(150 * echelle(p))); return 'Traiteur mal choisi : l’événement coûte plus que prévu.'; },
  supporters: (p) => { const s = assurerSupporters(p); s.humeur = clamp(s.humeur - 3); return 'Promesse faite aux supporters et pas tenue.'; },
  teamManager: (p) => { mouvement(p, 'arbitrage', -50); return 'Feuille de match mal remplie : 50 € d’amende.'; },
  recruteur: () => 'Il s’est enthousiasmé pour un joueur qui ne vaut pas grand-chose.',
  prepa: (p) => { const j = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).find((x) => x && x.injuryDays <= 0); if (j) j.injuryDays = 7; return `Charge trop lourde : ${j ? `${j.firstName} ${j.lastName}` : 'un joueur'} se froisse un muscle.`; },
  medecin: () => 'Diagnostic trop optimiste : un joueur reprend trop tôt.',
  ds: () => 'Il a promis du temps de jeu à une recrue sans vous en parler.',
  dtJeunes: (p) => { const j = p.jeunes?.equipes[0]; if (j && j.enfants > 6) j.enfants--; return 'Un formateur vexé par ses choix claque la porte, un enfant suit.'; },
  analyste: () => 'Montage vidéo à côté de la plaque : les joueurs n’y croient pas.',
  prets: () => 'Le club d’accueil ne fait pas jouer le jeune prêté autant que promis.',
};

const POSTES_COURT: Partial<Record<Position, string>> = { GK: 'gardien', CB: 'défenseur central', FB: 'latéral', DM: 'milieu défensif', CM: 'milieu', AM: 'meneur', W: 'ailier', ST: 'attaquant' };

/** Ce qu'un responsable « il propose » finit par faire sans réponse : gratuit, et sans engager le club. */
const COURANT = new Set(['publier', 'repondre', 'appel', 'formateur', 'demarcher', 'partenaires', 'prospecter', 'stage', 'rencontre', 'ressouder']);
/** Une habitude prise sans réponse du président tient tant qu'elle sert, au plus ce nombre de jours sans servir. */
const JOURS_HABITUDE = 42;

function noter(p: Partie, r: Responsables, pole: Pole, texte: string, plus: Omit<LigneRapport, 'pole' | 'texte'> = {}): void {
  const l: LigneRapport = { pole, texte, ...plus };
  r.semaine.push(l);
  r.journal = [...(r.journal ?? []), { ...l, date: p.date }].slice(-150);
}

/** Achats où un débrouillard trouve un meilleur prix, et la ligne de comptes qui en profite. */
const RABAIS: Record<string, Categorie> = { reassort: 'achats buvette', nettoyage: 'buvette', souper: 'bénévoles', portes: 'jeunes', materiel: 'matériel', entretien: 'travaux', evenement: 'événements' };
const PRIX_DEBROUILLARD = 0.85;

/** Faire la tâche, payer, compter ce qui est vraiment sorti de l'enveloppe et l'écrire dans le journal. */
function realiser(p: Partie, r: Responsables, pole: Pole, m: Responsable | undefined, t: { action: string; arg?: string | undefined; cout: number }): Resultat {
  const total = () => Object.values(assurerVie(p).bilan).reduce((a, x) => a + (x ?? 0), 0);
  const avant = total();
  const res = executer(p, t.action, t.arg, m ? m.competence / 10 : 1);
  if (res.ok && t.action === 'prospecter' && t.cout > 0) mouvement(p, 'personnel', -t.cout); // frais de route
  let cout = Math.max(0, Math.round(avant - total()));
  const malin = res.ok && m?.caractere === 'debrouillard' && t.action in RABAIS;
  // Un événement rapporte d'habitude plus qu'il ne coûte : l'enveloppe compte les frais, pas le résultat.
  if (res.ok && t.action === 'evenement') cout = malin ? Math.round(t.cout / PRIX_DEBROUILLARD) : t.cout;
  if (malin) { const gain = Math.round(cout * (1 - PRIX_DEBROUILLARD)); mouvement(p, RABAIS[t.action]!, gain); cout -= gain; }
  r.poles[pole].depense += cout;
  noter(p, r, pole, res.texte, { ...(res.ok ? {} : { rate: true }), ...(cout ? { cout } : {}) });
  return res;
}

/** Ce qu'il faudrait ajouter à l'enveloppe pour tenir jusqu'au 30 juin au rythme actuel. */
function rallonge(p: Partie, etat: PoleEtat, bloque: number): number {
  const debut = `${Number(p.date.slice(0, 4)) - (p.date.slice(5) < '07-01' ? 1 : 0)}-07-01`;
  const ecoule = Math.max(0.15, (Date.parse(p.date) - Date.parse(debut)) / (365 * 864e5));
  const fin = (etat.depense / ecoule) * Math.max(0, 1 - ecoule);
  return Math.max(50, Math.ceil(Math.max(etat.depense + fin - etat.budget, etat.depense + bloque - etat.budget) / 50) * 50);
}

/** Valider une demande : l'action est faite tout de suite, à la charge de l'enveloppe du pôle. */
export function validerDemande(p: Partie, id: string): Resultat {
  const r = assurerResponsables(p);
  const d = r.demandes.find((x) => x.id === id);
  if (!d) return { ok: false, texte: 'Cette demande n’existe plus.' };
  // La buvette se fait livrer à crédit ; pour le reste, sans argent, la demande reste ouverte.
  if (d.action !== 'budget' && d.action !== 'conflit' && d.action !== 'reassort' && d.cout > 0 && !peutPayer(p, d.cout)) return { ok: false, texte: `Il faut ${d.cout.toLocaleString('fr-BE')} € en caisse.` };
  r.demandes = r.demandes.filter((x) => x.id !== id);
  delete r.poles[d.pole].habitudes?.[d.action]; // le président répond : il redemandera la prochaine fois
  const m = responsableDe(p, d.pole);
  if (d.action === 'budget') {
    r.poles[d.pole].budget += d.cout;
    if (m) m.motivation = clamp(m.motivation + 8);
    return { ok: true, texte: `Enveloppe ${POLES[d.pole].nom.toLowerCase()} augmentée de ${d.cout.toLocaleString('fr-BE')} €.` };
  }
  if (d.action === 'conflit') {
    const [gagnant, perdant] = (d.arg ?? ':').split(':');
    const g = r.membres.find((x) => x.id === gagnant);
    const pe = r.membres.find((x) => x.id === perdant);
    if (g) g.motivation = clamp(g.motivation + 8);
    if (pe) pe.motivation = clamp(pe.motivation - (pe.caractere === 'susceptible' ? 20 : 12));
    return { ok: true, texte: `Vous donnez raison à ${g?.nom ?? '?'}. ${pe?.nom ?? '?'} encaisse.` };
  }
  const res = realiser(p, r, d.pole, m, d);
  if (m) m.motivation = clamp(m.motivation + 3);
  return res;
}

export function refuserDemande(p: Partie, id: string): Resultat {
  const r = assurerResponsables(p);
  const d = r.demandes.find((x) => x.id === id);
  if (!d) return { ok: false, texte: 'Cette demande n’existe plus.' };
  r.demandes = r.demandes.filter((x) => x.id !== id);
  delete r.poles[d.pole].habitudes?.[d.action];
  if (d.action === 'conflit') {
    const [a, b] = (d.arg ?? ':').split(':');
    for (const x of r.membres.filter((m) => m.id === a || m.id === b)) x.motivation = clamp(x.motivation - 5);
    return { ok: true, texte: 'Vous ne tranchez pas : chacun repart vexé.' };
  }
  if (d.action === 'budget') r.poles[d.pole].refus = p.date;
  const m = responsableDe(p, d.pole);
  if (m) m.motivation = clamp(m.motivation - (m.caractere === 'susceptible' ? 10 : 4));
  return { ok: true, texte: m ? `${m.nom} prend note${m.caractere === 'susceptible' ? ', visiblement vexé' : ''}.` : 'Demande écartée.' };
}

/** Faire soi-même une tâche d'un pôle (depuis l'écran des responsables). */
export function faireMoiMeme(p: Partie, action: string, arg?: string): Resultat {
  return executer(p, action, arg, 1);
}

/** Chaque jour : le lundi, les responsables agissent, demandent, se trompent ; le rapport est rédigé. */
export function responsablesJour(p: Partie): void {
  const r = assurerResponsables(p);
  for (const d of r.demandes.filter((x) => addDays(x.date, 7) <= p.date)) {
    // Une demande restée sans réponse : on se sent un peu ignoré.
    const m = responsableDe(p, d.pole);
    if (m) m.motivation = clamp(m.motivation - 1);
  }
  // Une demande de la semaine passée ne revient que si le besoin existe encore ; on garde sa première date.
  if (r.incident && addDays(r.incident.date, 14) <= p.date) delete r.incident; // l'affaire est passée
  const anciennes = r.demandes.filter((d) => addDays(d.date, 7) <= p.date);
  r.demandes = r.demandes.filter((d) => addDays(d.date, 7) > p.date);
  if (p.date.slice(5) === '07-01') for (const pole of POLES_ORDRE) r.poles[pole].depense = 0;
  if (weekday(p.date) !== 1) return;
  const rng = Rng.fromSeed(`responsables:${p.seed}:${p.date}`);
  const ouverts = polesOuverts(p);
  // Salaires et défraiements du mois (premier lundi).
  if (Number(p.date.slice(8)) <= 7) {
    const total = r.membres.filter((m) => ouverts.includes(m.pole)).reduce((a, m) => a + m.mensuel, 0);
    if (total > 0) mouvement(p, 'personnel', -total);
  }
  for (const m of [...r.membres]) {
    if (!ouverts.includes(m.pole)) continue;
    const etat = r.poles[m.pole];
    // Motivation : la fatigue des bénévoles, l'usure quand on ne leur laisse rien faire.
    m.motivation = clamp(m.motivation - (m.statut === 'bénévole' ? 0.3 : 0.15) - (etat.delegation === 'moi' ? 0.5 : 0));
    if (m.depart && p.date >= m.depart) {
      partir(p, r, m);
      continue;
    }
    if (!m.depart && m.motivation < 15 && rng.chance(0.25)) {
      // Il annonce son départ : quatre semaines pour le retenir ; le comité cherche déjà un successeur.
      m.depart = addDays(p.date, 28);
      noter(p, r, m.pole, `${m.nom} annonce qu’il arrête dans un mois : « Je ne me sens plus utile. » Félicitez-le pour le retenir, ou choisissez son successeur.`, { grave: true });
      genererCandidats(p, r, m.pole);
    }
    progresserMetier(p, r, m, etat);
    if (m.pole === 'analyste' && consigneDe(p, 'analyste') === 'nous') {
      for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) progresse(j, j.position === 'GK' ? ['goalkeeping', 'positioning'] : ['positioning', 'composure', 'passing'], rng, 0.012 * effetStaff(p, 'analyste'), 1, p.date); }
    }
    if (etat.delegation === 'moi') continue;
    // Peu d'heures : une tâche par semaine. Ce qui n'a pas abouti ne prend pas la place du reste.
    let reste = m.heures < 6 || m.finFormation ? 1 : 2;
    let bloque = 0;
    // « Il propose » et le président n'a pas répondu en une semaine : ce qui est gratuit et courant se fait quand même.
    const sansReponse = etat.delegation === 'propose' ? anciennes.filter((d) => d.pole === m.pole && d.cout === 0 && COURANT.has(d.action)) : [];
    const taches = tachesDe(p, m, rng);
    // Le tour des sponsors ne se propose qu'en début de mois : sans réponse, il part la semaine suivante.
    const tour = sansReponse.find((d) => d.action === 'demarcher');
    if (tour && !taches.some((t) => t.action === 'demarcher' || t.action === 'signer')) taches.unshift({ action: tour.action, arg: tour.arg, texte: '', cout: 0 });
    for (const t of taches) {
      if (reste <= 0) break;
      if (r.demandes.some((d) => d.action === t.action && d.arg === t.arg)) { reste--; continue; }
      const cout = m.caractere === 'debrouillard' && t.action in RABAIS ? Math.round(t.cout * PRIX_DEBROUILLARD) : t.cout;
      const restant = etat.budget - etat.depense;
      // En bac à sable, l'enveloppe n'est qu'un repère.
      const trop = cout > 0 && cout > restant && !t.obligatoire && !p.bacASable;
      const prudence = m.caractere === 'prudent' && !t.obligatoire && !p.bacASable && cout > restant * 0.5;
      // Une fois l'habitude prise, il continue chaque semaine ; les lettres, elles, vous sont toujours soumises d'abord.
      const habitude = etat.habitudes?.[t.action];
      const parDefaut = t.cout === 0 && etat.delegation === 'propose' && (sansReponse.some((d) => d.action === t.action && (t.action !== 'repondre' || d.arg === t.arg))
        || (!!habitude && addDays(habitude, JOURS_HABITUDE) > p.date));
      const seul = parDefaut || (etat.delegation === 'seul' && !t.accord && !trop && !prudence);
      if (!seul) {
        if (etat.delegation === 'seul' && trop) bloque = Math.max(bloque, cout);
        const avant = anciennes.find((d) => d.action === t.action && d.arg === t.arg);
        r.demandes.push({ id: `d${r.nextId++}`, pole: m.pole, date: p.date, texte: `${m.nom} : ${t.texte}`, cout, action: t.action, ...(t.arg ? { arg: t.arg } : {}), ...(avant ? { depuis: avant.depuis ?? avant.date } : {}) });
        reste--;
        continue;
      }
      if (parDefaut && t.action !== 'repondre') (etat.habitudes ??= {})[t.action] = p.date;
      const res = realiser(p, r, m.pole, m, { ...t, cout });
      if (!res.ok) continue;
      reste--;
      m.motivation = clamp(m.motivation + 0.6);
      // Les erreurs : moins de compétence, plus d'erreurs ; le fonceur en fait plus, le rigoureux moins.
      const err = (10 - m.competence) * 0.012 * (m.caractere === 'rigoureux' ? 0.5 : m.caractere === 'fonceur' ? 1.6 : 1) * (m.attentif && m.attentif > p.date ? 0.4 : 1);
      if (rng.chance(err)) commettreErreur(p, r, m);
    }
    // Demande de moyens quand l'enveloppe est presque vide, ou trop petite pour ce qu'il y a à faire.
    if (etat.delegation === 'seul' && !p.bacASable && etat.budget > 0 && !(etat.refus && addDays(etat.refus, 28) > p.date) && !r.demandes.some((d) => d.pole === m.pole && d.action === 'budget')
      && (bloque > 0 || (etat.depense > etat.budget * 0.85 && rng.chance(0.3)))) {
      const plus = rallonge(p, etat, bloque);
      r.demandes.push({ id: `d${r.nextId++}`, pole: m.pole, date: p.date, texte: `${m.nom} demande ${plus.toLocaleString('fr-BE')} € de plus pour finir la saison`, cout: plus, action: 'budget' });
    }
  }
  // Disputes entre responsables (rarement).
  const actifs = r.membres.filter((m) => ouverts.includes(m.pole));
  if (actifs.length >= 2 && rng.chance(0.04) && !r.demandes.some((d) => d.action === 'conflit')) {
    const [a, b] = [rng.pick(actifs), rng.pick(actifs)];
    if (a && b && a.id !== b.id) {
      const sujet = rng.pick(['qui doit tenir la buvette pendant le tournoi', 'la place des panneaux de sponsors', 'l’heure de fermeture du bar', 'qui paie les ballons des jeunes']);
      r.demandes.push({ id: `d${r.nextId++}`, pole: a.pole, date: p.date, texte: `${a.nom} et ${b.nom} se disputent sur ${sujet}. Donner raison à ${a.nom} ?`, cout: 0, action: 'conflit', arg: `${a.id}:${b.id}` });
    }
  }
  proposerNouveauxPostes(p, r, ouverts);
  for (const pole of ouverts) if (familleDe(pole) === 'club' && !responsableDe(p, pole)) depannage(p, r, pole, rng);
  const suite = r.rapport && r.debutAvance && r.rapport.date > r.debutAvance ? r.rapport.lignes : [];
  r.rapport = { date: p.date, lignes: [...suite, ...r.semaine].slice(-40) };
  r.semaine = [];
}

/* ---------- Progrès, erreurs, dépannage ---------- */

/** Le métier rentre : une semaine de travail compte, il en faut de plus en plus. Seule une formation mène au sommet. */
function progresserMetier(p: Partie, r: Responsables, m: Responsable, etat: PoleEtat): void {
  if (m.finFormation && m.finFormation <= p.date) {
    delete m.finFormation;
    m.competence = Math.min(10, m.competence + 1);
    m.motivation = clamp(m.motivation + 5);
    noter(p, r, m.pole, `${m.nom} revient de formation : compétence ${m.competence}/10.`);
  }
  if (etat.delegation === 'moi' && r.membres.includes(m) && familleDe(m.pole) === 'club') return; // on n'apprend pas en regardant
  if (m.motivation < 30 || m.competence >= 9) return;
  m.xp = (m.xp ?? 0) + 1;
  if (m.xp < 20 + 8 * m.competence) return;
  m.xp = 0;
  m.competence++;
  noter(p, r, m.pole, `${m.nom} connaît mieux son métier : compétence ${m.competence}/10.`);
}

const COUT_FORMATION: Record<number, number> = { 9: 75, 8: 90, 7: 120, 6: 150, 5: 300, 4: 450, 3: 900, 2: 2_000, 1: 5_000 };
export function coutFormation(p: Partie): number { return COUT_FORMATION[niveau(p)] ?? 75; }

/** Payer une formation de quatre semaines : une par personne et par saison. */
export function formerResponsable(p: Partie, id: string): Resultat {
  const m = assurerResponsables(p).membres.find((x) => x.id === id);
  if (!m) return { ok: false, texte: 'Personne à former.' };
  if (m.finFormation) return { ok: false, texte: `${m.nom} est déjà en formation.` };
  if (m.competence >= 10) return { ok: false, texte: `${m.nom} n’a plus rien à apprendre.` };
  if (m.forme === p.pyramid.year) return { ok: false, texte: `${m.nom} a déjà suivi une formation cette saison.` };
  const cout = coutFormation(p);
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout.toLocaleString('fr-BE')} € en caisse.` };
  mouvement(p, 'personnel', -cout);
  m.forme = p.pyramid.year;
  m.finFormation = addDays(p.date, 28);
  return { ok: true, texte: `${m.nom} part en formation pour quatre semaines (${cout.toLocaleString('fr-BE')} €) : il en fera un peu moins d’ici là.` };
}

/** Les erreurs qui méritent une réaction ; la réparation, quand elle est possible, avec son prix de base. */
const GRAVES: Partial<Record<Pole, { prix: number; ligne: Categorie; reparer: (p: Partie) => void } | null>> = {
  benevoles: { prix: 50, ligne: 'bénévoles', reparer: (p) => { const b = assurerVie(p).benevoles[0]; if (b) b.motivation = clamp(b.motivation + 12); } },
  jeunes: { prix: 60, ligne: 'jeunes', reparer: (p) => { const e = assurerJeunes(p).equipes[0]; if (e) e.enfants++; } },
  sponsors: { prix: 120, ligne: 'comité', reparer: (p) => { const x = p.vie?.sponsors[0]; if (x) delete x.fidele; } },
  supporters: { prix: 100, ligne: 'supporters', reparer: (p) => { const x = assurerSupporters(p); x.humeur = clamp(x.humeur + 4); } },
  buvette: null, evenements: null, prepa: null, ds: null,
};

function commettreErreur(p: Partie, r: Responsables, m: Responsable): void {
  const texte = ERREURS[m.pole](p);
  noter(p, r, m.pole, `${m.nom} : ${texte}`, { grave: true });
  const g = GRAVES[m.pole];
  if (g === undefined || r.incident || (r.dernierIncident && addDays(r.dernierIncident, 28) > p.date)) return;
  r.dernierIncident = p.date;
  r.incident = { id: `i${r.nextId++}`, pole: m.pole, membre: m.id, date: p.date, texte, ...(g ? { reparation: Math.round((g.prix * echelle(p)) / 10) * 10 } : {}) };
}

/** L'erreur grave en attente, avec son auteur. */
export function incidentEnAttente(p: Partie): (Incident & { auteur: Responsable }) | null {
  const i = p.responsables?.incident;
  const auteur = i && p.responsables!.membres.find((x) => x.id === i.membre);
  return i && auteur ? { ...i, auteur } : null;
}

export function reagirIncident(p: Partie, choix: ReactionIncident): Resultat {
  const i = incidentEnAttente(p);
  if (!i) return { ok: false, texte: 'L’affaire est déjà passée.' };
  const r = p.responsables!;
  const m = i.auteur;
  const autres = r.membres.filter((x) => x.id !== m.id && polesOuverts(p).includes(x.pole));
  if (choix === 'reparer') {
    const g = GRAVES[i.pole];
    if (i.reparation === undefined || !g) return { ok: false, texte: 'Le mal est fait, on ne peut plus réparer.' };
    if (!peutPayer(p, i.reparation)) return { ok: false, texte: `Il faut ${i.reparation.toLocaleString('fr-BE')} € en caisse.` };
    mouvement(p, g.ligne, -i.reparation);
    g.reparer(p);
    delete r.incident;
    return { ok: true, texte: `Vous réparez les dégâts (${i.reparation.toLocaleString('fr-BE')} €). ${m.nom} vous en doit une.` };
  }
  delete r.incident;
  if (choix === 'recadrer') {
    m.motivation = clamp(m.motivation - (m.caractere === 'susceptible' ? 18 : 8));
    m.attentif = addDays(p.date, 84);
    for (const x of autres) x.motivation = clamp(x.motivation + 1);
    return { ok: true, texte: `${m.nom} encaisse${m.caractere === 'susceptible' ? ' mal' : ''}, et fera plus attention dans les prochains mois.` };
  }
  m.motivation = clamp(m.motivation + 6);
  for (const x of autres) x.motivation = clamp(x.motivation - 2);
  return { ok: true, texte: `Vous couvrez ${m.nom}, qui vous en est reconnaissant.${autres.length ? ' Les autres trouvent que c’est passer vite à autre chose.' : ''}` };
}

/** Ce que le comité assure quand un poste est vacant : l'urgent, pas mieux. */
const URGENT = new Set(['reassort', 'nettoyage', 'repondre', 'comptes', 'dossier', 'appel', 'materiel', 'entretien']);

/** Le membre du comité qui dépanne ce poste, s'il y en a un de disponible. */
export function depanneur(p: Partie, pole: Pole): { id: string; nom: string } | null {
  if (familleDe(pole) !== 'club' || responsableDe(p, pole) || p.responsables?.poles[pole].delegation === 'moi') return null;
  const pris = new Set((p.responsables?.membres ?? []).map((m) => m.comite));
  return [...(p.comite?.administrateurs ?? [])].filter((a) => !pris.has(a.id)).sort((a, b) => b.satisfaction - a.satisfaction)[0] ?? null;
}

function depannage(p: Partie, r: Responsables, pole: Pole, rng: Rng): void {
  const a = depanneur(p, pole);
  if (!a) { if (rng.chance(0.15)) noter(p, r, pole, `Personne ne s’occupe du pôle ${POLES[pole].nom.toLowerCase()}.`); return; }
  const etat = r.poles[pole];
  const m: Responsable = { id: a.id, nom: a.nom, pole, competence: 3, heures: 2, caractere: 'prudent', motivation: 50, statut: 'bénévole', mensuel: 0, depuis: p.date };
  const t = tachesDe(p, m, rng).find((x) => URGENT.has(x.action) && (x.obligatoire || x.cout === 0 || p.bacASable || x.cout <= etat.budget - etat.depense));
  if (!t) return;
  if (!realiser(p, r, pole, m, t).ok) return;
  etat.depanne = (etat.depanne ?? 0) + 1;
  if (etat.depanne % 12 !== 6) return;
  const adm = p.comite!.administrateurs.find((x) => x.id === a.id)!;
  adm.satisfaction = clamp(adm.satisfaction - 4);
  noter(p, r, pole, `${a.nom} dépanne depuis des semaines et commence à râler : trouvez quelqu’un pour ce poste.`, { grave: true });
}

/* ---------- Nominations ---------- */

/** Départ effectif : passage de témoin au successeur choisi, sinon le comité nomme le meilleur candidat. */
function partir(p: Partie, r: Responsables, m: Responsable): void {
  r.membres = r.membres.filter((x) => x.id !== m.id);
  r.demandes = r.demandes.filter((d) => d.pole !== m.pole);
  const cands = r.candidats.filter((c) => c.pole === m.pole).sort((a, b) => b.competence - a.competence);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${m.nom} quitte son poste (${POLES[m.pole].titre.toLowerCase()}).` });
  if (cands[0]) {
    const { pourquoi: _, ...s } = cands[0];
    s.depuis = p.date;
    s.competence = Math.min(10, s.competence + 1);
    r.membres.push(s);
    r.candidats = r.candidats.filter((c) => c.pole !== m.pole);
    noter(p, r, m.pole, `${m.nom} passe le relais à ${s.nom}, choisi par le comité, et lui montre les ficelles.`);
  } else noter(p, r, m.pole, `${m.nom} est parti : le pôle est sans responsable.`, { grave: true });
}

/** Un poste ouvert par une montée ou une mise à jour du jeu : le comité présente tout de suite trois noms. */
function proposerNouveauxPostes(p: Partie, r: Responsables, ouverts: Pole[]): void {
  const connus = r.presentes ?? r.membres.map((m) => m.pole);
  const nouveaux = ouverts.filter((x) => !connus.includes(x) && !responsableDe(p, x) && !r.candidats.some((c) => c.pole === x));
  r.presentes = [...new Set([...connus.filter((x) => ouverts.includes(x)), ...ouverts])];
  for (const pole of nouveaux) {
    genererCandidats(p, r, pole);
    noter(p, r, pole, `Poste à pourvoir (${motsPole(p, pole).titre.toLowerCase()}) : le comité vous présente trois noms.`);
  }
}

function genererCandidats(p: Partie, r: Responsables, pole: Pole): void {
  const rng = Rng.fromSeed(`cand-resp:${p.seed}:${p.date}:${pole}`);
  (r.recherches ??= {})[pole] = p.date;
  r.candidats = r.candidats.filter((c) => c.pole !== pole);
  const pourquoi = ['Il a tenu ce rôle dans un club voisin.', 'Parent d’un jeune du club, il a du temps.', 'Jeune retraité, il cherche à se rendre utile.', 'Commerçant du village, il connaît tout le monde.', 'Il sort d’une formation en gestion de club.'];
  for (let i = 0; i < 3; i++) {
    const c = nouveau(p, r, rng, pole, 3.5 + i * 1.5);
    r.candidats.push({ ...c, pourquoi: rng.pick(pourquoi) });
  }
}

export function chercherResponsable(p: Partie, pole: Pole): Resultat {
  const r = assurerResponsables(p);
  if (!polesOuverts(p).includes(pole)) return { ok: false, texte: 'Ce pôle n’existe pas encore à ce niveau.' };
  // Chaque poste se cherche indépendamment des autres.
  if (r.candidats.some((c) => c.pole === pole)) return { ok: false, texte: 'Des candidats attendent déjà votre choix pour ce poste.' };
  const derniere = r.recherches?.[pole];
  if (derniere && addDays(derniere, 7) > p.date) return { ok: false, texte: 'Vous avez déjà cherché à ce poste cette semaine : d’autres noms la semaine prochaine.' };
  genererCandidats(p, r, pole);
  return { ok: true, texte: `Trois noms pour le poste de ${POLES[pole].titre.toLowerCase()}.` };
}

export function nommer(p: Partie, candidatId: string): Resultat {
  const r = assurerResponsables(p);
  const c = r.candidats.find((x) => x.id === candidatId);
  if (!c) return { ok: false, texte: 'Ce candidat n’est plus disponible.' };
  const ancien = responsableDe(p, c.pole);
  if (ancien) r.membres = r.membres.filter((x) => x.id !== ancien.id);
  const { pourquoi: _, ...m } = c;
  m.depuis = p.date;
  r.membres.push(m);
  delete r.poles[m.pole].depanne;
  delete r.recherches?.[m.pole];
  r.candidats = r.candidats.filter((x) => x.pole !== c.pole);
  return { ok: true, texte: `${m.nom} devient ${POLES[m.pole].titre.toLowerCase()}${ancien ? ` à la place de ${ancien.nom}` : ''}.` };
}

export function remercier(p: Partie, id: string): Resultat {
  const r = assurerResponsables(p);
  const m = r.membres.find((x) => x.id === id);
  if (!m) return { ok: false, texte: 'Personne à remercier.' };
  r.membres = r.membres.filter((x) => x.id !== id);
  r.demandes = r.demandes.filter((d) => d.pole !== m.pole);
  if (m.statut === 'salarié') mouvement(p, 'personnel', -m.mensuel * 2);
  for (const x of r.membres) x.motivation = clamp(x.motivation - 3);
  return { ok: true, texte: `${m.nom} quitte son poste${m.statut === 'salarié' ? ' (deux mois de préavis payés)' : ''}.` };
}

/** Féliciter un responsable (une fois par mois) : il repart motivé. */
export function feliciter(p: Partie, id: string): Resultat {
  const m = assurerResponsables(p).membres.find((x) => x.id === id);
  if (!m) return { ok: false, texte: 'Personne à féliciter.' };
  if (m.felicite && addDays(m.felicite, 30) > p.date) return { ok: false, texte: 'Vous l’avez déjà félicité ce mois-ci.' };
  m.felicite = p.date;
  m.motivation = clamp(m.motivation + 15);
  if (m.depart && m.motivation >= 25) {
    delete m.depart;
    const r = assurerResponsables(p);
    r.candidats = r.candidats.filter((c) => c.pole !== m.pole);
    return { ok: true, texte: `${m.nom} est touché : il reste finalement.` };
  }
  return { ok: true, texte: `${m.nom} apprécie le geste.` };
}

/** Fin de saison : les enveloppes repartent, les pôles fermés après une descente libèrent leur responsable. */
export function responsablesNouvelleSaison(p: Partie): void {
  const r = assurerResponsables(p);
  retourDesPrets(p, r);
  const ouverts = polesOuverts(p);
  const partis = r.membres.filter((m) => !ouverts.includes(m.pole));
  r.membres = r.membres.filter((m) => ouverts.includes(m.pole));
  const statut = statutDuNiveau(niveau(p));
  for (const m of r.membres) {
    m.motivation = clamp(m.motivation + 10);
    // Le statut et la rémunération suivent la division.
    m.statut = statut;
    if (niveau(p) === 2) m.heures = Math.min(m.heures, 19); else if (niveau(p) === 1) m.heures = 38;
    m.mensuel = statut === 'bénévole' ? 0 : Math.round(((MENSUEL[niveau(p)] ?? 0) * poidsArgent(niveau(p)) ** 0.35 * (0.75 + m.competence * 0.05)) / 10) * 10;
  }
  for (const pole of POLES_ORDRE) { r.poles[pole].budget = Math.max(r.poles[pole].budget, budgetConseille(p, pole)); r.poles[pole].depense = 0; }
  // Une montée ouvre des postes : on le dit, sinon personne ne s'en occupe.
  const nouveaux = r.ouverts ? ouverts.filter((x) => !r.ouverts!.includes(x) && !responsableDe(p, x)) : [];
  if (nouveaux.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Nouveaux postes à pourvoir au club : ${nouveaux.map((x) => motsPole(p, x).titre.toLowerCase()).join(', ')}.` });
  r.ouverts = ouverts;
  if (partis.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club redescend : ${partis.map((m) => m.nom).join(', ')} n’ont plus de rôle.` });
}

/** Où en est un pôle aujourd'hui, en une phrase : pourquoi il agit, ou pourquoi il n'a rien à faire. */
export function situationPole(p: Partie, pole: Pole): string {
  const v = assurerVie(p);
  const m = responsableDe(p, pole);
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  switch (pole) {
    case 'benevoles': {
      const manque = postesDuMatch(p).filter((x) => x.presents < x.besoin);
      return manque.length ? `Il manque du monde : ${manque.map((x) => x.nom.toLowerCase()).join(', ')}.` : 'Tous les postes du jour de match sont tenus.';
    }
    case 'buvette': {
      if (modeJourMatch(p) === 'prestataires') return 'Le traiteur gère ses stocks et verse sa part au club.';
      const c = coutReassort(p);
      const b = assurerBuvette(p);
      return `${previsionBuvette(p).visiteurs ? `Cette semaine : ${previsionBuvette(p).motif}. ` : 'Rien de prévu cette semaine. '}${c > 0 ? `Il manque environ ${c.toLocaleString('fr-BE')} € de marchandise.` : 'Le stock suffit.'} Hygiène : ${Math.round(b.hygiene)} %.`;
    }
    case 'communication': return recus(p, 7).length ? 'Un match à domicile à annoncer cette semaine.' : 'Pas de match à domicile à annoncer cette semaine.';
    case 'secretariat': { const n = nonLues(p).length; return n ? `${n} lettre${n > 1 ? 's' : ''} sans réponse. Il laisse deux jours avant d’y répondre, le lundi.` : 'Le courrier est à jour.'; }
    case 'jeunes': {
      const sans = assurerJeunes(p).equipes.filter((e) => !formateurActif(p, e));
      return sans.length ? `Sans formateur : ${sans.map((e) => e.cat).join(', ')}.` : 'Chaque équipe a son formateur.';
    }
    case 'sponsors': { const l = emplacementsLibres(p); return l.length ? `Il démarche en début de mois. Encore libre : ${l.map((x) => nomEmplacement(p, x).toLowerCase()).join(', ')}.` : 'Tous les emplacements sont vendus.'; }
    case 'materiel': {
      if (enPro(p)) return 'L’équipe logistique remplace tout avant que ça manque.';
      const mat = assurerMateriel(p);
      const use = (Object.keys(mat.etat) as Exclude<Objet, 'ballons'>[]).filter((x) => mat.etat[x] < 30).map((x) => OBJETS[x].nom.toLowerCase());
      return `${mat.ballons} ballon${mat.ballons > 1 ? 's' : ''}. ${use.length ? `À remplacer : ${use.join(', ')}.` : 'Le reste tient encore.'}`;
    }
    case 'evenements': { const d = v.derniers.evenement; return d ? `Dernier événement le ${d.split('-').reverse().join('/')} ; il en prévoit un tous les deux mois, hors juin et juillet.` : 'Il prévoit un événement tous les deux mois, hors juin et juillet.'; }
    case 'supporters': return assurerSupporters(p).humeur < 50 ? 'L’ambiance est tendue : une rencontre s’impose.' : 'Les supporters sont calmes, pas de réunion nécessaire.';
    case 'teamManager': return (p.vestiaire?.ambiance ?? 60) < 45 ? 'Le vestiaire est tendu.' : 'Le vestiaire va bien.';
    case 'recruteur': case 'ds': return fenetreOuverte(p) ? 'Les transferts sont ouverts.' : pole === 'ds' ? 'Les transferts sont fermés : il reprend à la prochaine période.' : 'Les transferts sont fermés : il ne suit que des joueurs sans club.';
    case 'dtJeunes': { const n = p.jeunes?.pepites.length ?? 0; return n ? `${n} jeune${n > 1 ? 's' : ''} à suivre ; il propose les montées en juillet et en août.` : 'Aucun jeune prêt pour le noyau A. Les prochains sortent en juillet.'; }
    case 'prets': { const n = p.responsables?.pretes?.length ?? 0; return `${n} joueur${n > 1 ? 's' : ''} en prêt. ${fenetreOuverte(p) ? (pretables(p).length ? 'D’autres jeunes manquent de temps de jeu.' : 'Personne d’autre à placer.') : 'Les prêts reprennent à la prochaine période de transferts.'}`; }
    case 'prepa': return m ? `Récupération plus rapide chaque jour, blessures à l’entraînement réduites de ${pct(reglagePrepa(p).prevention * effetStaff(p, 'prepa'))}.` : 'Pas d’effet sans titulaire.';
    case 'medecin': return m ? `Chaque jour, ${pct(reglageMedecin(p, true) * effetStaff(p, 'medecin'))} de chances qu’un ${consigneDe(p, 'medecin') === 'titulaires' ? 'titulaire ' : ''}blessé guérisse un jour plus tôt.` : 'Pas d’effet sans titulaire.';
    case 'analyste': return m ? 'L’équipe prépare mieux chaque match.' : 'Pas d’effet sans titulaire.';
  }
}

/** Les dernières lignes du journal d'un pôle, la plus récente d'abord. */
export function journalPole(p: Partie, pole: Pole, n = 5): (LigneRapport & { date: string })[] {
  return (p.responsables?.journal ?? []).filter((l) => l.pole === pole).slice(-n).reverse();
}
