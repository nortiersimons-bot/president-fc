/**
 * Gestion totale : composition, entraînement de la semaine et causeries (avant et après le match).
 * En mode « Président seul », l'entraîneur décide de tout et ce module n'intervient pas.
 *
 * Réglages du jeu : les clubs amateurs s'entraînent deux ou trois soirs par semaine ; les effets sont modestes
 * (forme, fraîcheur, moral, automatismes), la progression des joueurs reste lente.
 */
import { addDays } from '../world/dates.ts';
import { effetStaff } from './responsables.ts';
import { reglagePrepa } from './consignes.ts';
import { Rng } from '../rng.ts';
import { FORMATIONS, isAvailable, matchReadiness, selectLineup, type CompetitionKind } from '../match/lineup.ts';
import type { Formation, Lineup, LineupSlot, MatchResult } from '../match/types.ts';
import { weekday } from '../world/dates.ts';
import type { AttributeKey, Club, Player } from '../world/types.ts';
import type { Partie } from './types.ts';
import type { OrdreJeu } from './direct.ts';
import { bonusEntrainement, effetKine } from './encadrement.ts';

export type Seance = 'repos' | 'physique' | 'technique' | 'tactique' | 'opposition';
export const SEANCES: Record<Seance, { nom: string; texte: string; effet: string }> = {
  repos: { nom: 'Repos', texte: 'Les joueurs récupèrent et retrouvent le moral.', effet: 'Fatigue −12, moral +0,6, automatismes en baisse' },
  physique: { nom: 'Physique', texte: 'Fatigue sur le moment, endurance et vitesse en légère hausse.', effet: 'Fatigue +9, endurance, vitesse, puissance ; risque de blessure pour les joueurs fatigués' },
  technique: { nom: 'Technique', texte: 'Passes, contrôles, finition : les jeunes progressent.', effet: 'Fatigue +4, passes, dribble, finition (gardiens : arrêts)' },
  tactique: { nom: 'Tactique', texte: 'Placement et automatismes : l’équipe joue mieux ensemble.', effet: 'Fatigue +3, placement, marquage ; automatismes en hausse' },
  opposition: { nom: 'Petit match', texte: 'Rythme et forme, un peu de fatigue.', effet: 'Fatigue +6, forme +0,4' },
};

/** Soirs d'entraînement (1 = lundi … 5 = vendredi). */
export const SOIRS: { jour: number; nom: string }[] = [
  { jour: 2, nom: 'Mardi' },
  { jour: 3, nom: 'Mercredi' },
  { jour: 5, nom: 'Vendredi' },
];

export type Causerie = 'calme' | 'motivante' | 'exigeante';
export const CAUSERIES: Record<Causerie, { nom: string; texte: string }> = {
  calme: { nom: 'Rester calme', texte: 'Rassurer, rappeler le plan. Sans risque.' },
  motivante: { nom: 'Motiver', texte: 'Remonter les troupes. Fort quand le moral est bas.' },
  exigeante: { nom: 'Exiger', texte: 'Mettre la pression. Paie quand le groupe est en confiance, braque sinon.' },
};
export type CauserieMiTemps = 'calme' | 'attaquer' | 'fermer' | 'secouer';
export const MI_TEMPS: Record<CauserieMiTemps, { nom: string; texte: string }> = {
  calme: { nom: 'Continuer comme ça', texte: 'Pas de changement, on garde le plan.' },
  attaquer: { nom: 'Tout pour l’attaque', texte: 'On pousse : plus d’occasions, mais on s’expose.' },
  fermer: { nom: 'Fermer la boutique', texte: 'On recule : moins d’occasions des deux côtés.' },
  secouer: { nom: 'Secouer le groupe', texte: 'Coup de gueule. Marche si l’ambiance est bonne, braque sinon. S’use vite : pas deux fois en deux mois.' },
};
/** Un coup de gueule ne porte plus s'il y en a eu un dans les deux derniers mois. */
function dejaSecoue(p: Partie): boolean {
  const d = p.terrain?.secoue;
  return !!d && d < p.date && addDays(d, 60) > p.date;
}

/** Multiplicateurs de seconde mi-temps (côté du club, adversaire). */
export function effetMiTemps(p: Partie, c: CauserieMiTemps): { own: number; opp: number } {
  switch (c) {
    case 'attaquer': return { own: 1.3, opp: 1.15 };
    case 'fermer': return { own: 0.8, opp: 0.72 };
    case 'secouer': return (p.vestiaire?.ambiance ?? 50) >= 55 && !dejaSecoue(p) ? { own: 1.18, opp: 0.95 } : { own: 0.92, opp: 1.05 };
    default: return { own: 1, opp: 1 };
  }
}
export function choisirMiTemps(p: Partie, c: CauserieMiTemps | null): void {
  assurerTerrain(p).miTemps = c;
}
export type CauserieApres = 'feliciter' | 'neutre' | 'recadrer';

export interface Terrain {
  formation: Formation;
  /** Titulaires dans l'ordre des postes de la formation ('' : poste laissé à l'entraîneur). */
  titulaires: string[];
  entrainement: Seance[];
  /** Automatismes de l'équipe (0 à 100), nourris par la tactique. */
  cohesion: number;
  causerie: Causerie | null;
  /** Dernière causerie tenue (répéter le même discours l'use). */
  derniereCauserie?: Causerie;
  /** Le dernier match attend une causerie d'après-match. */
  apresEnAttente: boolean;
  /** Consigne de mi-temps pour le prochain match (choisie pendant le direct). */
  miTemps?: CauserieMiTemps | null;
  /** Remplacements et consignes donnés pendant le direct, pour le match du jour. */
  ordres?: OrdreJeu[];
  /** Tireurs désignés par le président. */
  tireurs?: import('./tireurs.ts').Tireurs;
  /** Dernier coup de gueule à la mi-temps. */
  secoue?: string;
}

export function assurerTerrain(p: Partie): Terrain {
  p.terrain ??= { formation: '4-4-2', titulaires: [], entrainement: ['physique', 'tactique', 'opposition'], cohesion: 50, causerie: null, apresEnAttente: false };
  return p.terrain;
}

export function postesDe(f: Formation) {
  return FORMATIONS[f];
}

export function changerFormation(p: Partie, f: Formation): void {
  const t = assurerTerrain(p);
  t.formation = f;
  t.titulaires = [];
}

export function choisirTitulaire(p: Partie, index: number, playerId: string): void {
  const t = assurerTerrain(p);
  const n = FORMATIONS[t.formation].length;
  if (index < 0 || index >= n) return;
  const tit = Array.from({ length: n }, (_, i) => t.titulaires[i] ?? '');
  const ailleurs = tit.indexOf(playerId);
  if (ailleurs >= 0) tit[ailleurs] = tit[index]!;
  tit[index] = playerId;
  t.titulaires = tit;
}

export function compositionAuto(p: Partie): void {
  const t = assurerTerrain(p);
  const l = selectLineup(clubLite(p), p.players, Rng.fromSeed(`compo:${p.seed}:${p.date}`));
  const cible = FORMATIONS[t.formation];
  const used = new Set<string>();
  // Garder les choix de l'entraîneur pour les postes identiques, compléter par les meilleurs disponibles.
  t.titulaires = cible.map((pos) => {
    const s = l.starters.find((x) => x.position === pos && !used.has(x.playerId));
    const id = s?.playerId ?? meilleur(p, pos, used) ?? meilleur(p, pos, used, new Set(), true);
    if (id) used.add(id);
    return id ?? '';
  });
}

function clubLite(p: Partie): Club {
  return { id: p.clubId, playerIds: p.squads[p.clubId] ?? [], coach: p.coaches[p.clubId] ?? { tactics: 8, attackingBias: 0, manManagement: 8 } } as Club;
}

function meilleur(p: Partie, pos: LineupSlot['position'], used: ReadonlySet<string>, exclus: ReadonlySet<string> = new Set(), toutPoste = false, kind: CompetitionKind = 'league'): string | undefined {
  return (p.squads[p.clubId] ?? [])
    .map((id) => p.players[id]!)
    .filter((j) => j && !used.has(j.id) && !exclus.has(j.id) && isAvailable(j, kind) && (toutPoste || (pos === 'GK') === (j.position === 'GK')))
    .sort((a, b) => matchReadiness(b, pos) - matchReadiness(a, pos))[0]?.id;
}

/** Composition du club pour le match (gestion totale), en remplaçant les absents. */
export function compositionDuMatch(p: Partie, absents: ReadonlySet<string>, kind: CompetitionKind = 'league'): { lineup: Lineup; remplaces: string[] } | null {
  if (p.mode !== 'total' || !p.terrain) return null;
  const t = p.terrain;
  const postes = FORMATIONS[t.formation];
  const used = new Set<string>();
  const remplaces: string[] = [];
  const starters: LineupSlot[] = [];
  postes.forEach((pos, i) => {
    const voulu = t.titulaires[i];
    const j = voulu ? p.players[voulu] : undefined;
    if (j && isAvailable(j, kind) && !absents.has(j.id) && !used.has(j.id) && (p.squads[p.clubId] ?? []).includes(j.id)) {
      used.add(j.id);
      starters.push({ playerId: j.id, position: pos });
      return;
    }
    if (voulu) remplaces.push(voulu);
    // Sans gardien disponible, un joueur de champ va au but : on joue toujours à onze si l'effectif le permet.
    const id = meilleur(p, pos, used, absents, false, kind) ?? meilleur(p, pos, used, absents, true, kind);
    if (id) {
      used.add(id);
      starters.push({ playerId: id, position: pos });
    }
  });
  const bench = (p.squads[p.clubId] ?? [])
    .map((id) => p.players[id]!)
    .filter((j) => !used.has(j.id) && !absents.has(j.id) && isAvailable(j, kind))
    .sort((a, b) => matchReadiness(b, b.position) - matchReadiness(a, a.position))
    .slice(0, 7)
    .map((j) => j.id);
  return { lineup: { formation: t.formation, starters, bench }, remplaces };
}

export function choisirSeance(p: Partie, soir: number, s: Seance): void {
  const t = assurerTerrain(p);
  if (soir >= 0 && soir < SOIRS.length) t.entrainement[soir] = s;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export function progresse(j: Player, cles: AttributeKey[], rng: Rng, chance: number, bonus: number, date: string): void {
  const age = Number.isFinite(Date.parse(j.birthDate)) ? Number(date.slice(0, 4)) - Number(j.birthDate.slice(0, 4)) : 25;
  const marge = j.potential - Math.max(...cles.map((k) => j.attributes[k]));
  const p = chance * bonus * (age <= 21 ? 1.6 : age <= 25 ? 1 : age <= 30 ? 0.5 : 0.15) * (marge > 0 ? 1 : 0.2);
  if (!rng.chance(p)) return;
  const k = rng.pick(cles);
  j.attributes[k] = Math.min(20, j.attributes[k] + 1);
}

/**
 * Soir d'entraînement (gestion totale). En mode Président seul, l'entraîneur fait une séance équilibrée.
 * `presents` : joueurs venus (les amateurs manquent parfois pour le travail).
 */
export function entrainementDuJour(p: Partie, absents: ReadonlySet<string>): string | null {
  const k = SOIRS.findIndex((s) => s.jour === weekday(p.date));
  if (k < 0) return null;
  const t = assurerTerrain(p);
  const seance: Seance = p.mode === 'total' ? t.entrainement[k] ?? 'repos' : (['physique', 'tactique', 'opposition'] as const)[k]!;
  const rng = Rng.fromSeed(`entrainement:${p.seed}:${p.date}`);
  const presents = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter((j) => j && j.injuryDays <= 0 && !absents.has(j.id));
  for (const j of presents) {
    switch (seance) {
      case 'repos':
        j.fatigue = clamp(j.fatigue - 12, 0, 100);
        j.morale = clamp(j.morale + 0.6, 0, 100);
        break;
      case 'physique':
        j.fatigue = clamp(j.fatigue + 9, 0, 100);
        progresse(j, ['stamina', 'pace', 'strength'], rng, 0.02, bonusEntrainement(p, false), p.date);
        if (j.fatigue > 25 && rng.chance((j.fatigue / 2_500) * effetKine(p).prevention * (1 - reglagePrepa(p).prevention * effetStaff(p, 'prepa')))) j.injuryDays = Math.max(j.injuryDays, rng.int(3, 14));
        break;
      case 'technique':
        j.fatigue = clamp(j.fatigue + 4, 0, 100);
        progresse(j, j.position === 'GK' ? ['goalkeeping', 'positioning'] : ['passing', 'dribbling', 'finishing', 'composure'], rng, 0.025, bonusEntrainement(p, j.position === 'GK'), p.date);
        break;
      case 'tactique':
        j.fatigue = clamp(j.fatigue + 3, 0, 100);
        progresse(j, ['positioning', 'marking', 'vision'], rng, 0.015, bonusEntrainement(p, false), p.date);
        break;
      case 'opposition':
        j.fatigue = clamp(j.fatigue + 6, 0, 100);
        j.form = clamp(Math.round((j.form + 0.4) * 10) / 10, -5, 5);
        break;
    }
  }
  const taux = presents.length / Math.max(1, (p.squads[p.clubId] ?? []).length);
  // Une séance tactique par semaine entretient des automatismes moyens (50) ; deux les portent vers 80 ; aucune les fait fondre.
  if (seance === 'tactique') t.cohesion = clamp(t.cohesion + (100 - t.cohesion) * 0.1 * taux, 0, 100);
  else t.cohesion = clamp(t.cohesion * 0.95, 0, 100);
  return p.mode === 'total' ? `Entraînement (${SEANCES[seance].nom.toLowerCase()}) : ${presents.length} joueurs présents.` : null;
}

/** Bonus de l'entraîneur pour le match, selon les automatismes (gestion totale). */
export function bonusCohesion(p: Partie): number {
  if (!p.terrain) return 0;
  return Math.round(((p.terrain.cohesion - 50) / 50) * 20) / 10;
}

export function choisirCauserie(p: Partie, c: Causerie | null): void {
  assurerTerrain(p).causerie = c;
}

/** Applique la causerie d'avant-match aux joueurs du club. Retourne une phrase pour le journal. */
/**
 * Effet attendu de chaque causerie, chiffré, selon le moral du groupe. Répéter le même discours l'use : effet divisé
 * par deux. Aucune option ne gagne à tous les coups.
 */
export function effetsCauserie(p: Partie): Record<Causerie, { min: number; max: number; chance: number; texte: string }> {
  const joueurs = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  const moral = joueurs.reduce((a, j) => a + j.morale, 0) / Math.max(1, joueurs.length);
  const use = (c: Causerie) => (p.terrain?.derniereCauserie === c ? 0.5 : 1);
  const r = (x: number, c: Causerie) => Math.round(x * use(c));
  const mot = moral < 50 ? 8 : moral < 72 ? 3 : -2;
  const ex = moral >= 60 ? 0.7 : 0.35;
  const out = {
    calme: { min: r(2, 'calme'), max: r(2, 'calme'), chance: 1, texte: 'Sans risque.' },
    motivante: { min: r(mot, 'motivante'), max: r(mot, 'motivante'), chance: 1, texte: moral < 50 ? 'Le groupe doute : ça peut le relancer.' : moral < 72 ? 'Le groupe va bien : effet modeste.' : 'Le groupe est déjà gonflé : trop en faire le crispe.' },
    exigeante: { min: -6, max: r(7, 'exigeante'), chance: ex, texte: `${Math.round(ex * 100)} % de chances que le message passe.` },
  };
  for (const c of Object.keys(out) as Causerie[]) if (use(c) < 1) out[c].texte += ' Déjà dit la dernière fois : le discours s’use.';
  return out;
}

export function appliquerCauserie(p: Partie): string | null {
  const t = p.terrain;
  if (p.mode !== 'total' || !t?.causerie) return null;
  const joueurs = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  const rng = Rng.fromSeed(`causerie:${p.seed}:${p.date}`);
  const e = effetsCauserie(p)[t.causerie];
  const passe = rng.chance(e.chance);
  const delta = passe ? e.max : e.min;
  const noms: Record<Causerie, string> = { calme: 'Causerie calme', motivante: 'Causerie motivante', exigeante: 'Causerie exigeante' };
  const texte = `${noms[t.causerie]} : ${delta > 0 ? `moral +${delta}` : delta < 0 ? `moral ${delta}, des joueurs se braquent` : 'sans effet'}.`;
  t.derniereCauserie = t.causerie;
  for (const j of joueurs) j.morale = clamp(j.morale + delta, 0, 100);
  t.causerie = null;
  return texte;
}

/** Après le match : le président choisit le ton (gestion totale). */
export function causerieApres(p: Partie, choix: CauserieApres, r: MatchResult, domicile: boolean): string {
  const t = assurerTerrain(p);
  t.apresEnAttente = false;
  const [gf, ga] = domicile ? [r.homeGoals, r.awayGoals] : [r.awayGoals, r.homeGoals];
  const res = gf > ga ? 1 : gf < ga ? -1 : 0;
  const effets: Record<CauserieApres, [number, number, number]> = { feliciter: [5, 2, -3], neutre: [1, 0, -1], recadrer: [-4, 1, 3] };
  const delta = effets[choix][res === 1 ? 0 : res === 0 ? 1 : 2];
  const formeDelta = choix === 'recadrer' && res < 0 ? 0.3 : 0;
  for (const id of p.squads[p.clubId] ?? []) {
    const j = p.players[id]!;
    j.morale = clamp(j.morale + delta, 0, 100);
    j.form = clamp(j.form + formeDelta, -5, 5);
  }
  return delta >= 3 ? 'Le vestiaire apprécie vos mots.' : delta <= -3 ? 'Le vestiaire accuse le coup.' : 'Message reçu, sans plus.';
}

export function moralMoyen(p: Partie): number {
  const j = (p.squads[p.clubId] ?? []).map((id) => p.players[id]!).filter(Boolean);
  return j.reduce((a, x) => a + x.morale, 0) / Math.max(1, j.length);
}
