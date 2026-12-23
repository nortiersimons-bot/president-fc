/**
 * Football professionnel, la partie « entreprise » : sièges business et loges, actionnaire qui finance (ou pas).
 *
 * Réglages du jeu (estimations calées sur l'ordre de grandeur belge, jamais montrées au joueur) :
 * - sièges business vendus à la saison, environ 2 500 € en première division et 900 € en Challenger Pro League ;
 *   loges d'entreprise 30 000 € et 8 000 € la saison ; la licence de D1 exige 100 places VIP ;
 * - les propriétaires des clubs pros ont remis environ 200 M€ en 2025 pour couvrir les pertes ; un actionnaire
 *   finance tant qu'il croit au projet, puis cherche à vendre.
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { seriesTable } from '../pyramid/season.ts';
import { echelleBelge, mesureFrance, poidsArgent } from './mesure.ts';
import type { Partie } from './types.ts';
import { assurerVie, debutDeMois, ECHELLE, mouvement, niveau, partSaison, resultatSaison, type Resultat } from './vie.ts';
import { estPro, reputationClub } from './pro.ts';

export interface Business {
  sieges: number;
  prixSiege: number;
  loges: number;
  prixLoge: number;
  /** Ventes de la saison en cours. */
  siegesVendus: number;
  logesVendues: number;
  /** Prix des contrats signés l'été, valables toute la saison. */
  vendu?: { siege: number; loge: number };
  /** Agrandissement de l'espace business en cours (date d'ouverture). */
  chantier?: { sieges: number; loges: number; fin: string };
  saison: number;
}

export interface Actionnaire {
  nom: string;
  /** Patience envers le président (0 à 100). */
  patience: number;
  /** Apports par saison. */
  apports: Record<number, number>;
  /** Dernière demande d'augmentation de capital (saison). */
  demande?: number;
  /** Challenger Pro League : ce qu'il s'est engagé à verser pour la saison. */
  budget?: { annee: number; montant: number };
  /** L'actionnaire cherche un repreneur. */
  enVente?: boolean;
  /** Jour où un repreneur se présentera. */
  repreneur?: string;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const REFS = { 1: { siege: 2_500, loge: 30_000, sieges: 650, loges: 10 }, 2: { siege: 750, loge: 7_000, sieges: 110, loges: 2 } } as const;
const NOMS_ACTIONNAIRES = ['un groupe d’investisseurs américain', 'un entrepreneur de la région', 'une holding familiale flamande', 'un fonds multiclub européen'];

function ref(p: Partie) {
  const l = niveau(p) === 1 ? 1 : 2, r = REFS[l];
  // En France, les salons suivent la taille du stade et du club.
  if (!mesureFrance()) return r;
  const k = Math.max(1, ECHELLE[l]!.spect / echelleBelge(l).spect), n = Math.max(1, Math.min(5, k * poidsArgent(l) ** 0.3));
  return { siege: r.siege, loge: r.loge, sieges: Math.round((r.sieges * n) / 10) * 10, loges: Math.round(r.loges * n) };
}

export function assurerBusiness(p: Partie): Business | null {
  if (!estPro(p)) return null;
  if (p.business) return p.business;
  const r = ref(p);
  p.business = { sieges: r.sieges, prixSiege: r.siege, loges: r.loges, prixLoge: r.loge, siegesVendus: 0, logesVendues: 0, saison: 0 };
  vendreSaison(p);
  return p.business;
}

export function assurerActionnaire(p: Partie): Actionnaire | null {
  // Une société anonyme garde son actionnaire un étage plus bas ; une association n'en a pas.
  if (niveau(p) > 4 || (niveau(p) === 4 && p.presidence?.forme !== 'sa')) return null;
  if (p.actionnaire || niveau(p) === 4) return p.actionnaire ?? null;
  p.actionnaire = { nom: nomActionnaire(p), patience: 65, apports: {} };
  return p.actionnaire;
}
/** Sous les pros, celui qui entre au capital est quelqu'un du coin. */
export const nomActionnaire = (p: Partie): string => niveau(p) >= 4 ? NOMS_ACTIONNAIRES[1]! : Rng.fromSeed(`actionnaire:${p.seed}:${p.clubId}`).pick(NOMS_ACTIONNAIRES);

/** Demande de places business selon la réputation, le classement et le prix. */
function demande(p: Partie, prix: number, refPrix: number, offre: number): number {
  const t = seriesTable(p.pyramid, p.seriesId);
  const pos = t.findIndex((x) => x.clubId === p.clubId) + 1 || Math.ceil(t.length / 2);
  const attrait = (0.55 + reputationClub(p) / 200) * (1.1 - (pos / Math.max(1, t.length)) * 0.2);
  const elasticite = Math.pow(refPrix / Math.max(1, prix), 1.3);
  return Math.min(offre, Math.round(offre * attrait * elasticite));
}

/** Campagne de vente de la saison (1er juillet, ou à l'arrivée en pro). */
export function vendreSaison(p: Partie): void {
  const b = assurerBusiness(p);
  if (!b) return;
  const r = ref(p);
  b.siegesVendus = demande(p, b.prixSiege, r.siege, b.sieges);
  b.logesVendues = demande(p, b.prixLoge, r.loge, b.loges);
  b.vendu = { siege: b.prixSiege, loge: b.prixLoge };
  b.saison = p.pyramid.year;
}

export function recetteBusiness(p: Partie): number {
  const b = p.business;
  if (!b) return 0;
  return b.siegesVendus * (b.vendu?.siege ?? b.prixSiege) + b.logesVendues * (b.vendu?.loge ?? b.prixLoge);
}

/** Prix possibles : de moins de la moitié à deux fois et demie le tarif habituel de la division. */
export function bornesBusiness(p: Partie): { siege: [number, number]; loge: [number, number] } {
  const r = ref(p);
  return { siege: [r.siege * 0.4, r.siege * 2.5], loge: [r.loge * 0.4, r.loge * 2.5] };
}

/** La campagne de vente aux entreprises : en juillet et en août. */
export function campagneBusiness(p: Partie): boolean {
  return ['07', '08'].includes(p.date.slice(5, 7));
}

export function reglerBusiness(p: Partie, prixSiege: number, prixLoge: number): Resultat {
  const b = assurerBusiness(p);
  if (!b) return { ok: false, texte: 'Seulement en football professionnel.' };
  const { siege, loge } = bornesBusiness(p);
  // Les contrats de la saison gardent leur prix (parties d'avant : on le note au premier changement).
  b.vendu ??= { siege: b.prixSiege, loge: b.prixLoge };
  b.prixSiege = Math.round(Math.max(siege[0], Math.min(siege[1], prixSiege)) / 50) * 50;
  b.prixLoge = Math.round(Math.max(loge[0], Math.min(loge[1], prixLoge)) / 500) * 500;
  // Les contrats se signent l'été : ensuite, un nouveau prix ne vaut que pour la saison prochaine.
  if (campagneBusiness(p)) { vendreSaison(p); return { ok: true, texte: `Nouveaux prix : ${b.siegesVendus} sièges et ${b.logesVendues} loges vendus pour la saison.` }; }
  return { ok: true, texte: 'Nouveaux prix enregistrés : ils serviront à la campagne de l’été prochain.' };
}

/** Agrandir l'espace business : 100 sièges (et 2 loges) de plus, ouverts après 120 jours. */
export function agrandirBusiness(p: Partie): Resultat {
  const b = assurerBusiness(p);
  if (!b) return { ok: false, texte: 'Seulement en football professionnel.' };
  if (b.chantier) return { ok: false, texte: 'Un chantier business est déjà en cours.' };
  const cout = niveau(p) === 1 ? 650_000 : 350_000;
  if (!p.bacASable && assurerVie(p).caisse < cout) return { ok: false, texte: `Il faut ${cout.toLocaleString('fr-BE')} € en caisse.` };
  mouvement(p, 'travaux', -cout);
  const d = new Date(`${p.date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 120);
  b.chantier = { sieges: 100, loges: 2, fin: d.toISOString().slice(0, 10) };
  return { ok: true, texte: `Travaux lancés (${cout.toLocaleString('fr-BE')} €) : 100 sièges et 2 loges de plus dans quatre mois.` };
}

/** Demander une augmentation de capital à l'actionnaire (une fois par saison). */
export function demanderCapital(p: Partie): Resultat {
  const a = assurerActionnaire(p);
  if (!a) return { ok: false, texte: 'Le club n’a pas d’actionnaire à ce niveau.' };
  if (a.demande === p.pyramid.year) return { ok: false, texte: 'Vous avez déjà sollicité l’actionnaire cette saison.' };
  if (a.enVente) return { ok: false, texte: 'L’actionnaire cherche un repreneur : il ne remet plus un euro.' };
  a.demande = p.pyramid.year;
  const e = ECHELLE[niveau(p)]!;
  const t = seriesTable(p.pyramid, p.seriesId);
  const pos = t.findIndex((x) => x.clubId === p.clubId) + 1 || Math.ceil(t.length / 2);
  const rng = Rng.fromSeed(`capital:${p.seed}:${p.pyramid.year}`);
  const chance = clamp(a.patience / 100 + (0.5 - pos / Math.max(1, t.length)) * 0.4, 0.05, 0.95);
  if (!rng.chance(chance)) {
    a.patience = clamp(a.patience - 10);
    return { ok: false, texte: `${cap(a.nom)} refuse : « Montrez-moi d’abord des résultats et des économies. »` };
  }
  const montant = Math.round((e.caisse * (0.5 + a.patience / 100)) / 10_000) * 10_000;
  mouvement(p, 'comité', montant);
  a.apports[p.pyramid.year] = (a.apports[p.pyramid.year] ?? 0) + montant;
  a.patience = clamp(a.patience - 15);
  return { ok: true, texte: `Augmentation de capital accordée : ${montant.toLocaleString('fr-BE')} €. L’actionnaire attend un retour.` };
}

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** Chaque jour en pro : recettes business mensuelles (août à mai), ouverture des agrandissements, humeur de l'actionnaire. */
export function businessJour(p: Partie): void {
  const b = assurerBusiness(p);
  if (b) {
    if (b.saison !== p.pyramid.year) vendreSaison(p);
    const mois = Number(p.date.slice(5, 7));
    if (p.date.slice(8) === '01' && (mois >= 8 || mois <= 5)) mouvement(p, 'hospitalité', recetteBusiness(p) / 10);
    if (b.chantier && b.chantier.fin <= p.date) {
      b.sieges += b.chantier.sieges;
      b.loges += b.chantier.loges;
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Espace business agrandi : ${b.sieges} sièges et ${b.loges} loges.` });
      delete b.chantier;
    }
  }
  const a = assurerActionnaire(p);
  if (!a || p.bacASable) return;
  if (a.enVente && (a.repreneur ??= jourDuRepreneur(p)) <= p.date) { reprise(p, a); return; }
  budgetActionnaire(p, a);
  if (!debutDeMois(p.date)) return;
  // Chaque mois : l'actionnaire juge le classement et les comptes.
  const t = seriesTable(p.pyramid, p.seriesId);
  const pos = t.findIndex((x) => x.clubId === p.clubId) + 1;
  const elan = (0.5 - pos / Math.max(1, t.length)) * 4 + (assurerVie(p).caisse < 0 ? -2 : 0.5);
  // Avec un budget convenu, un mauvais classement ne suffit pas à le fâcher tant que la caisse tient.
  if (pos > 0 && t.length) a.patience = clamp(a.patience + (a.budget?.annee === p.pyramid.year && assurerVie(p).caisse >= 0 ? Math.max(0, elan) : elan));
  if (a.patience < 10 && !a.enVente) {
    a.enVente = true;
    a.repreneur = jourDuRepreneur(p);
    assurerVie(p).comite.confiance = clamp(assurerVie(p).comite.confiance - 15);
    p.nouvelles.push({ date: p.date, type: 'club', texte: `${cap(a.nom)} a perdu patience : le club est à vendre. Il ne remettra plus d’argent ; un repreneur pourrait se présenter dans les prochains mois.` });
  } else if (a.enVente && a.patience >= 40) {
    delete a.enVente;
    delete a.repreneur;
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Les résultats ont rassuré ${a.nom} : le club n’est plus à vendre.` });
  }
}

/** Marge laissée au président avant que l'actionnaire parle de dépassement. */
export const MARGE_BUDGET = 1.25;

/** Ce qu'il verserait pour une saison entière : plus il a confiance, plus il donne ; un club déjà riche n'en a pas besoin. */
export function budgetPrevu(p: Partie): number {
  const a = p.actionnaire;
  if (!a || a.enVente || p.bacASable || niveau(p) !== 2) return 0;
  const e = ECHELLE[2]!;
  const besoin = clamp((e.caisse * 4 - assurerVie(p).caisse) / (e.caisse * 2), 0, 1);
  return Math.round((e.caisse * (0.25 + a.patience / 250) * besoin) / 5_000) * 5_000;
}

/** Perte d'une saison sans compter les travaux ni l'argent de l'actionnaire. */
function perteSaison(p: Partie, a: Actionnaire, annee: number): number {
  const v = assurerVie(p);
  const b = annee === p.pyramid.year ? { total: resultatSaison(v), detail: v.bilan } : v.bilans.find((x) => x.annee === annee);
  if (!b) return 0;
  const recu = (a.apports[annee] ?? 0) + (v.apports?.[annee] ?? 0);
  return Math.max(0, recu + (b.detail.travaux ?? 0) - b.total);
}

/** Perte de la saison en cours, à comparer au budget convenu. */
export function perteEnCours(p: Partie): number {
  return p.actionnaire ? perteSaison(p, p.actionnaire, p.pyramid.year) : 0;
}

/** En Challenger Pro League, il juge la saison passée puis verse la somme convenue pour la nouvelle. */
function budgetActionnaire(p: Partie, a: Actionnaire): void {
  const an = p.pyramid.year;
  if (a.budget?.annee === an) return;
  const ancien = a.budget;
  delete a.budget;
  if (ancien?.annee === an - 1 && ancien.montant > 0) {
    const perte = perteSaison(p, a, an - 1);
    const tenu = perte <= ancien.montant * MARGE_BUDGET;
    a.patience = clamp(a.patience + (tenu ? 6 : -Math.min(25, 8 + 12 * (perte / ancien.montant - MARGE_BUDGET))));
    p.nouvelles.push({ date: p.date, type: 'club', texte: tenu ? `${cap(a.nom)} est satisfait : le budget convenu a été tenu.` : `${cap(a.nom)} est mécontent : le club a perdu ${perte.toLocaleString('fr-BE', { maximumFractionDigits: 0 })} € la saison passée, pour un budget de ${ancien.montant.toLocaleString('fr-BE')} €.` });
  }
  if (niveau(p) !== 2) return;
  const montant = Math.round((budgetPrevu(p) * partSaison(p.date)) / 5_000) * 5_000;
  a.budget = { annee: an, montant };
  if (!montant) return;
  mouvement(p, 'comité', montant);
  a.apports[an] = (a.apports[an] ?? 0) + montant;
  p.nouvelles.push({ date: p.date, type: 'club', texte: `${cap(a.nom)} verse ${montant.toLocaleString('fr-BE')} € pour la saison. C’est le budget convenu : tant que les pertes restent dans cette enveloppe, il ne dira rien.` });
}

/** Trouver un acheteur et négocier prend de trois à six mois. */
function jourDuRepreneur(p: Partie): string {
  return addDays(p.date, Rng.fromSeed(`repreneur:${p.seed}:${p.date}`).int(90, 180));
}

/** Le club change de mains : nouvel actionnaire, dettes couvertes, argent frais et confiance à construire. */
function reprise(p: Partie, a: Actionnaire): void {
  const v = assurerVie(p);
  const rng = Rng.fromSeed(`reprise:${p.seed}:${p.date}`);
  const e = ECHELLE[niveau(p)]!;
  const nom = rng.pick(NOMS_ACTIONNAIRES.filter((n) => n !== a.nom));
  // Il paie les dettes (dans la limite du raisonnable) et laisse de quoi repartir.
  const montant = Math.round((Math.min(Math.max(0, -v.caisse), e.caisse * 2) + e.caisse * (0.4 + rng.next() * 0.4)) / 1_000) * 1_000;
  const ancien = a.nom;
  p.actionnaire = { nom, patience: 65, apports: { [p.pyramid.year]: montant } };
  delete v.apports;
  mouvement(p, 'comité', montant);
  v.comite.confiance = clamp(Math.max(50, v.comite.confiance + 15));
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Le club change de mains : ${nom} rachète les parts détenues jusqu’ici par ${ancien} et remet ${montant.toLocaleString('fr-BE')} €. Vous restez à la présidence, et vous repartez sur de nouvelles bases.` });
}
