/**
 * Carrière du président : réputation, compétences qui changent vraiment le jeu, palmarès, mandats successifs et
 * offres d'autres clubs (en fin de saison, ou après un départ forcé).
 */
import { Rng } from '../rng.ts';
import { addDays } from '../world/dates.ts';
import { apportPasse } from './personnage.ts';
import { offreEnfance } from './entourage.ts';
import type { Partie, SaisonPassee } from './types.ts';

export type Competence = 'negociation' | 'reseau' | 'gestion' | 'communication';
export const COMPETENCES: Record<Competence, { nom: string; effet: string }> = {
  negociation: { nom: 'Négociation', effet: 'Les joueurs disent plus souvent oui ; les commerçants mettent un peu plus.' },
  reseau: { nom: 'Réseau', effet: 'Plus de joueurs repérés à chaque recherche ; l’échevin vous écoute mieux.' },
  gestion: { nom: 'Gestion', effet: 'Les frais fixes du club baissent (assurances, énergie, fournisseurs).' },
  communication: { nom: 'Communication', effet: 'Le comité pardonne mieux les mauvaises nouvelles ; les bénévoles s’usent moins vite.' },
};
export const NIVEAU_MAX = 5;

export interface Mandat { clubId: string; nom: string; debut: string; fin?: string; raison?: string }
export interface OffreClub { clubId: string; niveau: number; texte: string; expire: string }

export interface Carriere {
  reputation: number;
  points: number;
  competences: Record<Competence, number>;
  palmares: string[];
  mandats: Mandat[];
  offres: OffreClub[];
  /** Offres refusées (pour varier les suivantes). */
  refus?: number;
}

const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

function niveauDe(p: Partie, clubId: string): number {
  for (const s of Object.values(p.pyramid.series)) if (s.clubIds.includes(clubId)) return s.level;
  return 9;
}

export function assurerCarriere(p: Partie): Carriere {
  if (p.carriere) return p.carriere;
  const l = niveauDe(p, p.clubId);
  p.carriere = {
    reputation: 10 + (9 - l) * 7, points: 1,
    competences: { negociation: 0, reseau: 0, gestion: 0, communication: 0 },
    palmares: [], mandats: [{ clubId: p.clubId, nom: p.pyramid.clubs[p.clubId]!.name, debut: p.date }], offres: [],
  };
  return p.carriere;
}

/** Niveau d'une compétence (0 à 5). */
export function competence(p: Partie, c: Competence): number {
  return (p.carriere?.competences[c] ?? 0) + apportPasse(p, c);
}

/** Points encore utilisables : jamais plus que les niveaux qui restent à prendre (zéro quand tout est au maximum). */
export function pointsUtilisables(p: Partie): number {
  const k = p.carriere;
  if (!k) return 0;
  const reste = Object.values(k.competences).reduce((s, n) => s + Math.max(0, NIVEAU_MAX - n), 0);
  return Math.min(k.points, reste);
}

export function ameliorer(p: Partie, c: Competence): { ok: boolean; texte: string } {
  const k = assurerCarriere(p);
  if (k.points <= 0) return { ok: false, texte: 'Plus de point à dépenser : ils se gagnent en fin de saison.' };
  if (k.competences[c] >= NIVEAU_MAX) return { ok: false, texte: `${COMPETENCES[c].nom} est déjà au maximum.` };
  k.points--;
  k.competences[c]++;
  return { ok: true, texte: `${COMPETENCES[c].nom} passe au niveau ${k.competences[c]}.` };
}

/** Saisons terminées à la tête du club actuel (et non de toute la carrière). */
export function saisonsAuClub(p: Partie): SaisonPassee[] {
  const mandats = p.carriere?.mandats ?? [];
  const debut = mandats.length > 1 ? mandats.at(-1)!.debut : '';
  return p.historique.filter((h) => (h.clubId ? h.clubId === p.clubId : `${h.annee + 1}-06-30` > debut));
}

/** Titre de réputation. */
export function titreReputation(r: number): string {
  if (r >= 85) return 'Figure du football belge';
  if (r >= 70) return 'Président reconnu dans tout le pays';
  if (r >= 55) return 'Nom qui compte dans la région';
  if (r >= 40) return 'Président respecté dans la province';
  if (r >= 25) return 'Connu dans les buvettes du coin';
  return 'Inconnu au-delà du village';
}

/** Fin de saison : réputation, points de compétence, palmarès, offres d'autres clubs. */
export function carriereFinSaison(
  p: Partie, o: { position: number; serie: string; issue: 'montée' | 'descente' | 'maintien'; objectifAtteint: boolean; coupes: string[] },
): void {
  const k = assurerCarriere(p);
  const saison = `${p.pyramid.year - 1}-${String(p.pyramid.year).slice(2)}`;
  let d = o.objectifAtteint ? 4 : -4;
  let pts = 1 + (o.objectifAtteint ? 1 : 0);
  if (o.position === 1) { d += 4; k.palmares.push(`${saison} : champion de ${o.serie}`); }
  if (o.issue === 'montée') { d += 8; pts++; if (o.position !== 1) k.palmares.push(`${saison} : montée depuis ${o.serie}`); }
  if (o.issue === 'descente') d -= 8;
  for (const c of o.coupes) { d += 5; pts++; k.palmares.push(`${saison} : ${c}`); }
  k.reputation = clamp(k.reputation + d);
  k.points += pts;
  genererOffres(p, 'saison');
  offreEnfance(p);
}

/** Offres de clubs : en fin de saison selon la réputation ; après un départ forcé, de clubs plus modestes. */
export function genererOffres(p: Partie, motif: 'saison' | 'depart'): void {
  const k = assurerCarriere(p);
  const rng = Rng.fromSeed(`offres:${p.seed}:${p.date}:${motif}:${p.carriere?.refus ?? 0}`);
  const l = niveauDe(p, p.clubId);
  const vise = Math.max(1, Math.min(9, 9 - Math.floor(k.reputation / 11)));
  const [min, max] = motif === 'depart' ? [Math.max(l, vise), Math.min(9, l + 2)] : [Math.max(1, Math.min(l - 1, vise)), l];
  const nb = motif === 'depart' ? rng.int(1, 3) : rng.chance(k.reputation / 120) ? rng.int(1, 2) : 0;
  const choix: string[] = [];
  for (const s of Object.values(p.pyramid.series)) {
    if (s.level < min || s.level > max) continue;
    for (const id of s.clubIds) {
      const c = p.pyramid.clubs[id]!;
      if (id === p.clubId || c.reserveOf || c.u23) continue;
      choix.push(id);
    }
  }
  k.offres = [];
  for (const id of rng.shuffle(choix).slice(0, nb)) {
    const niv = niveauDe(p, id);
    const c = p.pyramid.clubs[id]!;
    const pourquoi = niv < l ? 'veut passer un cap et pense à vous' : niv > l ? 'cherche quelqu’un pour reconstruire' : 'cherche un nouveau président';
    k.offres.push({ clubId: id, niveau: niv, texte: `${c.name} ${pourquoi}.`, expire: addDays(p.date, motif === 'depart' ? 60 : 30) });
  }
  if (k.offres.length) p.nouvelles.push({ date: p.date, type: 'club', texte: `${k.offres.length === 1 ? 'Un club vous contacte' : `${k.offres.length} clubs vous contactent`} pour la présidence.` });
}

export function refuserOffre(p: Partie, clubId: string): void {
  const k = assurerCarriere(p);
  k.offres = k.offres.filter((o) => o.clubId !== clubId);
  k.refus = (k.refus ?? 0) + 1;
  // Sans club, d'autres finissent par appeler.
  if (p.comite?.fin && !k.offres.length) genererOffres(p, 'depart');
}

/** Offres expirées. */
export function carriereJour(p: Partie): void {
  const k = p.carriere;
  if (k?.offres.length) k.offres = k.offres.filter((o) => o.expire >= p.date);
}
