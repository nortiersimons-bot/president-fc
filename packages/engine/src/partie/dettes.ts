/**
 * Dettes du club : comment on sort du rouge (prêt, appel aux membres, étalement) et ce qui arrive quand on y reste
 * (lettres des créanciers, interdiction de recruter, retrait de points, tribunal). Jamais en bac à sable.
 *
 * À l'inverse, un club très riche voit ses dépenses suivre : tout le monde sait que la caisse est pleine.
 */
import { Rng } from '../rng.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { finirMandat } from './comite.ts';
import { saisonsAuClub } from './carriere.ts';
import { assurerVie, debutDeMois, ECHELLE, mouvement, niveau, type Resultat } from './vie.ts';

export interface Dettes {
  /** Premier jour dans le rouge (absent si la caisse est positive). */
  depuis?: string;
  /** 0 rien, 1 lettres, 2 interdiction de recruter, 3 points retirés. */
  etape: 0 | 1 | 2 | 3;
  /** Prêt en cours ; `interet` : part d'intérêts de chaque mensualité. */
  emprunt?: { reste: number; mensualite: number; interet?: number; montant?: number; annees?: number };
  /** Saison du dernier emprunt, du dernier appel aux membres, du dernier étalement et du dernier retrait de points. */
  saisonEmprunt?: number;
  saisonAppel?: number;
  saisonPlan?: number;
  saisonRetrait?: number;
  /** Les créanciers patientent jusqu'à cette date. */
  planJusqua?: string;
}

/** Jours dans le rouge avant chaque étape. */
export const DELAIS_DETTES = { lettre: 30, interdiction: 90, retrait: 180, tribunal: 330 } as const;
const DUREE_PLAN = 120;
const INTERET_MENSUEL = 0.007;

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const eur = (x: number) => `${Math.round(x).toLocaleString('fr-BE')} €`;
const arrondi = (x: number) => { const pas = x >= 100_000 ? 10_000 : x >= 10_000 ? 500 : 50; return Math.round(x / pas) * pas; };
const jours = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function assurerDettes(p: Partie): Dettes {
  p.dettes ??= { etape: 0 };
  return p.dettes;
}

function nouvelle(p: Partie, texte: string): void {
  p.nouvelles.push({ date: p.date, type: 'club', texte });
}

export const INTERDIT = 'Le club est interdit de recrutement tant que ses dettes ne sont pas payées.';

/** Le club n'a plus le droit d'enregistrer de nouveaux joueurs. */
export function interditDeRecruter(p: Partie): boolean {
  return !p.bacASable && (p.dettes?.etape ?? 0) >= 2;
}

/** Jours dans le rouge, sans compter le délai accordé par les créanciers. */
export function joursDansLeRouge(p: Partie): number {
  return p.dettes?.depuis ? Math.max(0, jours(p.dettes.depuis, p.date)) : 0;
}

/** Dette à partir de laquelle chaque sanction tombe, en part de la caisse normale du niveau. */
const SEUILS_DETTES = { interdiction: 0.1, retrait: 0.4, tribunal: 1 } as const;

/** Ce qui menace vraiment le club, avec sa dette actuelle, s'il ne remonte pas (pour l'écran Caisse). */
export function prochaineSanction(p: Partie): { texte: string; dans: number } | null {
  const d = p.dettes;
  if (p.bacASable || !d?.depuis) return null;
  const j = joursDansLeRouge(p);
  const part = -assurerVie(p).caisse / ECHELLE[niveau(p)]!.caisse;
  const reste = (n: number) => Math.max(1, n - j, d.planJusqua && d.planJusqua > p.date ? jours(p.date, d.planJusqua) : 0);
  if (d.etape < 1) return { texte: 'les fournisseurs réclament leur dû', dans: reste(DELAIS_DETTES.lettre) };
  if (d.etape < 2 && part > SEUILS_DETTES.interdiction) return { texte: 'interdiction de recruter', dans: reste(DELAIS_DETTES.interdiction) };
  if (d.etape < 3 && niveau(p) >= 3 && part > SEUILS_DETTES.retrait && d.saisonRetrait !== p.pyramid.year && enChampionnat(p)) return { texte: 'retrait de 3 points', dans: reste(DELAIS_DETTES.retrait) };
  if (part > SEUILS_DETTES.tribunal && saisonsAuClub(p).length > 0) return { texte: 'le tribunal vous retire la gestion du club', dans: reste(DELAIS_DETTES.tribunal) };
  return null;
}

/* ---------- Sortir du rouge ---------- */

export function montantEmprunt(p: Partie): number {
  return arrondi(ECHELLE[niveau(p)]!.caisse * 0.6);
}

export function preteur(p: Partie): string {
  return niveau(p) >= 3 && p.buvette?.brasseur ? 'le brasseur' : 'la banque';
}

/** Intérêts de tout le prêt, selon la durée : 8 % sur un an, 26 % sur cinq. */
export function interetsPret(annees: number): number {
  return 0.035 + 0.045 * annees;
}

export const DUREES_PRET = [1, 2, 3, 4, 5] as const;

/** Trois montants pour investir, quand les comptes sont sains. */
export function montantsPret(p: Partie): number[] {
  const c = ECHELLE[niveau(p)]!.caisse;
  return [0.6, 1.5, 3].map((k) => arrondi(c * k));
}

export function mensualitePret(montant: number, annees: number): number {
  return Math.ceil((montant * (1 + interetsPret(annees))) / (12 * annees));
}

/** Ce que le club encaisse en une saison, aux yeux de la banque : la dernière saison, sinon le train de vie du niveau. */
function recettesAnnuelles(p: Partie): number {
  const b = assurerVie(p).bilans.at(-1)?.detail;
  const passees = b ? Object.entries(b).reduce((a, [c, x]) => a + (c !== 'emprunts' && x > 0 ? x : 0), 0) : 0;
  return Math.max(passees, ECHELLE[niveau(p)]!.fixes * 1.2);
}

/** La raison pour laquelle la banque dit non (null si elle suit). */
export function refusPret(p: Partie, montant: number, annees: number): string | null {
  const d = assurerDettes(p);
  if (p.bacASable) return 'L’argent ne manque pas ici.';
  if (d.emprunt) return 'Remboursez d’abord le prêt en cours.';
  if (d.saisonEmprunt === p.pyramid.year) return 'Un seul prêt par saison.';
  if (assurerVie(p).caisse < 0) return 'La banque ne prête pas pour investir à un club dans le rouge.';
  if (mensualitePret(montant, annees) * 12 > recettesAnnuelles(p) * 0.15) return 'Trop lourd pour vos recettes : allongez la durée ou demandez moins.';
  return null;
}

function accorder(p: Partie, qui: string, montant: number, annees: number): Resultat {
  const d = assurerDettes(p);
  const mois = 12 * annees;
  const mensualite = mensualitePret(montant, annees);
  const total = Math.round(montant * (1 + interetsPret(annees)));
  d.saisonEmprunt = p.pyramid.year;
  d.emprunt = { reste: total, mensualite, interet: (total - montant) / mois, montant, annees };
  mouvement(p, 'emprunts', montant);
  const duree = annees === 1 ? 'un an' : `${annees} ans`;
  nouvelle(p, `${qui[0]!.toUpperCase()}${qui.slice(1)} prête ${eur(montant)} au club, à rembourser en ${duree}.`);
  return { ok: true, texte: `${eur(montant)} reçus. Le club remboursera ${eur(mensualite)} par mois pendant ${duree}.` };
}

/** Prêt de dépannage, remboursé en douze mois. Un seul prêt à la fois. */
export function emprunterArgent(p: Partie): Resultat {
  const d = assurerDettes(p);
  if (p.bacASable) return { ok: false, texte: 'L’argent ne manque pas ici.' };
  if (d.emprunt) return { ok: false, texte: 'Remboursez d’abord le prêt en cours.' };
  if (d.saisonEmprunt === p.pyramid.year) return { ok: false, texte: 'Un seul prêt par saison.' };
  return accorder(p, preteur(p), montantEmprunt(p), 1);
}

/** Emprunter pour un projet : un des trois montants, sur un à cinq ans. */
export function emprunterPourInvestir(p: Partie, montant: number, annees: number): Resultat {
  if (!montantsPret(p).includes(montant) || !(DUREES_PRET as readonly number[]).includes(annees)) return { ok: false, texte: 'La banque ne propose pas ce prêt.' };
  const refus = refusPret(p, montant, annees);
  return refus ? { ok: false, texte: refus } : accorder(p, 'la banque', montant, annees);
}

/** Soirée de soutien et appel aux dons : une fois par saison, et le résultat dépend de l'humeur des supporters. */
export function appelAuxMembres(p: Partie): Resultat {
  const d = assurerDettes(p);
  const v = assurerVie(p);
  if (p.bacASable || v.caisse >= 0) return { ok: false, texte: 'Les membres n’aident que si le club est dans le rouge.' };
  if (d.saisonAppel === p.pyramid.year) return { ok: false, texte: 'Les membres ont déjà donné cette saison.' };
  d.saisonAppel = p.pyramid.year;
  const humeur = p.supporters?.humeur ?? 50;
  const rng = Rng.fromSeed(`appel-dons:${p.seed}:${p.date}`);
  const base = ECHELLE[niveau(p)]!.caisse * (niveau(p) <= 2 ? 0.08 : 0.45);
  const montant = Math.max(50, arrondi(base * (0.4 + humeur / 100) * (0.8 + rng.next() * 0.4)));
  mouvement(p, 'événements', montant);
  if (p.supporters) p.supporters.humeur = clamp(humeur - 3);
  nouvelle(p, `Soirée de soutien : les membres et supporters réunissent ${eur(montant)} pour le club.`);
  return { ok: true, texte: `La soirée de soutien rapporte ${eur(montant)}.` };
}

/** Étaler les dettes : quatre mois de répit, frais réduits, vestiaire mécontent. Une fois par saison. */
export function etalerDettes(p: Partie): Resultat {
  const d = assurerDettes(p);
  const v = assurerVie(p);
  if (p.bacASable || v.caisse >= 0) return { ok: false, texte: 'Il n’y a pas de dette à étaler.' };
  if (d.saisonPlan === p.pyramid.year) return { ok: false, texte: 'Les créanciers ont déjà accordé un délai cette saison.' };
  d.saisonPlan = p.pyramid.year;
  d.planJusqua = addDays(p.date, DUREE_PLAN);
  for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale - 4); }
  v.comite.confiance = clamp(v.comite.confiance + 5);
  nouvelle(p, 'Plan de redressement signé : les créanciers patientent quatre mois et le club réduit ses frais.');
  return { ok: true, texte: 'Les créanciers patientent quatre mois. Les frais fixes baissent de 15 % pendant ce temps, et le vestiaire râle.' };
}

/** Part des frais fixes payée (réduits pendant un plan de redressement). */
export function facteurPlan(p: Partie): number {
  return p.dettes?.planJusqua && p.dettes.planJusqua > p.date ? 0.85 : 1;
}

/* ---------- Club riche ---------- */

/** Au-delà de cette somme, les dépenses se mettent à suivre la caisse. */
export function seuilAisance(p: Partie): number {
  return ECHELLE[niveau(p)]!.caisse * (niveau(p) <= 2 ? 2.5 : 4);
}

/** De 0 (caisse normale) à 1 (caisse très pleine) : les joueurs et leurs agents le savent. */
export function aisance(p: Partie): number {
  if (p.bacASable || !p.vie) return 0;
  return clamp(p.vie.caisse / seuilAisance(p) - 1, 0, 1);
}

/* ---------- Chaque jour ---------- */

export function dettesJour(p: Partie): void {
  if (p.bacASable || p.comite?.fin) return;
  const v = assurerVie(p);
  const e = ECHELLE[niveau(p)]!;
  const d = assurerDettes(p);
  const premier = debutDeMois(p.date);
  if (d.emprunt && premier) {
    const x = Math.min(d.emprunt.reste, d.emprunt.mensualite);
    // Les intérêts sont une vraie dépense ; rendre l'argent prêté n'en est pas une.
    const interet = Math.min(x, Math.round(d.emprunt.interet ?? 0));
    if (interet) mouvement(p, 'frais fixes', -interet);
    mouvement(p, 'emprunts', interet - x);
    d.emprunt.reste -= x;
    if (d.emprunt.reste <= 0) { delete d.emprunt; nouvelle(p, 'Le prêt est entièrement remboursé.'); }
  }
  const surplus = v.caisse - seuilAisance(p);
  if (premier && surplus > 0) mouvement(p, 'train de vie', -(surplus * 0.3) / 12);

  if (v.caisse >= 0) {
    if (d.etape >= 2) nouvelle(p, 'Les dettes sont payées : l’interdiction de recruter est levée.');
    d.etape = 0;
    delete d.depuis;
    return;
  }
  d.depuis ??= p.date;
  const j = joursDansLeRouge(p);
  if (premier && j >= 30) mouvement(p, 'frais fixes', v.caisse * INTERET_MENSUEL);
  if (weekday(p.date) === 1 && j >= 30) for (const m of p.comite?.administrateurs ?? []) m.satisfaction = clamp(m.satisfaction - 0.6);
  if (d.planJusqua && d.planJusqua > p.date) return;
  const dette = -v.caisse;
  if (d.etape < 1 && j >= DELAIS_DETTES.lettre) {
    d.etape = 1;
    v.comite.confiance = clamp(v.comite.confiance - 4);
    nouvelle(p, 'Les fournisseurs envoient des mises en demeure. Remettez la caisse à flot, sinon la fédération s’en mêlera.');
  } else if (d.etape < 2 && j >= DELAIS_DETTES.interdiction && dette > e.caisse * SEUILS_DETTES.interdiction) {
    d.etape = 2;
    v.comite.confiance = clamp(v.comite.confiance - 6);
    nouvelle(p, 'Dettes impayées : la fédération interdit au club de recruter tant que la caisse est dans le rouge.');
  } else if (d.etape < 3 && niveau(p) >= 3 && j >= DELAIS_DETTES.retrait && dette > e.caisse * SEUILS_DETTES.retrait && d.saisonRetrait !== p.pyramid.year && enChampionnat(p)) {
    d.etape = 3;
    d.saisonRetrait = p.pyramid.year;
    const pen = (p.pyramid.penalites ??= {});
    pen[p.clubId] = (pen[p.clubId] ?? 0) + 3;
    v.comite.confiance = clamp(v.comite.confiance - 10);
    nouvelle(p, 'Dettes toujours impayées : la fédération retire 3 points au club.');
  }
  if (j >= DELAIS_DETTES.tribunal && dette > e.caisse * SEUILS_DETTES.tribunal && saisonsAuClub(p).length > 0) {
    finirMandat(p, `Le tribunal place le club sous administration : ${eur(dette)} de dettes. Un administrateur provisoire vous remplace.`, 'club sous administration');
  }
}

/** Le championnat a commencé et n'est pas fini. */
function enChampionnat(p: Partie): boolean {
  const r = p.pyramid.rounds[p.seriesId] ?? [];
  return r.length > 0 && r[0]!.date <= p.date && r.at(-1)!.date > p.date;
}
