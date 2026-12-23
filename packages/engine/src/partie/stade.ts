/**
 * Stade et installations du club : terrain, éclairage, vestiaires, tribune, buvette. Chaque installation a un niveau
 * et un état d'usure ; les gros travaux passent par un dossier de subside régional porté avec la commune.
 *
 * Ordres de grandeur (réglages du jeu, calés sur le réel wallon) :
 * - subsides régionaux aux infrastructures sportives : projet de 10 000 € au moins, 50 à 70 % du coût, plafond de calcul
 *   500 000 € pour une ASBL sportive et 3 000 000 € pour un pouvoir public, une même installation une fois tous les 6 ans,
 *   promesse ferme avant les travaux ;
 * - prix plafonds 2025 (HTVA) : gazon naturel 33 €/m² neuf, 25 €/m² rénové ; synthétique 68 à 78 €/m² ; éclairage
 *   200 lux 85 577 €, 300 lux 128 494 € ; vestiaires 1 711 à 2 281 €/m² ; cafétéria 1 207 à 1 610 €/m² ;
 *   tribune extérieure 555 € la place ;
 * - 69 % des clubs sportifs louent leurs installations à la commune (enquête Adeps 2026).
 * Le joueur ne voit que les montants du jeu, jamais ces références.
 */
import { rabaisIdee, userIdee } from './horizon.ts';
import { facteurUsureTerrain } from './materiel.ts';
import { Rng } from '../rng.ts';
import { chantierPossible, dureeTravaux, parkingLoin, PART_BENEVOLES } from './amenagement.ts';
import { emphyteose, facteurDrainage } from './commune.ts';
import { addDays, weekday } from '../world/dates.ts';
import type { Partie } from './types.ts';
import { assurerVie, mouvement, niveau, peutPayer, type Resultat } from './vie.ts';
import { bonusEquipements } from './licence.ts';
import { enPro, facteurTravaux, INSTALLATIONS_PRO, type MotsInstallation } from './grandclub.ts';

export type Installation = 'terrain' | 'eclairage' | 'vestiaires' | 'tribune' | 'buvette';
export const INSTALLATIONS: Installation[] = ['terrain', 'eclairage', 'vestiaires', 'tribune', 'buvette'];

interface Fiche {
  nom: string;
  /** Nom de chaque niveau (0, 1, 2). */
  niveaux: [string, string, string];
  /** Coût des travaux pour atteindre le niveau 1 puis 2. */
  couts: [number, number];
  /** Durée des travaux en jours pour atteindre le niveau 1 puis 2. */
  durees: [number, number];
  /** Ce que l'installation change, en une phrase. */
  effet: string;
  /** Coût d'une remise en état complète par les bénévoles (matériel). */
  entretien: number;
  /** Usure par semaine (points d'état sur 100). */
  usure: number;
}

const M2_TERRAIN = 7_600;

export const FICHES: Record<Installation, Fiche> = {
  terrain: {
    nom: 'Terrain', niveaux: ['Herbe fatiguée', 'Herbe drainée', 'Synthétique'],
    couts: [M2_TERRAIN * 25, M2_TERRAIN * 68], durees: [90, 120],
    effet: 'Moins d’entraînements annulés l’hiver, plus de jeunes inscrits ; le synthétique se loue. À l’abandon, il blesse, gêne le jeu et fait remettre des matchs.',
    entretien: 1_200, usure: 0.9,
  },
  eclairage: {
    nom: 'Éclairage', niveaux: ['Projecteurs d’entraînement', 'Éclairage de match', 'Éclairage renforcé'],
    couts: [85_577, 128_494], durees: [45, 60],
    effet: 'Matchs en soirée possibles : plus de public et de passage au bar.',
    entretien: 600, usure: 0.2,
  },
  vestiaires: {
    nom: 'Vestiaires', niveaux: ['Vestiaires vétustes', 'Vestiaires rénovés', 'Vestiaires neufs'],
    couts: [140 * 1_711, 200 * 2_281], durees: [120, 180],
    effet: 'Joueurs de meilleure humeur, moins de blessures, bénévoles fiers.',
    entretien: 900, usure: 0.3,
  },
  tribune: {
    nom: 'Tribune', niveaux: ['Main courante', 'Tribune de 150 places', 'Tribune de 500 places'],
    couts: [150 * 555, 500 * 555], durees: [90, 150],
    effet: 'Plus de spectateurs, même sous la pluie.',
    entretien: 500, usure: 0.2,
  },
  buvette: {
    nom: 'Buvette', niveaux: ['Baraque', 'Buvette rénovée', 'Club-house'],
    couts: [90 * 1_207, 180 * 1_610], durees: [90, 150],
    effet: 'Plus de monde reste boire un verre après le match et l’entraînement.',
    entretien: 700, usure: 0.25,
  },
};

/** Nom, niveaux et effet d'une installation, avec les mots d'un club de village ou d'un grand club. */
export function motsInstallation(p: Partie, i: Installation): MotsInstallation {
  return enPro(p) ? INSTALLATIONS_PRO[i] : FICHES[i];
}

export interface EtatInstallation { niveau: number; etat: number; dernierSubside?: number }

export interface Projet {
  installation: Installation;
  niveauVise: number;
  cout: number;
  subside: number;
  partCommune: number;
  partClub: number;
  etape: 'dossier' | 'travaux';
  /** Fin de l'étape en cours. */
  fin: string;
  /** Mené par les bénévoles : moins cher, deux fois plus lent. */
  benevoles?: true;
  /** Mené par le chef de chantier d'un voisin. */
  vite?: true;
  /** Dernier samedi de chantier avec le président. */
  samedi?: string;
}

export interface Stade {
  installations: Record<Installation, EtatInstallation>;
  /** Ancien format (un seul chantier) : repris dans `projets`. */
  projet: Projet | null;
  /** Dossiers et chantiers en cours, un par installation au plus. */
  projets?: Projet[];
  /** Saison du dernier dossier refusé, par installation. */
  refusees?: Partial<Record<Installation, number>>;
  /** Dernière remise en état par installation. */
  entretiens: Partial<Record<Installation, string>>;
  /** Saison du dernier dossier refusé. */
  refus?: number;
  /** Petits équipements achetés (date). */
  equipements?: Partial<Record<import('./licence.ts').Equipement, string>>;
  /** Places assises et debout (créées au besoin). */
  places?: import('./places.ts').Places;
}

/** Niveau d'installation habituel d'un club de cette division (les effets se mesurent par rapport à lui). */
export function niveauAttendu(level: number): number {
  return level >= 8 ? 0 : level >= 5 ? 1 : 2;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function assurerStade(p: Partie): Stade {
  if (p.stade) return p.stade;
  const l = niveau(p);
  const rng = Rng.fromSeed(`stade:${p.seed}:${p.clubId}`);
  const base = niveauAttendu(l);
  const installations = {} as Record<Installation, EtatInstallation>;
  for (const i of INSTALLATIONS) {
    // Quelques clubs ont déjà investi au-delà de leur division, d'autres sont en retard.
    const ecart = l <= 2 ? 0 : rng.chance(0.2) ? 1 : rng.chance(0.15) ? -1 : 0;
    installations[i] = { niveau: Math.max(0, Math.min(2, base + ecart)), etat: rng.int(55, 85) };
  }
  p.stade = { installations, projet: null, entretiens: {} };
  if (enPro(p)) p.stade.equipements = { abris: p.date, sono: p.date, tableau: p.date, parking: p.date, filets: p.date, camera: p.date };
  return p.stade;
}

function facteurEtat(e: EtatInstallation): number {
  return 0.85 + 0.15 * (e.etat / 100);
}

function ecart(p: Partie, i: Installation): number {
  const s = assurerStade(p);
  return s.installations[i].niveau - niveauAttendu(niveau(p));
}

/** Multiplicateur d'affluence (tribune, éclairage, état). */
export function facteurAffluence(p: Partie): number {
  const s = assurerStade(p);
  return (1 + 0.08 * ecart(p, 'tribune') + 0.05 * ecart(p, 'eclairage')) * facteurEtat(s.installations.tribune) / 0.94 * bonusEquipements(p);
}

/** Multiplicateur des ventes au bar. */
export function facteurBuvette(p: Partie): number {
  const s = assurerStade(p);
  return (1 + 0.12 * ecart(p, 'buvette') + 0.03 * ecart(p, 'eclairage')) * facteurEtat(s.installations.buvette) / 0.94;
}

/** À quel point le terrain est abîmé : 0 tant qu'il est correct (50 et plus), 1 quand il est à l'abandon. */
function degats(p: Partie): number {
  return Math.max(0, (50 - assurerStade(p).installations.terrain.etat) / 50);
}

/** Risque de blessure à domicile : le mauvais terrain blesse tout le monde, de bons vestiaires protègent les nôtres. */
export function facteurBlessures(p: Partie): { home: number; away: number } {
  const sol = 1 + 0.8 * degats(p);
  return { home: sol * (1 - 0.1 * ecart(p, 'vestiaires')), away: sol };
}

/** Le mauvais terrain gêne le jeu des deux équipes : moins d'occasions. */
export function facteurJeu(p: Partie): number {
  return 1 - 0.12 * degats(p);
}

/** Un terrain abîmé fait remettre plus de matchs l'hiver. */
export function facteurRemise(p: Partie): number {
  return 1 + 0.6 * degats(p);
}

/** Part du public perdu à cause du mauvais temps que les abris et le parking font revenir. */
export function abriPluie(p: Partie): number {
  const s = assurerStade(p);
  return 0.2 * s.installations.tribune.niveau + (s.equipements?.parking ? 0.2 : 0) - (parkingLoin(p) ? 0.12 : 0);
}

/** Multiplicateur des inscriptions (cotisations). */
export function facteurMembres(p: Partie): number {
  return 1 + 0.08 * ecart(p, 'terrain');
}

/** Entraînement annulé ce soir (terrain impraticable en hiver) ? */
export function terrainImpraticable(p: Partie): boolean {
  const s = assurerStade(p);
  const t = s.installations.terrain;
  if (t.niveau >= 2 || (p.commune?.hall && p.commune.hall <= p.date)) return false; // synthétique, ou repli dans le hall de la commune
  const mois = Number(p.date.slice(5, 7));
  if (![11, 12, 1, 2].includes(mois)) return false;
  const base = t.niveau === 0 ? 0.3 : 0.12;
  const chance = base * (1.4 - 0.8 * (t.etat / 100)) * facteurDrainage(p);
  return Rng.fromSeed(`impraticable:${p.seed}:${p.date}`).chance(chance);
}

/** Chaque jour : usure le lundi, location du synthétique, moral au vestiaire, avancement du projet. */
export function stadeJour(p: Partie): void {
  const s = assurerStade(p);
  if (weekday(p.date) === 1) {
    const benevolesTerrain = assurerVie(p).benevoles.filter((b) => b.role === 'terrain' && b.motivation >= 25).length;
    const hiver = [11, 12, 1, 2].includes(Number(p.date.slice(5, 7)));
    for (const i of INSTALLATIONS) {
      const e = s.installations[i];
      let u = FICHES[i].usure;
      if (i === 'terrain') u *= (hiver && e.niveau < 2 ? 1.8 : 1) * (e.niveau === 2 ? 0.4 : 1) * (benevolesTerrain >= 2 || enPro(p) ? 0.7 : 1.15) * facteurUsureTerrain(p) * (p.commune?.annexeVendue ? 1.25 : 1);
      const avant = e.etat;
      e.etat = clamp(e.etat - u);
      if (i === 'terrain' && avant >= 30 && e.etat < 30) p.nouvelles.push({ date: p.date, type: 'club', texte: 'Le terrain est dans un état dangereux : les joueurs se blessent plus et le jeu en souffre. Une remise en état s’impose (Stade).' });
    }
    // Le synthétique se loue aux clubs voisins, écoles et entreprises.
    if (s.installations.terrain.niveau === 2 && !enPro(p)) mouvement(p, 'locations', 180 + 40 * Math.max(0, 9 - niveau(p)));
    // Vestiaires : humeur du groupe.
    const d = s.installations.vestiaires.niveau - niveauAttendu(niveau(p));
    if (d !== 0) for (const id of p.squads[p.clubId] ?? []) { const j = p.players[id]; if (j) j.morale = clamp(j.morale + d * 0.4); }
  }
  for (const pr of [...projetsEnCours(p)]) avancerProjet(p, s, pr);
}

/** Les dossiers et chantiers en cours (plusieurs à la fois, un par installation). */
export function projetsEnCours(p: Partie): Projet[] {
  const s = assurerStade(p);
  s.projets ??= [];
  if (s.projet) { s.projets.push(s.projet); s.projet = null; }
  return s.projets;
}

function retirer(s: Stade, pr: Projet): void {
  s.projets = (s.projets ?? []).filter((x) => x !== pr);
}

function avancerProjet(p: Partie, s: Stade, pr: Projet): void {
  if (p.date < pr.fin) return;
  const fiche = FICHES[pr.installation];
  if (pr.etape === 'dossier') {
    const rng = Rng.fromSeed(`dossier:${p.seed}:${p.date}:${pr.installation}`);
    const relation = assurerVie(p).commune.relation;
    if (pr.subside > 0 && !rng.chance(0.7 + relation / 400)) {
      retirer(s, pr);
      (s.refusees ??= {})[pr.installation] = p.pyramid.year;
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Le dossier « ${motsInstallation(p, pr.installation).niveaux[pr.niveauVise]} » est refusé par la Région. Vous pourrez le représenter la saison prochaine.` });
      return;
    }
    if (!p.bacASable && !peutPayer(p, pr.partClub)) {
      // Le club n'a pas sa part : le chantier attend un mois.
      pr.fin = addDays(p.date, 30);
      p.nouvelles.push({ date: p.date, type: 'club', texte: `Promesse de subside reçue, mais il manque ${pr.partClub.toLocaleString('fr-BE')} € en caisse pour lancer le chantier.` });
      return;
    }
    mouvement(p, 'travaux', -pr.partClub);
    pr.etape = 'travaux';
    pr.fin = addDays(p.date, dureeTravaux(pr));
    p.nouvelles.push({ date: p.date, type: 'club', texte: `Début des travaux : ${motsInstallation(p, pr.installation).niveaux[pr.niveauVise]}.` });
    return;
  }
  const e = s.installations[pr.installation];
  e.niveau = pr.niveauVise;
  e.etat = 100;
  if (pr.subside > 0) e.dernierSubside = p.pyramid.year;
  retirer(s, pr);
  const v = assurerVie(p);
  v.commune.relation = clamp(v.commune.relation + 3);
  v.comite.confiance = clamp(v.comite.confiance + 6);
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Inauguration : ${motsInstallation(p, pr.installation).niveaux[pr.niveauVise]}. L’échevin coupe le ruban.` });
}

/** Financement prévu pour amener une installation au niveau suivant. */
export function devis(p: Partie, i: Installation): Projet | null {
  const s = assurerStade(p);
  const e = s.installations[i];
  if (e.niveau >= 2) return null;
  const fiche = FICHES[i];
  const cout = Math.round(fiche.couts[e.niveau]! * facteurTravaux(p) * rabaisIdee(p, i));
  const relation = assurerVie(p).commune.relation;
  // La commune porte le dossier si elle est en bons termes avec le club (elle est souvent propriétaire) ; sinon, le club
  // ne peut le porter seul qu'avec un droit réel sur le terrain (bail emphytéotique).
  const commune = relation >= 45;
  const subsidiable = !(e.dernierSubside && p.pyramid.year - e.dernierSubside < 6) && (commune || emphyteose(p));
  const taux = subsidiable ? Math.min(0.7, 0.5 + (relation >= 70 ? 0.1 : 0) + (niveau(p) <= 5 ? 0.05 : 0) + (i === 'terrain' && e.niveau === 1 ? 0.05 : 0)) : 0;
  const plafond = commune ? 3_000_000 : 500_000;
  const subside = Math.round(taux * Math.min(cout, plafond));
  const reste = cout - subside;
  const partCommune = commune ? Math.round(reste * Math.min(0.85, 0.3 + (relation - 45) / 80)) : 0;
  const partClub = reste - partCommune;
  return { installation: i, niveauVise: e.niveau + 1, cout, subside, partCommune, partClub, etape: 'dossier', fin: '' };
}

/** Lancer un dossier de travaux (plusieurs chantiers possibles, un par installation). */
export function lancerProjet(p: Partie, i: Installation, benevoles = false): Resultat {
  const s = assurerStade(p);
  if (projetsEnCours(p).some((x) => x.installation === i)) return { ok: false, texte: 'Un dossier est déjà en cours pour cette installation.' };
  if (s.refusees?.[i] === p.pyramid.year) return { ok: false, texte: 'La Région a refusé ce dossier cette saison. Représentez-le la saison prochaine.' };
  const d = devis(p, i);
  if (!d) return { ok: false, texte: 'Cette installation est déjà au meilleur niveau.' };
  if (benevoles) { if (!chantierPossible(p, i)) return { ok: false, texte: 'Il faut au moins cinq bénévoles motivés, et un chantier à leur portée.' }; d.benevoles = true; d.partClub = Math.round(d.partClub * PART_BENEVOLES); }
  if (!peutPayer(p, d.partClub)) return { ok: false, texte: `Il faudra ${d.partClub.toLocaleString('fr-BE')} € en caisse pour la part du club.` };
  // Sans subside, les travaux démarrent tout de suite ; sinon il faut la promesse ferme (environ 4 mois).
  d.fin = addDays(p.date, d.subside > 0 ? 120 : 1);
  if (userIdee(p, i)) d.vite = true;
  projetsEnCours(p).push(d);
  const v = assurerVie(p);
  v.derniers.commune = p.date;
  p.nouvelles.push({ date: p.date, type: 'club', texte: `Dossier déposé : ${motsInstallation(p, i).niveaux[d.niveauVise]} (${d.cout.toLocaleString('fr-BE')} €).` });
  return { ok: true, texte: d.subside > 0 ? 'Dossier déposé. La réponse de la Région arrive dans quatre mois environ.' : 'Commande passée : le chantier démarre.' };
}

/** Abandonner un dossier qui n'a pas encore commencé. */
export function abandonnerProjet(p: Partie, i?: Installation): Resultat {
  const s = assurerStade(p);
  const pr = projetsEnCours(p).find((x) => i === undefined || x.installation === i);
  if (!pr) return { ok: false, texte: 'Aucun dossier en cours.' };
  if (pr.etape === 'travaux') return { ok: false, texte: 'Le chantier a commencé : impossible d’arrêter.' };
  retirer(s, pr);
  assurerVie(p).commune.relation = clamp(assurerVie(p).commune.relation - 4);
  return { ok: true, texte: 'Dossier retiré. La commune est un peu déçue.' };
}

export const coutEntretien = (p: Partie, i: Installation): number => Math.round((FICHES[i].entretien * (100 - assurerStade(p).installations[i].etat) * facteurTravaux(p)) / 100 / 10) * 10;
/** Peut-on remettre cette installation en état aujourd'hui (délai d'un mois, trois bénévoles motivés) ? */
export function entretienPossible(p: Partie, i: Installation): boolean {
  const s = assurerStade(p), der = s.entretiens[i];
  return !(der && addDays(der, 30) > p.date) && s.installations[i].etat < 95 && (enPro(p) || assurerVie(p).benevoles.filter((b) => b.motivation >= 30).length >= 3);
}

/** Remise en état par les bénévoles (une fois par mois et par installation). */
export function remettreEnEtat(p: Partie, i: Installation): Resultat {
  const s = assurerStade(p);
  const e = s.installations[i];
  const der = s.entretiens[i];
  if (der && addDays(der, 30) > p.date) return { ok: false, texte: 'Déjà fait ce mois-ci.' };
  if (e.etat >= 95) return { ok: false, texte: 'C’est déjà en parfait état.' };
  const v = assurerVie(p);
  const dispo = v.benevoles.filter((b) => b.motivation >= 30).length;
  if (dispo < 3 && !enPro(p)) return { ok: false, texte: 'Il faut au moins trois bénévoles motivés.' };
  const cout = coutEntretien(p, i);
  if (!peutPayer(p, cout)) return { ok: false, texte: `Il faut ${cout} € en caisse.` };
  mouvement(p, 'travaux', -cout);
  e.etat = clamp(e.etat + 40 + (enPro(p) ? 30 : Math.min(dispo, 12) * 3));
  s.entretiens[i] = p.date;
  if (enPro(p)) return { ok: true, texte: `${motsInstallation(p, i).nom} : l’équipe technique a tout remis en état (${cout.toLocaleString('fr-BE')} €).` };
  for (const b of v.benevoles) b.motivation = clamp(b.motivation - 3);
  return { ok: true, texte: `${FICHES[i].nom} remis en état par les bénévoles (${cout} € de matériel).` };
}

/* ---------- Bureau du président ---------- */

export interface Bureau {
  /** 0 coin de la buvette, 1 local du secrétariat, 2 bureau au stade, 3 bureau présidentiel. */
  decor: 0 | 1 | 2 | 3;
  nom: string;
  /** Coupes gagnées (titres de champion). */
  coupes: number;
  /** Photos d'équipe (une par saison terminée). */
  photos: number;
  /** Fanions (une montée = un fanion). */
  fanions: number;
}

export function bureauDe(p: Partie): Bureau {
  const l = niveau(p);
  const decor = l >= 8 ? 0 : l >= 6 ? 1 : l >= 3 ? 2 : 3;
  const noms = ['Un coin de table à la buvette', 'Le local du secrétariat', 'Un vrai bureau au stade', 'Le bureau présidentiel'];
  return {
    decor, nom: noms[decor]!,
    coupes: p.historique.filter((h) => h.position === 1).length,
    photos: p.historique.length,
    fanions: p.historique.filter((h) => h.issue === 'montée').length,
  };
}
