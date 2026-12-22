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
import { assurerVie, ECHELLE, mouvement, niveau, type Resultat } from './vie.ts';

export interface Dettes {
  /** Premier jour dans le rouge (absent si la caisse est positive). */
  depuis?: string;
  /** 0 rien, 1 lettres, 2 interdiction de recruter, 3 points retirés. */
  etape: 0 | 1 | 2 | 3;
  emprunt?: { reste: number; mensualite: number };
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

/** Ce qui menace le club s'il ne remonte pas (pour l'écran Caisse). */
export function prochaineSanction(p: Partie): { texte: string; dans: number } | null {
  const d = p.dettes;
  if (p.bacASable || !d?.depuis) return null;
  const j = joursDansLeRouge(p);
  const reste = (n: number) => Math.max(0, n - j, d.planJusqua && d.planJusqua > p.date ? jours(p.date, d.planJusqua) : 0);
  if (d.etape < 1) return { texte: 'les fournisseurs réclament leur dû', dans: reste(DELAIS_DETTES.lettre) };
  if (d.etape < 2) return { texte: 'interdiction de recruter', dans: reste(DELAIS_DETTES.interdiction) };
  if (d.etape < 3 && niveau(p) >= 3) return { texte: 'retrait de 3 points', dans: reste(DELAIS_DETTES.retrait) };
  return { texte: 'le tribunal vous retire la gestion du club', dans: reste(DELAIS_DETTES.tribunal) };
}

/* ---------- Sortir du rouge ---------- */

export function montantEmprunt(p: Partie): number {
  return arrondi(ECHELLE[niveau(p)]!.caisse * 0.6);
}

export function preteur(p: Partie): string {
  return niveau(p) >= 3 && p.buvette?.brasseur ? 'le brasseur' : 'la banque';
}

/** Prêt remboursé en douze mois. Un seul à la fois. */
export function emprunterArgent(p: Partie): Resultat {
  const d = assurerDettes(p);
  if (p.bacASable) return { ok: false, texte: 'L’argent ne manque pas ici.' };
  if (d.emprunt) return { ok: false, texte: 'Remboursez d’abord le prêt en cours.' };
  if (d.saisonEmprunt === p.pyramid.year) return { ok: false, texte: 'Un seul prêt par saison.' };
  const montant = montantEmprunt(p);
  d.saisonEmprunt = p.pyramid.year;
  d.emprunt = { reste: Math.round(montant * 1.08), mensualite: Math.ceil((montant * 1.08) / 12) };
  mouvement(p, 'emprunts', montant);
  const qui = preteur(p);
  nouvelle(p, `${qui[0]!.toUpperCase()}${qui.slice(1)} prête ${eur(montant)} au club, à rembourser en douze mois.`);
  return { ok: true, texte: `${eur(montant)} reçus. Le club remboursera ${eur(d.emprunt.mensualite)} par mois pendant un an.` };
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
  const premier = p.date.slice(8) === '01';
  if (d.emprunt && premier) {
    const x = Math.min(d.emprunt.reste, d.emprunt.mensualite);
    mouvement(p, 'emprunts', -x);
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
  } else if (d.etape < 2 && j >= DELAIS_DETTES.interdiction && dette > e.caisse * 0.1) {
    d.etape = 2;
    v.comite.confiance = clamp(v.comite.confiance - 6);
    nouvelle(p, 'Dettes impayées : la fédération interdit au club de recruter tant que la caisse est dans le rouge.');
  } else if (d.etape < 3 && niveau(p) >= 3 && j >= DELAIS_DETTES.retrait && dette > e.caisse * 0.4 && d.saisonRetrait !== p.pyramid.year && enChampionnat(p)) {
    d.etape = 3;
    d.saisonRetrait = p.pyramid.year;
    const pen = (p.pyramid.penalites ??= {});
    pen[p.clubId] = (pen[p.clubId] ?? 0) + 3;
    v.comite.confiance = clamp(v.comite.confiance - 10);
    nouvelle(p, 'Dettes toujours impayées : la fédération retire 3 points au club.');
  }
  if (j >= DELAIS_DETTES.tribunal && dette > e.caisse && saisonsAuClub(p).length > 0) {
    finirMandat(p, `Le tribunal place le club sous administration : ${eur(dette)} de dettes. Un administrateur provisoire vous remplace.`, 'club sous administration');
  }
}

/** Le championnat a commencé et n'est pas fini. */
function enChampionnat(p: Partie): boolean {
  const r = p.pyramid.rounds[p.seriesId] ?? [];
  return r.length > 0 && r[0]!.date <= p.date && r.at(-1)!.date > p.date;
}
