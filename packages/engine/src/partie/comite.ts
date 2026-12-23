/**
 * Comité (conseil d'administration de l'ASBL du club) : des personnes, un objectif négocié, des réunions mensuelles
 * où l'on vote, une assemblée générale en juin, et la défiance si le président perd la confiance.
 *
 * Cadre réel (réglages du jeu) : un club amateur belge est presque toujours une ASBL ; le conseil d'administration
 * compte au moins trois personnes (président, secrétaire qui sert de correspondant qualifié auprès de la fédération,
 * trésorier, puis responsables) ; l'assemblée générale se réunit chaque année pour approuver les comptes et peut
 * révoquer un administrateur à tout moment ; beaucoup de conseils se réunissent une fois par mois en saison.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import type { Partie } from './types.ts';
import { enMilliers, enPro } from './grandclub.ts';
import { assurerVie, ECHELLE, mouvement, niveau, nomObjectif, obstacleEvenement, organiserEvenement, peutPayer, resultatSaison, type Resultat, type Vie } from './vie.ts';
import { assurerVestiaire } from './vestiaire.ts';
import { assurerEncadrement, membre, renvoyer } from './encadrement.ts';
import { assurerJeunes, CATEGORIES, formateursLibres, ouvrirCategorie } from './jeunes.ts';
import { assurerCarriere, competence, genererOffres, saisonsAuClub } from './carriere.ts';
import { assurerBuvette } from './buvette.ts';
import { souvenir } from './village.ts';
import { acquerir, aDeja, supporteCharge, type IdAcquis } from './acquis.ts';
import { coutProjet, ouvrirProjet, PROJETS, projetPossible, type ProjetId } from './projets.ts';

export type Fonction = 'vice-président' | 'secrétaire' | 'trésorier' | 'responsable des jeunes' | 'responsable buvette' | 'administrateur';
export type Caractere = 'prudent' | 'ambitieux' | 'traditionnel' | 'jeunes';
export const CARACTERES: Record<Caractere, string> = {
  prudent: 'Regarde chaque euro', ambitieux: 'Veut monter', traditionnel: 'Tient aux habitudes du club', jeunes: 'Pense d’abord à l’école des jeunes',
};

export interface Administrateur { id: string; nom: string; fonction: Fonction; caractere: Caractere; satisfaction: number; depuis: string }

export type SujetId = ProjetId | 'biere' | 'souper' | 'tombola' | 'maillots' | 'entraineur' | 'cotisation' | 'jeunes' | 'benevoles' | 'primes' | 'vendredi' | 'stage' | 'voyage' | 'economies' | 'hommage' | 'familles' | 'stageHiver' | 'donnees' | 'places' | 'centre' | 'fondation' | 'loges' | 'defiance';
export type PositionVote = 'pour' | 'contre';

export interface Point { sujet: SujetId; titre: string; texte: string; porteur: string; cout: number; position?: PositionVote }
export interface Reunion { date: string; points: Point[]; assemblee?: boolean; /** Réunion extraordinaire : convoquée pour une urgence, elle arrête le temps. */ urgente?: boolean }
export interface Decision { date: string; sujet?: SujetId; titre: string; adopte: boolean; pour: number; contre: number; president: PositionVote | 'absent'; /** Ce que la décision a ouvert au club. */ ouvre?: IdAcquis; /** Votée, mais la caisse ne suit pas encore. */ attend?: true }

export type AmbitionComite = 'prudent' | 'proposé' | 'ambitieux';
export type Objectif = Vie['comite']['objectif'];
const ECHELON: Objectif[] = ['maintien', 'haut de tableau', 'montée'];

export interface MiSaison { date: string; position: number; taille: number; objectif: Objectif }
export type ReponseMiSaison = 'garder' | 'baisser' | 'reagir';

export interface Negociation { propose: Objectif; enveloppe: number; economie: number }

export interface Comite {
  administrateurs: Administrateur[];
  ambition: AmbitionComite;
  negociation: Negociation | null;
  reunion: Reunion | null;
  decisions: Decision[];
  /** Assemblée générale de la saison (résumé). */
  assemblee?: { date: string; lignes: string[] };
  /** Le président a été remplacé par le comité. */
  fin?: { date: string; texte: string };
  nextId: number;
  /** Bénéfice promis au comité en échange d'un objectif plus modeste. */
  economie?: number;
  /** Point de mi-saison en attente d'une réponse. */
  miSaison?: MiSaison;
  /** Saison où le stage d'hiver est réservé. */
  stage?: number;
  /** Promesse de réagir faite en janvier : finir mieux classé. */
  promesse?: { annee: number; position: number };
  /** Sujets rejetés que leur porteur remettra sur la table. */
  reportes?: { sujet: SujetId; porteur: string; date: string }[];
  /** Décisions votées qui attendent que la caisse puisse les payer. */
  attente?: { sujet: SujetId; date: string }[];
}

const PRENOMS = ['Jean-Pierre', 'Monique', 'Claude', 'Françoise', 'André', 'Paulette', 'Serge', 'Annick', 'Roger', 'Dominique', 'Guy', 'Myriam', 'Freddy', 'Carine', 'Willy', 'Danielle'];
const NOMS = ['Dethier', 'Mahieu', 'Bodart', 'Gilles', 'Lejeune', 'Massart', 'Paquet', 'Rousseau', 'Simon', 'Tilmant', 'Vandamme', 'Warnier', 'Baudoux', 'Cornet', 'Dupont', 'Fiévez'];
const FONCTIONS: Fonction[] = ['vice-président', 'secrétaire', 'trésorier', 'responsable des jeunes', 'responsable buvette', 'administrateur', 'administrateur'];
const CARACTERE_DE: Partial<Record<Fonction, Caractere>> = { trésorier: 'prudent', 'responsable des jeunes': 'jeunes', 'responsable buvette': 'traditionnel' };

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

function taille(p: Partie): number {
  const l = niveau(p);
  return l >= 8 ? 5 : l >= 5 ? 6 : 7;
}

function nouvelAdmin(p: Partie, c: Comite, rng: Rng, fonction: Fonction): Administrateur {
  const caractere = CARACTERE_DE[fonction] ?? rng.pick<Caractere>(['prudent', 'ambitieux', 'traditionnel', 'jeunes']);
  return { id: `ca${c.nextId++}`, nom: `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`, fonction, caractere, satisfaction: rng.int(50, 75), depuis: p.date };
}

export function assurerComite(p: Partie): Comite {
  if (p.comite) return p.comite;
  const rng = Rng.fromSeed(`comite:${p.seed}:${p.clubId}`);
  const c: Comite = { administrateurs: [], ambition: 'proposé', negociation: null, reunion: null, decisions: [], nextId: 1 };
  for (let i = 0; i < taille(p); i++) {
    const a = nouvelAdmin(p, c, rng, FONCTIONS[i]!);
    // Deux administrateurs ne portent pas le même nom.
    while (c.administrateurs.some((x) => x.nom === a.nom)) a.nom = `${rng.pick(PRENOMS)} ${rng.pick(NOMS)}`;
    c.administrateurs.push(a);
  }
  p.comite = c;
  return c;
}

/* ---------- Objectif de la saison ---------- */

/** Début de saison : le comité propose un objectif ; le président peut viser plus haut (avec un apport) ou plus bas. */
export function comiteNouvelleSaison(p: Partie): void {
  const c = assurerComite(p);
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  c.ambition = 'proposé';
  c.negociation = { propose: v.comite.objectif, enveloppe: Math.round((e.caisse * 0.35) / 50) * 50, economie: Math.round((e.fixes * 0.06) / 50) * 50 };
  delete c.assemblee; delete c.economie; delete c.miSaison; delete c.stage;
}

/** Objectif selon l'ambition choisie. */
export function objectifSelon(propose: Objectif, a: AmbitionComite): Objectif | null {
  const i = ECHELON.indexOf(propose) + (a === 'ambitieux' ? 1 : a === 'prudent' ? -1 : 0);
  return ECHELON[i] ?? null;
}

export function negocierObjectif(p: Partie, a: AmbitionComite): Resultat {
  const c = assurerComite(p);
  const v = assurerVie(p);
  const n = c.negociation;
  if (!n) return { ok: false, texte: 'L’objectif de la saison est déjà fixé.' };
  const obj = objectifSelon(n.propose, a);
  if (!obj) return { ok: false, texte: a === 'ambitieux' ? 'Le comité vise déjà la montée.' : 'Impossible de viser moins.' };
  c.ambition = a;
  c.negociation = null;
  v.comite.objectif = obj;
  const nom = nomObjectif(p, obj);
  if (a === 'ambitieux') {
    // Les administrateurs et leurs relations mettent la main à la poche.
    mouvement(p, 'comité', n.enveloppe);
    for (const m of c.administrateurs) m.satisfaction = clamp(m.satisfaction + (m.caractere === 'ambitieux' ? 8 : m.caractere === 'prudent' ? -6 : 2));
    return { ok: true, texte: `Objectif : ${nom}. Le comité apporte ${n.enveloppe.toLocaleString('fr-BE')} € pour y arriver, mais il jugera sévèrement un échec.` };
  }
  if (a === 'prudent') {
    c.economie = n.economie;
    v.comite.confiance = clamp(v.comite.confiance - 5);
    for (const m of c.administrateurs) m.satisfaction = clamp(m.satisfaction + (m.caractere === 'prudent' ? 6 : m.caractere === 'ambitieux' ? -10 : -2));
    return { ok: true, texte: `Objectif : ${nom}. Le comité accepte du bout des lèvres et veut au moins ${n.economie.toLocaleString('fr-BE')} € de bénéfice à l’assemblée de juin.` };
  }
  return { ok: true, texte: `Objectif : ${nom}, comme le comité le proposait.` };
}

/** Effet de fin de saison selon l'ambition (appelé par la vie du club). */
export function bilanAmbition(p: Partie, atteint: boolean): number {
  const a = p.comite?.ambition ?? 'proposé';
  if (a === 'ambitieux') return atteint ? 25 : -30;
  if (a === 'prudent') return atteint ? 10 : -25;
  return atteint ? 20 : -20;
}

/* ---------- Mi-saison ---------- */

/** Le deuxième lundi de janvier, le comité compare le classement à l'objectif. */
export function jourMiSaison(date: string): boolean {
  const j = Number(date.slice(8, 10));
  return weekday(date) === 1 && date.slice(5, 7) === '01' && j >= 8 && j <= 14;
}

/** Jours laissés pour répondre au point de mi-saison. */
export const DELAI_MI_SAISON = 14;

function dansLesTemps(o: Objectif, position: number, taille: number): boolean {
  return position <= (o === 'montée' ? 2 : o === 'haut de tableau' ? Math.ceil(taille / 2) : taille - 2);
}

function pointMiSaison(p: Partie, c: Comite): void {
  const v = assurerVie(p);
  const t = seriesTable(p.pyramid, p.seriesId);
  const position = t.findIndex((x) => x.clubId === p.clubId) + 1;
  // Un club repris en hiver ou un championnat à peine lancé : rien à juger encore.
  if (!position || t[position - 1]!.played < 6 || (assurerCarriere(p).mandats.at(-1)?.debut ?? '') > `${p.pyramid.year}-10-31`) return;
  const objectif = v.comite.objectif;
  const nom = nomObjectif(p, objectif);
  if (dansLesTemps(objectif, position, t.length)) {
    v.comite.confiance = clamp(v.comite.confiance + 3);
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Point de mi-saison : ${position}e sur ${t.length}, le club est dans les temps pour son objectif (${nom}). Le comité est satisfait.` });
    return;
  }
  c.miSaison = { date: p.date, position, taille: t.length, objectif };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Point de mi-saison : ${position}e sur ${t.length}, loin de l’objectif (${nom}). Le comité attend votre réponse.` });
}

/** Un cran plus bas, s'il existe. */
export function objectifRevu(p: Partie): Objectif | null {
  const m = p.comite?.miSaison;
  return m ? ECHELON[ECHELON.indexOf(m.objectif) - 1] ?? null : null;
}

/** Répondre au comité en janvier : garder l'objectif, le baisser, ou promettre de réagir. */
export function repondreMiSaison(p: Partie, r: ReponseMiSaison): Resultat {
  const c = assurerComite(p);
  const v = assurerVie(p);
  const m = c.miSaison;
  if (!m) return { ok: false, texte: 'Le comité n’attend pas de réponse.' };
  if (r === 'baisser') {
    const o = objectifRevu(p);
    if (!o) return { ok: false, texte: 'Impossible de viser moins.' };
    delete c.miSaison;
    v.comite.objectif = o;
    v.comite.confiance = clamp(v.comite.confiance - 6);
    for (const a of c.administrateurs) a.satisfaction = clamp(a.satisfaction + (a.caractere === 'ambitieux' ? -8 : a.caractere === 'prudent' ? 3 : -2));
    return { ok: true, texte: `Nouvel objectif : ${nomObjectif(p, o)}. Le comité est déçu, mais il vous jugera là-dessus en juin.` };
  }
  delete c.miSaison;
  if (r === 'reagir') {
    c.promesse = { annee: p.pyramid.year, position: m.position };
    v.comite.confiance = clamp(v.comite.confiance + 5);
    return { ok: true, texte: `Vous promettez de finir mieux que ${m.position}e. Le comité vous croit, et il s’en souviendra en juin.` };
  }
  v.comite.confiance = clamp(v.comite.confiance - 2);
  return { ok: true, texte: `L’objectif reste le même : ${nomObjectif(p, m.objectif)}. Le comité prend note, sans enthousiasme.` };
}

/* ---------- Réunions ---------- */

interface Sujet {
  titre: (p: Partie) => string;
  texte: string;
  cout: (p: Partie) => number;
  possible: (p: Partie) => boolean;
  /** Avis spontané de chaque caractère (+1 pour, −1 contre). */
  avis: Partial<Record<Caractere, number>>;
  porteur: Caractere[];
  appliquer: (p: Partie) => string;
  /** Ce que la décision ouvre au club, pour de bon ou pour un temps. */
  ouvre?: IdAcquis;
}

function echelle(p: Partie): number {
  return Math.sqrt(ECHELLE[niveau(p)]!.spect / 45);
}

function derniersResultats(p: Partie, n: number): { defaites: number; joues: number } {
  const l = p.matchs.filter((m) => m.seriesId === p.seriesId).slice(-n);
  let defaites = 0;
  for (const m of l) {
    const dom = m.homeId === p.clubId;
    const pour = dom ? m.result.homeGoals : m.result.awayGoals, contre = dom ? m.result.awayGoals : m.result.homeGoals;
    if (pour < contre) defaites++;
  }
  return { defaites, joues: l.length };
}

/** Les sujets écrits à la main ; les projets (projets.ts) s'y ajoutent plus bas. */
const SUJETS_FIXES: Record<Exclude<SujetId, 'defiance' | ProjetId>, Sujet> = {
  biere: {
    titre: (p) => `Passer la bière à ${(assurerVie(p).prixBiere + 0.2).toFixed(2).replace('.', ',')} €`,
    texte: 'Vingt centimes de plus au comptoir : plus de marge, un peu moins de verres.',
    cout: () => 0, possible: (p) => assurerVie(p).prixBiere < ECHELLE[niveau(p)]!.biere + 1,
    avis: { prudent: 1, traditionnel: -1 }, porteur: ['prudent'],
    appliquer: (p) => { const v = assurerVie(p); v.prixBiere = Math.round((v.prixBiere + 0.2) * 100) / 100; return 'La bière augmente de 20 centimes.'; },
  },
  souper: {
    titre: () => 'Organiser le souper annuel', texte: 'Une soirée à la salle : il faut des bras, mais la caisse en profite.',
    cout: () => 0, possible: (p) => obstacleEvenement(p, 'souper') === null,
    avis: { traditionnel: 1, prudent: 0, ambitieux: 0 }, porteur: ['traditionnel'],
    appliquer: (p) => organiserEvenement(p, 'souper').texte,
  },
  tombola: {
    titre: () => 'Lancer une tombola', texte: 'Des lots offerts par les commerçants, des billets vendus au match.',
    cout: () => 0, possible: (p) => obstacleEvenement(p, 'tombola') === null,
    avis: { traditionnel: 1, prudent: 1 }, porteur: ['traditionnel', 'prudent'],
    appliquer: (p) => organiserEvenement(p, 'tombola').texte,
  },
  maillots: {
    titre: () => 'Acheter un nouveau jeu de maillots', texte: 'Les anciens sont délavés. Les joueurs apprécieraient.',
    cout: (p) => Math.round((650 * echelle(p)) / 50) * 50, possible: () => true,
    avis: { ambitieux: 1, prudent: -1 }, porteur: ['ambitieux', 'traditionnel'],
    appliquer: (p) => { const k = SUJETS.maillots.cout(p); mouvement(p, 'matériel', -k); const ve = assurerVestiaire(p); ve.ambiance = clamp(ve.ambiance + 6); if (p.materiel) p.materiel.etat.maillots = 100; return `Nouveaux maillots (${k} €) : le vestiaire est ravi.`; },
  },
  entraineur: {
    titre: (p) => `Se séparer de l’entraîneur (${membre(p, 'entraineur')?.nom ?? '—'})`, texte: 'Les résultats ne suivent pas. Certains veulent un électrochoc.',
    cout: () => 0, possible: (p) => { assurerEncadrement(p); const r = derniersResultats(p, 5); return !!membre(p, 'entraineur') && r.joues >= 4 && r.defaites >= 3; },
    avis: { ambitieux: 1, traditionnel: -1 }, porteur: ['ambitieux'],
    appliquer: (p) => { const m = membre(p, 'entraineur'); return m ? renvoyer(p, m.id).texte : 'Plus d’entraîneur à renvoyer.'; },
  },
  cotisation: {
    titre: () => 'Augmenter la cotisation des joueurs de 20 €', texte: 'Les frais montent. Les joueurs vont râler.',
    cout: () => 0, possible: (p) => assurerVie(p).cotisation > 0 && assurerVie(p).cotisation < 400,
    avis: { prudent: 1, ambitieux: -1 }, porteur: ['prudent'],
    appliquer: (p) => {
      const v = assurerVie(p); v.cotisation += 20;
      const ve = assurerVestiaire(p); ve.ambiance = clamp(ve.ambiance - 6);
      mouvement(p, 'cotisations', 20 * (p.squads[p.clubId]?.length ?? 20) * 0.5);
      return 'Cotisation des joueurs : +20 € (la moitié encaissée tout de suite, le vestiaire grogne).';
    },
  },
  jeunes: {
    titre: (p) => `Créer une équipe de ${prochaineCategorie(p) ?? 'jeunes'}`, texte: 'Des parents demandent une équipe pour leurs enfants. Il faut un formateur et de l’équipement.',
    cout: () => 400, possible: (p) => !!prochaineCategorie(p) && formateursLibres(p).length > 0,
    avis: { jeunes: 1, prudent: -1 }, porteur: ['jeunes'],
    appliquer: (p) => { const cat = prochaineCategorie(p); return cat ? ouvrirCategorie(p, cat).texte : 'Toutes les catégories existent.'; },
  },
  benevoles: {
    titre: () => 'Offrir une soirée aux bénévoles', texte: 'Ils tiennent le club à bout de bras. Un merci, ça compte.',
    cout: (p) => Math.round((250 * echelle(p)) / 50) * 50, possible: (p) => assurerVie(p).benevoles.length > 0,
    avis: { traditionnel: 1, prudent: -1, jeunes: 1 }, porteur: ['traditionnel', 'jeunes'],
    appliquer: (p) => {
      const k = SUJETS.benevoles.cout(p); const v = assurerVie(p);
      mouvement(p, 'bénévoles', -k);
      for (const b of v.benevoles) b.motivation = clamp(b.motivation + 12);
      return `Soirée des bénévoles (${k} €) : la motivation remonte.`;
    },
  },
  primes: {
    titre: (p) => `Prime par point : ${assurerVie(p).defraiement + 10} €`, texte: 'Pour garder les meilleurs et en attirer d’autres.',
    cout: () => 0, possible: (p) => assurerVie(p).defraiement + 10 <= ECHELLE[niveau(p)]!.defraiementMax * 0.3,
    avis: { ambitieux: 1, prudent: -1 }, porteur: ['ambitieux'],
    appliquer: (p) => {
      const v = assurerVie(p); v.defraiement += 10;
      for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale + 3); }
      return `La prime par point passe à ${v.defraiement} €.`;
    },
  },
  vendredi: {
    titre: () => 'Ouvrir la buvette le vendredi soir', texte: 'Une soirée de plus au comptoir : de la recette, mais il faut deux bénévoles chaque semaine.',
    cout: () => 0, possible: (p) => !assurerBuvette(p).vendredi && assurerVie(p).benevoles.filter((b) => b.role === 'buvette').length >= 2,
    avis: { traditionnel: 1, prudent: 1, jeunes: -1 }, porteur: ['traditionnel'],
    appliquer: (p) => { assurerBuvette(p).vendredi = true; return 'La buvette ouvrira désormais le vendredi soir.'; },
  },
  stage: {
    titre: () => 'Organiser un stage de foot pendant les vacances', texte: 'Une semaine pour les enfants du village : les parents paient, les bénévoles encadrent.',
    cout: () => 0, possible: (p) => { const m = Number(p.date.slice(5, 7)); return (m >= 1 && m <= 4) && assurerVie(p).benevoles.length >= 4; },
    avis: { jeunes: 1, traditionnel: 1, ambitieux: 0 }, porteur: ['jeunes'],
    appliquer: (p) => {
      const v = assurerVie(p); const k = Math.round((900 * echelle(p)) / 50) * 50;
      mouvement(p, 'événements', k);
      for (const b of v.benevoles) b.motivation = clamp(b.motivation - 4);
      souvenir(p, 'doyen', 'Le stage de Pâques a ramené des gamins au terrain.', 3);
      return `Stage de vacances : ${k} € de bénéfice, les bénévoles sont fatigués mais contents.`;
    },
  },
  voyage: {
    titre: () => 'Payer une partie du voyage de fin de saison', texte: 'Un week-end entre joueurs et staff. Le vestiaire s’en souviendra.',
    cout: (p) => Math.round((800 * echelle(p)) / 50) * 50, possible: (p) => { const m = Number(p.date.slice(5, 7)); return m >= 3 && m <= 5; },
    avis: { ambitieux: 1, traditionnel: 1, prudent: -1 }, porteur: ['ambitieux', 'traditionnel'],
    appliquer: (p) => {
      const k = SUJETS.voyage.cout(p); mouvement(p, 'matériel', -k);
      const ve = assurerVestiaire(p); ve.ambiance = clamp(ve.ambiance + 10);
      for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale + 4); }
      acquerir(p, 'voyage', 'Le voyage de fin de saison');
      return `Voyage de fin de saison (${k} €) : le groupe en parlera encore à la reprise.`;
    },
    ouvre: 'voyage',
  },
  economies: {
    titre: () => 'Plan d’économies', texte: 'La caisse est dans le rouge. Le trésorier veut couper dans les primes et les dépenses du vestiaire.',
    cout: () => 0, possible: (p) => !p.bacASable && assurerVie(p).caisse < 0,
    avis: { prudent: 1, traditionnel: 0, ambitieux: -1 }, porteur: ['prudent'],
    appliquer: (p) => {
      const v = assurerVie(p); v.defraiement = Math.max(0, v.defraiement - 10);
      for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale - 3); }
      v.comite.confiance = clamp(v.comite.confiance + 4);
      return `Plan d’économies : prime par point ramenée à ${v.defraiement} €, le vestiaire râle, le comité respire.`;
    },
  },
  hommage: {
    titre: () => 'Rendre hommage à un ancien du club', texte: 'Une plaque à la buvette et une minute d’applaudissements avant le match.',
    cout: () => 150, possible: () => true,
    avis: { traditionnel: 1, jeunes: 0 }, porteur: ['traditionnel'],
    appliquer: (p) => {
      mouvement(p, 'événements', -150);
      souvenir(p, 'ancien', 'Le club n’oublie pas les siens : la plaque à la buvette m’a touché.', 8);
      souvenir(p, 'doyen', 'Belle cérémonie pour les anciens.', 4);
      acquerir(p, 'plaques', 'Rendre hommage à un ancien du club');
      return 'La plaque est vissée au mur de la buvette. Trois anciens sont restés devant sans parler.';
    },
    ouvre: 'plaques',
  },
  familles: {
    titre: () => 'Réduction pour les familles de l’école des jeunes', texte: 'Le deuxième enfant à moitié prix. Moins de recettes par enfant, plus d’enfants.',
    cout: () => 0, possible: (p) => assurerJeunes(p).equipes.length >= 2 && !aDeja(p, 'tarifFamilles'),
    avis: { jeunes: 1, prudent: -1 }, porteur: ['jeunes'],
    appliquer: (p) => {
      mouvement(p, 'cotisations', -Math.round((300 * echelle(p)) / 50) * 50);
      acquerir(p, 'tarifFamilles', 'Réduction pour les familles de l’école des jeunes');
      let venus = 0;
      for (const e of assurerJeunes(p).equipes) { const n = Math.min(2, Math.max(0, 22 - e.enfants)); e.enfants += n; venus += n; }
      souvenir(p, 'echevin', 'Le geste du club pour les familles a été remarqué à la commune.', 4);
      return `Réduction pour les familles : ${venus ? `${venus} frères et sœurs s’inscrivent` : 'les équipes sont déjà complètes'}, un peu moins de cotisations chaque mois et une belle image au village.`;
    },
    ouvre: 'tarifFamilles',
  },
  stageHiver: {
    titre: () => 'Partir en stage au soleil pendant la trêve', texte: 'Une semaine de travail au calme. Les voisins du classement y vont tous.',
    cout: (p) => enMilliers(p, 140), possible: (p) => ['10', '11'].includes(p.date.slice(5, 7)),
    avis: { ambitieux: 1, prudent: -1, traditionnel: 0 }, porteur: ['ambitieux'],
    appliquer: (p) => {
      mouvement(p, 'personnel', -SUJETS.stageHiver.cout(p));
      assurerComite(p).stage = p.pyramid.year;
      return 'Stage réservé pour le début du mois de janvier : le groupe rentrera affûté.';
    },
  },
  donnees: {
    titre: () => 'Créer une cellule d’analyse de données', texte: 'Trois ingénieurs pour préparer les matchs et suivre les recrues. L’entraîneur est curieux, le trésorier moins.',
    cout: (p) => enMilliers(p, 260), possible: (p) => !aDeja(p, 'cellule') && supporteCharge(p, 'cellule'),
    avis: { ambitieux: 1, traditionnel: -1, prudent: -1, jeunes: 1 }, porteur: ['ambitieux'],
    appliquer: (p) => {
      mouvement(p, 'personnel', -SUJETS.donnees.cout(p));
      const a = p.responsables?.membres.find((m) => m.pole === 'analyste'); if (a) a.competence = Math.min(10, a.competence + 2);
      const r = p.responsables?.membres.find((m) => m.pole === 'recruteur'); if (r) r.competence = Math.min(10, r.competence + 1);
      const c = acquerir(p, 'cellule', 'Créer une cellule d’analyse de données');
      return `${c.gens!.map((g) => g.nom).join(', ')} s’installent dans la salle d’analyse. Allez les voir : ils attendent une mission (Club › Direction).`;
    },
    ouvre: 'cellule',
  },
  places: {
    titre: () => 'Augmenter le prix des places', texte: 'Deux euros de plus par billet. La direction financière a fait ses calculs ; les supporters feront les leurs.',
    cout: () => 0, possible: (p) => assurerVie(p).prixEntree + 2 <= ECHELLE[niveau(p)]!.entree * 1.35,
    avis: { prudent: 1, traditionnel: -1, ambitieux: 1, jeunes: -1 }, porteur: ['prudent', 'ambitieux'],
    appliquer: (p) => {
      const v = assurerVie(p); v.prixEntree += 2;
      if (p.supporters) p.supporters.humeur = clamp(p.supporters.humeur - 6);
      return `La place passe à ${v.prixEntree} €. La tribune debout prépare une banderole.`;
    },
  },
  centre: {
    titre: () => 'Investir dans le centre de formation', texte: 'De nouveaux terrains et deux entraîneurs de plus pour les jeunes. Rien à montrer avant trois ans, disent les pressés.',
    cout: (p) => enMilliers(p, 380), possible: (p) => assurerJeunes(p).equipes.length > 0 && !aDeja(p, 'centre') && supporteCharge(p, 'centre'),
    avis: { jeunes: 1, prudent: -1, ambitieux: 0, traditionnel: 1 }, porteur: ['jeunes'],
    appliquer: (p) => {
      mouvement(p, 'jeunes', -SUJETS.centre.cout(p));
      for (const e of assurerJeunes(p).equipes) e.qualite = Math.min(100, e.qualite + 8);
      acquerir(p, 'centre', 'Investir dans le centre de formation');
      return 'Deux terrains de plus et deux nouveaux entraîneurs : les jeunes progresseront un peu chaque mois. Rendez-vous dans quelques saisons.';
    },
    ouvre: 'centre',
  },
  fondation: {
    titre: () => 'Doubler le budget de la fondation', texte: 'Écoles, hôpitaux, quartiers : la fondation ne gagne pas de matchs, mais elle remplit le stade de demain.',
    cout: (p) => enMilliers(p, 110), possible: (p) => supporteCharge(p, 'fondation'),
    avis: { traditionnel: 1, jeunes: 1, prudent: -1 }, porteur: ['traditionnel', 'jeunes'],
    appliquer: (p) => {
      mouvement(p, 'événements', -SUJETS.fondation.cout(p));
      const v = assurerVie(p); v.commune.relation = clamp(v.commune.relation + 6);
      if (p.supporters) p.supporters.humeur = clamp(p.supporters.humeur + 3);
      acquerir(p, 'fondation', 'Doubler le budget de la fondation');
      return 'La fondation engage deux personnes : elle sortira toutes les semaines, et la ville le voit déjà.';
    },
    ouvre: 'fondation',
  },
  loges: {
    titre: () => 'Refaire les salons des partenaires', texte: 'La moquette date d’un autre siècle. Les partenaires comparent avec les clubs voisins.',
    cout: (p) => enMilliers(p, 220), possible: (p) => !aDeja(p, 'salons'),
    avis: { ambitieux: 1, prudent: 0, traditionnel: -1 }, porteur: ['ambitieux', 'prudent'],
    appliquer: (p) => {
      mouvement(p, 'travaux', -SUJETS.loges.cout(p));
      for (const s of [...assurerVie(p).sponsors].filter((x) => !x.part).sort((a, b) => b.montant - a.montant).slice(0, 5)) s.fidele = true;
      acquerir(p, 'salons', 'Refaire les salons des partenaires');
      return 'Salons refaits : les cinq plus gros partenaires promettent de renouveler, et les tables se louent chaque mois.';
    },
    ouvre: 'salons',
  },
};

/** Un projet devient un sujet de comité comme un autre. */
const sujetDuProjet = (id: ProjetId): Sujet => {
  const x = PROJETS[id];
  return { titre: () => x.titre, texte: x.texte, cout: (p) => coutProjet(p, id), possible: (p) => projetPossible(p, id), avis: x.avis, porteur: x.porteur, appliquer: (p) => ouvrirProjet(p, id), ouvre: id };
};
const SUJETS: Record<Exclude<SujetId, 'defiance'>, Sujet> = { ...SUJETS_FIXES, ...Object.fromEntries((Object.keys(PROJETS) as ProjetId[]).map((id) => [id, sujetDuProjet(id)])) as unknown as Record<ProjetId, Sujet> };

/** Ce dont débat le conseil d'administration d'un club professionnel ; les autres sujets sont ceux d'un petit club. */
const SUJETS_PRO = new Set<string>(['entraineur', 'economies', 'primes', 'stageHiver', 'donnees', 'places', 'centre', 'fondation', 'loges', ...(Object.keys(PROJETS) as ProjetId[]).filter((id) => PROJETS[id].pro)]);
const SEULEMENT_PRO = new Set<string>(['stageHiver', 'donnees', 'places', 'centre', 'fondation', 'loges', ...(Object.keys(PROJETS) as ProjetId[]).filter((id) => PROJETS[id].pro)]);
const sujetPossible = (p: Partie, id: keyof typeof SUJETS) => (enPro(p) ? SUJETS_PRO.has(id) : !SEULEMENT_PRO.has(id)) && SUJETS[id].possible(p);

function prochaineCategorie(p: Partie) {
  const j = assurerJeunes(p);
  return CATEGORIES.find((cat) => !j.equipes.some((e) => e.cat === cat));
}

export function titreSujet(p: Partie, s: SujetId): string {
  return s === 'defiance' ? 'Motion de défiance contre le président' : SUJETS[s].titre(p);
}

/** Réunion ordinaire : premier lundi de septembre, novembre, janvier, mars et mai. */
export function jourDeReunion(date: string): boolean {
  const m = Number(date.slice(5, 7));
  return weekday(date) === 1 && Number(date.slice(8, 10)) <= 7 && [9, 11, 1, 3, 5].includes(m);
}

/** Délai laissé au président pour donner son avis avant que le comité vote sans lui. */
export const DELAI_REUNION = 10;

function rngOf(p: Partie, tag: string): Rng {
  return Rng.fromSeed(`comite:${p.seed}:${tag}:${p.date}`);
}

/** Défiance possible ? Jamais en bac à sable ni pendant la première saison. */
function defiancePossible(p: Partie): boolean {
  return !p.bacASable && saisonsAuClub(p).length > 0 && assurerVie(p).comite.confiance < 15
    && !(p.comite?.decisions ?? []).some((d) => d.sujet === 'defiance' && d.date > addDays(p.date, -75));
}

/** Chaque jour : réunion mensuelle, assemblée générale en juin, réunion oubliée. Renvoie vrai si une réunion s'ouvre. */
export function comiteJour(p: Partie): boolean {
  const c = assurerComite(p);
  if (c.fin) return false;
  // Une réunion laissée sans réponse : le comité vote sans le président.
  if (c.reunion && c.reunion.date < addDays(p.date, -(c.reunion.urgente ? 3 : DELAI_REUNION))) {
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le comité s’est réuni sans vous et a voté seul.' });
    assurerVie(p).comite.confiance = clamp(assurerVie(p).comite.confiance - 3);
    voter(p, true);
  }
  // Pas d'objectif choisi au premier match : on garde la proposition.
  if (c.negociation && Number(p.date.slice(5, 7)) >= 9) c.negociation = null;
  if (c.stage === p.pyramid.year && p.date === `${p.pyramid.year + 1}-01-10`) {
    delete c.stage;
    for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.form = Math.min(5, j.form + 0.8); }
    const ve = assurerVestiaire(p); ve.ambiance = clamp(ve.ambiance + 5);
    acquerir(p, 'stageSoleil', 'Partir en stage au soleil pendant la trêve');
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Retour du stage au soleil : le groupe est affûté et soudé.' });
  }
  if (weekday(p.date) === 1) payerAttente(p, c);
  if (jourMiSaison(p.date)) pointMiSaison(p, c);
  if (c.miSaison && addDays(c.miSaison.date, DELAI_MI_SAISON) < p.date) {
    p.nouvelles.push({ date: p.date, type: 'club', texte: 'Sans réponse de votre part au point de mi-saison, le comité garde l’objectif et s’agace.' });
    delete c.miSaison;
    assurerVie(p).comite.confiance = clamp(assurerVie(p).comite.confiance - 4);
  }
  if (p.date === `${p.pyramid.year + 1}-06-12`) { assembleeGenerale(p); return true; }
  if (c.reunion || weekday(p.date) !== 1) return false;
  const derniere = c.decisions.at(-1)?.date ?? '0000-00-00';
  const urgence = urgenceDuMoment(p, derniere);
  if (!jourDeReunion(p.date) && !urgence) return false;
  const rng = rngOf(p, 'reunion');
  const points: Point[] = [];
  if (defiancePossible(p)) {
    const porteur = [...c.administrateurs].sort((a, b) => a.satisfaction - b.satisfaction)[0]!;
    points.push({ sujet: 'defiance', titre: titreSujet(p, 'defiance'), texte: `${porteur.nom} estime que le club va droit dans le mur et demande un vote.`, porteur: porteur.id, cout: 0 });
  }
  // Un même sujet ne revient pas avant quatre mois, sauf si son porteur le remet sur la table.
  const recents = new Set(c.decisions.filter((d) => d.date >= addDays(p.date, -120)).map((d) => d.sujet ?? d.titre));
  const choisis: (keyof typeof SUJETS)[] = [];
  if (urgence && urgence !== 'defiance') choisis.push(urgence);
  for (const r of c.reportes ?? []) {
    if (choisis.length >= 1 || r.sujet === 'defiance' || r.date > addDays(p.date, -60)) continue;
    const id = r.sujet as keyof typeof SUJETS;
    if (sujetPossible(p, id) && c.administrateurs.some((m) => m.id === r.porteur)) choisis.push(id);
  }
  c.reportes = (c.reportes ?? []).filter((r) => !choisis.includes(r.sujet as keyof typeof SUJETS) && r.date > addDays(p.date, -300));
  const nb = urgence ? choisis.length : 3;
  for (const id of rng.shuffle(Object.keys(SUJETS) as (keyof typeof SUJETS)[])) {
    if (choisis.length >= nb) break;
    // Les projets ont leur propre place, plus bas : ils ne prennent jamais celle de la vie du club.
    if (id in PROJETS) continue;
    if (c.attente?.some((x) => x.sujet === id)) continue;
    if (!choisis.includes(id) && sujetPossible(p, id) && !recents.has(id) && id !== 'entraineur' && id !== 'economies') choisis.push(id);
  }
  // Un projet en plus à chaque réunion ordinaire, deux quand l'ordre du jour est court. Ce qui attend la caisse ne se revote pas.
  if (!urgence) {
    const place = choisis.length + (choisis.length < 3 ? 2 : 1);
    for (const id of Rng.fromSeed(`projets:${p.seed}:${p.date}`).shuffle(Object.keys(PROJETS) as ProjetId[])) {
      if (choisis.length >= place) break;
      if (!choisis.includes(id) && !c.attente?.some((x) => x.sujet === id) && !recents.has(id) && sujetPossible(p, id)) choisis.push(id);
    }
  }
  for (const id of choisis) {
    const s = SUJETS[id];
    const rep = (c.reportes ?? []).find((r) => r.sujet === id);
    const porteur = c.administrateurs.find((m) => m.id === rep?.porteur) ?? c.administrateurs.find((m) => s.porteur.includes(m.caractere)) ?? rng.pick(c.administrateurs);
    points.push({ sujet: id, titre: s.titre(p), texte: s.texte, porteur: porteur.id, cout: s.cout(p) });
  }
  if (!points.length) return false;
  const urgente = !!urgence || points.some((x) => x.sujet === 'defiance');
  c.reunion = { date: p.date, points, ...(urgente ? { urgente: true } : {}) };
  p.nouvelles.push({ date: p.date, type: 'club', texte: urgente ? `Réunion extraordinaire du comité : ${points[0]!.titre.toLowerCase()}.` : `Réunion du comité : ${points.length} point${points.length > 1 ? 's' : ''} à l’ordre du jour. Vous avez ${DELAI_REUNION} jours pour donner votre avis.` });
  // Seule une réunion extraordinaire arrête le temps ; l'ordinaire attend sur l'accueil.
  return urgente;
}

/** Une décision votée se fait dès que la caisse le permet, sans repasser par un vote. */
function payerAttente(p: Partie, c: Comite): void {
  for (const x of [...(c.attente ?? [])]) {
    if (x.sujet === 'defiance') continue;
    const s = SUJETS[x.sujet], oublier = () => { c.attente = c.attente!.filter((q) => q !== x); };
    const d = c.decisions.find((q) => q.sujet === x.sujet && q.date === x.date);
    // Plus d'un an sans pouvoir payer, ou un projet déjà fait autrement : on n'en parle plus.
    if (addDays(x.date, 400) < p.date || (s.ouvre && aDeja(p, s.ouvre))) { oublier(); if (d) delete d.attend; continue; }
    if (!peutPayer(p, s.cout(p) * 1.2) || !s.possible(p)) continue;
    oublier();
    const effet = s.appliquer(p);
    if (d) { delete d.attend; if (s.ouvre) d.ouvre = s.ouvre; }
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Comité · ${s.titre(p)} : la caisse le permet, c’est fait. ${effet}` });
    return;
  }
}

/** Ce qu'un point de l'ordre du jour ouvrirait au club s'il est adopté. */
export const ouvertPar = (s: SujetId): IdAcquis | undefined => (s === 'defiance' ? undefined : SUJETS[s].ouvre);

/** Une urgence justifie une réunion extraordinaire (au plus une par mois). */
function urgenceDuMoment(p: Partie, derniere: string): keyof typeof SUJETS | 'defiance' | null {
  if (derniere > addDays(p.date, -30)) return null;
  if (defiancePossible(p)) return 'defiance';
  assurerEncadrement(p);
  if (SUJETS.entraineur.possible(p)) return 'entraineur';
  if (SUJETS.economies.possible(p) && assurerVie(p).caisse < -ECHELLE[niveau(p)]!.caisse * 0.2) return 'economies';
  return null;
}

/** Penchant de chaque administrateur sur un point, avant le vote : de quoi faire son pointage. */
export function pointage(p: Partie, index: number): { id: string; nom: string; proba: number; raison: string }[] {
  const c = assurerComite(p);
  const pt = c.reunion?.points[index];
  if (!pt) return [];
  return c.administrateurs.map((m) => {
    const proba = probaPour(p, m, pt, false);
    let raison = CARACTERES[m.caractere].toLowerCase();
    if (pt.porteur === m.id) raison = 'porte ce point';
    else if (pt.cout > 0 && !peutPayer(p, pt.cout)) raison = 'la caisse ne suit pas';
    else if (pt.position && m.satisfaction >= 55) raison = 'vous fait confiance';
    else if (pt.position && m.satisfaction < 35) raison = 'mécontent de vous';
    return { id: m.id, nom: m.nom, proba, raison };
  });
}

export function prendrePosition(p: Partie, index: number, position: PositionVote): void {
  const r = p.comite?.reunion;
  const pt = r?.points[index];
  if (!pt || pt.sujet === 'defiance') return;
  pt.position = position;
}

/** Motions déjà rejetées depuis un an : à chaque fois, un peu moins d'administrateurs vous soutiennent. */
function motionsRejetees(p: Partie): number {
  return (p.comite?.decisions ?? []).filter((d) => d.sujet === 'defiance' && !d.adopte && d.date > addDays(p.date, -365)).length;
}

/** Probabilité qu'un administrateur vote pour. */
function probaPour(p: Partie, m: Administrateur, pt: Point, absent: boolean): number {
  const conf = assurerVie(p).comite.confiance;
  if (pt.sujet === 'defiance') return clamp((60 - m.satisfaction) / 60 + (15 - conf) / 30 + 0.12 * motionsRejetees(p), 0.05, 0.95);
  const s = SUJETS[pt.sujet];
  let penchant = (s.avis[m.caractere] ?? 0) * 0.35 + (pt.porteur === m.id ? 0.4 : 0) - 0.05;
  if (pt.cout > 0 && !peutPayer(p, pt.cout)) penchant -= 0.6;
  // Un administrateur satisfait suit volontiers le président.
  if (!absent && pt.position) penchant += (pt.position === 'pour' ? 1 : -1) * clamp((m.satisfaction - 35) / 60, 0, 0.8) * (0.6 + conf / 250);
  return clamp(0.5 + penchant, 0.05, 0.95);
}

/** Vote de chaque administrateur sur un point. */
function voix(p: Partie, m: Administrateur, pt: Point, absent: boolean): PositionVote {
  const rng = Rng.fromSeed(`vote:${p.seed}:${p.date}:${pt.sujet}:${m.id}`);
  return rng.chance(probaPour(p, m, pt, absent)) ? 'pour' : 'contre';
}

/** Fin de la présidence dans ce club : le président cherche un autre club. */
export function finirMandat(p: Partie, texte: string, raison: string): void {
  const c = assurerComite(p);
  c.fin = { date: p.date, texte };
  c.reunion = null;
  p.nouvelles.push({ date: p.date, type: 'club', texte });
  const k = assurerCarriere(p);
  k.reputation = clamp(k.reputation - 12);
  const mandat = k.mandats.at(-1);
  if (mandat && !mandat.fin) { mandat.fin = p.date; mandat.raison = raison; }
  genererOffres(p, 'depart');
}

/** Passer au vote (ou vote sans le président). Renvoie le compte rendu. */
export function voter(p: Partie, absent = false): string[] {
  const c = assurerComite(p);
  const v = assurerVie(p);
  const r = c.reunion;
  if (!r) return [];
  const lignes: string[] = [];
  for (const pt of r.points) {
    // Sans le président, le comité règle la vie du club ; il ne lance pas un projet qui engage pour des mois.
    if (absent && pt.sujet in PROJETS) { lignes.push(`${pt.titre} : on vous attend pour en parler.`); continue; }
    const votes = c.administrateurs.map((m) => ({ m, v: voix(p, m, pt, absent) }));
    let pour = votes.filter((x) => x.v === 'pour').length;
    let contre = votes.length - pour;
    const pres: PositionVote | 'absent' = pt.sujet === 'defiance' ? 'contre' : absent || !pt.position ? 'absent' : pt.position;
    // Le président vote aussi ; en cas d'égalité, sa voix l'emporte (statuts habituels).
    if (pres === 'pour') pour++;
    if (pres === 'contre') contre++;
    const adopte = pour > contre || (pour === contre && pres === 'pour');
    c.decisions.push({ date: p.date, sujet: pt.sujet, titre: pt.titre, adopte, pour, contre, president: pres });
    if (pt.sujet !== 'defiance') for (const x of votes) x.m.satisfaction = clamp(x.m.satisfaction + ((x.v === 'pour') === adopte ? 3 : -3));
    const porteur = c.administrateurs.find((m) => m.id === pt.porteur);
    if (porteur && !adopte && pt.sujet !== 'defiance') {
      porteur.satisfaction = clamp(porteur.satisfaction - 6);
      // Le porteur reviendra à la charge… ou claque la porte s'il n'en peut plus.
      if (porteur.satisfaction < 15 && c.administrateurs.length > 3) {
        c.administrateurs = c.administrateurs.filter((m) => m !== porteur);
        const arrivee = nouvelAdmin(p, c, rngOf(p, `dem:${porteur.id}`), porteur.fonction);
        c.administrateurs.push(arrivee);
        lignes.push(`${porteur.nom} démissionne du conseil, lassé d’être désavoué. ${arrivee.nom} le remplace (${arrivee.fonction}).`);
      } else if (pt.sujet !== 'entraineur' && pt.sujet !== 'economies') {
        (c.reportes ??= []).push({ sujet: pt.sujet, porteur: porteur.id, date: p.date });
      }
    }
    if (pt.sujet === 'defiance') {
      if (adopte) {
        const texte = `Le comité a voté la défiance (${pour} voix contre ${contre}). Un administrateur assure l’intérim de la présidence.`;
        finirMandat(p, texte, 'défiance du comité');
        lignes.push(texte);
        return lignes;
      }
      v.comite.confiance = clamp(v.comite.confiance + 6);
      lignes.push(`Motion de défiance rejetée (${pour} pour, ${contre} contre). Vous restez président, mais sous surveillance.`);
      continue;
    }
    if (pres !== 'absent') v.comite.confiance = clamp(v.comite.confiance + ((pres === 'pour') === adopte ? 1.5 : -3 * (1 - 0.08 * competence(p, 'communication'))));
    // Une dépense votée que la caisse ne peut pas payer attend des jours meilleurs.
    const reporte = adopte && pt.cout > 0 && !peutPayer(p, pt.cout);
    const decision = c.decisions.at(-1)!;
    if (reporte && !absent) { decision.attend = true; (c.attente ??= []).push({ sujet: pt.sujet, date: p.date }); }
    const effet = reporte ? `La caisse ne peut pas payer ${pt.cout.toLocaleString('fr-BE')} € : ${absent ? 'on n’en parle plus pour l’instant' : 'le projet se fera dès qu’elle le permettra'}.` : adopte ? SUJETS[pt.sujet].appliquer(p) : '';
    if (adopte && !reporte && SUJETS[pt.sujet].ouvre) decision.ouvre = SUJETS[pt.sujet].ouvre!;
    lignes.push(`${pt.titre} : ${adopte ? 'adopté' : 'rejeté'} (${pour} pour, ${contre} contre).${effet ? ` ${effet}` : ''}`);
  }
  c.reunion = null;
  for (const l of lignes) p.nouvelles.push({ date: p.date, type: 'club', texte: `Comité · ${l}` });
  return lignes;
}

/* ---------- Assemblée générale ---------- */

function assembleeGenerale(p: Partie): void {
  const c = assurerComite(p);
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  const rng = rngOf(p, 'ag');
  const lignes: string[] = [];
  const total = resultatSaison(v);
  const economieManquee = !p.bacASable && (c.economie !== undefined ? total < c.economie : c.ambition === 'prudent' && total < 0);
  if (p.bacASable || total >= -e.caisse * 0.25) {
    lignes.push(`Comptes de la saison approuvés (${total >= 0 ? 'bénéfice' : 'perte'} de ${Math.abs(Math.round(total)).toLocaleString('fr-BE')} €).`);
  } else {
    v.comite.confiance = clamp(v.comite.confiance - 10);
    lignes.push(`Comptes approuvés après un débat houleux : ${Math.abs(Math.round(total)).toLocaleString('fr-BE')} € de perte.`);
  }
  if (economieManquee) { v.comite.confiance = clamp(v.comite.confiance - 5); lignes.push(c.economie !== undefined ? `Le bénéfice promis (${c.economie.toLocaleString('fr-BE')} €) n’y est pas.` : 'Les économies promises au comité n’ont pas été faites.'); }
  else if (c.economie !== undefined) { v.comite.confiance = clamp(v.comite.confiance + 5); lignes.push(`Le bénéfice promis (${c.economie.toLocaleString('fr-BE')} €) est au rendez-vous.`); }
  // Un administrateur mécontent ou usé s'en va ; un membre rejoint le conseil.
  const partant = [...c.administrateurs].sort((a, b) => a.satisfaction - b.satisfaction)[0];
  if (partant && (partant.satisfaction < 40 || rng.chance(0.25))) {
    c.administrateurs = c.administrateurs.filter((m) => m !== partant);
    const arrivee = nouvelAdmin(p, c, rng, partant.fonction);
    c.administrateurs.push(arrivee);
    lignes.push(`${partant.nom} quitte le conseil (${partant.fonction}). ${arrivee.nom} est élu${arrivee.caractere === 'ambitieux' ? ' et veut voir le club monter' : ''}.`);
  } else {
    lignes.push('Le conseil d’administration est reconduit.');
  }
  for (const m of c.administrateurs) m.satisfaction = clamp(m.satisfaction * 0.8 + 12);
  // La défiance peut aussi venir de l'assemblée.
  if (defiancePossible(p)) {
    const porteur = [...c.administrateurs].sort((a, b) => a.satisfaction - b.satisfaction)[0]!;
    c.reunion = { date: p.date, assemblee: true, points: [{ sujet: 'defiance', titre: titreSujet(p, 'defiance'), texte: 'Des membres de l’assemblée demandent un vote sur la présidence.', porteur: porteur.id, cout: 0 }] };
    lignes.push('Une motion de défiance est déposée.');
  }
  c.assemblee = { date: p.date, lignes };
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Assemblée générale : ${lignes.join(' ')}` });
}
