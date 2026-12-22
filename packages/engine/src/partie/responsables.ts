/**
 * Responsables du club : chaque pôle (bénévoles, buvette, communication, secrétariat, jeunes, sponsors, matériel,
 * événements, supporters) peut avoir un responsable à qui le président délègue.
 *
 * - Les pôles s'ouvrent en montant : 4 en P4, jusqu'à 9 en nationale 1 et en pro.
 * - Bénévoles (ou membres du comité) en provinciale, défrayés en D2-D3 amateurs, salariés en N1 et en pro.
 * - Délégation par pôle : « je décide » (rien ne se fait sans le président), « il propose » (le président valide le
 *   lundi), « il gère seul » dans une enveloppe pour la saison ; au-delà, il demande.
 * - Ce sont des personnes : compétence, heures disponibles, caractère, motivation. Ils se trompent, demandent des
 *   moyens, se disputent, et démissionnent quand on les ignore trop.
 * - Chaque lundi, un rapport : ce qui a été fait, l'argent engagé, les demandes à trancher.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { modeJourMatch, postesDuMatch } from './benevoles.ts';
import { affluencePrevue, appelBenevoles, assurerVie, demarcherSponsor, ECHELLE, emplacementsLibres, ficheEvenement, mouvement, niveau, organiserEvenement, peutPayer, remercierBenevoles, repondreSponsor, type Emplacement, type Evenement, type Resultat, type Role } from './vie.ts';
import { assurerBuvette, coutAchat, commander, grandNettoyage, PRODUITS, type Produit } from './buvette.ts';
import { nonLues, publier, repondre, type Publication } from './courrier.ts';
import { assurerJeunes, changerFormateur, formateursLibres, organiserStage, portesOuvertes } from './jeunes.ts';
import { acheterMateriel, assurerMateriel, OBJETS, type Objet } from './materiel.ts';
import { assurerSupporters, rencontrerSupporters } from './supporters.ts';
import { deposerDossier, dossierDepose } from './pro.ts';
import { prochainRendezVous } from './core.ts';
import { ageDe, fenetreOuverte, posteLePlusFaible, prospecter, tempsDeJeu } from './mercato.ts';
import { faireMonter } from './jeunes.ts';
import { progresse } from './terrain.ts';
import type { Position } from '../world/types.ts';
import { enPro } from './grandclub.ts';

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
  secretariat: { nom: 'Secrétariat', titre: 'Secrétaire', ouvert: 9, taches: 'Répond au courrier, tient les papiers de la fédération et le dossier de licence.', budget: 200 },
  jeunes: { nom: 'École des jeunes', titre: 'Responsable des jeunes', ouvert: 7, taches: 'Place les formateurs, organise portes ouvertes et stages.', budget: 600 },
  sponsors: { nom: 'Sponsors', titre: 'Responsable commercial', ouvert: 6, taches: 'Démarche les commerçants pour les emplacements libres et signe les offres.', budget: 0 },
  materiel: { nom: 'Matériel', titre: 'Intendant', ouvert: 5, taches: 'Remplace ballons, chasubles, filets et le reste avant que ça manque.', budget: 800 },
  evenements: { nom: 'Événements', titre: 'Responsable des événements', ouvert: 5, taches: 'Organise tombola, souper et tournoi quand les bénévoles suivent.', budget: 1_500 },
  supporters: { nom: 'Supporters', titre: 'Responsable des supporters', ouvert: 3, taches: 'Garde le contact avec les supporters, calme les tensions.', budget: 0 },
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
  /** Départ annoncé, effectif à cette date (on peut encore le retenir). */ depart?: string;
}

export interface CandidatResponsable extends Responsable { pourquoi: string }

export interface PoleEtat { delegation: Delegation; budget: number; depense: number }

export interface Demande {
  id: string; pole: Pole; date: string; texte: string; cout: number;
  action: string; arg?: string;
}

export interface Rapport { date: string; lignes: { pole: Pole; texte: string; grave?: boolean }[] }

export interface Responsables {
  membres: Responsable[];
  poles: Record<Pole, PoleEtat>;
  demandes: Demande[];
  candidats: CandidatResponsable[];
  semaine: Rapport['lignes'];
  rapport: Rapport | null;
  /** Joueurs prêtés à d'autres clubs, de retour en fin de saison. */
  pretes?: { playerId: string; club: string; depuis: string }[];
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
const MENSUEL: Record<number, number> = { 5: 90, 4: 130, 3: 700, 2: 1_800, 1: 4_800 };

function echelle(p: Partie): number {
  return Math.sqrt(Math.max(1, ECHELLE[niveau(p)]!.spect / 45));
}

/** Enveloppe de saison proposée par défaut pour un pôle. */
export function budgetConseille(p: Partie, pole: Pole): number {
  if (pole === 'buvette') return Math.round((2_000 + ECHELLE[niveau(p)]!.spect * 25) / 100) * 100;
  return Math.round((POLES[pole].budget * echelle(p) * (niveau(p) === 1 ? 12 : niveau(p) === 2 ? 4 : 1)) / 50) * 50;
}

function nouveau(p: Partie, r: Responsables, rng: Rng, pole: Pole, base = 5): Responsable {
  const statut = statutDuNiveau(niveau(p));
  const competence = Math.round(clamp(base + rng.normal(0, 1.8), 1, 10));
  const ref = MENSUEL[niveau(p)] ?? 0;
  const mensuel = statut === 'bénévole' ? 0 : Math.round((ref * (0.75 + competence * 0.05)) / 10) * 10;
  const heures = statut === 'salarié' ? (niveau(p) <= 2 ? 38 : rng.int(10, 20)) : rng.int(3, 12);
  return {
    id: `r${r.nextId++}`, nom: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, pole, competence, heures,
    caractere: rng.pick(CARACTERES_LISTE), motivation: rng.int(60, 85), statut, mensuel, depuis: p.date,
  };
}

export function assurerResponsables(p: Partie): Responsables {
  if (p.responsables) {
    // Anciennes parties : les pôles du staff sportif n'existaient pas.
    for (const pole of POLES_ORDRE) p.responsables.poles[pole] ??= { delegation: 'propose', budget: budgetConseille(p, pole), depense: 0 };
    return p.responsables;
  }
  const rng = Rng.fromSeed(`responsables:${p.seed}:${p.clubId}`);
  const r: Responsables = {
    membres: [], poles: {} as Record<Pole, PoleEtat>, demandes: [], candidats: [], semaine: [], rapport: null, nextId: 1,
  };
  for (const pole of POLES_ORDRE) r.poles[pole] = { delegation: pole === 'buvette' ? 'seul' : 'propose', budget: 0, depense: 0 };
  p.responsables = r;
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

/* ---------- Actions ---------- */

interface Tache { action: string; arg?: string; texte: string; cout: number }

/**
 * Ce que le responsable de la buvette prévoit pour la semaine : le match à domicile (affluence attendue selon
 * l'adversaire, le classement, la météo), les passages après l'entraînement et la soirée du vendredi.
 * Un responsable peu compétent se trompe davantage dans son estimation.
 */
export function previsionBuvette(p: Partie, qualite = 1): { visiteurs: number; motif: string; besoin: Record<Produit, number> } {
  const b = assurerBuvette(p);
  const e = ECHELLE[niveau(p)]!;
  let visiteurs = 0;
  const motifs: string[] = [];
  const rdv = prochainRendezVous(p);
  if (rdv && rdv.homeId === p.clubId && rdv.date <= addDays(p.date, 7)) {
    const aff = affluencePrevue(p, rdv.awayId) + 30;
    visiteurs += aff;
    motifs.push(`${aff} personnes attendues contre ${p.pyramid.clubs[rdv.awayId]?.name ?? 'l’adversaire'}`);
  }
  const enSaison = (p.pyramid.rounds[p.seriesId] ?? []).some((r) => r.date >= p.date && r.date <= addDays(p.date, 21));
  if (enSaison && niveau(p) >= 3) { visiteurs += Math.round((p.squads[p.clubId]?.length ?? 22) * 1.6); motifs.push('les entraînements'); }
  if (b.vendredi) { visiteurs += Math.round(22 * Math.sqrt(e.spect / 45)); motifs.push('le vendredi'); }
  const rng = Rng.fromSeed(`prevision:${p.seed}:${p.date}`);
  // Marge de sécurité de 15 % ; l'erreur d'estimation grandit quand la compétence baisse.
  const marge = 1.15 + (1 - qualite) * (rng.next() * 0.7 - 0.3);
  const besoin = { pils: 0, speciale: 0, soft: 0, cafe: 0, snack: 0, cuvee: 0 } as Record<Produit, number>;
  for (const x of Object.keys(PRODUITS) as Produit[]) {
    if ((x === 'snack' && !b.friteuse) || (x === 'cuvee' && !b.cuvee)) continue;
    let conso = PRODUITS[x].conso * (x === 'pils' && b.brasseur?.id === 'artisan' ? 1.05 : 1);
    if (x === 'speciale' && b.cuvee) conso *= 0.7;
    besoin[x] = Math.ceil((visiteurs * conso * marge) / PRODUITS[x].lot) * PRODUITS[x].lot;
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
    case 'signer': return repondreSponsor(p, true, qualite >= 0.6 ? 2 : 1);
    case 'materiel': return acheterMateriel(p, (arg ?? 'ballons') as Objet);
    case 'evenement': return organiserEvenement(p, (arg ?? 'tombola') as Evenement);
    case 'rencontre': return rencontrerSupporters(p);
    case 'prospecter': return prospecter(p, (arg || undefined) as Position | undefined);
    case 'monter': return faireMonter(p, arg ?? '');
    case 'preter': return preter(p, arg ?? '');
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
  return noyau.filter((id) => {
    const j = p.players[id];
    return !!j && ageDe(j, p.date) <= 21 && tempsDeJeu(p, id) < 0.2 && j.injuryDays <= 0;
  });
}

/** Prêter un jeune pour la saison à un club où il jouera ; il revient au 1er juillet. */
export function preter(p: Partie, playerId: string): Resultat {
  const r = assurerResponsables(p);
  const j = p.players[playerId];
  const noyau = p.squads[p.clubId] ?? [];
  if (!j || !noyau.includes(playerId)) return { ok: false, texte: 'Ce joueur n’est plus au club.' };
  if (!fenetreOuverte(p)) return { ok: false, texte: 'Les prêts se font pendant la période des transferts.' };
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
    for (let i = 0; i < 30; i++) progresse(j, cles, rng, 0.25, 1 + suivi);
    (p.squads[p.clubId] ??= []).push(pr.playerId);
    noms.push(`${j.firstName} ${j.lastName}`);
  }
  r.pretes = [];
  if (noms.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Retour de prêt : ${noms.join(', ')}.` });
}

const CHOIX_SECRETARIAT: Record<string, number> = { voisin: 0, parent: 0, journal: 0, amical: 0, amende: 0, fete: 0, anciens: 0, sponsor: 0, ecole: 0, banc: 0, arbitre: 1, assurance: 1, caritatif: 1, radio: 0, voisinRappel: 0, parentAide: 0, journalSuite: 0 };

/** Ce que le responsable voudrait faire cette semaine. */
function tachesDe(p: Partie, m: Responsable, rng: Rng): Tache[] {
  const out: Tache[] = [];
  const v = assurerVie(p);
  const mois = Number(p.date.slice(5, 7));
  switch (m.pole) {
    case 'buvette': {
      if (modeJourMatch(p) === 'prestataires') break; // le traiteur gère ses stocks
      const q = m.competence / 5;
      const c = coutReassort(p, q);
      if (c > 0) out.push({ action: 'reassort', texte: `Commander pour la semaine (${previsionBuvette(p, q).motif})`, cout: c });
      const b = assurerBuvette(p);
      if (b.hygiene < 50 && m.competence >= 4) out.push({ action: 'nettoyage', texte: 'Grand nettoyage de la buvette', cout: 60 });
      break;
    }
    case 'benevoles': {
      const manque = postesDuMatch(p).find((x) => x.presents < x.besoin);
      if (manque) out.push({ action: 'appel', arg: manque.role, texte: `Recruter un bénévole (${manque.nom.toLowerCase()})`, cout: 0 });
      const moy = v.benevoles.length ? v.benevoles.reduce((a, b) => a + b.motivation, 0) / v.benevoles.length : 100;
      if (moy < 45 && (!v.derniers.merci || addDays(v.derniers.merci, 30) <= p.date)) out.push({ action: 'souper', texte: 'Offrir le souper des bénévoles', cout: v.benevoles.length * 25 });
      break;
    }
    case 'communication': {
      const m0 = p.matchs.at(-1);
      const victoire = !!m0 && addDays(m0.date, 3) >= p.date && (m0.homeId === p.clubId ? m0.result.homeGoals > m0.result.awayGoals : m0.result.awayGoals > m0.result.homeGoals);
      const types: Publication[] = victoire ? ['resultat'] : ['billetterie', 'coulisses', 'sponsors', 'benevoles'];
      const t = victoire ? 'resultat' : rng.pick(types);
      out.push({ action: 'publier', arg: t, texte: `Publier sur les réseaux : ${t === 'resultat' ? 'la victoire' : t === 'billetterie' ? 'le prochain match' : t === 'coulisses' ? 'les coulisses' : t === 'sponsors' ? 'merci aux sponsors' : 'appel aux bénévoles'}`, cout: 0 });
      break;
    }
    case 'secretariat': {
      for (const l of nonLues(p).filter((x) => addDays(x.date, 2) <= p.date).slice(0, 2)) {
        const choix = CHOIX_SECRETARIAT[l.modele] ?? 0;
        out.push({ action: 'repondre', arg: `${l.id}:${choix}`, texte: `Répondre à « ${l.objet.replace(/ \[.*\]$/, '')} » : ${l.choix[choix]!.toLowerCase()}`, cout: l.modele === 'amende' ? 25 : 0 });
      }
      const md = p.date.slice(5);
      if (niveau(p) <= 3 && md >= '01-01' && md <= '02-16' && !dossierDepose(p)) out.push({ action: 'dossier', texte: 'Déposer le dossier de licence', cout: niveau(p) === 1 ? 25_000 : 12_000 });
      break;
    }
    case 'jeunes': {
      const j = assurerJeunes(p);
      const libres = formateursLibres(p);
      const sans = j.equipes.find((e) => !e.formateur);
      if (sans && libres[0]) out.push({ action: 'formateur', arg: `${sans.cat}:${libres[0].id}`, texte: `Confier les ${sans.cat} à ${libres[0].nom}`, cout: 0 });
      if ((mois === 9 || mois === 1) && (!j.derniers.portes || addDays(j.derniers.portes, 90) <= p.date)) out.push({ action: 'portes', texte: 'Journée portes ouvertes', cout: 150 });
      if ([7, 10, 2, 4].includes(mois) && (!j.derniers.stage || addDays(j.derniers.stage, 60) <= p.date)) out.push({ action: 'stage', texte: 'Stage de jeunes pendant les congés', cout: 0 });
      break;
    }
    case 'sponsors': {
      if (v.offre) out.push({ action: 'signer', texte: `Signer avec ${v.offre.nom} (${v.offre.montant} € par saison)`, cout: 0 });
      else {
        const libres = emplacementsLibres(p);
        if (libres[0] && Number(p.date.slice(8)) <= 7) out.push({ action: 'demarcher', arg: libres[0], texte: 'Démarcher les commerçants', cout: 0 });
      }
      break;
    }
    case 'materiel': {
      const mat = assurerMateriel(p);
      if (mat.ballons < 12) out.push({ action: 'materiel', arg: 'ballons', texte: OBJETS.ballons.achat, cout: OBJETS.ballons.cout });
      const pire = (Object.keys(mat.etat) as Exclude<Objet, 'ballons'>[]).sort((a, b) => mat.etat[a] - mat.etat[b])[0]!;
      if (mat.etat[pire] < 30) out.push({ action: 'materiel', arg: pire, texte: OBJETS[pire].achat, cout: OBJETS[pire].cout });
      break;
    }
    case 'evenements': {
      if (v.derniers.evenement && addDays(v.derniers.evenement, 60) > p.date) break;
      if (mois === 6 || mois === 7) break;
      const dispo = v.benevoles.filter((b) => b.motivation >= 40).length;
      const fiche = (['souper', 'tournoi', 'tombola'] as Evenement[]).map((e) => ({ e, f: ficheEvenement(p, e) })).find((x) => x.f && x.f.benevoles <= dispo);
      if (fiche?.f) out.push({ action: 'evenement', arg: fiche.e, texte: `Organiser : ${fiche.f.nom.toLowerCase()}`, cout: fiche.f.cout });
      break;
    }
    case 'teamManager': {
      const ve = p.vestiaire;
      if (ve && ve.ambiance < 45 && rng.chance(0.5)) out.push({ action: 'ressouder', texte: 'Réunir les cadres pour apaiser le vestiaire', cout: 0 });
      break;
    }
    case 'recruteur': {
      if (rng.chance(fenetreOuverte(p) ? 0.6 : 0.2)) {
        const poste = posteLePlusFaible(p, rng);
        out.push({ action: 'prospecter', arg: poste, texte: `Tour des terrains pour un ${POSTES_COURT[poste] ?? 'joueur'}`, cout: Math.round(40 * echelle(p)) });
      }
      break;
    }
    case 'ds': {
      if (fenetreOuverte(p) && !responsableDe(p, 'recruteur')) {
        const poste = posteLePlusFaible(p, rng);
        out.push({ action: 'prospecter', arg: poste, texte: `Chercher un renfort (${POSTES_COURT[poste] ?? 'joueur'})`, cout: 0 });
      }
      break;
    }
    case 'dtJeunes': {
      const j = p.jeunes;
      if (!j?.pepites.length || ![7, 8].includes(mois)) break;
      const top = [...j.pepites].sort((a, b) => b.potentiel - a.potentiel)[0]!;
      const force = p.pyramid.clubs[p.clubId]!.strength;
      // Un bon DT ne fait monter que ceux qui ont l'avenir devant eux ; un DT moyen pousse aussi les autres.
      if (m.competence < 4 || top.potentiel >= force + 1 || top.note >= force - 1) out.push({ action: 'monter', arg: top.id, texte: `Faire monter ${top.nom} (${top.age} ans) dans le noyau A`, cout: 0 });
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
      if (s.humeur < 50 && (!s.derniers.rencontre || addDays(s.derniers.rencontre, 60) <= p.date)) out.push({ action: 'rencontre', texte: 'Soirée avec les supporters', cout: 0 });
      break;
    }
  }
  return out.slice(0, m.heures < 6 ? 1 : 2);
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

function noter(r: Responsables, pole: Pole, texte: string, grave = false): void {
  r.semaine.push({ pole, texte, ...(grave ? { grave } : {}) });
}

/** Valider une demande : l'action est faite tout de suite, à la charge de l'enveloppe du pôle. */
export function validerDemande(p: Partie, id: string): Resultat {
  const r = assurerResponsables(p);
  const d = r.demandes.find((x) => x.id === id);
  if (!d) return { ok: false, texte: 'Cette demande n’existe plus.' };
  r.demandes = r.demandes.filter((x) => x.id !== id);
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
  if (d.cout > 0 && !peutPayer(p, d.cout)) return { ok: false, texte: `Il faut ${d.cout.toLocaleString('fr-BE')} € en caisse.` };
  const res = executer(p, d.action, d.arg, m ? m.competence / 10 : 1);
  if (res.ok) r.poles[d.pole].depense += d.cout;
  if (m) m.motivation = clamp(m.motivation + 3);
  return res;
}

export function refuserDemande(p: Partie, id: string): Resultat {
  const r = assurerResponsables(p);
  const d = r.demandes.find((x) => x.id === id);
  if (!d) return { ok: false, texte: 'Cette demande n’existe plus.' };
  r.demandes = r.demandes.filter((x) => x.id !== id);
  if (d.action === 'conflit') {
    const [a, b] = (d.arg ?? ':').split(':');
    for (const x of r.membres.filter((m) => m.id === a || m.id === b)) x.motivation = clamp(x.motivation - 5);
    return { ok: true, texte: 'Vous ne tranchez pas : chacun repart vexé.' };
  }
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
      noter(r, m.pole, `${m.nom} annonce qu’il arrête dans un mois : « Je ne me sens plus utile. » Félicitez-le pour le retenir, ou choisissez son successeur.`, true);
      genererCandidats(p, r, m.pole);
    }
    if (etat.delegation === 'moi') continue;
    const qualite = m.competence / 10;
    for (const t of tachesDe(p, m, rng)) {
      if (r.demandes.some((d) => d.action === t.action && d.arg === t.arg)) continue;
      let cout = t.cout;
      if (m.caractere === 'debrouillard') cout = Math.round(cout * 0.85);
      const restant = etat.budget - etat.depense;
      const seul = etat.delegation === 'seul' && cout <= restant && !(m.caractere === 'prudent' && cout > restant * 0.5);
      if (!seul) {
        r.demandes.push({ id: `d${r.nextId++}`, pole: m.pole, date: p.date, texte: `${m.nom} : ${t.texte}`, cout, action: t.action, ...(t.arg ? { arg: t.arg } : {}) });
        continue;
      }
      const res = executer(p, t.action, t.arg, qualite);
      if (res.ok) {
        m.motivation = clamp(m.motivation + 0.6);
        etat.depense += cout;
        if (m.caractere === 'debrouillard' && t.cout > cout) mouvement(p, t.action === 'reassort' ? 'achats buvette' : 'matériel', t.cout - cout);
        noter(r, m.pole, res.texte);
      }
      // Les erreurs : moins de compétence, plus d'erreurs ; le fonceur en fait plus, le rigoureux moins.
      const err = (10 - m.competence) * 0.012 * (m.caractere === 'rigoureux' ? 0.5 : m.caractere === 'fonceur' ? 1.6 : 1);
      if (res.ok && rng.chance(err)) noter(r, m.pole, `${m.nom} : ${ERREURS[m.pole](p)}`, true);
    }
    // Demande de moyens quand l'enveloppe est presque vide.
    if (etat.delegation === 'seul' && etat.budget > 0 && etat.depense > etat.budget * 0.85 && !r.demandes.some((d) => d.pole === m.pole && d.action === 'budget') && rng.chance(0.3)) {
      const plus = Math.max(50, Math.round((etat.budget * 0.3) / 50) * 50);
      r.demandes.push({ id: `d${r.nextId++}`, pole: m.pole, date: p.date, texte: `${m.nom} demande ${plus.toLocaleString('fr-BE')} € de plus pour finir la saison`, cout: plus, action: 'budget' });
    }
    // Initiative du fonceur ou du très motivé : progresser.
    if (m.motivation > 80 && rng.chance(0.03)) { m.competence = Math.min(10, m.competence + 1); noter(r, m.pole, `${m.nom} a suivi une formation de la fédération : il progresse.`); }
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
  for (const pole of ouverts) if (familleDe(pole) === 'club' && !responsableDe(p, pole) && rng.chance(0.15)) noter(r, pole, `Personne ne s’occupe du pôle ${POLES[pole].nom.toLowerCase()}.`);
  r.rapport = { date: p.date, lignes: r.semaine.slice(-14) };
  r.semaine = [];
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
    noter(r, m.pole, `${m.nom} passe le relais à ${s.nom}, choisi par le comité, et lui montre les ficelles.`);
  } else noter(r, m.pole, `${m.nom} est parti : le pôle est sans responsable.`, true);
}

function genererCandidats(p: Partie, r: Responsables, pole: Pole): void {
  const rng = Rng.fromSeed(`cand-resp:${p.seed}:${p.date}:${pole}`);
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
    m.mensuel = statut === 'bénévole' ? 0 : Math.round(((MENSUEL[niveau(p)] ?? 0) * (0.75 + m.competence * 0.05)) / 10) * 10;
  }
  for (const pole of POLES_ORDRE) { r.poles[pole].budget = Math.max(r.poles[pole].budget, budgetConseille(p, pole)); r.poles[pole].depense = 0; }
  if (partis.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club redescend : ${partis.map((m) => m.nom).join(', ')} n’ont plus de rôle.` });
}
